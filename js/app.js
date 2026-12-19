(function () {
  'use strict';

  var STR = {
    ar: {
      tagline: 'دليل دواء أوفلاين — للاستعلام فقط',
      tabs: { drugs: 'الأدوية', interactions: 'تداخل الأدوية', sections: 'الأقسام' },
      search: 'ابحث بالاسم العلمي أو التجاري...',
      all: 'الكل',
      noResults: 'مفيش دواء بالاسم ده',
      generic: 'الاسم العلمي', brands: 'أسماء تجارية شائعة', category: 'التصنيف',
      use: 'الاستخدام', warnings: 'تنبيهات', more: 'اقرأ المزيد على DailyMed ↗',
      ixTitle: 'فحص تداخل الأدوية',
      ixHint: 'اكتب اسم دوائين (علمي أو تجاري) وشوف هل في تداخل معروف بينهم',
      lblA: 'الدواء الأول', lblB: 'الدواء الثاني', check: 'افحص التداخل',
      unknownDrug: 'مش لاقي الدواء "X" في القاعدة — جرّب الاسم العلمي أو التجاري',
      sameDrug: 'اخترت نفس الدواء مرتين',
      noIx: 'مفيش تداخل معروف بينهم في قاعدة البيانات — اسأل الصيدلي للتأكيد',
      sectionsTitle: 'أقسام القطاع الطبي',
      pharmacy: 'الصيدلة', nursing: 'التمريض', medicine: 'الطب البشري', dentistry: 'طب الأسنان',
      pharmacyText: 'قاعدة الأدوية كاملة: بحث، تصنيفات وفحص تداخل',
      soon: 'قريبًا',
      discTitle: 'تنبيه مهم',
      discText: 'المحتوى هنا للتوعية والمعلومة العامة فقط، ومش بديل عن الطبيب أو الصيدلي. الجرعات والتشخيص قرار الطبيب المعالج.',
      discOk: 'فهمت', daily: 'DailyMed'
    },
    en: {
      tagline: 'Offline drug guide — information only',
      tabs: { drugs: 'Drugs', interactions: 'Interactions', sections: 'Sections' },
      search: 'Search generic or brand name...',
      all: 'All',
      noResults: 'No drug matches that name',
      generic: 'Generic name', brands: 'Common brand names', category: 'Category',
      use: 'Use', warnings: 'Warnings', more: 'Read more on DailyMed ↗',
      ixTitle: 'Drug interaction check',
      ixHint: 'Type two drugs (generic or brand) to see if a known interaction exists',
      lblA: 'First drug', lblB: 'Second drug', check: 'Check interaction',
      unknownDrug: 'Drug "X" is not in the database — try the generic or brand name',
      sameDrug: 'You picked the same drug twice',
      noIx: 'No known interaction in the database for this pair — confirm with a pharmacist',
      sectionsTitle: 'Medical sectors',
      pharmacy: 'Pharmacy', nursing: 'Nursing', medicine: 'Medicine', dentistry: 'Dentistry',
      pharmacyText: 'The full drug database: search, categories and interaction check',
      soon: 'Coming soon',
      discTitle: 'Important notice',
      discText: 'This content is for general information and education only and is not a substitute for a doctor or pharmacist.',
      discOk: 'Got it', daily: 'DailyMed'
    }
  };

  var SEV = {
    contraindicated: { ar: 'ممنوع', en: 'Contraindicated' },
    major: { ar: 'تداخل خطير', en: 'Major' },
    moderate: { ar: 'تداخل متوسط', en: 'Moderate' },
    minor: { ar: 'تداخل بسيط', en: 'Minor' }
  };

  var drugs = [], interactions = [], byId = {};
  var state = { lang: localStorage.getItem('mg-lang') || 'ar', view: 'drugs', cat: 'all', q: '' };

  function $(s) { return document.querySelector(s); }
  function t(k) { return STR[state.lang][k]; }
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

  function applyLang() {
    var L = state.lang;
    document.documentElement.lang = L;
    document.documentElement.dir = (L === 'ar') ? 'rtl' : 'ltr';
    $('#langBtn').textContent = (L === 'ar') ? 'EN' : 'ع';
    $('#tagline').textContent = t('tagline');
    document.querySelectorAll('.tab').forEach(function (b) { b.textContent = t('tabs')[b.dataset.view]; });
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
    $('#discTitle').textContent = t('discTitle');
    $('#discText').textContent = t('discText');
    $('#discOk').textContent = t('discOk');
  }

  function renderChips() {
    var cats = {};
    drugs.forEach(function (d) { cats[d.category] = d.category_ar; });
    var html = '<button class="chip' + (state.cat === 'all' ? ' active' : '') + '" data-cat="all">' + esc(t('all')) + '</button>';
    Object.keys(cats).forEach(function (c) {
      var label = state.lang === 'ar' ? cats[c] : (drugs.find(function (d) { return d.category === c; }).category_en || c);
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
      var name = state.lang === 'ar' ? d.generic_ar : d.generic;
      var alt = state.lang === 'ar' ? d.generic : d.generic_ar;
      var cat = state.lang === 'ar' ? d.category_ar : d.category_en;
      return '<li><button class="drug-row" data-id="' + esc(d.id) + '" type="button">' +
        '<span class="gen">' + esc(name) + '</span>' +
        '<span class="brand">' + esc(alt) + ' — ' + esc(d.brands.join('، ')) + '</span>' +
        '<span class="cat">' + esc(cat) + '</span></button></li>';
    }).join('');
    ul.querySelectorAll('.drug-row').forEach(function (b) {
      b.addEventListener('click', function () { openDrug(byId[b.dataset.id]); });
    });
  }

  function openDrug(d) {
    var L = state.lang;
    var name = L === 'ar' ? d.generic_ar : d.generic;
    var alt = L === 'ar' ? d.generic : d.generic_ar;
    $('#dlgTitle').textContent = name;
    var body = '';
    body += '<div class="dlg-block"><h3>' + esc(t('generic')) + '</h3><p>' + esc(alt) + '</p></div>';
    body += '<div class="dlg-block"><h3>' + esc(t('brands')) + '</h3><p>' +
      d.brands.map(function (b) { return '<span class="brand-chip">' + esc(b) + '</span>'; }).join('') + '</p></div>';
    body += '<div class="dlg-block"><h3>' + esc(t('category')) + '</h3><p>' + esc(L === 'ar' ? d.category_ar : d.category_en) + '</p></div>';
    body += '<div class="dlg-block"><h3>' + esc(t('use')) + '</h3><p>' + esc(L === 'ar' ? d.use_ar : d.use_en) + '</p></div>';
    body += '<div class="dlg-block warn"><h3>' + esc(t('warnings')) + '</h3><p>' + esc(L === 'ar' ? d.warn_ar : d.warn_en) + '</p></div>';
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
    var L = state.lang;
    var names = (L === 'ar' ? a.generic_ar + ' + ' + b.generic_ar : a.generic + ' + ' + b.generic);
    if (!found) {
      box.innerHTML = '<div class="ix-card">' +
        '<span class="ix-badge sev-none">' + esc(L === 'ar' ? 'لا يوجد تداخل معروف' : 'No known interaction') + '</span>' +
        '<h3>' + esc(names) + '</h3><p>' + esc(t('noIx')) + '</p></div>';
      return;
    }
    var lbl = SEV[found.severity] ? SEV[found.severity][L] : found.severity;
    box.innerHTML = '<div class="ix-card">' +
      '<span class="ix-badge sev-' + esc(found.severity) + '">' + esc(lbl) + '</span>' +
      '<h3>' + esc(names) + '</h3>' +
      '<p>' + esc(L === 'ar' ? found.ar : found.en) + '</p>' +
      '<p class="src">' + esc(found.source) + '</p></div>';
  }

  function showView(v) {
    state.view = v;
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('active', b.dataset.view === v); });
    ['drugs', 'interactions', 'sections'].forEach(function (k) {
      $('#view-' + k).classList.toggle('hidden', k !== v);
    });
  }

  function buildDatalist() {
    $('#drugOptions').innerHTML = drugs.map(function (d) {
      var label = state.lang === 'ar' ? d.generic_ar : d.generic;
      return '<option value="' + esc(label) + '">' + esc(label + ' — ' + d.brands[0]) + '</option>';
    }).join('');
  }

  function init() {
    applyLang();
    $('#langBtn').addEventListener('click', function () {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      localStorage.setItem('mg-lang', state.lang);
      applyLang(); renderChips(); renderList(); buildDatalist(); $('#ixResult').innerHTML = '';
    });
    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { showView(b.dataset.view); });
    });
    $('#search').addEventListener('input', function (e) { state.q = e.target.value; renderList(); });
    $('#ixCheck').addEventListener('click', checkIx);
    $('#dlgClose').addEventListener('click', function () { $('#drugDialog').close(); });
    $('#discOk').addEventListener('click', function () {
      localStorage.setItem('mg-disc', '1');
      $('#disclaimer').classList.add('hidden');
    });

    loadJson('data/drugs.json').then(function (d) {
      drugs = d;
      drugs.forEach(function (x) {
        x.hay = [x.generic, x.generic_ar, x.brands.join(' '), x.id].join(' ').toLowerCase();
        byId[x.id] = x;
      });
      return loadJson('data/interactions.json');
    }).then(function (x) {
      interactions = x;
      renderChips(); renderList(); buildDatalist();
      if (!localStorage.getItem('mg-disc')) $('#disclaimer').classList.remove('hidden');
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
