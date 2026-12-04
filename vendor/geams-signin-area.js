/* Sign-in office: where a commander says they are signing in from (level, region, district).
 * GeamsSigninArea.mount(el, { fixedLevel: 'district' | undefined, inputClass, labelClass, noRemember }) -> { get(), error() }
 * The server checks the answer; this only collects it. */
(function () {
  'use strict';
  var REGIONS = ['Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North'];
  var seq = 0;
  function el(tag, attrs, kids) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
  function mount(host, opt) {
    opt = opt || {}; var n = ++seq, st = 'width:100%;margin-top:6px;padding:10px;border-radius:8px;border:1px solid rgba(128,128,128,.5);background:transparent;color:inherit;font:inherit;box-sizing:border-box';
    var cls = opt.inputClass || '', lc = opt.labelClass || '', ls = 'display:block;margin-top:10px;font-size:.85em;opacity:.8';
    var wrap = el('div', { 'data-geams-area': '1' });
    var lvl = null;
    if (!opt.fixedLevel) {
      wrap.appendChild(el('label', { 'for': 'sa-l' + n, style: ls, 'class': lc, text: 'I am signing in from' }));
      lvl = el('select', { id: 'sa-l' + n, style: st, 'class': cls }, [['', 'Choose your office level…'], ['national', 'National office'], ['regional', 'Regional office'], ['district', 'District or municipal office']].map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
      wrap.appendChild(lvl);
    } else wrap.appendChild(el('div', { style: ls, 'class': lc, text: 'Signing in from (the district this control room serves)' }));
    var rg = el('select', { id: 'sa-g' + n, style: st, 'class': cls, 'aria-label': 'Region' }, [el('option', { value: '', text: 'Choose region…' })].concat(REGIONS.map(function (r) { return el('option', { value: r, text: r }); })));
    var ds = el('input', { id: 'sa-d' + n, style: st, 'class': cls, placeholder: 'District or municipality', autocomplete: 'off', 'aria-label': 'District or municipality' });
    wrap.appendChild(rg); wrap.appendChild(ds); host.appendChild(wrap);
    try { var sv = opt.noRemember ? null : JSON.parse(localStorage.getItem('geams-signin-area') || 'null'); if (sv) { if (lvl && sv.level) lvl.value = sv.level; if (sv.region) rg.value = sv.region; if (sv.district) ds.value = sv.district; } } catch (e) {}
    function level() { return opt.fixedLevel || lvl.value; }
    function sync() { var l = level(); rg.style.display = l === 'regional' || l === 'district' ? '' : 'none'; ds.style.display = l === 'district' ? '' : 'none'; }
    if (lvl) lvl.onchange = sync; sync();
    return {
      get: function () { var l = level(), o = { level: l, region: l === 'national' ? '' : rg.value, district: l === 'district' ? ds.value.trim() : '' }; try { if (!opt.noRemember) localStorage.setItem('geams-signin-area', JSON.stringify(o)); } catch (e) {} return o; },
      error: function () { var l = level(); if (!l) return 'Choose the level you are signing in from.'; if (l !== 'national' && !rg.value) return 'Choose the region you are signing in from.'; if (l === 'district' && ds.value.trim().length < 2) return 'Enter the district or municipality you are signing in from.'; return ''; }
    };
  }
  window.GeamsSigninArea = { mount: mount, REGIONS: REGIONS };
})();
