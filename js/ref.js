(function () {
  'use strict';
  var REF_FOOD = [
    ['Bisphosphonates (alendronate, risedronate)', 'Any food, orange juice, coffee or mineral water lowers absorption. Take with plain water at least 30 minutes before the first meal or drink of the day.'],
    ['Grapefruit juice', 'Inhibits liver enzymes and raises levels of some statins (atorvastatin, simvastatin), calcium channel blockers (felodipine, nifedipine, nisoldipine), cyclosporine, oestrogens and some benzodiazepines (triazolam).'],
    ['Digoxin', 'Large amounts of oat bran and other fibre can reduce its absorption.'],
    ['MAO inhibitors (phenelzine, tranylcypromine)', 'Tyramine-rich foods (aged cheese, cured meat, liver, dried fish, yeast extracts, banana, avocado, soy sauce, red wine) can cause a severe rise in blood pressure. Avoid them.'],
    ['Tetracyclines and oral quinolones', 'Calcium (milk, dairy) and antacids reduce absorption. Take 1 hour before or 2 hours after food.'],
    ['Warfarin', 'Vitamin K rich foods (spinach, cauliflower, cabbage, liver) reduce its effect. Keep the daily amount steady rather than eliminating them.']
  ];
  var REF_DISEASE = [
    'Beta blockers (propranolol) can worsen asthma and can hide the warning signs of low blood sugar in diabetes.',
    'Decongestants (pseudoephedrine) can raise the pressure in glaucoma and worsen urinary retention with an enlarged prostate.',
    'NSAIDs can worsen peptic ulcer, kidney disease and heart failure.',
    'Anticholinergics can cause urinary retention in men with benign prostatic hyperplasia and worsen glaucoma.',
    'Corticosteroids raise blood sugar and can worsen diabetes control.'
  ];
  var MSD_URL = 'https://www.msdmanuals.com/ar/home/%D8%A7%D9%84%D8%A3%D8%AF%D9%88%D9%8A%D8%A9/%D8%A7%D9%84%D8%B9%D9%8E%D9%88%D8%A7%D9%85%D9%84%D9%8F-%D8%A7%D9%84%D9%85%D8%A4%D8%AB%D9%91%D9%90%D8%B1%D8%A9-%D9%81%D9%8A-%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D8%AC%D8%A7%D8%A8%D8%A9-%D9%84%D9%84%D8%A3%D8%AF%D9%88%D9%8A%D8%A9/%D8%A7%D9%84%D8%AA%D8%AF%D8%A7%D8%AE%D9%84%D8%A7%D8%AA-%D8%A7%D9%84%D8%AF%D9%88%D8%A7%D8%A6%D9%8A%D9%91%D9%8E%D8%A9';
  var MEDSCAPE_URL = 'https://reference.medscape.com/drug-interactionchecker';

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function render() {
    var box = document.getElementById('ixRef');
    if (!box) return;
    var html = '<h3>Food and disease interactions</h3>';
    html += '<h4>Drug and food</h4><ul class="ref-list">';
    REF_FOOD.forEach(function (r) { html += '<li><b>' + esc(r[0]) + '</b> - ' + esc(r[1]) + '</li>'; });
    html += '</ul><h4>Drug and disease</h4><ul class="ref-list">';
    REF_DISEASE.forEach(function (r) { html += '<li>' + esc(r) + '</li>'; });
    html += '</ul>';
    html += '<a class="dlg-link" href="' + esc(MSD_URL) + '" target="_blank" rel="noopener">Read more on MSD Manual (Arabic)</a> ';
    html += '<a class="dlg-link" href="' + esc(MEDSCAPE_URL) + '" target="_blank" rel="noopener">Open the Medscape interaction checker</a>';
    box.innerHTML = html;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
})();
