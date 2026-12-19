(function () {
  'use strict';

  var T = {
    tagline: 'Offline drug guide - for healthcare professionals only',
    tabs: { drugs: 'Drugs', interactions: 'Interactions', egypt: 'Egypt index', sections: 'Sections' },
    search: 'Search generic or brand name...',
    all: 'All',
    noResults: 'No drug matches that name',
    generic: 'Generic name', brands: 'Brand names', category: 'Category',
    use: 'Use', warnings: 'Warnings', more: 'Read more on DailyMed',
    egTitle: 'Egypt drug index',
    egIntro: 'Every registered scientific name in the Egyptian market (from the EDA registry). Downloads once, then works offline.',
    egLoad: 'Download index',
    egLoading: 'Downloading and indexing...',
    egLoaded: 'Ready - X scientific names',
    egSearch: 'Search by scientific name...',
    egBrands: 'Egyptian brand names',
    egEda: 'Check registration on the EDA site',
    egStr: 'Available strengths in Egypt',
    egFailed: 'The download failed. Check your connection and try again.',
    ixTitle: 'Drug interaction check',
    ixHint: 'Type two drugs to see the known interaction and its severity',
    lblA: 'First drug', lblB: 'Second drug', check: 'Check interaction',
    unknownDrug: 'Drug "X" is not in the database - try the generic name',
    sameDrug: 'You picked the same drug twice',
    noIx: 'No known interaction recorded for this pair - check with a pharmacist',
    none: 'No known interaction',
    minor: 'Minor', moderate: 'Moderate', major: 'Major', unknown: 'Unknown',
    reason: 'Mechanism', effect: 'Expected effect', mgmt: 'What to do', details: 'Details on Drugs.com',
    ddinter: 'DDInter 2.0',
    lblUse2: 'Uses', lblInter: 'Drug interactions',
    lblDose: 'Dose and administration', lblPop: 'Pregnancy and specific populations',
    lblGer: 'Elderly', lblPed: 'Children', lblBox: 'Boxed warning',
    lblCi: 'Contraindications', lblWarn: 'Warnings', lblForms: 'Dosage forms and strengths',
    lblPreg: 'Pregnancy', lblLac: 'Breastfeeding', lblSide: 'Common side effects',
    lblSrc: 'Source: DailyMed via openFDA - label updated',
    lblDoseShort: 'Usual dose', lblFood: 'With or without food', lblStr: 'Common strengths',
    showMore: 'Show more', showLess: 'Show less',
    whatToExpect: 'What to expect',
    safePair: 'Generally taken together - no clinically important interaction is known.',
    checkElsewhere: 'Information here is limited - check a trusted source before deciding:',
    medscape: 'Medscape checker',
    exp_major: 'Usually avoided or used only under close medical supervision. Serious effects are possible - get medical help if you feel unwell.',
    exp_moderate: 'May need a dose adjustment or monitoring. Tell your doctor or pharmacist if you notice new symptoms.',
    exp_minor: 'Usually of little practical importance; no action normally needed.',
    exp_unknown: 'Severity not rated in the source - treat with caution and check with a pharmacist.',
    note: 'For healthcare professionals only - interaction data from DDInter 2.0 (CC BY-NC-SA 4.0), a curated open database. Not a substitute for clinical judgement.',
    sectionsTitle: 'Medical sectors',
    pharmacy: 'Pharmacy', nursing: 'Nursing', medicine: 'Medicine', dentistry: 'Dentistry',
    pharmacyText: 'The full drug database: search, categories and interaction check',
    soon: 'Coming soon',
    daily: 'DailyMed'
  };

  var SEV = { 0: 'minor', 1: 'moderate', 2: 'major', 3: 'unknown' };

  var drugs = [], interactions = [], byId = {};
  var ixDb = null;
  var labelsDb = null, labelsLoading = null;
  var ixLoading = null;
  var state = { view: 'drugs', cat: 'all', q: '', eg: [], egq: '' };
  var EG_SRC = './data/egyptian-drugs.csv';
  var EG_FALLBACKS = [
    'https://cdn.jsdelivr.net/gh/karem505/egyptian-drug-database@main/data/egyptian-drugs.csv',
    'https://raw.githubusercontent.com/karem505/egyptian-drug-database/main/data/egyptian-drugs.csv'
  ];
  var EG_KEY = 'mg-eg-index-v3';

  function $(s) { return document.querySelector(s); }
  function t(k) { return T[k]; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function loadGzJson(path) {
    if ('DecompressionStream' in window) {
      return fetch(path + '.b64').then(function (r) { return r.text(); }).then(function (b64) {
        var bin = Uint8Array.from(atob(b64.trim()), function (c) { return c.charCodeAt(0); });
        var stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Response(stream).json();
      });
    }
    return fetch(path).then(function (r) { return r.json(); });
  }

  function dailyLink(name) {
    return 'https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=' + encodeURIComponent(name);
  }

  function applyText() {
    $('#tagline').textContent = t('tagline');
    document.querySelectorAll('.tab').forEach(function (b) { b.textContent = t('tabs')[b.dataset.view]; });
    $('#egTitle').textContent = t('egTitle');
    $('#egIntro').textContent = t('egIntro');
    $('#egSearch').placeholder = t('egSearch');
    if (!state.eg.length) $('#egBtn').textContent = t('egLoad');
    $('#search').placeholder = t('search');
    $('#noResults').textContent = t('noResults');
    $('#ixTitle').textContent = t('ixTitle');
    $('#ixHint').textContent = t('ixHint');
    $('#lblA').textContent = t('lblA');
    $('#lblB').textContent = t('lblB');
    $('#ixCheck').textContent = t('check');
    $('#secTitle').textContent = t('sectionsTitle');
    $('#secPharmacy').textContent = t('pharmacy');
    $('#secPharmacyText').textContent = t('pharmacyText');
    $('#secNursing').textContent = t('nursing');
    $('#secMedicine').textContent = t('medicine');
    $('#secDentistry').textContent = t('dentistry');
    ['#secSoon1', '#secSoon2', '#secSoon3'].forEach(function (s) { $(s).textContent = t('soon'); });
    $('#ixNote').textContent = t('note');
  }

  function renderChips() {
    var cats = {};
    drugs.forEach(function (d) { cats[d.category] = d.category_en; });
    var html = '<button class="chip' + (state.cat === 'all' ? ' active' : '') + '" data-cat="all">' + esc(t('all')) + '</button>';
    Object.keys(cats).forEach(function (c) {
      var label = drugs.find(function (d) { return d.category === c; }).category_en || c;
      html += '<button class="chip' + (state.cat === c ? ' active' : '') + '" data-cat="' + esc(c) + '">' + esc(label) + '</button>';
    });
    $('#catChips').innerHTML = html;
    $('#catChips').querySelectorAll('.chip').forEach(function (ch) {
      ch.addEventListener('click', function () { state.cat = ch.dataset.cat; renderChips(); renderList(); });
    });
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return drugs.filter(function (d) {
      if (q) return d.hay.indexOf(q) !== -1;
      if (state.cat !== 'all' && d.category !== state.cat) return false;
      return true;
    });
  }

  function egFind(name) {
    var l = name.toLowerCase();
    var hit = state.eg.find(function (e) { return e.g.toLowerCase() === l; });
    if (hit) return hit;
    return state.eg.find(function (e) { return e.g.toLowerCase().indexOf(l) !== -1 || l.indexOf(e.g.toLowerCase()) !== -1; }) || null;
  }

  function renderList() {
    var list = filtered();
    var q = state.q.trim().toLowerCase();
    var ul = $('#drugList');
    var rows = [];
    list.forEach(function (d) {
      rows.push('<li><button class="drug-row" data-id="' + esc(d.id) + '" type="button">' +
        '<span class="gen">' + esc(d.generic) + '</span>' +
        '<span class="brand">' + esc(d.generic_ar) + ' - ' + esc(d.brands.join(', ')) + '</span>' +
        '<span class="cat">' + esc(d.category_en) + '</span></button></li>');
    });
    var extra = 0;
    if (q.length >= 3 && ixDb) {
      var seen = {};
      list.forEach(function (d) { seen[d.generic.toLowerCase()] = 1; });
      for (var i = 0; i < ixDb.names.length && extra < 60; i++) {
        var n = ixDb.names[i];
        var l = n.toLowerCase();
        if (seen[l]) continue;
        if (l.indexOf(q) === -1) continue;
        seen[l] = 1; extra++;
        var eg = egFind(n);
        rows.push('<li><button class="drug-row" data-ix="' + i + '" type="button">' +
          '<span class="gen">' + esc(n) + '</span>' +
          '<span class="brand">' + esc(eg && eg.b[0] ? eg.b[0] : '') + '</span>' +
          '<span class="cat">' + esc(eg ? 'Egypt' : 'index') + '</span></button></li>');
      }
    }
    if (q.length >= 3 && state.eg.length) {
      var seenEg = {};
      if (ixDb) for (var k = 0; k < ixDb.names.length; k++) seenEg[ixDb.names[k].toLowerCase()] = 1;
      drugs.forEach(function (d) { seenEg[d.generic.toLowerCase()] = 1; });
      var egAdded = 0;
      for (var e2 = 0; e2 < state.eg.length && egAdded < 60; e2++) {
        var ed = state.eg[e2];
        var el = ed.g.toLowerCase();
        if (el.indexOf(q) === -1 || seenEg[el]) continue;
        seenEg[el] = 1; egAdded++;
        rows.push('<li><button class="drug-row" data-egidx="' + e2 + '" type="button">' +
          '<span class="gen">' + esc(ed.g) + '</span>' +
          '<span class="brand">' + esc(ed.b[0] || '') + '</span>' +
          '<span class="cat">Egypt</span></button></li>');
      }
    }
    $('#noResults').classList.toggle('hidden', rows.length > 0);
    ul.innerHTML = rows.join('');
    ul.querySelectorAll('.drug-row').forEach(function (b) {
      if (b.dataset.ix !== undefined) {
        b.addEventListener('click', function () { openIxDrug(+b.dataset.ix); });
      } else if (b.dataset.egidx !== undefined) {
        b.addEventListener('click', function () { egOpen(state.eg[+b.dataset.egidx]); });
      } else {
        b.addEventListener('click', function () { openDrug(byId[b.dataset.id]); });
      }
    });
  }

  function ensureLabels() {
    if (labelsDb) return Promise.resolve(labelsDb);
    if (labelsLoading) return labelsLoading;
    labelsLoading = loadGzJson('data/labels.json').then(function (raw) {
      var map = raw.map || {};
      var idx = {};
      Object.keys(map).forEach(function (k) {
        var e = map[k];
        idx[k.toLowerCase()] = e;
        var base = k.split('(')[0].trim().toLowerCase();
        if (base && !idx[base]) idx[base] = e;
        if (e.gn) {
          String(e.gn).split(';').forEach(function (g) {
            var gl = g.trim().toLowerCase();
            if (gl && !idx[gl]) idx[gl] = e;
          });
        }
      });
      labelsDb = { idx: idx, src: raw.src || 'DailyMed' };
      return labelsDb;
    });
    return labelsLoading;
  }

  function labelFor(name) {
    if (!labelsDb) return null;
    var l = String(name || '').toLowerCase();
    if (labelsDb.idx[l]) return labelsDb.idx[l];
    var base = l.split('(')[0].trim();
    return labelsDb.idx[base] || null;
  }

  function block(label, text) {
    if (!text) return '';
    return '<div class="dlg-block"><h3>' + esc(label) + '</h3><p>' + esc(text) + '</p></div>';
  }

  function labelShort(e) {
    var html = '';
    html += block(t('lblDoseShort'), e.dose_short);
    html += block(t('lblFood'), e.food);
    html += block(t('lblSide'), e.side_short);
    html += block(t('lblStr'), e.str);
    return html;
  }

  function labelHtml(e) {
    if (!e) return '';
    var rows = [
      ['lblUse2', e.use], ['lblDose', e.dose], ['lblStr', e.str], ['lblForms', e.forms],
      ['lblPop', e.pop], ['lblPreg', e.preg], ['lblLac', e.lac], ['lblGer', e.ger],
      ['lblPed', e.ped], ['lblBox', e.box], ['lblCi', e.ci], ['lblWarn', e.warn],
      ['lblSide', e.side], ['lblInter', e.inter]
    ];
    var html = '';
    rows.forEach(function (r) {
      if (r[1]) html += '<div class="dlg-block"><h3>' + esc(t(r[0]) || r[0]) + '</h3><p>' + esc(r[1]) + '</p></div>';
    });
    if (e.t) html += '<p class="src">' + esc(t('lblSrc')) + ' ' + esc(e.t) + '</p>';
    return html;
  }

  function attachLabel(host, name) {
    ensureLabels().then(function () {
      var e = labelFor(name);
      if (!e) return;
      var short = labelShort(e);
      var full = labelHtml(e);
      var html = '';
      if (short) {
        html += short + '<button type="button" class="ghost more-btn">' + esc(t('showMore')) + '</button>';
        html += '<div class="full hidden">' + full + '</div>';
      } else {
        html += full;
      }
      host.insertAdjacentHTML('beforeend', html);
      var btn = host.querySelector('.more-btn');
      if (btn) {
        btn.addEventListener('click', function () {
          var box = host.querySelector('.full');
          var hidden = box.classList.toggle('hidden');
          btn.textContent = hidden ? t('showMore') : t('showLess');
        });
      }
    }).catch(function () {});
  }

  function openIxDrug(i) {
    var name = ixDb.names[i];
    var eg = egFind(name);
    $('#dlgTitle').textContent = name;
    var parts = [];
    parts.push('<div class="dlg-block"><h3>' + esc(t('generic')) + '</h3><p>' + esc(name) + '</p></div>');
    if (eg) {
      if (eg.c) parts.push('<div class="dlg-block"><h3>' + esc(t('category')) + '</h3><p>' + esc(eg.c) + '</p></div>');
      if (eg.s && eg.s.length) {
        parts.push('<div class="dlg-block"><h3>' + esc(t('egStr')) + '</h3><p>' +
          eg.s.map(function (x) { return '<span class="brand-chip">' + esc(x) + '</span>'; }).join(' ') + '</p></div>');
      }
      parts.push('<div class="dlg-block"><h3>' + esc(t('egBrands')) + '</h3><p>' +
        eg.b.map(function (b) { return '<span class="brand-chip">' + esc(b) + '</span>'; }).join('') + '</p></div>');
    }
    parts.push('<div class="dlg-block"><h3>Interactions</h3><p>Use the Interactions tab to check this drug against another one.</p></div>');
    parts.push('<a class="dlg-link" href="' + dailyLink(name) + '" target="_blank" rel="noopener">' + esc(t('more')) + '</a>');
    var body = $('#dlgBody');
    body.innerHTML = parts.join('');
    attachLabel(body, name);
    var dlg = $('#drugDialog');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function openDrug(d) {
    $('#dlgTitle').textContent = d.generic;
    var body = '';
    body += '<div class="dlg-block"><h3>' + esc(t('generic')) + '</h3><p>' + esc(d.generic_ar) + '</p></div>';
    body += '<div class="dlg-block"><h3>' + esc(t('brands')) + '</h3><p>' +
      d.brands.map(function (b) { return '<span class="brand-chip">' + esc(b) + '</span>'; }).join('') + '</p></div>';
    body += '<div class="dlg-block"><h3>' + esc(t('category')) + '</h3><p>' + esc(d.category_en) + '</p></div>';
    body += '<div class="dlg-block"><h3>' + esc(t('use')) + '</h3><p>' + esc(d.use_en) + '</p></div>';
    body += '<div class="dlg-block warn"><h3>' + esc(t('warnings')) + '</h3><p>' + esc(d.warn_en) + '</p></div>';
    body += '<a class="dlg-link" href="' + dailyLink(d.generic) + '" target="_blank" rel="noopener">' + esc(t('more')) + '</a>';
    $('#dlgBody').innerHTML = body;
    attachLabel($('#dlgBody'), d.generic);
    var dlg = $('#drugDialog');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function ensureIx() {
    if (ixDb) return Promise.resolve(ixDb);
    if (ixLoading) return ixLoading;
    ixLoading = loadGzJson('data/ix.json').then(function (raw) {
      var names = raw.drugs || [];
      var low = names.map(function (n) { return n.toLowerCase(); });
      var map = new Map();
      (raw.ix || '').split(';').forEach(function (row) {
        if (!row) return;
        var p = row.split(',');
        if (p.length < 3) return;
        var a = +p[0], b = +p[1], lvl = +p[2];
        map.set(a < b ? a + ':' + b : b + ':' + a, lvl);
      });
      ixDb = { names: names, low: low, map: map, src: raw.src || 'DDInter 2.0', n: map.size };
      return ixDb;
    });
    return ixLoading;
  }

  function guessIndex(text, db) {
    var q = String(text || '').trim().toLowerCase();
    if (!q) return -1;
    var i = db.low.indexOf(q);
    if (i >= 0) return i;
    var exact = db.names.findIndex(function (n) { return n.toLowerCase().replace(/\s*\(.*\)$/, '') === q; });
    if (exact >= 0) return exact;
    for (i = 0; i < db.low.length; i++) {
      if (db.low[i].indexOf(q) === 0) return i;
    }
    for (i = 0; i < db.low.length; i++) {
      if (db.low[i].indexOf(q) !== -1) return i;
    }
    return -1;
  }

  function curated(a, b) {
    var al = a.toLowerCase(), bl = b.toLowerCase();
    return interactions.find(function (x) {
      var xa = (x.generic_a || x.a).toLowerCase(), xb = (x.generic_b || x.b).toLowerCase();
      return (xa === al && xb === bl) || (xa === bl && xb === al);
    }) || null;
  }

  function checkIx() {
    var aText = $('#ixA').value, bText = $('#ixB').value;
    var box = $('#ixResult');
    if (!aText.trim() || !bText.trim()) return;
    box.innerHTML = '<div class="ix-card"><p>' + esc(t('egLoading')) + '</p></div>';
    ensureIx().then(function (db) {
      var ia = guessIndex(aText, db), ib = guessIndex(bText, db);
      if (ia < 0 || ib < 0) {
        var missing = ia < 0 ? aText : bText;
        box.innerHTML = '<div class="ix-card"><p>' + esc(t('unknownDrug').replace('X', missing || '')) + '</p></div>';
        return;
      }
      if (ia === ib) {
        box.innerHTML = '<div class="ix-card"><p>' + esc(t('sameDrug')) + '</p></div>';
        return;
      }
      var nameA = db.names[ia], nameB = db.names[ib];
      var key = ia < ib ? ia + ':' + ib : ib + ':' + ia;
      var lvl = db.map.get(key);
      var cur = curated(nameA, nameB);
      var names = nameA + ' + ' + nameB;
      var sev = lvl === undefined ? 'none' : SEV[lvl];
      if (cur && cur.safe) sev = 'none';
      var badge = sev === 'none' ? t('none') : t(sev);
      var html = '<div class="ix-card">' +
        '<span class="ix-badge sev-' + esc(sev) + '">' + esc(badge) + '</span>' +
        '<h3>' + esc(names) + '</h3>';
      if (cur && cur.safe) {
        html += '<p>' + esc(t('safePair')) + '</p>';
      } else if (sev === 'none') {
        html += '<p>' + esc(t('noIx')) + '</p>';
      }
      if (sev !== 'none' && !cur) {
        html += '<div class="ix-detail"><b>' + esc(t('whatToExpect')) + ':</b> ' + esc(t('exp_' + sev) || '') + '</div>';
      }
      if (cur) {
        if (cur.en) html += '<p>' + esc(cur.en) + '</p>';
        if (cur.mech_en) html += '<div class="ix-detail"><b>' + esc(t('reason')) + ':</b> ' + esc(cur.mech_en) + '</div>';
        if (cur.risk_en) html += '<div class="ix-detail"><b>' + esc(t('effect')) + ':</b> ' + esc(cur.risk_en) + '</div>';
        if (cur.mgmt_en) html += '<div class="ix-detail"><b>' + esc(t('mgmt')) + ':</b> ' + esc(cur.mgmt_en) + '</div>';
      }
      if (!cur) html += '<p class="src">' + esc(t('checkElsewhere')) + '</p>';
      html += '<a class="dlg-link" href="https://www.drugs.com/search.php?searchterm=' +
        encodeURIComponent(nameA + ' ' + nameB) + '" target="_blank" rel="noopener">' + esc(t('details')) + '</a> ';
      if (!cur) html += '<a class="dlg-link" href="https://reference.medscape.com/drug-interactionchecker" target="_blank" rel="noopener">' + esc(t('medscape')) + '</a>';
      html += '<p class="src">' + esc(db.src) + ' (CC BY-NC-SA 4.0)' + (sev === 'none' ? '' : ', level: ' + esc(sev)) + '</p></div>';
      box.innerHTML = html;
    }).catch(function () {
      box.innerHTML = '<div class="ix-card"><p>' + esc(t('egFailed')) + '</p></div>';
    });
  }

  function namePool() {
    var out = [];
    if (ixDb) out = out.concat(ixDb.names);
    drugs.forEach(function (d) { out.push(d.generic); });
    state.eg.forEach(function (d) { out.push(d.g); });
    return out;
  }

  function suggestFor(inputId, listId, getPool) {
    var input = $('#' + inputId), list = $('#' + listId);
    if (!input || !list) return;
    function hide() { list.innerHTML = ''; list.style.display = 'none'; }
    function render() {
      var q = input.value.trim().toLowerCase();
      if (q.length < 2) { hide(); return; }
      var pool = getPool();
      var exact = [], starts = [], contains = [];
      for (var i = 0; i < pool.length && exact.length < 8; i++) {
        var n = pool[i];
        var l = n.toLowerCase();
        if (l === q) { exact.push(n); continue; }
        if (l.indexOf(q) === 0) { starts.push(n); continue; }
        if (l.indexOf(' ' + q) !== -1 || l.indexOf('+' + q) !== -1) { contains.push(n); continue; }
        if (l.indexOf(q) !== -1 && l.indexOf('+') === -1) contains.push(n);
      }
      var merged = exact.concat(starts, contains), out = [], seenOut = {};
      for (var j = 0; j < merged.length && out.length < 10; j++) {
        var key = merged[j].toLowerCase();
        if (seenOut[key]) continue;
        seenOut[key] = 1;
        out.push(merged[j]);
      }
      if (!out.length) { hide(); return; }
      list.innerHTML = out.map(function (n) {
        return '<div class="sug-item" data-v="' + esc(n) + '">' + esc(n) + '</div>';
      }).join('');
      list.style.display = 'block';
      list.querySelectorAll('.sug-item').forEach(function (it) {
        it.addEventListener('mousedown', function (e) {
          e.preventDefault();
          input.value = it.dataset.v;
          if (input.id === 'search') { state.q = input.value; renderList(); }
          if (input.id === 'egSearch') { state.egq = input.value; egRenderList(); }
          hide();
        });
      });
    }
    input.addEventListener('input', render);
    input.addEventListener('focus', function () {
      if (input.id === 'ixA' || input.id === 'ixB') ensureIx().then(render);
      else render();
    });
    input.addEventListener('blur', function () { setTimeout(hide, 120); });
  }

  function egParseCsv(text) {
    var lines = text.split('\n');
    var head = lines[0].split(',');
    var iName = head.indexOf('scientific_name');
    var iBrand = head.indexOf('commercial_name_en');
    var iClass = head.indexOf('drug_class');
    if (iName < 0) return [];
    var seen = {}, out = [];
    for (var i = 1; i < lines.length; i++) {
      var line = lines[i];
      if (!line) continue;
      var cols = line.split(',');
      var name = (cols[iName] || '').trim();
      if (!name) continue;
      if (/[0-9\/]/.test(name)) continue;
      if (name.length < 3 || name.length > 80) continue;
      if (!/^[A-Za-z ()\,.\-+]+$/.test(name)) continue;
      var key = name.toUpperCase();
      var brand = (cols[iBrand] || '').trim();
      if (!seen[key]) { seen[key] = { g: name, b: [], s: [], c: '' }; out.push(seen[key]); }
      var cls = iClass >= 0 ? (cols[iClass] || '').trim() : '';
      if (cls && !seen[key].c && cls.length < 80) seen[key].c = cls;
      if (brand && seen[key].b.length < 2 && seen[key].b.indexOf(brand) === -1) seen[key].b.push(brand);
      var re = /(\d+(?:\.\d+)?\s?(?:MG|MCG|G|ML|IU|%))(?:\s?\/\s?(?:\d+(?:\.\d+)?\s?(?:ML|G)))?/gi;
      var m;
      while ((m = re.exec(brand)) !== null) {
        var sv = m[0].toUpperCase().replace(/\s+/g, ' ');
        if (seen[key].s.indexOf(sv) === -1 && seen[key].s.length < 12) seen[key].s.push(sv);
      }
    }
    out.sort(function (a, b) { return a.g.localeCompare(b.g); });
    return out;
  }

  function egSave() {
    try { localStorage.setItem(EG_KEY, JSON.stringify(state.eg)); } catch (e) {}
  }

  function egRestore() {
    try {
      var raw = localStorage.getItem(EG_KEY);
      if (raw) { state.eg = JSON.parse(raw); return true; }
    } catch (e) {}
    return false;
  }

  function egRenderList() {
    var q = state.egq.trim().toLowerCase();
    var list = state.eg;
    if (q) {
      list = list.filter(function (d) {
        if (d.g.toLowerCase().indexOf(q) !== -1) return true;
        return d.b.some(function (b) { return b.toLowerCase().indexOf(q) !== -1; });
      });
    }
    var ul = $('#egList');
    var slice = list.slice(0, 200);
    ul.innerHTML = slice.map(function (d, idx) {
      return '<li><button class="drug-row" data-eg="' + idx + '" type="button">' +
        '<span class="gen">' + esc(d.g) + '</span>' +
        '<span class="brand">' + esc(d.b[0] || '') + '</span></button></li>';
    }).join('');
    ul.querySelectorAll('.drug-row').forEach(function (btn) {
      btn.addEventListener('click', function () { egOpen(list[+btn.dataset.eg]); });
    });
    $('#egCount').textContent = list.length + ' / ' + state.eg.length;
  }

  function egOpen(d) {
    $('#dlgTitle').textContent = d.g;
    var short = '';
    if (d.s && d.s.length) {
      short += '<div class="dlg-block"><h3>' + esc(t('egStr')) + '</h3><p>' +
        d.s.map(function (x) { return '<span class="brand-chip">' + esc(x) + '</span>'; }).join(' ') + '</p></div>';
    }
    if (d.b.length) {
      short += '<div class="dlg-block"><h3>' + esc(t('egBrands')) + '</h3><p>' +
        d.b.map(function (b) { return '<span class="brand-chip">' + esc(b) + '</span>'; }).join('') + '</p></div>';
    }
    var full = '<a class="dlg-link" href="' + dailyLink(d.g) + '" target="_blank" rel="noopener">' + esc(t('more')) + '</a> ';
    full += '<a class="dlg-link" href="https://eservices.edaegypt.gov.eg/EDASearch/SearchRegDrugs.aspx" target="_blank" rel="noopener">' + esc(t('egEda')) + '</a>';
    var body = $('#dlgBody');
    body.innerHTML = short + '<button type="button" class="ghost more-btn">' + esc(t('showMore')) + '</button>' +
      '<div class="full hidden">' + full + '</div>';
    var btn = body.querySelector('.more-btn');
    btn.addEventListener('click', function () {
      var box = body.querySelector('.full');
      var hidden = box.classList.toggle('hidden');
      btn.textContent = hidden ? t('showMore') : t('showLess');
    });
    var dlg = $('#drugDialog');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function egFetchCsv(urls) {
    if (!urls.length) return Promise.reject(new Error('no source'));
    return fetch(urls[0]).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    }).catch(function () { return egFetchCsv(urls.slice(1)); });
  }

  function egLoad(btn) {
    btn.disabled = true;
    btn.textContent = t('egLoading');
    egFetchCsv([EG_SRC].concat(EG_FALLBACKS)).then(function (txt) {
      state.eg = egParseCsv(txt);
      egSave();
      btn.classList.add('hidden');
      $('#egTools').classList.remove('hidden');
      $('#egSearch').value = '';
      state.egq = '';
      $('#egLoaded').textContent = t('egLoaded').replace('X', state.eg.length);
      egRenderList();
    }).catch(function () {
      btn.disabled = false;
      btn.textContent = t('egLoad');
      $('#egLoaded').textContent = t('egFailed');
    });
  }

  function showView(v) {
    state.view = v;
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('active', b.dataset.view === v); });
    ['drugs', 'interactions', 'egypt', 'sections'].forEach(function (k) {
      $('#view-' + k).classList.toggle('hidden', k !== v);
    });
  }

  function init() {
    applyText();
    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { showView(b.dataset.view); });
    });
    $('#search').addEventListener('input', function (e) { state.q = e.target.value; renderList(); });
    $('#egBtn').addEventListener('click', function () { egLoad($('#egBtn')); });
    $('#egSearch').addEventListener('input', function (e) { state.egq = e.target.value; egRenderList(); });
    if (egRestore()) {
      $('#egBtn').classList.add('hidden');
      $('#egTools').classList.remove('hidden');
      $('#egLoaded').textContent = t('egLoaded').replace('X', state.eg.length);
      egRenderList();
    }
    $('#ixCheck').addEventListener('click', checkIx);
    $('#dlgClose').addEventListener('click', function () { $('#drugDialog').close(); });

    loadGzJson('data/drugs.json').then(function (d) {
      drugs = d;
      drugs.forEach(function (x) {
        x.hay = [x.generic, x.generic_ar, x.brands.join(' '), x.id].join(' ').toLowerCase();
        byId[x.id] = x;
      });
      return loadGzJson('data/interactions.json');
    }).then(function (x) {
      interactions = x;
      interactions.forEach(function (e) {
        e.generic_a = byId[e.a] ? byId[e.a].generic : e.a;
        e.generic_b = byId[e.b] ? byId[e.b].generic : e.b;
      });
      renderChips(); renderList();
      ensureIx().then(function () {
        suggestFor('search', 'sugSearch', namePool);
        suggestFor('egSearch', 'sugEg', function () { return state.eg.map(function (d) { return d.g; }); });
        suggestFor('ixA', 'sugA', namePool);
        suggestFor('ixB', 'sugB', namePool);
      });
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
