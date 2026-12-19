(function () {
  'use strict';

  var T = {
    tagline: 'Offline drug guide - for healthcare professionals only',
    tabs: { drugs: 'Drugs', interactions: 'Interactions', egypt: 'Egypt index', sections: 'Sections' },
    search: 'Search generic or brand name...',
    all: 'All',
    noResults: 'No drug matches that name',
    generic: 'Generic name', brands: 'Common brand names', category: 'Category',
    use: 'Use', warnings: 'Warnings', more: 'Read more on DailyMed',
    egTitle: 'Egypt drug index',
    egIntro: 'Every registered scientific name in the Egyptian market (from the EDA registry). Downloads once, then works offline.',
    egLoad: 'Download index',
    egLoading: 'Downloading and indexing...',
    egLoaded: 'Ready - X scientific names',
    egSearch: 'Search by scientific name...',
    egBrands: 'Egyptian brand names',
    egEda: 'Check registration on the EDA site',
    egFailed: 'The download failed. Check your connection and try again.',
    ixTitle: 'Drug interaction check',
    ixHint: 'Type two drugs (generic or brand) to see if a known interaction exists',
    lblA: 'First drug', lblB: 'Second drug', check: 'Check interaction',
    unknownDrug: 'Drug "X" is not in the database - try the generic or brand name',
    sameDrug: 'You picked the same drug twice',
    noIx: 'No known interaction in the database for this pair - check with a pharmacist',
    none: 'No known interaction',
    reason: 'Reason', effect: 'Expected effect', details: 'More details',
    note: 'For healthcare professionals only - information only, not a substitute for clinical judgement',
    sectionsTitle: 'Medical sectors',
    pharmacy: 'Pharmacy', nursing: 'Nursing', medicine: 'Medicine', dentistry: 'Dentistry',
    pharmacyText: 'The full drug database: search, categories and interaction check',
    soon: 'Coming soon',
    daily: 'DailyMed'
  };

  var SEV = {
    contraindicated: 'Contraindicated',
    major: 'Major',
    moderate: 'Moderate',
    minor: 'Minor'
  };

  var drugs = [], interactions = [], byId = {};
  var state = { view: 'drugs', cat: 'all', q: '', eg: [], egq: '' };
  var EG_SRC = './data/egyptian-drugs.csv';
  var EG_FALLBACKS = [
    'https://cdn.jsdelivr.net/gh/karem505/egyptian-drug-database@main/data/egyptian-drugs.csv',
    'https://raw.githubusercontent.com/karem505/egyptian-drug-database/main/data/egyptian-drugs.csv'
  ];
  var EG_KEY = 'mg-eg-index-v1';

  function $(s) { return document.querySelector(s); }
  function t(k) { return T[k]; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function loadJson(path) {
    if ('DecompressionStream' in window) {
      return fetch(path + '.b64').then(function (r) { return r.text(); }).then(function (b64) {
        var bin = Uint8Array.from(atob(b64.trim()), function (c) { return c.charCodeAt(0); });
        var stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Response(stream).json();
      });
    }
    return fetch(path).then(function (r) { return r.json(); });
  }

  function dailyLink(dr) {
    var name = dr.generic.replace(/\s*\(.*\)\s*$/, '');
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
      if (state.cat !== 'all' && d.category !== state.cat) return false;
      if (!q) return true;
      return d.hay.indexOf(q) !== -1;
    });
  }

  function renderList() {
    var list = filtered();
    var ul = $('#drugList');
    $('#noResults').classList.toggle('hidden', list.length > 0);
    ul.innerHTML = list.map(function (d) {
      return '<li><button class="drug-row" data-id="' + esc(d.id) + '" type="button">' +
        '<span class="gen">' + esc(d.generic) + '</span>' +
        '<span class="brand">' + esc(d.generic_ar) + ' - ' + esc(d.brands.join(', ')) + '</span>' +
        '<span class="cat">' + esc(d.category_en) + '</span></button></li>';
    }).join('');
    ul.querySelectorAll('.drug-row').forEach(function (b) {
      b.addEventListener('click', function () { openDrug(byId[b.dataset.id]); });
    });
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
    body += '<a class="dlg-link" href="' + dailyLink(d) + '" target="_blank" rel="noopener">' + esc(t('more')) + '</a>';
    $('#dlgBody').innerHTML = body;
    var dlg = $('#drugDialog');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function findDrug(text) {
    var q = String(text || '').trim().toLowerCase();
    if (!q) return null;
    var exact = drugs.find(function (d) {
      return d.id === q || d.generic.toLowerCase() === q || d.generic_ar === q ||
        d.brands.some(function (b) { return b.toLowerCase() === q; });
    });
    if (exact) return exact;
    var part = drugs.find(function (d) {
      return d.generic.toLowerCase().indexOf(q) !== -1 || d.generic_ar.indexOf(q) !== -1 ||
        d.brands.some(function (b) { return b.toLowerCase().indexOf(q) !== -1; });
    });
    return part || null;
  }

  function suggestFor(inputId, listId) {
    var input = $('#' + inputId), list = $('#' + listId);
    function hide() { list.innerHTML = ''; list.style.display = 'none'; }
    function render() {
      var q = input.value.trim().toLowerCase();
      if (q.length < 2) { hide(); return; }
      var seen = {}, out = [];
      function add(label, sub) {
        var k = label.toLowerCase();
        if (seen[k]) return;
        seen[k] = 1;
        out.push({ l: label, s: sub || '' });
      }
      drugs.forEach(function (d) {
        if (d.hay.indexOf(q) !== -1) add(d.generic, d.brands[0] || '');
      });
      state.eg.forEach(function (d) {
        if (out.length > 40) return;
        if (d.g.toLowerCase().indexOf(q) === 0 || d.g.toLowerCase().indexOf(' ' + q) !== -1) add(d.g, d.b[0] || '');
      });
      out = out.slice(0, 8);
      if (!out.length) { hide(); return; }
      list.innerHTML = out.map(function (o) {
        return '<div class="sug-item" data-v="' + esc(o.l) + '">' + esc(o.l) +
          (o.s ? '<span class="sug-sub">' + esc(o.s) + '</span>' : '') + '</div>';
      }).join('');
      list.style.display = 'block';
      list.querySelectorAll('.sug-item').forEach(function (it) {
        it.addEventListener('mousedown', function (e) {
          e.preventDefault();
          input.value = it.dataset.v;
          hide();
        });
      });
    }
    input.addEventListener('input', render);
    input.addEventListener('focus', render);
    input.addEventListener('blur', function () { setTimeout(hide, 120); });
  }

  function checkIx() {
    var aText = $('#ixA').value, bText = $('#ixB').value;
    var box = $('#ixResult');
    var a = findDrug(aText), b = findDrug(bText);
    if (!a || !b) {
      var missing = !a ? aText : bText;
      box.innerHTML = '<div class="ix-card"><p>' + esc(t('unknownDrug').replace('X', missing || '')) + '</p></div>';
      return;
    }
    if (a.id === b.id) {
      box.innerHTML = '<div class="ix-card"><p>' + esc(t('sameDrug')) + '</p></div>';
      return;
    }
    var found = interactions.find(function (x) {
      return (x.a === a.id && x.b === b.id) || (x.a === b.id && x.b === a.id);
    });
    var names = a.generic + ' + ' + b.generic;
    if (!found) {
      box.innerHTML = '<div class="ix-card">' +
        '<span class="ix-badge sev-none">' + esc(t('none')) + '</span>' +
        '<h3>' + esc(names) + '</h3><p>' + esc(t('noIx')) + '</p></div>';
      return;
    }
    var lbl = SEV[found.severity] || found.severity;
    var html = '<div class="ix-card">' +
      '<span class="ix-badge sev-' + esc(found.severity) + '">' + esc(lbl) + '</span>' +
      '<h3>' + esc(names) + '</h3>' +
      '<p>' + esc(found.en) + '</p>';
    if (found.mech_en) {
      html += '<div class="ix-detail"><b>' + esc(t('reason')) + ':</b> ' + esc(found.mech_en) + '</div>';
    }
    if (found.risk_en) {
      html += '<div class="ix-detail"><b>' + esc(t('effect')) + ':</b> ' + esc(found.risk_en) + '</div>';
    }
    if (found.link) {
      html += '<a class="dlg-link" href="' + esc(found.link) + '" target="_blank" rel="noopener">' + esc(t('details')) + '</a>';
    }
    html += '<p class="src">' + esc(found.source) + '</p></div>';
    box.innerHTML = html;
  }

  /* Egypt index (EDA registry, downloaded once) */

  function egParseCsv(text) {
    var lines = text.split('\n');
    var head = lines[0].split(',');
    var iName = head.indexOf('scientific_name');
    var iBrand = head.indexOf('commercial_name_en');
    if (iName < 0) return [];
    var seen = {}, out = [];
    for (var i = 1; i < lines.length; i++) {
      var line = lines[i];
      if (!line) continue;
      var cols = line.split(',');
      var name = (cols[iName] || '').trim();
      if (!name || name.indexOf('+') !== -1) continue;
      if (/[0-9\/]/.test(name)) continue;
      if (name.length < 3 || name.length > 48) continue;
      if (!/^[A-Za-z ()\,.\-]+$/.test(name)) continue;
      var key = name.toUpperCase();
      var brand = (cols[iBrand] || '').trim();
      if (!seen[key]) { seen[key] = { g: name, b: [] }; out.push(seen[key]); }
      if (brand && seen[key].b.length < 2 && seen[key].b.indexOf(brand) === -1) seen[key].b.push(brand);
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
    var body = '';
    if (d.b.length) {
      body += '<div class="dlg-block"><h3>' + esc(t('egBrands')) + '</h3><p>' +
        d.b.map(function (b) { return '<span class="brand-chip">' + esc(b) + '</span>'; }).join('') + '</p></div>';
    }
    body += '<a class="dlg-link" href="' + dailyLink({ generic: d.g }) + '" target="_blank" rel="noopener">' + esc(t('more')) + '</a> ';
    body += '<a class="dlg-link" href="https://eservices.edaegypt.gov.eg/EDASearch/SearchRegDrugs.aspx" target="_blank" rel="noopener">' + esc(t('egEda')) + '</a>';
    $('#dlgBody').innerHTML = body;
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
    suggestFor('ixA', 'sugA');
    suggestFor('ixB', 'sugB');
    $('#dlgClose').addEventListener('click', function () { $('#drugDialog').close(); });

    loadJson('data/drugs.json').then(function (d) {
      drugs = d;
      drugs.forEach(function (x) {
        x.hay = [x.generic, x.generic_ar, x.brands.join(' '), x.id].join(' ').toLowerCase();
        byId[x.id] = x;
      });
      return loadJson('data/interactions.json');
    }).then(function (x) {
      interactions = x;
      renderChips(); renderList();
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
