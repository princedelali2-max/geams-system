/* GEAMS · NADMO module (server side).
 * NADMO (National Disaster Management Organisation, Act 927 of 2016) is not a station-routed emergency service like Fire or Ambulance,
 * so it has its own records, kept under kv keys that start with "nadmo:" and reachable ONLY through the /api/nadmo/* calls below.
 * Everything here is stored from what NADMO staff type in. Nothing is invented, sampled or pre-filled.
 * Staff scope: national (everything), regional (their region), district (their district).
 */
'use strict';
const REGIONS = ['Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North'];
const HAZARDS = ['flood', 'fire', 'windstorm or rainstorm', 'building collapse', 'disease outbreak', 'drought', 'coastal erosion or tidal surge', 'landslide', 'lightning', 'chemical or oil spill', 'mass-casualty accident', 'other'];
const STATUS = ['reported', 'verified', 'responding', 'contained', 'closed'];
const SEV = [1, 2, 3, 4];
const ALERT_LEVELS = ['advisory', 'watch', 'warning'];
const KEYS = { aud: 'nadmo:audit', set: 'nadmo:settings', dis: 'nadmo:disasters', rel: 'nadmo:relief', vol: 'nadmo:volunteers', com: 'nadmo:committees', al: 'nadmo:alerts', chat: 'nadmo:chat', plan: 'nadmo:plans' };
const INBOX_KIND = { 'Police': 'police', 'Fire Service': 'fire', 'Ambulance Service': 'ambulance' };
const ITEM_UNITS = ['pieces', 'bags', 'kg', 'litres', 'boxes', 'sets', 'rolls', 'packs'];

module.exports = function makeNadmo(h) {
  const { readBody, sessionOf, kvGet, kvSet, bump, clean, crypto, AGENCY_KEY, pwHash, newPassphrase } = h;
  const json = (res, code, obj) => res.cap ? (res.cap.code = code, res.cap.obj = obj) : h.json(res, code, obj);   // an approved action runs with a capture object instead of a real response
  const INBOX = 'registry:agencyInbox', ROLES = ['viewer', 'officer', 'commander'], TWO_PERSON = process.env.GEAMS_TWO_PERSON !== '0';
  const APPROVAL_HOURS = 72;
  const rid = () => crypto.randomBytes(5).toString('hex');
  const n0 = (v, max) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x >= 0 ? Math.min(x, max || 10000000) : 0; };
  const low = (s) => String(s || '').trim().toLowerCase();
  const pick = (v, list, def) => list.includes(v) ? v : def;
  const num = (v) => (typeof v === 'number' && isFinite(v)) ? v : null;
  const objOf = (k) => Object.assign({}, kvGet(k, {}) || {});

  const acctOf = (ses) => { const a = (kvGet(AGENCY_KEY, {}) || {})['nadmo:' + ses.user]; return a ? { user: ses.user, role: ROLES.includes(a.role) ? a.role : 'commander', level: a.level || 'national', region: a.region || '', district: a.district || '', name: a.name } : null; };   // accounts made before roles existed keep full (commander) rights
  const areaTxt = (x) => x.level === 'national' ? 'national office' : x.level === 'regional' ? x.region + ' regional office' : x.district + ', ' + x.region + ' district office';
  /* every NADMO action is also written to the NADMO audit trail with the person's office and role */
  const staffLog = (ses, action, ref, detail) => {
    const a = acctOf(ses) || {}, d = String(detail || '') + (ses.approvedBy ? ' · approved by ' + ses.approvedBy : '');
    h.staffLog(ses, action, ref, d);
    try { const l = (kvGet(KEYS.aud, []) || []).slice(-4999); l.push({ at: Date.now(), user: ses.user, name: a.name || '', role: a.role || '', level: a.level || '', region: a.region || '', district: a.district || '', action, ref: ref ? String(ref).slice(0, 60) : '', detail: d.slice(0, 240) }); kvSet(KEYS.aud, l); } catch (e) {}
  };
  const settings = () => Object.assign({ chatDays: Math.min(Math.max(Number(process.env.GEAMS_NADMO_CHAT_DAYS) || 90, 7), 730) }, kvGet(KEYS.set, {}) || {});
  const purgeChat = () => { const cut = Date.now() - settings().chatDays * 86400000, C = objOf(KEYS.chat); let n = 0; for (const ch of Object.keys(C)) { const k = C[ch].filter(m => m.at >= cut); n += C[ch].length - k.length; C[ch] = k; } if (n) kvSet(KEYS.chat, C); return n; };
  const inScope = (a, rec) => a.level === 'national' || (rec.region === a.region && (a.level === 'regional' || low(rec.district) === low(a.district)));
  const canWriteArea = (a, region, district) => inScope(a, { region, district });

  /* chat channels a person may read and write */
  const channelsFor = (a) => {
    const out = [{ id: 'all', label: 'All NADMO staff' }];
    if (a.level === 'national') REGIONS.forEach(r => out.push({ id: 'reg:' + r, label: r + ' region office' }));
    else { out.push({ id: 'reg:' + a.region, label: a.region + ' region office' }); if (a.level === 'district' && a.district) out.push({ id: 'dst:' + a.region + '|' + low(a.district), label: a.district + ' district office' }); }
    return out;
  };
  const canChat = (a, ch) => channelsFor(a).some(c => c.id === ch);

  /* things that change what many people see or remove records need a second commander (turn off with GEAMS_TWO_PERSON=0) */
  async function gate(res, route, body, a, ses, approved, summary) {
    if (!TWO_PERSON || approved) return false;
    const L = (kvGet('nadmo:approvals', []) || []).filter(x => x.state === 'pending' && x.expiresAt > Date.now());
    if (L.filter(x => x.by === ses.user).length >= 20) { json(res, 429, { error: 'You already have 20 requests waiting for a second commander' }); return true; }
    const all = kvGet('nadmo:approvals', []) || [], it = { id: 'AP-' + rid(), at: Date.now(), expiresAt: Date.now() + APPROVAL_HOURS * 3600000, by: ses.user, byName: a.name || ses.user, area: { level: a.level, region: a.region, district: a.district }, route, body, summary, state: 'pending' };
    kvSet('nadmo:approvals', all.concat([it]).slice(-1000)); staffLog(ses, 'nadmo.approval_requested', it.id, summary);
    json(res, 202, { ok: true, pending: true, approvalId: it.id, note: 'This needs a second commander. Another commander ' + (a.level === 'national' ? 'at the national office' : 'at your office or above') + ' must approve it within ' + APPROVAL_HOURS + ' hours.' }); return true;
  }

  async function handle(req, res, p) {
    if (!p.startsWith('/api/nadmo/')) return false;
    const ses = sessionOf(req, req.method === 'GET');
    if (!ses || ses.role !== 'nadmo_hq') { json(res, 401, { error: 'Sign in to NADMO first' }); return true; }
    if (ses.mc) { json(res, 403, { error: 'Choose your own password first' }); return true; }
    const a = acctOf(ses); if (!a) { json(res, 401, { error: 'This NADMO account no longer exists' }); return true; }
    const url = new URL(req.url, 'http://x'), q = url.searchParams, W = req.method === 'POST';
    const body = W ? await readBody(req).catch(() => null) : {};
    if (W && (!body || typeof body !== 'object')) { json(res, 400, { error: 'Send JSON' }); return true; }
    if (W && !bump('nadmo|' + ses.user, 240, 60000)) { json(res, 429, { error: 'Too many changes this minute' }); return true; }
    return dispatch(res, p.slice(11), W, body, q, a, ses, false);
  }

  async function dispatch(res, route, W, body, q, a, ses, approved) {
    const who = a.name || ses.user, CMD = a.role === 'commander', denyCmd = (what) => { json(res, 403, { error: 'Only a commander can ' + what + '. Your role is ' + a.role + '.' }); return true; };
    if (W && a.role === 'viewer') { json(res, 403, { error: 'Your account is read-only (viewer). Ask a commander for an officer role to record or change things.' }); return true; }

    if (route === 'me') { json(res, 200, { user: ses.user, name: a.name, role: a.role, roles: ROLES, twoPerson: TWO_PERSON, level: a.level, region: a.region, district: a.district, regions: REGIONS, hazards: HAZARDS, status: STATUS, units: ITEM_UNITS, channels: channelsFor(a), chatDays: settings().chatDays }); return true; }

    /* ───── disasters ───── */
    if (route === 'disasters') {
      const all = objOf(KEYS.dis);
      if (!W) { const list = Object.values(all).filter(r => inScope(a, r)).sort((x, y) => (y.reportedAt || 0) - (x.reportedAt || 0)); json(res, 200, { disasters: list }); return true; }
      const act = String(body.action || '');
      if (act === 'create') {
        const region = pick(body.region, REGIONS, null), district = clean(body.district, 60);
        if (!region) { json(res, 400, { error: 'Choose a region' }); return true; }
        if (!canWriteArea(a, region, district)) { json(res, 403, { error: 'You can only record incidents in your own area (' + (a.level === 'district' ? a.district + ', ' : '') + a.region + ')' }); return true; }
        const title = clean(body.title, 120); if (title.length < 3) { json(res, 400, { error: 'Give the incident a short title' }); return true; }
        if (Object.keys(all).length >= 20000) { json(res, 400, { error: 'Record limit reached; export and archive old incidents' }); return true; }
        const id = 'D-' + new Date().getFullYear() + '-' + rid().toUpperCase().slice(0, 5), now = Date.now();
        all[id] = { id, type: pick(body.type, HAZARDS, 'other'), title, region, district, community: clean(body.community, 80), lat: num(body.lat), lng: num(body.lng), severity: pick(Number(body.severity), SEV, 2), status: 'reported', description: clean(body.description, 1500), reportedAt: now, reportedBy: who, source: clean(body.source, 80),
          affected: { households: 0, people: 0, deaths: 0, injured: 0, missing: 0, displaced: 0 }, needs: [], requests: [], log: [{ at: now, by: who, ev: 'Recorded', text: clean(body.description, 300) }] };
        kvSet(KEYS.dis, all); staffLog(ses, 'nadmo.incident_created', id, title); json(res, 200, { ok: true, id, disaster: all[id] }); return true;
      }
      const d = all[String(body.id || '')]; if (!d || !inScope(a, d)) { json(res, 404, { error: 'No such incident in your area' }); return true; }
      const now = Date.now(), log = (ev, text) => { d.log = (d.log || []).concat([{ at: now, by: who, ev, text: clean(text, 400) }]).slice(-300); };
      if (act === 'status') { const s = pick(body.status, STATUS, null); if (!s) { json(res, 400, { error: 'Unknown status' }); return true; } if ((s === 'closed' || d.status === 'closed') && !CMD) return denyCmd('close or reopen an incident'); d.status = s; if (s === 'closed') d.closedAt = now; else delete d.closedAt; log('Status: ' + s, body.note); }
      else if (act === 'update') { ['title', 'community', 'description', 'source'].forEach(f => { if (body[f] !== undefined) d[f] = clean(body[f], f === 'description' ? 1500 : 120); }); if (body.type) d.type = pick(body.type, HAZARDS, d.type); if (body.severity) d.severity = pick(Number(body.severity), SEV, d.severity); if (body.lat !== undefined) { d.lat = num(body.lat); d.lng = num(body.lng); } log('Details updated', ''); }
      else if (act === 'assess') { const f = body.affected || {}; d.affected = { households: n0(f.households), people: n0(f.people), deaths: n0(f.deaths), injured: n0(f.injured), missing: n0(f.missing), displaced: n0(f.displaced) }; d.needs = (Array.isArray(body.needs) ? body.needs : []).slice(0, 20).map(x => clean(x, 80)).filter(Boolean); d.assessedAt = now; d.assessedBy = who; log('Damage and needs assessment', 'people ' + d.affected.people + ', households ' + d.affected.households + ', deaths ' + d.affected.deaths); }
      else if (act === 'note') { const t = clean(body.text, 600); if (!t) { json(res, 400, { error: 'Write a note' }); return true; } log('Note', t); }
      else if (act === 'request') {
        const to = pick(body.to, ['Police', 'Fire Service', 'Ambulance Service', 'Health', 'Military', 'Other'], 'Other'), what = clean(body.what, 300); if (what.length < 3) { json(res, 400, { error: 'Say what support is needed' }); return true; }
        const rq = { id: rid(), at: now, by: who, to, what, state: 'requested' }, kind = INBOX_KIND[to];
        if (kind) { const IB = objOf(INBOX); IB[rq.id] = { id: rq.id, kind, disasterId: d.id, title: d.title, what, region: d.region, district: d.district, community: d.community || '', lat: d.lat, lng: d.lng, severity: d.severity, hazard: d.type, from: who, fromOffice: areaTxt(a), at: now, state: 'requested', history: [] }; kvSet(INBOX, IB); rq.delivered = true; }
        d.requests = (d.requests || []).concat([rq]).slice(-50); log('Support requested from ' + to + (kind ? ' (delivered to their HQ inbox)' : ' (no GEAMS inbox for this agency; contact them directly)'), what); }
      else if (act === 'request_state') { const r = (d.requests || []).find(x => x.id === body.rid); if (!r) { json(res, 404, { error: 'No such request' }); return true; } if (r.delivered && INBOX_KIND[r.to]) { json(res, 409, { error: 'This request went to the ' + r.to + ' HQ inbox. Its state is set by that HQ, not here.' }); return true; } r.state = pick(body.state, ['requested', 'agreed', 'on the way', 'delivered', 'declined'], r.state); log('Request to ' + r.to + ': ' + r.state, ''); }
      else { json(res, 400, { error: 'Unknown action' }); return true; }
      kvSet(KEYS.dis, all); staffLog(ses, 'nadmo.incident_' + act, d.id, d.title); json(res, 200, { ok: true, disaster: d }); return true;
    }

    /* ───── relief stock ───── */
    if (route === 'relief') {
      const R = Object.assign({ items: {}, moves: [] }, kvGet(KEYS.rel, null) || {});
      const mine = (x) => a.level === 'national' || x.region === a.region;
      if (!W) { json(res, 200, { items: Object.values(R.items).filter(mine), moves: R.moves.filter(m => mine(m)).slice(-300).reverse() }); return true; }
      const act = String(body.action || ''), now = Date.now();
      if (act === 'item') {
        const region = pick(body.region, REGIONS, null); if (!region || !canWriteArea(a, region, a.level === 'district' ? a.district : '')) { json(res, 403, { error: 'Choose a store in your own area' }); return true; }
        const name = clean(body.name, 80); if (name.length < 2) { json(res, 400, { error: 'Name the relief item' }); return true; }
        const id = 'R-' + rid(); R.items[id] = { id, name, unit: pick(body.unit, ITEM_UNITS, 'pieces'), region, store: clean(body.store, 80), qty: 0, reorderAt: n0(body.reorderAt), created: now };
        kvSet(KEYS.rel, R); staffLog(ses, 'nadmo.relief_item', id, name); json(res, 200, { ok: true }); return true;
      }
      if (act === 'move') {
        const it = R.items[String(body.item || '')]; if (!it || !mine(it)) { json(res, 404, { error: 'No such item in your area' }); return true; }
        const kind = pick(body.kind, ['receive', 'issue', 'adjust'], null), amt = n0(body.qty, 1e7); if (!kind || amt < 1) { json(res, 400, { error: 'Enter a whole quantity of at least 1' }); return true; }
        if (kind === 'adjust') { if (!CMD) return denyCmd('correct a stock count'); if (await gate(res, route, body, a, ses, approved, 'Stock correction: ' + it.name + ' ' + (body.sign === '-' ? '-' : '+') + amt + ' ' + it.unit + ' (' + it.region + ')')) return true; }
        let delta = kind === 'receive' ? amt : kind === 'issue' ? -amt : (body.sign === '-' ? -amt : amt);
        if (it.qty + delta < 0) { json(res, 400, { error: 'Only ' + it.qty + ' ' + it.unit + ' in stock' }); return true; }
        it.qty += delta; R.moves = (R.moves || []).concat([{ id: rid(), at: now, item: it.id, name: it.name, unit: it.unit, region: it.region, delta, kind, to: clean(body.to, 80), disaster: clean(body.disaster, 20), by: who, note: clean(body.note, 200) }]).slice(-5000);
        kvSet(KEYS.rel, R); staffLog(ses, 'nadmo.relief_' + kind, it.id, it.name + ' ' + delta); json(res, 200, { ok: true, qty: it.qty }); return true;
      }
      json(res, 400, { error: 'Unknown action' }); return true;
    }

    /* ───── volunteer groups and preparedness committees (same shape of handling) ───── */
    const reg2 = { volunteers: [KEYS.vol, 'volunteer group'], committees: [KEYS.com, 'committee'] }[route];
    if (reg2) {
      const [key, label] = reg2, all = objOf(key), isVol = route === 'volunteers';
      if (!W) { json(res, 200, { items: Object.values(all).filter(r => inScope(a, r)).sort((x, y) => String(x.region + x.district).localeCompare(y.region + y.district)) }); return true; }
      const act = String(body.action || 'save');
      if (act === 'delete') { const r = all[String(body.id || '')]; if (!r || !inScope(a, r)) { json(res, 404, { error: 'Not found in your area' }); return true; } if (!CMD) return denyCmd('delete a record'); if (await gate(res, route, body, a, ses, approved, 'Delete ' + label + ': ' + (r.name || r.community || r.id) + ' (' + r.district + ', ' + r.region + ')')) return true; delete all[r.id]; kvSet(key, all); staffLog(ses, 'nadmo.' + route + '_deleted', r.id, r.name || r.community); json(res, 200, { ok: true }); return true; }
      const region = pick(body.region, REGIONS, null), district = clean(body.district, 60); if (!region || !district) { json(res, 400, { error: 'Choose region and enter district' }); return true; }
      if (!canWriteArea(a, region, district)) { json(res, 403, { error: 'Only in your own area' }); return true; }
      const id = body.id && all[body.id] ? body.id : (isVol ? 'V-' : 'C-') + rid();
      if (body.id && all[body.id] && !inScope(a, all[body.id])) { json(res, 403, { error: 'Not in your area' }); return true; }
      const base = { id, region, district, community: clean(body.community, 80), contact: clean(body.contact, 80), note: clean(body.note, 400), updated: Date.now(), updatedBy: who };
      all[id] = isVol ? Object.assign(base, { name: clean(body.name, 80) || 'Disaster Volunteer Group', members: n0(body.members, 100000), trained: n0(body.trained, 100000), skills: clean(body.skills, 200), equipment: clean(body.equipment, 200), lastTraining: clean(body.lastTraining, 10) })
        : Object.assign(base, { level: pick(body.level, ['community', 'district', 'regional'], 'district'), members: n0(body.members, 1000), lastMeeting: clean(body.lastMeeting, 10), planReviewed: clean(body.planReviewed, 10), riskMap: !!body.riskMap, evacRoutes: !!body.evacRoutes, shelters: n0(body.shelters, 10000) });
      if (Object.keys(all).length > 20000) { json(res, 400, { error: 'Limit reached' }); return true; }
      kvSet(key, all); staffLog(ses, 'nadmo.' + route + '_saved', id, base.community || base.district); json(res, 200, { ok: true, id }); return true;
    }

    /* ───── early-warning alerts ───── */
    if (route === 'alerts') {
      let list = kvGet(KEYS.al, []) || []; list = Array.isArray(list) ? list : [];
      if (!W) { json(res, 200, { alerts: list.filter(x => a.level === 'national' || !x.regions.length || x.regions.includes(a.region)).slice(-100).reverse() }); return true; }
      if (a.level === 'district') { json(res, 403, { error: 'District offices can request an alert from the regional office; they cannot issue one' }); return true; }
      if (!CMD) return denyCmd('issue or withdraw a public alert');
      if (body.action === 'expire') { const x = list.find(v => v.id === body.id); if (!x) { json(res, 404, { error: 'No such alert' }); return true; } if (x.level === 'warning' && await gate(res, route, body, a, ses, approved, 'Withdraw WARNING alert: ' + x.title)) return true; if (a.level === 'regional' && (x.lvl !== 'regional' || x.regions.some(r => r !== a.region))) { json(res, 403, { error: 'Only the national office can withdraw that alert' }); return true; } x.expired = Date.now(); kvSet(KEYS.al, list); staffLog(ses, 'nadmo.alert_withdrawn', x.id, x.title); json(res, 200, { ok: true }); return true; }
      let regions = (Array.isArray(body.regions) ? body.regions : []).filter(r => REGIONS.includes(r)); if (a.level === 'regional') regions = [a.region];
      const title = clean(body.title, 120), text = clean(body.text, 1200); if (title.length < 3 || text.length < 5) { json(res, 400, { error: 'Write a title and the message' }); return true; }
      if (body.level === 'warning' && await gate(res, route, body, a, ses, approved, 'Issue WARNING alert: ' + title + ' (' + (regions.length ? regions.join(', ') : 'all regions') + ')')) return true;
      const al = { id: 'A-' + rid(), at: Date.now(), level: pick(body.level, ALERT_LEVELS, 'advisory'), hazard: pick(body.hazard, HAZARDS, 'other'), title, text, regions, lvl: a.level, validHours: Math.min(n0(body.validHours, 720) || 24, 720), by: who, source: clean(body.source, 120) };
      list = list.concat([al]).slice(-500); kvSet(KEYS.al, list); staffLog(ses, 'nadmo.alert_issued', al.id, al.level + ' ' + title); json(res, 200, { ok: true, alert: al }); return true;
    }

    /* ───── office chat ───── */
    if (route === 'chat') {
      const C = objOf(KEYS.chat);
      if (!W) { const ch = q.get('ch') || 'all', since = Number(q.get('since') || 0); if (!canChat(a, ch)) { json(res, 403, { error: 'Not your channel' }); return true; } const cut = Date.now() - settings().chatDays * 86400000; json(res, 200, { ch, items: (C[ch] || []).filter(m => m.at > since && m.at >= cut).slice(-150), channels: channelsFor(a), chatDays: settings().chatDays }); return true; }
      const ch = String(body.ch || ''), text = clean(body.text, 1000); if (!canChat(a, ch)) { json(res, 403, { error: 'Not your channel' }); return true; } if (!text) { json(res, 400, { error: 'Write a message' }); return true; }
      C[ch] = (C[ch] || []).concat([{ id: rid(), at: Date.now(), by: ses.user, name: who, level: a.level, text }]).slice(-500); kvSet(KEYS.chat, C); purgeChat(); json(res, 200, { ok: true }); return true;
    }

    /* ───── plans and documents register ───── */
    if (route === 'plans') {
      const all = objOf(KEYS.plan);
      if (!W) { json(res, 200, { items: Object.values(all).filter(r => !r.region || inScope(a, { region: r.region, district: r.district || a.district })).sort((x, y) => (y.updated || 0) - (x.updated || 0)) }); return true; }
      if (body.action === 'delete') { const r = all[body.id]; if (!r) { json(res, 404, { error: 'Not found' }); return true; } if (!CMD) return denyCmd('remove a plan or document'); if (a.level !== 'national' && r.createdBy !== ses.user && !inScope(a, { region: r.region, district: r.district || a.district })) { json(res, 403, { error: 'Not in your area' }); return true; } if (await gate(res, route, body, a, ses, approved, 'Remove plan or document: ' + r.title)) return true; delete all[r.id]; kvSet(KEYS.plan, all); json(res, 200, { ok: true }); return true; }
      const title = clean(body.title, 120); if (title.length < 3) { json(res, 400, { error: 'Give the plan a title' }); return true; }
      const region = a.level === 'national' ? (pick(body.region, REGIONS, '')) : a.region, id = 'P-' + rid();
      all[id] = { id, title, kind: pick(body.kind, ['disaster management plan', 'contingency plan', 'SOP', 'risk assessment', 'report', 'agreement', 'other'], 'other'), region, district: a.level === 'district' ? a.district : clean(body.district, 60), version: clean(body.version, 20), reviewed: clean(body.reviewed, 10), location: clean(body.location, 200), note: clean(body.note, 400), updated: Date.now(), createdBy: ses.user, by: who };
      kvSet(KEYS.plan, all); staffLog(ses, 'nadmo.plan_added', id, title); json(res, 200, { ok: true }); return true;
    }

    /* ───── situation report: totals worked out from the stored records only ───── */
    if (route === 'sitrep') {
      const days = Math.min(Math.max(n0(q.get('days')) || 30, 1), 3650), since = Date.now() - days * 86400000;
      const dl = Object.values(objOf(KEYS.dis)).filter(r => inScope(a, r) && r.reportedAt >= since);
      const T = { incidents: dl.length, open: dl.filter(r => r.status !== 'closed').length, households: 0, people: 0, deaths: 0, injured: 0, missing: 0, displaced: 0 }, byType = {}, byRegion = {}, bySev = {};
      dl.forEach(r => { for (const k of ['households', 'people', 'deaths', 'injured', 'missing', 'displaced']) T[k] += (r.affected || {})[k] || 0; byType[r.type] = (byType[r.type] || 0) + 1; byRegion[r.region] = (byRegion[r.region] || 0) + 1; bySev[r.severity] = (bySev[r.severity] || 0) + 1; });
      const R = Object.assign({ items: {}, moves: [] }, kvGet(KEYS.rel, null) || {}), issued = {};
      R.moves.filter(m => m.at >= since && m.kind === 'issue' && (a.level === 'national' || m.region === a.region)).forEach(m => { issued[m.name + ' (' + m.unit + ')'] = (issued[m.name + ' (' + m.unit + ')'] || 0) - m.delta; });
      json(res, 200, { days, since, area: a.level === 'national' ? 'Ghana' : a.level === 'regional' ? a.region + ' region' : a.district + ', ' + a.region, totals: T, byType, byRegion, bySeverity: bySev, reliefIssued: issued, generatedAt: Date.now(), generatedBy: who, incidents: dl.sort((x, y) => y.reportedAt - x.reportedAt).slice(0, 200).map(r => ({ id: r.id, type: r.type, title: r.title, region: r.region, district: r.district, status: r.status, severity: r.severity, at: r.reportedAt, affected: r.affected })) }); return true;
    }
    /* ───── two-person approvals ───── */
    if (route === 'approvals') {
      if (!CMD) return denyCmd('see or decide approvals');
      const all = kvGet('nadmo:approvals', []) || [], now = Date.now();
      all.forEach(x => { if (x.state === 'pending' && x.expiresAt <= now) x.state = 'expired'; });
      const canDecide = (x) => x.state === 'pending' && x.by !== ses.user && (a.level === 'national' ? true : (x.area.level !== 'national' && inScope(a, x.area)));
      if (!W) { json(res, 200, { twoPerson: TWO_PERSON, items: all.filter(x => x.by === ses.user || (x.area.level === 'national' ? a.level === 'national' : inScope(a, x.area)) || a.level === 'national').slice(-200).reverse().map(x => ({ id: x.id, at: x.at, expiresAt: x.expiresAt, by: x.by, byName: x.byName, summary: x.summary, state: x.state, area: areaTxt(x.area), mine: x.by === ses.user, canDecide: canDecide(x), decidedBy: x.decidedBy || '', decidedAt: x.decidedAt || 0, result: x.result || '' })) }); return true; }
      const x = all.find(v => v.id === String(body.id || '')); if (!x) { json(res, 404, { error: 'No such request' }); return true; }
      if (x.state !== 'pending') { json(res, 409, { error: 'This request is already ' + x.state }); return true; }
      const act = String(body.action || '');
      if (act === 'cancel') { if (x.by !== ses.user) { json(res, 403, { error: 'Only the person who asked can cancel it' }); return true; } x.state = 'cancelled'; x.decidedBy = ses.user; x.decidedAt = now; kvSet('nadmo:approvals', all); staffLog(ses, 'nadmo.approval_cancelled', x.id, x.summary); json(res, 200, { ok: true }); return true; }
      if (x.by === ses.user) { json(res, 403, { error: 'You cannot approve your own request; a second commander must decide it' }); return true; }
      if (!canDecide(x)) { json(res, 403, { error: 'This request is outside your office' }); return true; }
      if (act === 'reject') { x.state = 'rejected'; x.decidedBy = ses.user; x.decidedAt = now; x.result = clean(body.note, 200); kvSet('nadmo:approvals', all); staffLog(ses, 'nadmo.approval_rejected', x.id, x.summary); json(res, 200, { ok: true }); return true; }
      if (act !== 'approve') { json(res, 400, { error: 'Approve, reject or cancel' }); return true; }
      const pa = acctOf({ user: x.by }); if (!pa || pa.role !== 'commander') { x.state = 'failed'; x.result = 'The person who asked is no longer a commander'; kvSet('nadmo:approvals', all); json(res, 409, { error: x.result }); return true; }
      const cap = {}; await dispatch({ cap }, x.route, true, JSON.parse(JSON.stringify(x.body)), new URLSearchParams(), pa, { role: 'nadmo_hq', user: x.by, approvedBy: ses.user }, true);
      x.decidedBy = ses.user; x.decidedAt = now;
      if (cap.code === 200) { x.state = 'approved'; x.result = 'Done'; } else { x.state = 'failed'; x.result = (cap.obj && cap.obj.error) || 'Could not be carried out'; }
      kvSet('nadmo:approvals', all); staffLog(ses, 'nadmo.approval_' + x.state, x.id, x.summary + (x.state === 'failed' ? ' — ' + x.result : ''));
      json(res, x.state === 'approved' ? 200 : 409, x.state === 'approved' ? { ok: true } : { error: x.result }); return true;
    }

    /* ───── delegation: a commander makes accounts for the offices below theirs ───── */
    if (route === 'accounts') {
      if (!CMD || a.level === 'district') return denyCmd('manage accounts (national and regional commanders only)');
      const map = Object.assign({}, kvGet(AGENCY_KEY, {}) || {});
      const below = (t) => t.kind === 'nadmo' && ((a.level === 'national' && t.level !== 'national') || (a.level === 'regional' && t.level === 'district' && t.region === a.region));
      if (!W) { json(res, 200, { accounts: Object.values(map).filter(below).map(t => ({ username: t.username, name: t.name, role: ROLES.includes(t.role) ? t.role : 'commander', level: t.level, region: t.region || '', district: t.district || '', disabled: !!t.disabled, mustChange: !!t.mustChange, lastLogin: t.lastLogin || null, createdBy: t.createdBy || '' })).sort((x, y) => (x.region + x.district + x.username).localeCompare(y.region + y.district + y.username)) }); return true; }
      const act = String(body.action || 'create'), un = String(body.username || '').trim().toLowerCase(), id = 'nadmo:' + un;
      if (!/^[a-z0-9._-]{3,32}$/.test(un)) { json(res, 400, { error: 'Username: 3-32 letters, digits, dot, dash or underscore' }); return true; }
      if (act === 'create') {
        if (map[id]) { json(res, 409, { error: 'That username is taken' }); return true; }
        const name = clean(body.name, 80), role = pick(body.role, ROLES, null), lvl = String(body.level || ''); let region = String(body.region || ''), dst = clean(body.district, 60);
        if (name.length < 2) { json(res, 400, { error: 'Enter the person\'s full name' }); return true; } if (!role) { json(res, 400, { error: 'Choose a role: viewer, officer or commander' }); return true; }
        if (!['regional', 'district'].includes(lvl)) { json(res, 400, { error: 'Choose regional or district level' }); return true; }
        if (a.level === 'regional') { if (lvl !== 'district') { json(res, 403, { error: 'A regional commander can only create district accounts' }); return true; } region = a.region; }
        if (!REGIONS.includes(region)) { json(res, 400, { error: 'Choose the region' }); return true; }
        if (lvl === 'district' && dst.length < 2) { json(res, 400, { error: 'Enter the district' }); return true; }
        if (Object.values(map).filter(t => t.kind === 'nadmo').length >= 600) { json(res, 400, { error: 'Too many NADMO accounts' }); return true; }
        const pw = newPassphrase(), salt = crypto.randomBytes(16).toString('hex');
        map[id] = { kind: 'nadmo', username: un, name, role, salt, hash: pwHash(pw, salt), mustChange: true, created: Date.now(), changed: Date.now(), createdBy: ses.user, level: lvl, region, district: lvl === 'district' ? dst : '' };
        kvSet(AGENCY_KEY, map); staffLog(ses, 'nadmo.account_created', id, name + ' · ' + role + ' · ' + lvl + ' ' + region + ' ' + (lvl === 'district' ? dst : ''));
        json(res, 200, { ok: true, username: un, name, password: pw, note: 'Shown once. They must choose their own password at first sign-in.' }); return true;
      }
      const t = map[id]; if (!t || !below(t)) { json(res, 404, { error: 'No such account under your office' }); return true; }
      if (act === 'reset') { const pw = newPassphrase(), salt = crypto.randomBytes(16).toString('hex'); map[id] = Object.assign({}, t, { salt, hash: pwHash(pw, salt), mustChange: true, changed: Date.now() + 1 }); kvSet(AGENCY_KEY, map); staffLog(ses, 'nadmo.account_reset', id, t.name); json(res, 200, { ok: true, password: pw, note: 'Shown once.' }); return true; }
      if (act === 'disable' || act === 'enable') { map[id] = Object.assign({}, t, { disabled: act === 'disable', changed: Date.now() + 1 }); kvSet(AGENCY_KEY, map); staffLog(ses, 'nadmo.account_' + act + 'd', id, t.name); json(res, 200, { ok: true }); return true; }
      if (act === 'mfa_reset') { const M = Object.assign({}, kvGet('registry:mfa', {}) || {}); if (!M['agency:' + id]) { json(res, 404, { error: 'That account has no authenticator set up' }); return true; } delete M['agency:' + id]; kvSet('registry:mfa', M); staffLog(ses, 'nadmo.account_mfa_reset', id, t.name); json(res, 200, { ok: true }); return true; }
      if (act === 'role') { const role = pick(body.role, ROLES, null); if (!role) { json(res, 400, { error: 'Choose a role' }); return true; } map[id] = Object.assign({}, t, { role, changed: Date.now() + 1 }); kvSet(AGENCY_KEY, map); staffLog(ses, 'nadmo.account_role', id, t.name + ' → ' + role); json(res, 200, { ok: true }); return true; }
      json(res, 400, { error: 'Unknown action' }); return true;
    }

    /* ───── audit trail: commanders see actions by people in their own office and below ───── */
    if (route === 'audit') {
      if (!CMD) return denyCmd('read the audit trail');
      const lim = Math.min(n0(q.get('limit')) || 300, 1000), act = low(q.get('action')), who2 = low(q.get('user'));
      const list = (kvGet(KEYS.aud, []) || []).filter(e => (a.level === 'national' || inScope(a, e)) && (!act || String(e.action).toLowerCase().includes(act)) && (!who2 || String(e.user).toLowerCase() === who2));
      json(res, 200, { total: list.length, items: list.slice(-lim).reverse(), note: 'Sign-ins, incident records, relief stock, alerts, deletions, approvals and account changes. Chat messages are not logged here.' }); return true;
    }

    /* ───── settings (chat retention) ───── */
    if (route === 'settings') {
      if (!W) { json(res, 200, Object.assign({ canEdit: CMD && a.level === 'national', min: 7, max: 730 }, settings())); return true; }
      if (!CMD || a.level !== 'national') return denyCmd('change settings (national commanders only)');
      const d = Math.round(Number(body.chatDays)); if (!(d >= 7 && d <= 730)) { json(res, 400, { error: 'Keep chat for between 7 and 730 days' }); return true; }
      kvSet(KEYS.set, Object.assign({}, kvGet(KEYS.set, {}) || {}, { chatDays: d })); const n = purgeChat(); staffLog(ses, 'nadmo.chat_retention', '', d + ' days; ' + n + ' old messages removed'); json(res, 200, { ok: true, chatDays: d, removed: n }); return true;
    }

    json(res, 404, { error: 'Unknown NADMO call' }); return true;
  }
  
  /* the agency HQ inbox: requests NADMO sent to Police, Fire or Ambulance. scope = the HQ account's own office (level/region/district) */
  const inbox = {
    list(kind, scope) { return Object.values(objOf(INBOX)).filter(x => x.kind === kind && (!scope || scope.level === 'national' || inScope(scope, x))).sort((x, y) => y.at - x.at).slice(0, 300); },
    respond(kind, id, state, note, byName, scope) {
      const IB = objOf(INBOX), it = IB[id]; if (!it || it.kind !== kind || (scope && scope.level !== 'national' && !inScope(scope, it))) return { code: 404, error: 'No such request for your office' };
      if (!['agreed', 'on the way', 'delivered', 'declined'].includes(state)) return { code: 400, error: 'Choose agreed, on the way, delivered or declined' };
      if (['delivered', 'declined'].includes(it.state)) return { code: 409, error: 'This request is already ' + it.state };
      const now = Date.now(); it.state = state; it.history = (it.history || []).concat([{ at: now, by: byName, state, note: clean(note, 200) }]).slice(-30); kvSet(INBOX, IB);
      const D = objOf(KEYS.dis), d = D[it.disasterId], r = d && (d.requests || []).find(x => x.id === id);
      if (r) { r.state = state; r.answeredBy = byName; d.log = (d.log || []).concat([{ at: now, by: byName, ev: 'Request to ' + r.to + ': ' + state, text: clean(note, 200) }]).slice(-300); kvSet(KEYS.dis, D); }
      return { code: 200, item: it };
    }
  };
  return { handle, REGIONS, inbox, signin: (user, detail) => staffLog({ role: 'nadmo_hq', user }, 'nadmo.signin', user, detail), audit: () => kvGet(KEYS.aud, []) || [], purgeChat, inScope };
};
