/* GEAMS · shared HQ panels: requests NADMO sent to this service (inbox) and the authenticator-app setting.
 * GeamsAgencyExtras.mount(host, { api, inbox: '/api/agency/inbox', stringify: false, canAnswer: true })
 * api(path, {method, body}) must return Promise<{s, j}>. Everything shown comes from the server; nothing is made up here. */
(function () {
  'use strict';
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var when = function (t) { return t ? new Date(t).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
  var HZ = { flood: 'Flood', fire: 'Fire' };
  function mount(host, o) {
    var call = function (p, method, body) { return o.api(p, method ? { method: method, body: o.stringify ? JSON.stringify(body || {}) : (body || {}) } : {}); };
    host.innerHTML = '<div class="card"><h2 style="margin:0 0 6px">Support requests from NADMO</h2><p class="note">NADMO offices ask for help during disasters. You see requests for ' + esc(o.office || 'your office') + '. Your answer goes straight back to the NADMO incident.</p><div id="gx-in">Loading…</div></div>' +
      (o.noSecurity ? '<div id="gx-mf" style="display:none"></div>' : '<div class="card"><h2 style="margin:0 0 6px">Two-step sign-in (authenticator app)</h2><div id="gx-mf">Loading…</div></div>');
    var q = function (id) { return host.querySelector('#' + id); };
    function loadInbox() {
      call(o.inbox).then(function (r) {
        if (r.s !== 200) { q('gx-in').textContent = (r.j && r.j.error) || 'Could not load'; return; }
        var L = r.j.items || []; if (r.j.office) q('gx-in').setAttribute('data-office', r.j.office);
        q('gx-in').innerHTML = L.length ? '<div style="overflow-x:auto"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th align="left">Request</th><th align="left">Where</th><th align="left">From</th><th align="left">State</th><th></th></tr>' + L.map(function (x) {
          var done = x.state === 'delivered' || x.state === 'declined';
          return '<tr style="border-top:1px solid rgba(128,128,128,.3)"><td style="padding:6px 4px"><b>' + esc(x.what) + '</b><div class="note">' + esc(x.title) + ' · ' + esc(x.hazard) + ' · severity ' + esc(x.severity) + ' · ' + when(x.at) + '</div></td><td>' + esc((x.community ? x.community + ', ' : '') + (x.district ? x.district + ', ' : '') + x.region) + (typeof x.lat === 'number' ? '<div class="note">' + x.lat.toFixed(4) + ', ' + x.lng.toFixed(4) + '</div>' : '') + '</td><td>' + esc(x.from) + '<div class="note">' + esc(x.fromOffice) + '</div></td><td>' + esc(x.state) + ((x.history || []).length ? '<div class="note">' + esc(x.history[x.history.length - 1].by) + (x.history[x.history.length - 1].note ? ': ' + esc(x.history[x.history.length - 1].note) : '') + '</div>' : '') + '</td><td>' +
            (done || o.canAnswer === false ? '' : '<select data-i="' + esc(x.id) + '" style="max-width:140px"><option value="">Answer…</option><option>agreed</option><option>on the way</option><option>delivered</option><option>declined</option></select>') + '</td></tr>';
        }).join('') + '</table></div>' : '<p class="note">No requests from NADMO for your office.</p>';
        Array.prototype.forEach.call(q('gx-in').querySelectorAll('select[data-i]'), function (sel) {
          sel.onchange = function () { if (!sel.value) return; var st = sel.value, note = prompt('Add a short note for NADMO (optional), for example the unit and time:', '') || ''; call(o.inbox, 'POST', { id: sel.dataset.i, state: st, note: note }).then(function (x) { if (x.s !== 200) alert((x.j && x.j.error) || 'Not sent'); loadInbox(); }); };
        });
      });
    }
    function loadMfa() {
      call('/api/mfa/status').then(function (s) {
        if (s.s !== 200) { q('gx-mf').textContent = (s.j && s.j.error) || ''; return; }
        if (s.j.enabled) {
          q('gx-mf').innerHTML = '<p>✅ On. You are asked for a 6-digit code at every sign-in.</p><label>To turn it off, enter a current code</label><input id="gx-c" inputmode="numeric" maxlength="8" style="max-width:180px"><div class="err" id="gx-e" role="alert"></div><button id="gx-off" class="s">Turn off</button><p class="note">Lost your phone? Ask the national HQ to reset it.</p>';
          q('gx-off').onclick = function () { call('/api/mfa/disable', 'POST', { code: q('gx-c').value }).then(function (x) { if (x.s !== 200) { q('gx-e').textContent = (x.j && x.j.error) || 'Not turned off'; return; } loadMfa(); }); };
        } else {
          q('gx-mf').innerHTML = '<p>Off. With it on, a stolen password is not enough to sign in. Works with Google Authenticator, Microsoft Authenticator, Authy or 2FAS.</p><button id="gx-on" class="p">Set up</button>';
          q('gx-on').onclick = function () { call('/api/mfa/setup', 'POST', {}).then(function (x) {
            if (x.s !== 200) { alert((x.j && x.j.error) || 'Could not start'); return; }
            q('gx-mf').innerHTML = '<ol><li>In your authenticator app choose <b>Add account</b>, then <b>Enter a setup key</b> (or open <a href="' + esc(x.j.uri) + '">this link</a> on the phone).</li><li>Key: <span style="font-family:monospace;font-size:1.1rem;user-select:all">' + esc(x.j.secret) + '</span></li><li>Enter the 6-digit code the app shows:</li></ol><input id="gx-c" inputmode="numeric" maxlength="8" style="max-width:180px"><div class="err" id="gx-e" role="alert"></div><button id="gx-ok" class="p">Turn on</button><p class="note">Keep the key private. This page does not draw a QR code.</p>';
            q('gx-ok').onclick = function () { call('/api/mfa/enable', 'POST', { code: q('gx-c').value }).then(function (y) { if (y.s !== 200) { q('gx-e').textContent = (y.j && y.j.error) || 'Wrong code'; return; } loadMfa(); }); };
          }); };
        }
      });
    }
    loadInbox(); if (!o.noSecurity) loadMfa();
    return { reload: function () { loadInbox(); loadMfa(); } };
  }
  window.GeamsAgencyExtras = { mount: mount };
})();
