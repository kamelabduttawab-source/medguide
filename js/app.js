(function () {
  'use strict';

  var STR = {
    ar: {
      tagline: 'دليل دواء أوفلاين — للاستعلام فقط',
      tabs: { drugs: 'الأدوية', interactions: 'تداخل الأدوية', egypt: 'الدليل المصري', sections: 'الأقسام' },
      search: 'ابحث بالاسم العلمي أو التجاري...',
      all: 'الكل',
      noResults: 'مفيش دواء بالاسم ده',
      generic: 'الاسم العلمي', brands: 'أسماء تجارية شائعة', category: 'التصنيف',
      use: 'الاستخدام', warnings: 'تنبيهات', more: 'اقرأ المزيد على DailyMed ↗',
      egTitle: 'الدليل المصري للأدوية',
      egIntro: 'كل الأسماء العلمية المسجّلة في السوق المصري (مأخوذة من سجل هيئة الدواء). التحميل مرة واحدة (~٣.٦ ميجا) وبعدها يشتغل أوفلاين.',
      egLoad: 'تحميل الدليل',
      egLoading: 'بيحمّل ويفهرس...',
      egLoaded: 'جاهز — X اسم علمي',
      egSearch: 'ابحث بالاسم العلمي...',
      egBrands: 'أسماء تجارية في مصر',
      egEda: 'اتأكد من التسجيل على موقع هيئة الدواء ↗',
      egFailed: 'التحميل فشل. اتأكد من النت وجرب تاني.',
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
      tabs: { drugs: 'Drugs', interactions: 'Interactions', egypt: 'Egypt index', sections: 'Sections' },
      search: 'Search generic or brand name...',
      all: 'All',
      noResults: 'No drug matches that name',
      generic: 'Generic name', brands: 'Common brand names', category: 'Category',
      use: 'Use', warnings: 'Warnings', more: 'Read more on DailyMed ↗',
      egTitle: 'Egypt drug index',
      egIntro: 'Every registered scientific name in the Egyptian market (from the EDA registry). Downloads once (~3.6 MB), then works offline.',
      egLoad: 'Download index',
      egLoading: 'Downloading and indexing...',
      egLoaded: 'Ready — X scientific names',
      egSearch: 'Search by scientific name...',
      egBrands: 'Egyptian brand names',
      egEda: 'Check registration on the EDA site ↗',
      egFailed: 'The download failed. Check your connection and try again.',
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
  var state = { lang: localStorage.getItem('mg-lang') || 'ar', view: 'drugs', cat: 'all', q: '', eg: [], egq: '' };
  var EG_SRC = './data/egyptian-drugs.csv';
  var EG_FALLBACKS = [
    'https://cdn.jsdelivr.net/gh/karem505/egyptian-drug-database@main/data/egyptian-drugs.csv',
    'https://raw.githubusercontent.com/karem505/egyptian-drug-database/main/data/egyptian-drugs.csv'
  ];
  var EG_KEY = 'mg-eg-index-v1';

  function $(s) { return document.querySelector(s); }
  function t(k) { return STR[state.lang][k] || k; }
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
