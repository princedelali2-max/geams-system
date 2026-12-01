/* Special assignments panel, shared by the HQ dashboard, the control-room dashboard and the invited-official page.
 * GeamsOps.mount(element, { role: 'hq' | 'lcr' | 'official', token: fn (official only), base: '' })
 * Shows real data only: positions, status, battery, help calls, chat, map marks, clips and live video from assigned officers.
 * Chat and map marks are near-real-time (the screen asks the server every 1.5 to 2 seconds); nothing here is simulated. */
(function () {
  'use strict';
  const STAT = { standby: ['Standing by', '#64748b'], en_route: ['On the way', '#3b82f6'], in_position: ['In position', '#22c55e'], engaged: ['Engaged', '#f59e0b'], need_support: ['Needs support', '#ef4444'], withdrawing: ['Withdrawing', '#a855f7'], done: ['Task done', '#475569'] };
  const EVT = { created: 'Assignment created', joined: 'joined', status: 'status', panic: '🆘 HELP CALL', panic_cancel: 'cancelled the help call', panic_ack: 'help call acknowledged', video_on: 'went live on camera', video_off: 'stopped live camera', resolved: '✔ Assignment RESOLVED', reopen_approved: 'approved reopening', reopened: '↺ Assignment REOPENED', member_added: 'officer added', member_removed: 'officer removed', invite_made: 'invite made', guest_joined: 'control room joined', guest_removed: 'control room removed', official_joined: 'official joined', official_removed: 'official removed' };
  let CSS = false;
  function css() {
    if (CSS) return; CSS = true; const s = document.createElement('style');
    s.textContent = `.ops{color:#e6edf7;font-size:13px}.ops h2{font-size:15px;margin:0}.ops h3{font-size:12px;margin:12px 0 6px;color:#8da2c0;text-transform:uppercase;letter-spacing:.05em}
.ops .oc{background:#111b2e;border:1px solid #22304d;border-radius:10px;padding:12px;margin:10px 0}.ops .on{color:#8da2c0;font-size:11.5px}
.ops button{font:inherit;color:#e6edf7;background:#0d1628;border:1px solid #2a3a5c;border-radius:8px;padding:6px 10px;cursor:pointer}.ops button.p{background:#2563eb;border-color:#2563eb;color:#fff}.ops button.d{border-color:#7f1d1d;color:#fca5a5}.ops button.t{border-color:#f59e0b;color:#fbbf24}.ops button.act{background:#b45309;border-color:#f59e0b;color:#fff}
.ops input,.ops select,.ops textarea{font:inherit;color:#e6edf7;background:#0d1628;border:1px solid #2a3a5c;border-radius:8px;padding:7px;width:100%;box-sizing:border-box}.ops input[type=checkbox]{width:auto}
.ops .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ops table{width:100%;border-collapse:collapse}.ops th{text-align:left;color:#8da2c0;font-weight:600;padding:5px 6px;border-bottom:1px solid #22304d;font-size:11.5px}.ops td{padding:6px;border-bottom:1px solid #1a2744;vertical-align:top}
.ops .pill{display:inline-block;border-radius:99px;padding:1px 9px;font-size:11px;border:1px solid #2a3a5c}
.ops .alerts .al{background:#7f1d1d;border:2px solid #ef4444;border-radius:10px;padding:12px;margin:10px 0;animation:opsflash 1s infinite alternate}@keyframes opsflash{from{background:#7f1d1d}to{background:#b91c1c}}
.ops .grid{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:12px}@media(max-width:900px){.ops .grid{grid-template-columns:1fr}}
.ops .map{height:400px;border-radius:10px;border:1px solid #22304d;background:#0d1628}
.ops .asg{cursor:pointer}.ops .asg.on2{border-color:#2563eb}
.ops .clips{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}.ops .clips img,.ops .clips .vid{width:100%;height:80px;object-fit:cover;border-radius:6px;background:#0d1628;display:flex;align-items:center;justify-content:center;border:1px solid #22304d;cursor:pointer}
.ops video{width:100%;max-height:340px;background:#000;border-radius:8px}
.ops .codes td{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:15px;letter-spacing:.08em}
.ops .chat{height:260px;overflow:auto;background:#0d1628;border:1px solid #22304d;border-radius:8px;padding:8px}.ops .chat .m{margin:0 0 7px}.ops .chat .m b{color:#93c5fd}.ops .chat .m.me b{color:#86efac}.ops .chat .sys{color:#8da2c0;font-size:11.5px;margin:0 0 7px;font-style:italic}
.ops .tools{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}.ops .tools input[type=text]{flex:1 1 140px;width:auto}.ops .tools input[type=color]{width:34px;height:30px;padding:0;border:none;background:none}
.ops-pin{width:20px;height:20px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px rgba(0,0,0,.5)}.ops-pin.pn{animation:opspulse 1s infinite}@keyframes opspulse{0%{box-shadow:0 0 0 0 rgba(239,68,68,.9)}100%{box-shadow:0 0 0 18px rgba(239,68,68,0)}}
.ops-ann{width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:18px solid #f59e0b;filter:drop-shadow(0 1px 1px #000)}
.ops-pin.st{opacity:.55;border-style:dashed}.ops .tab{border-radius:99px;padding:6px 14px}.ops .past{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between}.ops video.dim{opacity:.35}
.ops .banner{border:1px solid #f59e0b;background:#422006;border-radius:10px;padding:10px;margin:10px 0}
.ops .rtl{width:100%}.ops .rt{background:#0d1628;border:1px solid #22304d;border-radius:8px;padding:8px;max-height:200px;overflow:auto;margin-top:8px}
@media print{.ops button,.ops .map{display:none!important}}`;
    document.head.appendChild(s);
  }
  const el = (t, a, kids) => { const e = document.createElement(t); if (a) for (const k in a) { if (k === 'text') e.textContent = a[k]; else if (k === 'class') e.className = a[k]; else if (k.startsWith('on')) e[k] = a[k]; else e.setAttribute(k, a[k]); } (kids || []).forEach(c => c && e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c)); return e; };
  const ago = (t) => { if (!t) return 'never'; const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + ' s ago' : s < 3600 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago'; };
  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const blobCache = new Map();
  let audio = null; function beep() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') return; const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + .25); } catch (e) {} }

  function mount(root, opt) {
    css(); opt = opt || {}; root.classList.add('ops'); if (root._opsInst) { try { root._opsInst.destroy(); } catch (e) {} }
    const base = () => opt.base != null ? opt.base : ((typeof GeamsSync !== 'undefined' && GeamsSync.base) || '');
    const tok = () => opt.token ? opt.token() : ((typeof GeamsSync !== 'undefined' && GeamsSync.token) || '');
    async function api(m, p, b) {
      const r = await fetch(base() + p, { method: m, cache: 'no-store', headers: Object.assign({ Authorization: 'Bearer ' + tok() }, b !== undefined ? { 'Content-Type': 'application/json' } : {}), body: b !== undefined ? JSON.stringify(b) : undefined });
      let j = null; try { j = await r.json(); } catch (e) {} if (!r.ok) throw new Error((j && j.error) || ('Error ' + r.status)); return j;
    }
    async function clipUrl(id, aid) { if (blobCache.has(id)) return blobCache.get(id); const r = await fetch(base() + '/api/ops/clip/' + encodeURIComponent(id) + '?aid=' + encodeURIComponent(aid), { headers: { Authorization: 'Bearer ' + tok() } }); if (!r.ok) throw new Error('Clip not available'); const u = URL.createObjectURL(await r.blob()); blobCache.set(id, u); return u; }
    const S = { list: [], sel: null, canCreate: false, role: opt.role || 'hq', map: null, layer: null, annLayer: null, tmpLayer: null, fit: true, err: '', newCodes: null, form: false, watch: null, beepAt: 0, seenPanic: {}, stations: null, clipShown: null,
      tool: null, follow: true, view: null, q: '', tpts: [], chatSeq: 0, chatFor: null, chatMsgs: [], invite: null, replay: null, mapBox: null, mapFor: null, chatBox: null, sig: '' };
    const alertsBox = el('div', { class: 'alerts' }), head = el('div'), body = el('div');
    root.innerHTML = ''; root.append(head, alertsBox, body);
    const cur = () => S.list.find(x => x.id === S.sel);

    async function load() {
      if (document.hidden || !root.isConnected || !root.getClientRects().length) return;
      try { const r = await api('GET', '/api/ops/list?full=' + encodeURIComponent(S.sel || '')); S.list = r.assignments || []; S.canCreate = !!r.canCreate; S.role = r.role || S.role; S.err = ''; } catch (e) { S.err = e.message; }
      const cs = S.list.find(a => a.id === S.sel);     // Active and Past tabs: the screen follows the assignment you are on (resolving moves it to Past, reopening moves it back)
      if (cs) S.view = cs.status === 'active' ? 'active' : 'past';
      else { if (!S.view) S.view = S.list.some(a => a.status === 'active') || !S.list.length ? 'active' : 'past'; S.sel = S.view === 'active' ? ((S.list.find(a => a.status === 'active') || {}).id || null) : null; }
      const sig = JSON.stringify([S.list, S.err, S.canCreate, S.view, S.sel]); if (sig === S.sig) { drawHead(); return; }
      if (S.qEl && document.activeElement === S.qEl) { drawHead(); return; }    // do not rebuild the screen while someone is typing in the search box
      S.sig = sig;   // nothing new: leave the screen alone
      draw();
    }
    function panics() { const out = []; S.list.filter(a => a.status === 'active').forEach(a => a.members.forEach(m => { if (m.panicAt && !m.panicAck) out.push({ a, m }); })); return out; }
    function drawAlerts() {
      alertsBox.innerHTML = ''; const ps = panics();
      ps.forEach(({ a, m }) => {
        alertsBox.appendChild(el('div', { class: 'al', role: 'alert' }, [el('div', { class: 'row' }, [el('b', { text: '🆘 HELP CALL: ' + m.name + ' (' + a.name + ')' }), el('span', { class: 'on', text: ago(m.panicAt) + (m.lat != null ? ' · ' + m.lat.toFixed(5) + ', ' + m.lng.toFixed(5) : ' · no position yet') })]),
          el('div', { class: 'row', style: 'margin-top:8px' }, [el('button', { class: 'p', text: 'Acknowledge', onclick: async () => { try { await api('POST', '/api/ops/ack', { aid: a.id, mid: m.id }); S.sig = ''; load(); } catch (e) { S.err = e.message; draw(); } } }), el('button', { text: 'Show on map', onclick: () => { S.sel = a.id; S.fit = true; S.focus = m.id; draw(); } })])]));
        if (!S.seenPanic[m.id + m.panicAt] || Date.now() - S.beepAt > 6000) { S.seenPanic[m.id + m.panicAt] = 1; S.beepAt = Date.now(); beep(); }
      });
    }
    function drawHead() {
      head.innerHTML = ''; const on = S.list.filter(a => a.status === 'active').length;
      head.appendChild(el('div', { class: 'row', style: 'justify-content:space-between' }, [el('div', null, [el('h2', { text: '🛡 Special assignments' }), el('div', { class: 'on', text: (on ? on + ' active. ' : 'No active assignments. ') + 'Visible only to HQ, the control room running it, and those invited with a one-time code.' })]),
        S.canCreate ? el('button', { class: 'p', text: '＋ New assignment', onclick: () => { S.form = !S.form; if (!S.form) S.formEl = null; S.newCodes = null; draw(); } }) : null]));
      if (S.role === 'lcr') { const inp = el('input', { placeholder: 'Invite code to join another assignment', maxlength: 12, style: 'max-width:300px;text-transform:uppercase', 'aria-label': 'Invite code' }); head.appendChild(el('div', { class: 'row', style: 'margin-top:8px' }, [inp, el('button', { text: 'Join with code', onclick: async () => { try { const r = await api('POST', '/api/ops/redeem', { code: inp.value }); S.sel = r.assignment.id; S.err = ''; S.sig = ''; await load(); } catch (e) { S.err = e.message; drawHead(); } } })])); }
      if (S.err) head.appendChild(el('div', { class: 'on', style: 'color:#fca5a5;margin-top:6px', text: S.err }));
    }
    async function stationsList() { if (S.stations) return S.stations; try { const r = await fetch(base() + '/api/kv/' + encodeURIComponent('registry:stations'), { headers: { Authorization: 'Bearer ' + tok() } }); const j = await r.json(); S.stations = Object.values((j && j.value) || {}).filter(x => x && x.id && !x.disabled).sort((a, b) => String(a.name).localeCompare(b.name)); } catch (e) { S.stations = []; } return S.stations; }
    function formCard() {
      if (S.formEl) return S.formEl;
      const c = S.formEl = el('div', { class: 'oc' }); c.appendChild(el('h3', { text: 'New special assignment', style: 'margin-top:0' }));
      const nm = el('input', { placeholder: 'Assignment name, e.g. VIP escort, Operation Harbour', maxlength: 80 }), st = el('select'), nt = el('textarea', { rows: 2, placeholder: 'Notes for the officers (optional)', maxlength: 300 }), ms = el('textarea', { rows: 4, placeholder: 'One officer per line: Name, role\nInsp. Kofi Mensah, Team lead\nSgt. Ama Boateng, Driver' });
      st.appendChild(el('option', { value: '', text: 'HQ only (no control room)' })); stationsList().then(l => l.forEach(x => st.appendChild(el('option', { value: x.id, text: x.name + (x.region ? ' · ' + x.region : '') }))));
      const err = el('div', { class: 'on', style: 'color:#fca5a5;min-height:1.2em' });
      c.append(el('label', { class: 'on', text: 'Name' }), nm, el('label', { class: 'on', text: 'The ONE control room that runs it with HQ (others can be invited later)' }), st, el('label', { class: 'on', text: 'Notes' }), nt, el('label', { class: 'on', text: 'Officers (1 to 12)' }), ms, err,
        el('div', { class: 'on', text: 'You become the initiator: only you can resolve it.' }),
        el('div', { class: 'row', style: 'margin-top:8px' }, [el('button', { class: 'p', text: 'Create and get codes', onclick: async () => {
          const members = ms.value.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf(','); return i < 0 ? { name: x, role: '' } : { name: x.slice(0, i).trim(), role: x.slice(i + 1).trim() }; });
          try { const r = await api('POST', '/api/ops/assignment', { action: 'create', name: nm.value, station: st.value || null, notes: nt.value, members }); S.newCodes = { name: r.assignment.name, codes: r.codes, note: r.note }; S.form = false; S.formEl = null; S.sel = r.assignment.id; S.fit = true; S.sig = ''; await load(); } catch (e) { err.textContent = e.message; } } }), el('button', { text: 'Cancel', onclick: () => { S.form = false; S.formEl = null; draw(); } })]));
      return c;
    }
    function codesCard() {
      const n = S.newCodes; if (!n) return null; const c = el('div', { class: 'oc', style: 'border-color:#22c55e' });
      c.append(el('h3', { text: 'Codes for ' + n.name, style: 'margin-top:0' }), el('div', { class: 'on', text: n.note + ' Officers open ' + location.origin + '/geams-special-ops.html' }));
      const t = el('table', { class: 'codes' }); n.codes.forEach(x => t.appendChild(el('tr', null, [el('td', { text: x.name }), el('td', { text: x.code })]))); c.appendChild(t);
      c.appendChild(el('div', { class: 'row', style: 'margin-top:8px' }, [el('button', { text: 'Print', onclick: () => window.print() }), el('button', { class: 'p', text: 'I have given out the codes', onclick: () => { S.newCodes = null; draw(); } })])); return c;
    }
    function inviteCard() {
      const n = S.invite; if (!n) return null; const c = el('div', { class: 'oc', style: 'border-color:#22c55e' });
      c.append(el('h3', { text: 'Invite code (' + (n.kind === 'station' ? 'control room' : 'commander / official') + ')', style: 'margin-top:0' }), el('div', { class: 'codes' }, [el('table', null, [el('tr', null, [el('td', { text: n.code })])])]),
        el('div', { class: 'on', text: n.note + (n.kind === 'station' ? ' The control room enters it on its own Special Ops screen.' : ' They open ' + location.origin + '/geams-special-ops-join.html and type it.') + (n.target ? ' Only usable by: ' + n.target + '.' : '') }),
        el('div', { class: 'row', style: 'margin-top:8px' }, [el('button', { class: 'p', text: 'Done', onclick: () => { S.invite = null; draw(); } })])); return c;
    }
    function reopenFrom(a) {
      if (!confirm('Approve reopening “' + a.name + '”?\n\nIt reopens when the initiator (' + a.initiator + ') and at least one other commander have both approved. Live sharing, chat and marking then resume.')) return;
      api('POST', '/api/ops/assignment', { action: 'reopen', id: a.id }).then(r => { S.err = r.reopened ? '' : (r.needs || r.note || 'Your approval is recorded.'); S.sel = a.id; S.sig = ''; return load(); }).catch(e => { S.err = e.message; drawHead(); });
    }
    function pick(a, replay) { S.sel = a.id; S.view = a.status === 'active' ? 'active' : 'past'; S.fit = true; S.chatFor = null; S.sig = ''; if (replay) { draw(); openReplay(a); } else { draw(); load(); } }
    function listCard() {
      const c = el('div'); if (!S.list.length) { c.appendChild(el('div', { class: 'oc on', text: S.canCreate ? 'No special assignments yet. Use “New assignment” to create one and get a code for each officer.' : S.role === 'lcr' ? 'No special assignments are linked to this control room. If HQ gave you an invite code, enter it above.' : 'No assignment to show.' })); return c; }
      if (S.list.length === 1 && S.role === 'official') return c;
      const act = S.list.filter(a => a.status === 'active'), past = S.list.filter(a => a.status !== 'active');
      const tb = (k, t) => el('button', { class: 'tab' + (S.view === k ? ' act' : ''), text: t, onclick: () => { S.view = k; S.sel = k === 'active' ? ((act[0] || {}).id || null) : null; S.fit = true; S.chatFor = null; S.sig = ''; draw(); load(); } });
      c.appendChild(el('div', { class: 'row', style: 'margin:8px 0' }, [tb('active', 'Active (' + act.length + ')'), tb('past', 'Past assignments (' + past.length + ')')].map(x => { x.style.flex = '0 0 auto'; return x; })));
      if (S.view === 'past') {
        if (!S.qEl) { S.qEl = el('input', { placeholder: 'Search past assignments by name or initiator', 'aria-label': 'Search past assignments' }); }
        const box = el('div'); c.append(S.qEl, box);
        const fillPast = () => { box.innerHTML = ''; const q = S.q.trim().toLowerCase(), rows = past.filter(a => !q || (a.name + ' ' + a.initiator + ' ' + (a.stationName || '')).toLowerCase().includes(q));
          if (!rows.length) { box.appendChild(el('div', { class: 'oc on', text: past.length ? 'Nothing matches that search.' : 'No past assignments yet. When an assignment is resolved it moves here, and everything on it is kept so it can be replayed or reopened.' })); return; }
          rows.forEach(a => { const ap = (a.reopen && a.reopen.approvals) || [], y = a.you || {}, mine = ap.some(x => x.name === y.name), part = y.part;
            box.appendChild(el('div', { class: 'oc past' + (a.id === S.sel ? ' on2' : '') }, [el('div', { style: 'min-width:0;flex:1 1 220px' }, [el('b', { text: a.name }), el('div', { class: 'on', text: '✔ Resolved ' + (a.endedAt ? new Date(a.endedAt).toLocaleString() : '') + ' by ' + (a.resolvedBy || '?') + ' · ' + (a.stationName || 'HQ only') + (a.members ? ' · ' + a.members.length + ' officers' : '') }), ap.length ? el('div', { class: 'on', text: 'Reopen approvals so far: ' + ap.map(x => x.name + (x.initiator ? ' (initiator)' : '')).join(', ') + '. Needs the initiator and one other commander.' }) : null]),
              el('div', { class: 'row', style: 'flex:0 0 auto' }, [el('button', { class: 'p', text: 'Open', onclick: () => pick(a) }), part === 'hq' || part === 'host' || part === 'guest' ? el('button', { text: '⏪ Replay', onclick: () => pick(a, true) }) : null, y.commander && !mine ? el('button', { class: 't', text: '↺ Reopen', title: 'Approve reopening this assignment', onclick: () => reopenFrom(a) }) : (mine ? el('span', { class: 'on', text: 'You approved' }) : null)])])); }); };
        S.qEl.oninput = () => { S.q = S.qEl.value; fillPast(); }; fillPast(); return c;
      }
      if (!act.length) { c.appendChild(el('div', { class: 'oc on', text: 'No active assignments. To bring an earlier one back, open the “Past assignments” tab and press Reopen.' })); return c; }
      const r = el('div', { class: 'row' }); act.forEach(a => { const n = a.members.filter(m => m.online).length; r.appendChild(el('div', { class: 'oc asg' + (a.id === S.sel ? ' on2' : ''), style: 'flex:1 1 200px;margin:4px 0', onclick: () => { S.sel = a.id; S.fit = true; S.chatFor = null; draw(); } }, [el('b', { text: a.name }), el('div', { class: 'on', text: n + ' of ' + a.members.length + ' officers online · ' + (a.stationName || 'HQ only') + (a.you && a.you.part === 'guest' ? ' · you were invited' : '') })])); }); c.appendChild(r); return c;
    }
    function memberRows(a) {
      const t = el('table'); t.appendChild(el('tr', null, ['Officer', 'Status', 'Seen', 'Position', 'Battery', ''].map(h => el('th', { text: h }))));
      a.members.forEach(m => { const [lab, col] = STAT[m.status] || STAT.standby; const acts = el('div', { class: 'row' });
        if (a.status === 'active') {
          if (m.lat != null) acts.appendChild(el('button', { text: '📍', title: 'Centre the map on this officer', onclick: () => { S.focus = m.id; S.fit = false; draw(); } }));
          if (m.video) acts.appendChild(el('button', { class: 'p', text: '📹 Watch live', onclick: () => startWatch(a, m) }));
          if (S.canCreate) { acts.appendChild(el('button', { text: 'New code', title: 'Make a new code for this officer; the old one stops working', onclick: async () => { try { const r = await api('POST', '/api/ops/assignment', { action: 'resetcode', id: a.id, mid: m.id }); S.newCodes = { name: a.name, codes: r.codes, note: 'This replaces the old code.' }; draw(); } catch (e) { S.err = e.message; drawHead(); } } }));
            acts.appendChild(el('button', { class: 'd', text: 'Remove', onclick: async () => { if (!confirm('Remove ' + m.name + ' from this assignment? Their code stops working at once.')) return; try { await api('POST', '/api/ops/assignment', { action: 'removemember', id: a.id, mid: m.id }); S.sig = ''; load(); } catch (e) { S.err = e.message; drawHead(); } } })); }
        }
        t.appendChild(el('tr', null, [el('td', null, [el('b', { text: m.name }), el('div', { class: 'on', text: m.role + (m.note ? (m.role ? ' · ' : '') + '“' + m.note + '”' : '') }), m.rec ? el('div', { class: 'on', text: '📹 camera recorded: ' + m.rec.segments + ' parts, ' + Math.floor(m.rec.seconds / 60) + ' min ' + (m.rec.seconds % 60) + ' s' }) : null, why(m, a) ? el('div', { style: 'color:#fcd34d;font-size:.78rem', text: why(m, a) }) : null, m.lerr && a.status === 'active' ? el('div', { style: 'color:#fcd34d;font-size:.78rem', text: '⚠ Phone says: ' + m.lerr }) : null]),
          el('td', null, [el('span', { class: 'pill', style: 'border-color:' + col + ';color:' + col, text: m.online ? lab : (m.joinedAt ? 'Offline' : 'Not joined') }), m.panicAt && !m.panicAck ? el('div', { style: 'color:#fca5a5', text: '🆘 help call' }) : (m.panicAt ? el('div', { class: 'on', text: '🆘 acknowledged' }) : null)]),
          el('td', { class: 'on', text: m.lastSeen ? ago(m.lastSeen) : '—' }), el('td', { class: 'on', text: m.lat != null ? m.lat.toFixed(5) + ', ' + m.lng.toFixed(5) + (m.acc != null ? ' (±' + Math.round(m.acc) + ' m)' : '') + (m.posAt ? ' · fix ' + ago(m.posAt) : '') : 'no position' }),
          el('td', { class: 'on', text: m.battery != null ? m.battery + '%' : '—' }), el('td', null, [acts])])); });
      return t;
    }
    /* the reason an officer is missing from the map, as the officer's own phone reports it (never guessed) */
    function why(m, a) {
      if (a.status !== 'active' || !m.joinedAt) return '';
      if (m.lat == null) return ({ denied: '⚠ No position: location permission was refused on the phone.', insecure: '⚠ No position: the phone opened the page without https, so the browser blocks GPS.', unsupported: '⚠ No position: this phone or browser has no GPS.' })[m.gps] || (m.online ? '⚠ No position yet: the phone is still waiting for a GPS fix.' : '⚠ No position: the phone is not reporting.');
      if (!m.online) return '⚠ Phone last reported ' + ago(m.lastSeen) + ' (screen off, page in the background, or no signal). Last known position shown.';
      return '';
    }
    /* ── map: officers, trails and shared marks ── */
    function drawMap(a) {
      if (!window.L) return el('div', { class: 'on', text: 'Map library not loaded. Positions are listed in the table.' });
      if (!S.mapBox || S.mapFor !== a.id) {     // one map per assignment, kept between refreshes so zoom and position are not lost
        if (S.map) { try { S.map.remove(); } catch (e) {} S.map = null; } S.mapBox = el('div', { class: 'map' }); S.mapFor = a.id; S.fit = true; S.layer = null; S.annLayer = null; S.tmpLayer = null;
        const box = S.mapBox; setTimeout(() => { if (S.mapBox !== box) return; const map = S.map = L.map(box, { scrollWheelZoom: true }); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map); S.layer = L.layerGroup().addTo(map); S.annLayer = L.layerGroup().addTo(map); S.tmpLayer = L.layerGroup().addTo(map); map.setView([7.9, -1.0], 6);
          map.on('click', onMapClick); ['pointerdown', 'wheel', 'touchstart'].forEach(ev => box.addEventListener(ev, () => { if (S.follow) { S.follow = false; const fb = root.querySelector('[data-follow]'); if (fb) { fb.classList.remove('act'); fb.textContent = '⌖ Follow all officers (off)'; } } }, { passive: true })); paint(cur() || a); }, 0);
      } else setTimeout(() => { if (S.map) { S.map.invalidateSize(); paint(cur() || a); } }, 0);
      return S.mapBox;
    }
    function paint(a) {
      if (!S.map || !S.layer || !a) return; const map = S.map; S.layer.clearLayers(); S.annLayer.clearLayers(); const pts = [];
      a.members.forEach(m => { if (m.lat == null) return; const [lab, col] = STAT[m.status] || STAT.standby, pn = m.panicAt && !m.panicAck, stale = a.status === 'active' && Date.now() - (m.posAt || m.lastSeen || 0) > 60000; pts.push([m.lat, m.lng]);
        if (m.trail && m.trail.length > 1) L.polyline(m.trail.map(x => [x.lat, x.lng]), { color: col, weight: 3, opacity: .7 }).addTo(S.layer);
        if (m.acc) L.circle([m.lat, m.lng], { radius: m.acc, color: col, weight: 1, fillOpacity: .08 }).addTo(S.layer);
        L.marker([m.lat, m.lng], { icon: L.divIcon({ className: '', html: '<div class="ops-pin' + (pn ? ' pn' : '') + (stale ? ' st' : '') + '" style="background:' + (pn ? '#ef4444' : col) + '"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), title: m.name }).addTo(S.layer).bindTooltip(m.name + ' · ' + lab + (stale ? ' · last fix ' + ago(m.posAt || m.lastSeen) : ''), { permanent: true, direction: 'top', offset: [0, -10] }); });
      drawAnns(a.anns || [], S.annLayer, a);
      const f = S.focus && a.members.find(m => m.id === S.focus && m.lat != null);
      if (f) { map.setView([f.lat, f.lng], 16); S.focus = null; S.fit = false; S.follow = false; } else if ((S.follow || S.fit) && !S.tool && pts.length) { map.fitBounds(pts, { maxZoom: 16, padding: [40, 40], animate: false }); S.fit = false; }
    }
    function drawAnns(anns, layer, a) {
      anns.forEach(n => {
        const info = (n.label ? n.label + ' · ' : '') + n.by + ' (' + n.byLabel + ') ' + clock(n.at); let item;
        const canDel = a && a.status === 'active' && (n.byId === (a.you || {}).id || (a.you || {}).part === 'hq' || (a.you || {}).part === 'host');
        if (n.kind === 'pin') item = L.marker([n.pts[0].lat, n.pts[0].lng], { icon: L.divIcon({ className: '', html: '<div class="ops-ann" style="border-top-color:' + n.color + '"></div>', iconSize: [16, 18], iconAnchor: [8, 18] }) });
        else if (n.kind === 'line') item = L.polyline(n.pts.map(q => [q.lat, q.lng]), { color: n.color, weight: 4, dashArray: '8 6' }); else item = L.polygon(n.pts.map(q => [q.lat, q.lng]), { color: n.color, weight: 2, fillOpacity: .18 });
        item.addTo(layer); if (n.label) item.bindTooltip(n.label, { permanent: n.kind === 'pin', direction: 'right', offset: [8, -8] });
        const box = el('div', null, [el('div', { text: info }), canDel ? el('button', { text: 'Remove this mark', style: 'margin-top:6px', onclick: async () => { try { await api('POST', '/api/ops/ann', { aid: a.id, op: 'del', id: n.id }); S.sig = ''; load(); } catch (e) { S.err = e.message; drawHead(); } } }) : null]); item.bindPopup(box);
      });
    }
    function toolbar(a) {
      const c = el('div', { class: 'tools' }); if (a.status !== 'active' || !window.L) return c;
      const label = el('input', { type: 'text', placeholder: 'Label for the next mark (e.g. Roadblock, Suspect seen)', maxlength: 80, 'aria-label': 'Mark label', value: S.tlabel || '' }), color = el('input', { type: 'color', value: S.tcolor || '#f59e0b', 'aria-label': 'Mark colour' });
      label.oninput = () => { S.tlabel = label.value; }; color.oninput = () => { S.tcolor = color.value; };
      const tb = (k, t, tip) => el('button', { class: S.tool === k ? 'act' : '', text: t, title: tip, onclick: () => { S.tool = S.tool === k ? null : k; S.tpts = []; if (S.tmpLayer) S.tmpLayer.clearLayers(); draw(); } });
      c.append(label, color, tb('pin', '📍 Pin', 'Click the map to drop a pin'), tb('line', '➖ Line', 'Click points, then Finish'), tb('area', '⬠ Area', 'Click the corners, then Finish'));
      if (S.tool === 'line' || S.tool === 'area') { c.appendChild(el('button', { class: 'p', 'data-fin': '1', text: 'Finish (' + S.tpts.length + ' pts)', onclick: () => finishMark() })); c.appendChild(el('button', { text: 'Cancel', onclick: () => { S.tool = null; S.tpts = []; if (S.tmpLayer) S.tmpLayer.clearLayers(); draw(); } })); }
      if (S.tool) c.appendChild(el('div', { class: 'on', style: 'flex-basis:100%', text: S.tool === 'pin' ? 'Click the map to place the pin. Everyone on this assignment sees it within seconds.' : 'Click the map to add points, then press Finish.' }));
      return c;
    }
    async function finishMark() { const a = cur(); if (!a || !S.tool) return; const body = { aid: a.id, op: 'add', kind: S.tool, pts: S.tpts, label: S.tlabel || '', color: S.tcolor || '#f59e0b' }; try { await api('POST', '/api/ops/ann', body); } catch (e) { S.err = e.message; drawHead(); return; } S.tpts = []; if (S.tmpLayer) S.tmpLayer.clearLayers(); if (S.tool !== 'pin') S.tool = null; S.sig = ''; load(); }
    function onMapClick(e) {
      if (!S.tool) return; S.tpts.push({ lat: e.latlng.lat, lng: e.latlng.lng });
      if (S.tool === 'pin') return finishMark();
      S.tmpLayer.clearLayers(); S.tpts.forEach(q => L.circleMarker([q.lat, q.lng], { radius: 4, color: S.tcolor || '#f59e0b' }).addTo(S.tmpLayer)); if (S.tpts.length > 1) L.polyline(S.tpts.map(q => [q.lat, q.lng]), { color: S.tcolor || '#f59e0b', dashArray: '4 4' }).addTo(S.tmpLayer);
      const b = root.querySelector('[data-fin]'); if (b) b.textContent = 'Finish (' + S.tpts.length + ' pts)';
    }
    /* ── chat (kept between refreshes; asks for new messages every 1.5 s) ── */
    function chatCard(a) {
      if (!S.chatBox || S.chatFor !== a.id) { S.chatFor = a.id; S.chatSeq = 0; S.chatMsgs = []; S.chatBox = el('div'); const log = el('div', { class: 'chat', 'aria-live': 'polite' }), inp = el('input', { placeholder: 'Message everyone on this assignment…', maxlength: 500, 'aria-label': 'Chat message' }), go = async () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; try { await api('POST', '/api/ops/chat', { aid: a.id, text: t }); pollChat(); } catch (e) { inp.value = t; S.chatErr.textContent = e.message; } };
        S.chatLog = log; S.chatErr = el('div', { class: 'on', style: 'color:#fca5a5' }); inp.onkeydown = e => { if (e.key === 'Enter') go(); }; S.chatInp = inp; S.chatGo = el('button', { class: 'p', text: 'Send', onclick: go }); S.chatBox.append(log, S.chatErr, el('div', { class: 'row', style: 'margin-top:6px' }, [inp, S.chatGo])); pollChat(true); }
      const w = cur(); const off = !w || w.status !== 'active'; S.chatInp.disabled = off; S.chatGo.disabled = off; S.chatInp.placeholder = off ? 'Chat is closed while the assignment is resolved' : 'Message everyone on this assignment…';
      return S.chatBox;
    }
    async function pollChat(first) {
      const a = cur(); if (!a || !S.chatLog || S.chatFor !== a.id || (document.hidden && !first)) return; const id = a.id;
      try { const r = await api('GET', '/api/ops/chat?aid=' + encodeURIComponent(id) + '&since=' + S.chatSeq); if (S.chatFor !== id) return; if (r.msgs.length) { r.msgs.forEach(m => { S.chatMsgs.push(m); const me = (a.you || {}).id === m.byId; S.chatLog.appendChild(el('div', { class: 'm' + (me ? ' me' : '') }, [el('b', { text: m.by }), el('span', { class: 'on', text: ' ' + m.label + ' · ' + clock(m.at) }), el('div', { text: m.text })])); }); S.chatSeq = r.seq; S.chatLog.scrollTop = S.chatLog.scrollHeight; if (S.chatErr) S.chatErr.textContent = ''; } else if (first && !S.chatLog.childNodes.length) S.chatLog.appendChild(el('div', { class: 'sys', text: 'No messages yet.' })); else if (r.seq !== S.chatSeq && r.seq < S.chatSeq) S.chatSeq = r.seq; }
      catch (e) { if (S.chatErr) S.chatErr.textContent = 'Chat: ' + e.message; }
    }
    /* ── resolve / reopen / invites ── */
    function statusCard(a) {
      const y = a.you || {}, c = el('div', { class: 'oc' }); const g = a.guests.map(x => x.name), o = a.officials.map(x => x.name + (x.commander ? ' (commander)' : ''));
      c.appendChild(el('div', { class: 'row', style: 'justify-content:space-between' }, [el('div', null, [el('h2', { text: a.name + (a.status === 'resolved' ? '  ✔ RESOLVED' : '') }), el('div', { class: 'on', text: (a.stationName ? 'Run by: ' + a.stationName : 'HQ only') + ' · initiator: ' + a.initiator + ' · created ' + new Date(a.createdAt).toLocaleString() + (a.notes ? ' · ' + a.notes : '') }),
          (g.length || o.length) ? el('div', { class: 'on', text: (g.length ? 'Invited control rooms: ' + g.join(', ') + '. ' : '') + (o.length ? 'Officials: ' + o.join(', ') + '.' : '') }) : null]),
        el('div', { class: 'row' }, [S.canCreate && a.status === 'active' ? el('button', { text: '＋ Add officer', onclick: async () => { const nm = prompt('Officer name'); if (!nm) return; const rl = prompt('Role (optional)') || ''; try { const r = await api('POST', '/api/ops/assignment', { action: 'addmember', id: a.id, name: nm, role: rl }); S.newCodes = { name: a.name, codes: r.codes, note: 'Shown once.' }; S.sig = ''; load(); } catch (e) { S.err = e.message; drawHead(); } } }) : null,
          a.canInvite ? el('button', { class: 't', text: '✉ Invite control room', onclick: () => inviteDlg(a, 'station') }) : null, a.canInvite ? el('button', { class: 't', text: '✉ Invite commander / official', onclick: () => inviteDlg(a, 'official') }) : null,
          y.part === 'hq' || y.part === 'host' || y.part === 'guest' ? el('button', { text: '⏪ Replay', onclick: () => openReplay(a) }) : null,
          a.status === 'active' ? (a.canResolve ? el('button', { class: 'd', text: '✔ Resolve', onclick: async () => { const n = prompt('Resolve “' + a.name + '”? Live sharing stops for everyone. Only you, together with one other commander, can reopen it.\n\nNote (optional):', ''); if (n === null) return; try { await api('POST', '/api/ops/assignment', { action: 'resolve', id: a.id, note: n }); stopWatch(); S.sig = ''; load(); } catch (e) { S.err = e.message; drawHead(); } } }) : el('span', { class: 'on', text: 'Only ' + a.initiator + ' can resolve' })) : null])]));
      if (a.status === 'resolved') {
        const ap = (a.reopen && a.reopen.approvals) || [], mine = ap.some(x => x.name === ((a.you || {}).name)), bn = el('div', { class: 'banner' }, [el('b', { text: 'Resolved by ' + a.resolvedBy + ' · ' + ago(a.endedAt) }), el('div', { class: 'on', text: 'Live sharing, chat and marking are paused. To reverse it, ' + (a.reopen ? a.reopen.needs : '') + '. Everything so far is kept and can be replayed.' }), ap.length ? el('div', { class: 'on', text: 'Approved so far: ' + ap.map(x => x.name + (x.initiator ? ' (initiator)' : '') + ' – ' + x.label).join(', ') }) : null]);
        if (y.commander) bn.appendChild(el('button', { class: 'p', style: 'margin-top:8px', text: 'Approve reopening', onclick: async () => { try { const r = await api('POST', '/api/ops/assignment', { action: 'reopen', id: a.id }); S.err = r.reopened ? '' : (r.needs || r.note || ''); S.sig = ''; await load(); } catch (e) { S.err = e.message; drawHead(); } } })); else bn.appendChild(el('div', { class: 'on', text: 'You are not a commander on this assignment, so you cannot approve reopening.' }));
        c.appendChild(bn);
      }
      const inv = (a.invites || []); if (inv.length || (a.guests.length && a.you && a.you.initiator) || (o.length && a.you && a.you.initiator)) {
        const d = el('div', { class: 'on', style: 'margin-top:8px' }); inv.forEach(i => d.appendChild(el('div', { class: 'row' }, [el('span', { text: 'Unused ' + (i.kind === 'station' ? 'control-room' : 'official') + ' invite' + (i.target ? ' for ' + i.target : '') + (i.name ? ' (' + i.name + ')' : '') + ' · expires ' + new Date(i.exp).toLocaleTimeString() }), el('button', { text: 'Cancel invite', onclick: async () => { try { await api('POST', '/api/ops/assignment', { action: 'cancelinvite', id: a.id, iid: i.id }); S.sig = ''; load(); } catch (e) { S.err = e.message; drawHead(); } } })])));
        if (a.you && a.you.initiator && a.status === 'active') { a.guests.forEach(x => d.appendChild(el('div', { class: 'row' }, [el('span', { text: x.name + ' is an invited control room' }), el('button', { class: 'd', text: 'Remove', onclick: async () => { try { await api('POST', '/api/ops/assignment', { action: 'removeguest', id: a.id, sid: x.sid }); S.sig = ''; load(); } catch (e) { S.err = e.message; drawHead(); } } })]))); a.officials.forEach(x => d.appendChild(el('div', { class: 'row' }, [el('span', { text: x.name + ' joined by invite' }), el('button', { class: 'd', text: 'Remove', onclick: async () => { try { await api('POST', '/api/ops/assignment', { action: 'removeofficial', id: a.id, oid: x.id }); S.sig = ''; load(); } catch (e) { S.err = e.message; drawHead(); } } })]))); }
        c.appendChild(d);
      }
      return c;
    }
    async function inviteDlg(a, kind) {
      const w = el('div', { class: 'oc', style: 'border-color:#f59e0b' }), st = el('select'), nm = el('input', { placeholder: 'Their name (optional, they confirm it when they join)', maxlength: 60 }), cm = el('input', { type: 'checkbox' }), err = el('div', { class: 'on', style: 'color:#fca5a5' });
      w.appendChild(el('h3', { text: kind === 'station' ? 'Invite another control room' : 'Invite a commander or official', style: 'margin-top:0' }));
      if (kind === 'station') { st.appendChild(el('option', { value: '', text: 'Any control room that has the code' })); (await stationsList()).filter(x => x.id !== a.station).forEach(x => st.appendChild(el('option', { value: x.id, text: x.name }))); w.append(el('label', { class: 'on', text: 'Restrict the code to one control room (recommended)' }), st); }
      else w.append(nm, el('label', { class: 'on' }, [cm, ' This person is a commander (counts toward reopening a resolved assignment)']));
      w.append(err, el('div', { class: 'on', text: 'The code works once, for this assignment only, and expires in 24 hours.' }), el('div', { class: 'row', style: 'margin-top:8px' }, [el('button', { class: 'p', text: 'Make the code', onclick: async () => { try { const r = await api('POST', '/api/ops/assignment', { action: 'invite', id: a.id, kind, target: st.value || null, name: nm.value, commander: cm.checked }); S.invite = Object.assign({ code: r.invite.code, kind, target: r.invite.target }, { note: r.note }); S.inviteDlg = null; S.sig = ''; await load(); draw(); } catch (e) { err.textContent = e.message; } } }), el('button', { text: 'Cancel', onclick: () => { S.inviteDlg = null; draw(); } })]));
      S.inviteDlg = w; draw();
    }
    /* ── clips and live video ── */
    function clipsCard(a) {
      const c = el('div'); if (!a.clips.length) { c.appendChild(el('div', { class: 'on', text: 'No clips sent yet.' })); return c; }
      const g = el('div', { class: 'clips' }); a.clips.forEach(k => { const cell = el('div'); const isImg = /^image/.test(k.mime);
        const open = el(isImg ? 'img' : 'div', isImg ? { alt: k.by } : { class: 'vid', text: k.mime.startsWith('video') ? '▶ video' : '▶ audio' });
        if (isImg) clipUrl(k.id, a.id).then(u => open.src = u).catch(() => open.alt = 'not available'); open.onclick = async () => { try { const u = await clipUrl(k.id, a.id); S.clipShown = { k, u }; draw(); } catch (e) { S.err = e.message; drawHead(); } };
        cell.append(open, el('div', { class: 'on', text: k.by + ' · ' + ago(k.at) + (k.note ? ' · ' + k.note : '') })); g.appendChild(cell); }); c.appendChild(g); return c;
    }
    function clipViewer() {
      if (!S.clipShown) return null; const { k, u } = S.clipShown; const c = el('div', { class: 'oc' });
      c.appendChild(el('div', { class: 'row', style: 'justify-content:space-between' }, [el('b', { text: k.by + ' · ' + new Date(k.at).toLocaleString() }), el('button', { text: 'Close', onclick: () => { S.clipShown = null; draw(); } })]));
      c.appendChild(/^image/.test(k.mime) ? el('img', { src: u, style: 'max-width:100%;max-height:420px;border-radius:8px;margin-top:8px' }) : el(k.mime.startsWith('audio') ? 'audio' : 'video', { src: u, controls: '', style: 'width:100%;margin-top:8px' }));
      c.appendChild(el('div', { class: 'on', text: (k.note || '') + (k.lat != null ? ' · taken at ' + k.lat.toFixed(5) + ', ' + k.lng.toFixed(5) : '') + ' · SHA-256 ' + k.sha256.slice(0, 16) + '…' })); return c;
    }
    async function startWatch(a, m) {
      stopWatch(); const w = S.watch = { a: a.id, m: m.id, name: m.name, state: 'Connecting…', video: el('video', { autoplay: '', playsinline: '', controls: '', muted: '' }) }; w.video.muted = true; draw();
      try {
        const ice = (await api('GET', '/api/ops/ice?aid=' + encodeURIComponent(a.id))).iceServers, { vid } = await api('POST', '/api/ops/rtc/watch', { aid: a.id, mid: m.id }); w.vid = vid;
        const pc = w.pc = new RTCPeerConnection({ iceServers: ice }); pc.ontrack = e => { w.video.srcObject = e.streams[0]; w.video.play().catch(() => {}); };
        pc.onconnectionstatechange = () => { if (S.watch !== w) return; w.state = pc.connectionState === 'connected' ? '🔴 Live' : pc.connectionState === 'failed' ? 'Could not connect. Some mobile networks block direct video; ask your IT team to add a TURN relay (GEAMS_ICE_SERVERS).' : pc.connectionState === 'disconnected' ? 'Signal lost. Waiting…' : 'Connecting…'; drawWatch(); };
        let offer = null; for (let i = 0; i < 40 && !offer && S.watch === w; i++) { const r = await api('GET', '/api/ops/rtc/offer?aid=' + encodeURIComponent(a.id) + '&vid=' + encodeURIComponent(vid)); offer = r.offer; if (!offer) await new Promise(r => setTimeout(r, 1000)); }
        if (S.watch !== w) return; if (!offer) throw new Error('The officer\'s phone did not answer. Is their live camera still on?');
        await pc.setRemoteDescription({ type: 'offer', sdp: offer }); await pc.setLocalDescription(await pc.createAnswer());
        await new Promise(res => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 3500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }; });
        await api('POST', '/api/ops/rtc/answer', { aid: a.id, vid, sdp: pc.localDescription.sdp });
      } catch (e) { if (S.watch === w) { w.state = 'Could not start: ' + e.message; drawWatch(); } }
    }
    function stopWatch() { const w = S.watch; S.watch = null; if (w) { try { w.pc && w.pc.close(); } catch (e) {} if (w.vid) api('POST', '/api/ops/rtc/close', { aid: w.a, vid: w.vid }).catch(() => {}); } }
    function drawWatch() { const h = body.querySelector('[data-watch]'); if (!h || !S.watch) return; const s = h.querySelector('[data-ws]'); if (s) s.textContent = S.watch.state; }
    function watchCard() {
      const w = S.watch; if (!w) return null; const c = el('div', { class: 'oc', 'data-watch': '1' });
      c.append(el('div', { class: 'row', style: 'justify-content:space-between' }, [el('b', { text: '📹 ' + w.name }), el('button', { class: 'd', text: 'Close feed', onclick: () => { stopWatch(); draw(); } })]), w.video, el('div', { class: 'on', 'data-ws': '1', text: w.state }), el('div', { class: 'on', text: 'This is a live view only. Use the officer\'s clips for evidence.' })); return c;
    }
    function logCard(a) {
      const c = el('div', { style: 'max-height:240px;overflow:auto' }); (a.events || []).slice().reverse().forEach(e => c.appendChild(el('div', { class: 'on', style: 'padding:2px 0', text: clock(e.t) + ' · ' + (e.name ? e.name + ' ' : '') + (EVT[e.type] || e.type) + (e.status ? ': ' + (STAT[e.status] || [e.status])[0] : '') + (e.by && e.type !== 'panic_ack' ? ' (' + e.by + ')' : '') }))); return c;
    }
    /* ── replay of the encrypted record ── */
    async function openReplay(a) {
      S.replay = { loading: true, a: a.id }; draw();
      try { const r = await api('GET', '/api/ops/replay?aid=' + encodeURIComponent(a.id)); const recs = r.records.slice().sort((x, y) => x.t - y.t); const segs = {}, clipsAll = []; recs.forEach(x => { if (x.k !== 'clip') return; if (x.live) (segs[x.mid] = segs[x.mid] || []).push({ id: x.id, t0: x.t0 || x.t, dur: x.dur || 10000, mime: x.mime }); else clipsAll.push(x); });
        Object.values(segs).forEach(l => l.sort((p, q) => p.t0 - q.t0)); const ends = Object.values(segs).flat().map(q => q.t0 + q.dur);
        const t0 = Math.min(...[recs.length ? recs[0].t : r.assignment.createdAt].concat(Object.values(segs).flat().map(q => q.t0))), t1 = Math.max(...[recs.length ? recs[recs.length - 1].t : r.assignment.createdAt].concat(ends));
        S.replay = { a: a.id, data: r, recs, t0, t1, pos: 0, playing: false, speed: 10, st: null, map: null, segs, clipsAll, cam: Object.keys(segs)[0] || null, segCache: new Map() }; resetReplay(); } catch (e) { S.replay = null; S.err = e.message; }
      draw();
    }
    function resetReplay() { const R = S.replay; R.i = 0; R.t = R.t0; R.mem = {}; R.trail = {}; R.chat = []; R.anns = {}; R.evts = []; R.clips = 0; advance(R, R.t0); }
    async function segUrl(R, id) { if (R.segCache.has(id)) return R.segCache.get(id); const r = await fetch(base() + '/api/ops/clip/' + encodeURIComponent(id) + '?aid=' + encodeURIComponent(R.a), { headers: { Authorization: 'Bearer ' + tok() } }); if (!r.ok) throw new Error('Camera part not available'); const u = URL.createObjectURL(await r.blob()); R.segCache.set(id, u); while (R.segCache.size > 4) { const k = R.segCache.keys().next().value; try { URL.revokeObjectURL(R.segCache.get(k)); } catch (e) {} R.segCache.delete(k); } return u; }
    function advance(R, t) { while (R.i < R.recs.length && R.recs[R.i].t <= t) { const r = R.recs[R.i++]; if (r.k === 'pos') { R.mem[r.m] = r; const tr = R.trail[r.m] = R.trail[r.m] || []; tr.push([r.lat, r.lng]); if (tr.length > 150) tr.shift(); } else if (r.k === 'chat') R.chat.push(r); else if (r.k === 'ann') { if (r.op === 'add') R.anns[r.ann.id] = r.ann; else delete R.anns[r.id]; } else if (r.k === 'evt') R.evts.push(r); else if (r.k === 'clip') R.clips++; } R.t = t; }
    function replayCard() {
      const R = S.replay; if (!R) return null; if (R.el) return R.el; const c = R.el = el('div', { class: 'oc', style: 'border-color:#a855f7' });
      if (R.loading) { c.appendChild(el('div', { text: 'Opening the encrypted record…' })); return c; }
      const d = R.data, nameOf = id => ((d.members.find(m => m.id === id)) || {}).name || id;
      c.appendChild(el('div', { class: 'row', style: 'justify-content:space-between' }, [el('div', null, [el('h2', { text: '⏪ Replay: ' + d.assignment.name }), el('div', { class: 'on', text: R.recs.length + ' records, decrypted on the server for you.' + (d.damaged ? ' WARNING: ' + d.damaged + ' record(s) failed their integrity check and are missing.' : ' All records passed their integrity check.') })]), el('button', { text: 'Close replay', onclick: () => { clearInterval(R.timer); if (R.map) { try { R.map.remove(); } catch (e) {} } R.segCache.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} }); S.replay = null; draw(); } })]));
      if (!R.recs.length) { c.appendChild(el('div', { class: 'on', text: 'Nothing was recorded.' })); return c; }
      const clockEl = el('b', { text: new Date(R.t).toLocaleString() }), slider = el('input', { type: 'range', min: R.t0, max: R.t1, step: 1, value: R.t, class: 'rtl', 'aria-label': 'Replay time' });
      const mapBox = el('div', { class: 'map', style: 'height:320px;margin-top:8px' }), chatBox = el('div', { class: 'rt' }), evBox = el('div', { class: 'rt' });
      /* camera: plays the officer's recorded camera parts in step with the clock; photos and video clips they sent appear as the replay passes them */
      const vid = el('video', { controls: '', playsinline: '', 'data-replay-cam': '1' }), camMsg = el('div', { class: 'on', text: R.cam ? '' : 'No live camera was recorded on this assignment.' }), camSel = el('select', { 'aria-label': 'Officer camera' }), clipStrip = el('div', { class: 'clips' }), clipView = el('div');
      Object.keys(R.segs).forEach(mid => camSel.appendChild(el('option', { value: mid, text: nameOf(mid) + ' (' + R.segs[mid].length + ' parts)' }))); camSel.onchange = () => { R.cam = camSel.value; R.curSeg = null; syncCam(true); };
      const segAt = (mid, t) => (R.segs[mid] || []).find(q => t >= q.t0 && t < q.t0 + q.dur + 400) || null;
      const fixDur = (v) => new Promise(res => { if (isFinite(v.duration)) return res(); const done = () => { v.removeEventListener('timeupdate', done); v.currentTime = 0; res(); }; v.addEventListener('timeupdate', done); v.currentTime = 1e7; setTimeout(res, 2500); });
      async function syncCam(force) {
        if (!R.cam) return; const s0 = segAt(R.cam, R.t);
        if (!s0) { if (!vid.paused) vid.pause(); vid.classList.add('dim'); camMsg.textContent = 'No camera recording at this moment (' + clock(R.t) + ')'; R.curSeg = null; return; }
        vid.classList.remove('dim'); const want = (R.t - s0.t0) / 1000;
        if (R.curSeg !== s0.id) { R.curSeg = s0.id; try { const u = await segUrl(R, s0.id); if (R.curSeg !== s0.id) return; vid.src = u; await new Promise(res => { vid.onloadedmetadata = res; setTimeout(res, 3000); }); await fixDur(vid); if (R.curSeg !== s0.id) return; vid.currentTime = Math.max(0, Math.min(want, (isFinite(vid.duration) ? vid.duration : want) - .05)); } catch (e) { camMsg.textContent = e.message; R.curSeg = null; return; }
          const nx = (R.segs[R.cam] || []).find(q => q.t0 > s0.t0); if (nx) segUrl(R, nx.id).catch(() => {}); }
        else if (force || Math.abs(vid.currentTime - want) > Math.max(1.5, R.speed * .3)) { try { vid.currentTime = Math.max(0, want); } catch (e) {} }
        vid.playbackRate = Math.min(16, R.speed); vid.muted = R.speed !== 1;
        if (R.playing && R.speed <= 16) { if (vid.paused) vid.play().catch(() => {}); } else if (!vid.paused) vid.pause();
        camMsg.textContent = nameOf(R.cam) + ' · ' + clock(R.t) + (R.speed > 16 ? ' · at this speed the picture jumps to each moment instead of playing' : '');
      }
      let clipN = -1;
      function showClips() {
        const got = R.clipsAll.filter(x => x.t <= R.t); if (got.length === clipN) return; clipN = got.length; clipStrip.innerHTML = '';
        got.forEach(k => { const isImg = /^image/.test(k.mime), cell = el('div'), thumb = el(isImg ? 'img' : 'div', isImg ? { alt: k.by } : { class: 'vid', text: k.mime.startsWith('video') ? '▶ video' : '▶ audio' });
          if (isImg) clipUrl(k.id, R.a).then(u => thumb.src = u).catch(() => thumb.alt = 'not available');
          thumb.onclick = async () => { try { const u = await clipUrl(k.id, R.a); clipView.innerHTML = ''; clipView.append(el('div', { class: 'row', style: 'justify-content:space-between;margin-top:8px' }, [el('b', { text: k.by + ' · ' + clock(k.t) + (k.note ? ' · ' + k.note : '') }), el('button', { text: 'Close', onclick: () => { clipView.innerHTML = ''; } })]), isImg ? el('img', { src: u, style: 'max-width:100%;max-height:300px;border-radius:8px;margin-top:6px' }) : el(k.mime.startsWith('audio') ? 'audio' : 'video', { src: u, controls: '', style: 'width:100%;margin-top:6px' })); } catch (e) { clipView.textContent = e.message; } };
          cell.append(thumb, el('div', { class: 'on', text: k.by + ' · ' + clock(k.t) })); clipStrip.appendChild(cell); });
        if (!got.length) clipStrip.appendChild(el('div', { class: 'on', text: 'No photos or clips received yet at this point in time.' })); }
      const sp = el('select', { 'aria-label': 'Speed' }); [[1, '1×'], [10, '10×'], [60, '60×'], [300, '300×']].forEach(([v, t]) => sp.appendChild(el('option', { value: v, text: t, selected: R.speed === v ? '' : null }))); sp.value = R.speed; sp.onchange = () => { R.speed = +sp.value; syncCam(true); };
      const playBtn = el('button', { class: 'p', text: R.playing ? '⏸ Pause' : '▶ Play' });
      function show() {
        clockEl.textContent = new Date(R.t).toLocaleString(); slider.value = R.t;
        if (R.map) { R.pl.clearLayers(); Object.entries(R.mem).forEach(([mid, r]) => { const tr = R.trail[mid]; if (tr && tr.length > 1) L.polyline(tr, { color: '#3b82f6', weight: 3, opacity: .7 }).addTo(R.pl); const [lab, col] = STAT[r.st] || STAT.standby; L.marker([r.lat, r.lng], { icon: L.divIcon({ className: '', html: '<div class="ops-pin" style="background:' + col + '"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(R.pl).bindTooltip(nameOf(mid) + ' · ' + lab, { permanent: true, direction: 'top', offset: [0, -10] }); });
          drawAnns(Object.values(R.anns), R.pl, null); if (!R.fitted && Object.keys(R.mem).length) { R.map.fitBounds(Object.values(R.mem).map(r => [r.lat, r.lng]), { maxZoom: 16, padding: [40, 40] }); R.fitted = true; } }
        chatBox.innerHTML = ''; R.chat.slice(-40).forEach(m => chatBox.appendChild(el('div', { class: 'm' }, [el('b', { text: m.by }), el('span', { class: 'on', text: ' ' + clock(m.t) }), el('div', { text: m.text })]))); if (!R.chat.length) chatBox.appendChild(el('div', { class: 'on', text: 'No chat yet at this point in time.' })); chatBox.scrollTop = chatBox.scrollHeight;
        evBox.innerHTML = ''; R.evts.slice(-40).forEach(e => evBox.appendChild(el('div', { class: 'on', text: clock(e.t) + ' · ' + (e.name ? e.name + ' ' : '') + (EVT[e.type] || e.type) + (e.status ? ': ' + (STAT[e.status] || [e.status])[0] : '') + (e.by && e.type !== 'panic_ack' ? ' (' + e.by + ')' : '') }))); evBox.scrollTop = evBox.scrollHeight; showClips(); syncCam(false); }
      playBtn.onclick = () => { R.playing = !R.playing; playBtn.textContent = R.playing ? '⏸ Pause' : '▶ Play'; if (R.playing && R.t >= R.t1) { resetReplay(); } syncCam(true); };
      slider.oninput = () => { const t = +slider.value >= R.t1 - 999 ? R.t1 : +slider.value; if (t < R.t) resetReplay(); advance(R, t); show(); syncCam(true); };
      clearInterval(R.timer); R.timer = setInterval(() => { if (!mapBox.isConnected) { clearInterval(R.timer); return; } if (!R.playing) return; const t = Math.min(R.t1, R.t + 200 * R.speed); advance(R, t); if (t >= R.t1) { R.playing = false; playBtn.textContent = '▶ Play'; } show(); }, 200);
      c.append(el('div', { class: 'row', style: 'margin-top:8px' }, [playBtn, sp, clockEl, el('span', { class: 'on', text: '(' + Math.round((R.t1 - R.t0) / 60000) + ' min recorded)' })]), slider, el('div', { class: 'grid', style: 'margin-top:8px' }, [mapBox, el('div', null, [el('div', { class: 'row', style: 'justify-content:space-between' }, [el('h3', { text: '📹 Camera at this moment', style: 'margin:0' }), Object.keys(R.segs).length > 1 ? camSel : null]), vid, camMsg, el('h3', { text: 'Photos and clips received so far' }), clipStrip, clipView])]), el('div', { class: 'grid' }, [el('div', null, [el('h3', { text: 'Chat at this moment' }), chatBox]), el('div', null, [el('h3', { text: 'Events at this moment' }), evBox])]));
      setTimeout(() => { if (!window.L || !mapBox.isConnected) return; if (R.map) { try { R.map.remove(); } catch (e) {} } R.map = L.map(mapBox, { scrollWheelZoom: true }); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(R.map); R.pl = L.layerGroup().addTo(R.map); R.map.setView([7.9, -1.0], 6); R.fitted = false; show(); }, 0);
      return c;
    }
    function draw() {
      drawHead(); drawAlerts(); body.innerHTML = '';
      if (S.form) body.appendChild(formCard()); const cc = codesCard(); if (cc) body.appendChild(cc); const ic = inviteCard(); if (ic) body.appendChild(ic); if (S.inviteDlg) body.appendChild(S.inviteDlg); body.appendChild(listCard());
      const a = cur(); if (!a) return;
      const rc = replayCard(); if (rc) body.appendChild(rc);
      const wc = watchCard(); if (wc) body.appendChild(wc); const cv = clipViewer(); if (cv) body.appendChild(cv);
      body.appendChild(statusCard(a));
      const g = el('div', { class: 'grid' }); const fol = el('button', { class: S.follow ? 'act' : '', 'data-follow': '1', text: S.follow ? '⌖ Following all officers' : '⌖ Follow all officers (off)', title: 'Keep every officer in view as they move. Dragging or zooming the map turns this off.', onclick: () => { S.follow = !S.follow; if (S.follow) S.fit = true; draw(); } });
      const left = el('div', { class: 'oc' }, [el('div', { class: 'row', style: 'justify-content:space-between' }, [el('h3', { text: 'Live map and marks', style: 'margin:0' }), fol]), toolbar(a), drawMap(a), el('div', { class: 'on', text: 'Pins are the phones\' own GPS fixes. Shaded circle = the phone\'s stated accuracy. Indoors it can be wrong. Marks you add appear for everyone on this assignment within seconds.' })]);
      const right = el('div', null, [el('div', { class: 'oc' }, [el('h3', { text: 'Chat', style: 'margin-top:0' }), chatCard(a)]), el('div', { class: 'oc' }, [el('h3', { text: 'Officers', style: 'margin-top:0' }), memberRows(a)])]); g.append(left, right); body.appendChild(g);
      body.appendChild(el('div', { class: 'grid' }, [el('div', { class: 'oc' }, [el('h3', { text: 'Photos, clips and audio', style: 'margin-top:0' }), clipsCard(a)]), el('div', { class: 'oc' }, [el('h3', { text: 'Log', style: 'margin-top:0' }), logCard(a)])]));
      body.appendChild(el('div', { class: 'on', text: 'Everything on this assignment (positions, chat, marks, events, photos and clips) is stored encrypted (AES-256-GCM) and can be replayed by HQ and the control rooms on it.' }));
    }
    load(); const t = setInterval(() => { if (!root.isConnected) { clearInterval(t); clearInterval(tc); stopWatch(); return; } load(); }, 2000), tc = setInterval(pollChat, 1500);
    return (root._opsInst = { reload: load, destroy() { clearInterval(t); clearInterval(tc); stopWatch(); if (S.replay) clearInterval(S.replay.timer); } });
  }
  window.GeamsOps = { mount };
})();
