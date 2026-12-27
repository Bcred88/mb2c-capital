/* Learn page: the four v1.6 lessons on the new engine.
   Practice work is stored apart from the portfolio and is never synced. */
(() => {
'use strict';
const E = Engine;

/* ---------- Lesson math (no page access) ---------- */
const FIRST = { price: 300000, rent: 2800, vacancy: 5, roof: 0, rate: 6.5 }, REVISED = { ...FIRST, rent: 2450, vacancy: 8, roof: 16000 };
const LIMIT = { cash: 110000, flow: 150 }, TERMS = { down: 30, term: 30, fees: 6000, tax: 5400, insurance: 2400, other: 175, management: 8 };
const SLIDERS = [['price', 'Offer price', 100000, 300000, 1000, '$'], ['rent', 'Monthly rent', 2000, 3200, 25, '$'], ['vacancy', 'Vacancy', 0, 20, 1, '%'], ['roof', 'Roof, paid in cash', 0, 30000, 500, '$'], ['rate', 'Loan rate', 4, 9, .125, '%']];
/* Cash flow before income tax, as in v1.6. The roof is paid in cash, so it never changes the loan. */
function rental(o) {
  const T = TERMS, keep = (1 - o.vacancy / 100) * (1 - T.management / 100), fixed = (T.tax + T.insurance) / 12 + T.other;
  const pay = E.payment(o.price * (1 - T.down / 100), o.rate, T.term), noi = o.rent * keep - fixed, cash = o.price * T.down / 100 + T.fees + o.roof, flow = noi - pay;
  const cashCap = Math.floor((LIMIT.cash - T.fees - o.roof) * 100 / T.down), flowCap = Math.floor((noi - LIMIT.flow) / E.payment(1 - T.down / 100, o.rate, T.term)), top = Math.min(cashCap, flowCap);
  const breakEven = (fixed + pay) / keep;
  return { cash, pay, noi, flow, coc: flow * 1200 / cash, cashCap, flowCap, ceiling: top < 1 ? null : top, breakEven, targetRent: Math.ceil(breakEven + LIMIT.flow / keep), ok: flow >= LIMIT.flow && cash <= LIMIT.cash };
}
/* The same deal in the full engine, adding growth, a sale and income tax. */
const deal = o => ({ id: 'lesson-case', type: 'property', x: { ...TERMS, price: o.price, rent: o.rent, vacancy: o.vacancy, rate: o.rate, fees: TERMS.fees + o.roof } });

function area(m, p) {
  const x = m.scenarios[0], flow = (r, k) => r * (1 - x.vacancy / 100) * (1 - x.management / 100) - ((x.tax + x.insurance) / 12 + x.other) * k - pay;
  const loan = x.price * (1 - x.down / 100), pay = E.payment(loan, x.rate, x.term), a = E.analyze({ id: 'lesson-' + m.key, type: 'property', x }, p);
  return { name: m.name.replace(', TX', ''), price: x.price, rent: x.rent, down: x.down, rate: x.rate, gross: 1200 * x.rent / x.price, cash: a.invest, breakEven: a.facts.find(f => f.label === 'Break-even rent').value, flow: flow(x.rent, 1), stress: flow(x.rent * .9, 1.15), ret: a.ret,
    samples: +(/median of (\d+)/.exec(m.sources[1][2])?.[1] || 0), beds: +(/(\d+)-bedroom/.exec(m.sources[1][2])?.[1] || 0) };
}

/* Each asset turns $100,000 into a practice holding. Rentals and businesses are bought without a loan. */
const ASSETS = [
  ['Cash', 'cash', { amount: 1e5, yield: 2 }], ['Treasury bills', 'cash', { amount: 1e5, kind: 'treasury' }], ['Corporate bonds', 'bond', { amount: 1e5, coupon: 4.5 }], ['Municipal bonds', 'bond', { amount: 1e5, kind: 'muni', coupon: 3.6, loss: .05 }],
  ['U.S. stocks', 'stock', { amount: 1e5 }], ['International stocks', 'stock', { amount: 1e5, growth: 4.5, yield: 2.5, fee: .15, vol: 18, load: .85, drop: 38 }],
  ['Rental property', 'property', { price: 97500, fees: 2500, down: 100, rent: 845, tax: 1755, insurance: 780, other: 57 }],
  ['Art', 'art', { price: 1e5 / 1.26 / 1.0825 }], ['Private business', 'business', { price: 96000, fees: 4000, down: 100, earnings: 12000, payout: 100, multiple: 7, growth: 2 }]
];
const PRESETS = [['Cash focus', [40, 35, 10, 5, 7, 3, 0, 0, 0]], ['Income', [10, 15, 30, 10, 15, 5, 15, 0, 0]], ['Balanced', [10, 10, 15, 5, 30, 15, 13, 2, 0]], ['Growth', [5, 5, 5, 5, 45, 20, 13, 2, 0]]];
const holdings = p => ASSETS.map(([name, type, x], i) => ({ name, access: E.TYPES[type].access, a: E.analyze({ id: 'lesson-asset-' + i, type, x }, p) }));
const blend = (list, weights, p) => E.blend(list.map((h, i) => [h.a, weights[i]]).filter(r => r[1] > 0), p);

/* ---------- Page ---------- */
const KEY = 'mb2c-learn-v1';
const blank = () => ({ step: 0, open: 0, name: '', initial: '', reason: '', c0: '', c1: '', offer: { ...REVISED }, final: '', argument: '', proof: '' });
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* practice simply starts fresh */ }
const words = (v, max = 800) => typeof v === 'string' ? v.slice(0, max) : '';
function restore(o) {
  const b = blank(); if (!o || typeof o !== 'object') return b;
  for (const k of ['name', 'initial', 'reason', 'c0', 'c1', 'final', 'argument', 'proof']) b[k] = words(o[k]);
  b.open = [0, 1, 2, 3].includes(o.open) ? o.open : 0; b.step = Math.min(b.open, [0, 1, 2, 3].includes(o.step) ? o.step : 0);
  for (const [k, , lo, hi] of SLIDERS) { const v = o.offer?.[k]; if (Number.isFinite(v) && v >= lo && v <= hi) b.offer[k] = v; }
  return b;
}
let work = restore(saved.work), done = Array.isArray(saved.done) ? saved.done.filter(n => Number.isInteger(n) && n >= 0 && n < 6) : [];
const good = w => Array.isArray(w) && w.length === ASSETS.length && w.every(v => Number.isFinite(v) && v >= 0 && v <= 100);
let weights = good(saved.weights) ? saved.weights : [...PRESETS[2][1]], pair = ['75228', '76112'];
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ work, done, weights })); } catch { /* private browsing: lesson still works */ } };

const LESSONS = [['case', 'Would you buy this rental?', 'Make a first call, see new evidence, set a walk-away price and defend your decision.', 'Four steps, ending in a memo'],
  ['yield', 'Which area earns more rent per dollar?', 'Predict the winner between two Dallas-area markets, then see what expenses and a loan do to it.', 'Seven areas to choose from'],
  ['checklist', 'Property checklist', 'Six steps to check a real rental, from agreeing on limits to a 60-second pitch.', 'Take it with you'],
  ['mixes', 'Practice mixes', 'Split $100,000 across nine kinds of assets and see the return, range and bad case.', 'Four ready-made mixes, or your own']];

function page(id, ui) {
  const { main, h } = ui, back = h`<a href="#learn" class="small">All lessons</a>`;
  if (id === 'case') return rentalCase(ui, back);
  if (id === 'yield') return yields(ui, back);
  if (id === 'checklist') return checklist(ui, back);
  if (id === 'mixes') return mixes(ui, back);
  main.innerHTML = h`<div class="top"><div><h1>Learn before you invest</h1><p>Practice on made-up money. Lessons use your tax rates and required return from Assumptions, but your answers stay in this browser and never touch your portfolio.</p></div></div>
  <div class="lessons">${LESSONS.map(([k, t, d, n]) => h`<a class="card" href="#learn/${k}"><h2>${t}</h2><p>${d}</p><p class="soft small">${n}</p></a>`)}</div>`.s;
}

/* Lesson 1 */
const CHECKS = [['What raises the cash you need at closing and right after?', ['The roof', 'Lower rent'], 0, 'You pay the roofer $16,000 in cash. The loan and monthly payment stay the same.'],
  ['Which number shows whether rent can cover the loan payment after expenses?', ['Gross rent', 'Net operating income'], 1, 'Compare monthly net operating income (NOI) with the payment. Even a profitable property can run short after debt payments.']];
const RULES = 'Keep at least $150 a month after expenses and the loan. Spend at most $110,000 in upfront cash.';
const TERMTEXT = '30% down, a 30-year fixed loan and $6,000 in closing costs. Yearly taxes of $5,400 and insurance of $2,400. $175 a month for maintenance, and 8% of collected rent for management.';
function rentalCase(ui, back) {
  const { main, h, flag, money, pct, goal, $, $$ } = ui, signed = v => (v >= .5 ? '+' : '') + money(v), show = (v, u) => u === '$' ? money(v) : v + '%';
  const radio = (key, label, options, locked) => h`<fieldset class="pick"><legend>${label}</legend><div class="row">${options.map(o => h`<label><input type="radio" name="${key}" value="${o}" required ${flag(work[key] === o, 'checked')} ${flag(locked, 'disabled')}> ${o}</label>`)}</div></fieldset>`;
  const area = (key, label, hint, locked) => h`<label>${label}<textarea name="${key}" maxlength="800" required placeholder="${hint}" ${flag(locked, 'readonly')}>${work[key]}</textarea></label>`;
  const stat = (l, v, s) => h`<div><dt>${l}</dt><dd>${v}</dd>${s && h`<small>${s}</small>`}</div>`, a = rental(FIRST), b = rental(REVISED), locked = work.open > 0;
  const rule = r => r.ceiling == null ? 'Walk away unless the assumptions improve enough to support a price.' : `Walk away above ${money(r.ceiling)} under these assumptions. At ${money(work.offer.price)}, require at least ${money(r.targetRent)} a month in rent and no more than $110,000 upfront.`;
  const steps = [
    () => h`<section class="card prose"><p class="soft">Maple Court, a fictional Dallas-area house. 3 beds, 2 baths.</p><div class="big">$300,000</div><p>The seller expects $2,800 a month in rent. Assume 5% vacancy, a 6.5% loan and no immediate repairs.</p><dl class="stats">${stat('Upfront cash', money(a.cash))}${stat('Monthly loan payment', money(a.pay))}${stat('Monthly cash flow', signed(a.flow), 'Before income tax')}</dl><p class="soft small">${TERMTEXT}</p></section>
      <form class="card prose" id="step"><h2>Make your own call</h2><p>Work separately before comparing notes. Each person can open the lesson on their own device.</p><p><strong>Family limits.</strong> ${RULES}</p><label>Initials or nickname (optional)<input name="name" maxlength="32" value="${work.name}" ${flag(locked, 'readonly')}></label>${radio('initial', 'What would you do at this point?', ['Buy', 'Counter', 'Pass'], locked)}${area('reason', 'Which assumption drives that decision?', 'Give a number, and what could change your mind.', locked)}<p class="soft small">${locked ? 'Your first call is locked. Start over to change it.' : 'Your first answer locks when you open the evidence.'}</p><button class="btn main">${locked ? 'View the evidence' : 'Lock my call and open the evidence'}</button></form>`,
    () => h`<section class="card prose"><h2>Same price, new evidence</h2><div class="scroll"><table class="plain"><thead><tr><th scope="col">Monthly model</th><th scope="col">First</th><th scope="col">Revised</th></tr></thead><tbody>${[['Rent', money(FIRST.rent), money(REVISED.rent)], ['Vacancy', '5%', '8%'], ['Roof', '$0', '$16,000'], ['Cash needed', money(a.cash), money(b.cash)], ['NOI', money(a.noi), money(b.noi)], ['Loan payment', money(a.pay), money(b.pay)], ['Cash flow', signed(a.flow), signed(b.flow)]].map(r => h`<tr>${r.map(c => h`<td>${c}</td>`)}</tr>`)}</tbody></table></div><p>At the asking price, you now need ${money(b.cash - LIMIT.cash)} more cash than allowed, and monthly cash flow falls ${money(LIMIT.flow - b.flow)} short of the target.</p></section>
      <form class="card prose" id="step"><h2>What changed?</h2><p>An inspector flags a $16,000 roof replacement due right away. Three similar homes leased for $2,400, $2,450 and $2,500. The manager suggests 8% vacancy.</p><p>The revised numbers use the middle lease. Would you trust it for this house?</p>${CHECKS.map(([q, o], i) => h`${radio('c' + i, q, o)}<p class="small" id="why${i}" role="status"></p>`)}<button class="btn main">Test a counteroffer</button></form>`,
    () => h`<section class="card prose" id="live" aria-live="polite"></section><form class="card prose" id="step"><h2>Set your walk-away price</h2><p>Start by lowering the offer, then change one assumption at a time. Does the deal still work with a month or two of vacancy?</p><p class="soft small">${RULES}</p>${SLIDERS.map(([k, l, lo, hi, st]) => h`<label class="slide">${l}<output id="o-${k}"></output><input type="range" name="${k}" min="${lo}" max="${hi}" step="${st}" value="${work.offer[k]}"></label>`)}<div class="row"><button class="btn main">Write my memo</button><button class="btn" type="button" id="evidence">Restore the evidence</button></div></form>`,
    () => { const r = rental(work.offer); return h`<section class="card prose"><h2>Your first call</h2><p>${work.initial}: ${work.reason}</p><dl class="stats">${stat('Tested offer', money(work.offer.price))}${stat('Monthly rent', money(work.offer.rent))}${stat('Upfront cash', money(r.cash))}${stat('Monthly cash flow', signed(r.flow))}</dl><h2>Walk-away rule</h2><p>${rule(r)}</p><p class="soft small">Compare memos only after everyone has finished. Then trade sides and defend the other person’s strongest argument.</p></section>
      <form class="card prose" id="step"><h2>Defend your decision</h2><p>There is no score. A deal can pass the numbers and still be one you would decline.</p>${radio('final', 'What do you recommend?', ['Offer', 'Renegotiate', 'Pass'])}<p class="small" id="advice" role="status"></p>${area('argument', 'Why did your view change or hold?', 'Use a dollar figure and answer the strongest objection.')}${area('proof', 'What would you verify before committing?', 'Name the document or person, who checks it, and what finding would stop you.')}<div class="row"><button class="btn main">Download my memo</button><button class="btn" type="button" id="revise">Revise my offer</button></div></form>`; }
  ];
  const go = n => { work.step = n; keep(); rentalCase(ui, back); scrollTo(0, 0); $('#step h2').focus(); };
  main.innerHTML = h`<div class="top"><div>${back}<h1>Would you buy this rental?</h1></div><button class="btn" id="over">Start over</button></div><div class="seg steps" role="group" aria-label="Lesson steps">${['First call', 'Evidence', 'Offer', 'Memo'].map((s, i) => h`<button data-step="${i}" aria-pressed="${work.step === i}" ${flag(i > work.open, 'disabled')}>${i + 1}. ${s}</button>`)}</div><div class="two">${steps[work.step]()}</div>`.s;
  $('#step h2').tabIndex = -1;
  for (const n of $$('[data-step]')) n.onclick = () => go(+n.dataset.step);
  $('#over').onclick = async () => { if (await ui.dialog(h`<form method="dialog"><h2>Start this lesson over?</h2><p class="soft" style="margin-bottom:16px">This clears your answers and notes for this lesson. Download your memo first if you want to keep it.</p><div class="row"><button class="btn danger" value="yes">Clear and start over</button><button class="btn" value="">Keep working</button></div></form>`)) { work = blank(); go(0); } };
  const form = $('#step');
  const react = () => {
    CHECKS.forEach(([, o, right, why], i) => { const n = $('#why' + i); if (n) n.textContent = !work['c' + i] ? '' : (work['c' + i] === o[right] ? 'Right. ' : 'Look again. ') + why; });
    const r = rental(work.offer);
    if ($('#advice')) $('#advice').textContent = !work.final ? '' : work.final === 'Offer' ? (r.ok ? 'Both limits hold. Which assumption has the least room for error?' : 'This offer misses a family limit. Revise the numbers, or choose Renegotiate or Pass.') : work.final === 'Renegotiate' ? 'Name a specific price or concession, and what would justify it.' : 'What evidence, if any, would bring you back to the table?';
    if (!$('#live')) return;
    for (const [k, , , , , u] of SLIDERS) { const v = show(work.offer[k], u); $('#o-' + k).textContent = v; $(`[name=${k}]`, form).setAttribute('aria-valuetext', v); }
    const e = E.analyze(deal(work.offer), ui.profile()), miss = [r.flow < LIMIT.flow && 'below the cash flow target', r.cash > LIMIT.cash && 'over the cash limit'].filter(Boolean).join(' and ');
    $('#live').innerHTML = h`<h2>Monthly cash flow</h2><div class="big">${signed(r.flow)}</div><p><span class="pill ${r.ok ? 'y' : 'n'}">${r.ok ? '✓ Meets both limits' : '✕ ' + miss[0].toUpperCase() + miss.slice(1)}</span></p><dl class="stats">${stat('Upfront cash', money(r.cash))}${stat('Cash-on-cash return', pct(r.coc))}${stat('Break-even rent', money(Math.ceil(r.breakEven)))}${stat('Rent for $150 a month', money(r.targetRent))}</dl>
      <h2>Highest price that meets both limits</h2><div class="big">${r.ceiling == null ? 'None' : money(r.ceiling)}</div><p class="small">${r.flowCap < r.cashCap ? 'Monthly cash flow' : 'Upfront cash'} sets the limit. Choose a lower number for breathing room.</p>
      <div class="line prose"><h2>The longer view</h2><dl class="stats">${stat(`After tax, over ${ui.profile().horizon} years`, pct(e.ret), 'A year')}${stat('Chance of reaching ' + goal(), e.spread ? pct(e.spread.beat, 0) : '—')}${stat('Bad case', pct(e.bad), 'A year')}</dl><p class="soft small">This part adds 2.5% rent growth, 3% appreciation, a sale and your tax rates. A deal can pass one view and fail the other. Which do you trust more, and why?</p></div>
      <details><summary>How the numbers work</summary><p class="small">Each month, ${money(r.noi + ((TERMS.tax + TERMS.insurance) / 12 + TERMS.other))} is left after vacancy and management. Taxes, insurance and maintenance leave ${money(r.noi)} in NOI. Subtract the ${money(r.pay)} loan payment for cash flow. ${TERMTEXT}</p></details>`.s;
  };
  form.oninput = e => { const { name, value, type } = e.target; if (!name || (locked && work.step === 0)) return; if (type === 'range') work.offer[name] = Number(value); else work[name] = value; e.target.setCustomValidity(''); keep(); react(); };
  form.onsubmit = e => {
    e.preventDefault();
    for (const t of $$('textarea', form)) if (!t.value.trim()) { t.setCustomValidity('Add your reasoning first.'); t.reportValidity(); return; }
    if (work.step < 3) { work.open = Math.max(work.open, work.step + 1); go(work.step + 1); return; }
    const r = rental(work.offer); if (work.final === 'Offer' && !r.ok) { ui.toast('This offer misses a family limit. Revise it, or choose Renegotiate or Pass.'); return; }
    ui.download(['MB2C Capital | Maple Court | Fictional exercise', work.name || 'Anonymous', new Date().toLocaleDateString('en-US'), '', 'First call', work.initial + ': ' + work.reason, 'Asking $300,000, rent $2,800, vacancy 5%, loan 6.5%, no roof cost.', '', 'New evidence', 'Roof $16,000 due now. Three leases at $2,400, $2,450 and $2,500. Vacancy estimate 8%.', '', 'Tested offer',
      ...SLIDERS.map(([k, l, , , , u]) => l + ': ' + show(work.offer[k], u)), TERMTEXT, RULES, '', 'Results before income tax', 'Upfront cash: ' + money(r.cash), 'Monthly cash flow: ' + signed(r.flow), 'Cash-on-cash return: ' + pct(r.coc), r.ok ? 'Meets both limits' : 'Misses a family limit', '', 'Decision: ' + work.final, work.argument, '', 'Walk-away rule', rule(r), '', 'To verify', work.proof].join('\n'), 'maple-court-memo.txt', 'text/plain;charset=utf-8');
    ui.toast('Memo saved to your downloads.');
  };
  if ($('#evidence')) $('#evidence').onclick = () => { work.offer = { ...REVISED }; for (const [k] of SLIDERS) $(`[name=${k}]`, form).value = work.offer[k]; keep(); react(); };
  if ($('#revise')) $('#revise').onclick = () => go(2);
  react();
}

/* Lesson 2 */
function yields(ui, back) {
  const { main, h, flag, money, pct, $, $$ } = ui, ms = pair.map(k => MARKETS.find(m => m.key === k)), r = ms.map(m => area(m, ui.profile()));
  const few = r.filter(x => x.samples && x.samples < 4).map(x => `${x.name} has only ${x.samples} asking rents in its sample.`);
  main.innerHTML = h`<div class="top"><div>${back}<h1>Which area earns more rent per dollar?</h1><p>Pick two areas, then predict which has the higher gross yield. Prices and rents are the dated v1.6 figures from December 2026 and have not been rechecked.</p></div></div>
  <div class="two">${r.map((x, i) => h`<section class="card prose"><label>Area ${'AB'[i]}<select data-area="${i}">${MARKETS.map(m => h`<option value="${m.key}" ${flag(m.key === pair[i], 'selected')}>${m.name}</option>`)}</select></label><dl class="stats"><div><dt>Median sale price</dt><dd>${money(x.price)}</dd></div><div><dt>Median rent asked, a month</dt><dd>${money(x.rent)}</dd></div></dl><details><summary>Check the evidence</summary><ul class="small">${ms[i].sources.map(s => h`<li><a href="${s[3]}" target="_blank" rel="noopener noreferrer">${s[0]}</a>: ${s[2]}</li>`)}</ul><p class="small">${ms[i].note}</p></details><button class="btn" data-add="${i}">Add to my investments</button></section>`)}</div>
  <section class="card prose"><h2>Predict the higher gross yield</h2><p>Multiply monthly rent by 12, then divide by the price. Choose one to check your answer.</p><div class="row">${r.map((x, i) => h`<button class="btn main" data-guess="${i}">${x.name}</button>`)}</div><div id="answer" role="status"></div></section>
  <p class="soft small">${r[0].beds !== r[1].beds && 'These areas use different bedroom counts and loan terms, so match them before drawing conclusions. '}${few.join(' ')} Sale prices cover all home types. Verify rents with signed leases on similar homes.</p>`.s;
  for (const n of $$('[data-area]')) n.onchange = () => { const i = +n.dataset.area; if (n.value === pair[1 - i]) pair[1 - i] = pair[i]; pair[i] = n.value; yields(ui, back); $(`[data-area="${i}"]`).focus(); };
  for (const n of $$('[data-add]')) n.onclick = () => ui.addMarket(pair[+n.dataset.add]);
  for (const n of $$('[data-guess]')) n.onclick = () => {
    const best = r[0].gross === r[1].gross ? -1 : r[0].gross > r[1].gross ? 0 : 1, safe = r.filter(x => x.stress >= 0);
    $('#answer').innerHTML = h`<p style="margin:8px 0 14px"><strong>${best < 0 ? 'The two yields are equal.' : (+n.dataset.guess === best ? 'Correct. ' : 'Not this time. ') + r[best].name + ' has the higher gross yield.'}</strong> Gross yield leaves out vacancy, expenses and the loan, so look at what they do:</p>
    <div class="scroll"><table class="plain"><thead><tr><th scope="col">Buying an existing home</th>${r.map(x => h`<th scope="col">${x.name}</th>`)}</tr></thead><tbody>${[['Gross yield', x => pct(x.gross, 2)], ['Down payment', x => x.down + '%'], ['Loan rate', x => x.rate + '%'], ['Upfront cash', x => money(x.cash)], ['Break-even rent, a month', x => money(Math.ceil(x.breakEven))], ['Cash flow, a month', x => money(x.flow)], ['Cash flow under stress', x => money(x.stress)], [`After-tax return over ${ui.profile().horizon} years`, x => pct(x.ret)]].map(([l, f]) => h`<tr><td>${l}</td>${r.map(x => h`<td>${f(x)}</td>`)}</tr>`)}</tbody></table></div>
    <p style="margin-top:14px">${safe.length === 2 ? 'Both cover their monthly costs under stress.' : safe.length ? `Only ${safe[0].name} covers its monthly costs under stress.` : 'Both run a monthly shortfall under stress. Compare the break-even rent with the rent asked above.'} Stress cuts rent 10% and raises taxes, insurance and other fixed costs 15%.</p><p style="margin-top:10px">Defend one choice. Would you still pursue it if the signed lease came in lower? What would make you walk away from both?</p>`.s;
  };
}

/* Lesson 3 */
const GUIDE = [
  ['Agree on your limits', ['Write down the address, city and date. Agree on the most cash you can spend, the reserve you need after closing, and your minimum monthly cash flow under stress.', 'Have one person walk the site, one check prices and one challenge the numbers. Rotate next time. Mark gaps “unknown”.'], []],
  ['Walk the property', ['Visit from public streets at rush hour and after dark. Check noise, parking and the walk to transit. Enter only with permission. Look for ponding, foundation cracks, stained ceilings and fresh patches. Ask about roof and HVAC ages, invoices and water damage.', 'Record where each concern is, who will check it and the repair estimate. Get specialist estimates before the contract’s decision deadline.'], [['Texas inspector license search', 'https://www.trec.texas.gov/license-search'], ['What a Texas inspection covers', 'https://www.trec.texas.gov/node/1948']]],
  ['Check the parcel and permitted use', ['Confirm living area and taxing units with the appraisal district. Estimate taxes without the seller’s homestead benefits.', 'Check zoning, overlays and rental registration. Highland Park, University Park and other cities have their own rules. Review deed and HOA leasing limits. Record the flood zone and map date, and get insurance quotes that include flood.'], [['Dallas Central Appraisal District', 'https://www.dallascad.org/searchaddr.aspx'], ['Texas county directory', 'https://comptroller.texas.gov/taxes/property-tax/county-directory/index.php'], ['Texas homestead exemptions', 'https://comptroller.texas.gov/taxes/property-tax/exemptions/'], ['Dallas zoning', 'https://www.dallascityhall.com/departments/pnv/Pages/Zoning-Resources.aspx'], ['Dallas rental registration', 'https://dallascityhall.com/departments/codecompliance/Pages/single-family-program.aspx'], ['FEMA flood maps', 'https://msc.fema.gov/portal/search']]],
  ['Prove price and rent', ['Ask an agent for three recent closed sales and three signed leases. Match location, size, bedrooms, parking and condition, and explain the biggest difference in each. Keep asking prices separate.', 'A free month on a 12-month lease at $2,400 leaves $2,200 a month in effective rent. For an occupied home, match the signed lease to payments, concessions, deposits and its end date.'], [['How comparable sales are chosen', 'https://selling-guide.fanniemae.com/sel/b4-1.3-08/comparable-sales']]],
  ['Test rental demand', ['Compare job counts for the same employment center in two different years. Time a weekday trip that arrives at 8 a.m. Look up nearby building permits, which do not guarantee completion.', 'Call a competing project and record its opening date and rent after discounts. Could new supply undercut your rent?'], [['Census OnTheMap', 'https://onthemap.ces.census.gov/'], ['DART trip planner', 'https://www.dart.org/trip/trip-planner/trip-planner-map'], ['Dallas building permits', 'https://www.dallascityhall.com/departments/sustainabledevelopment/Pages/Reports.aspx']]],
  ['Make a 60-second pitch', ['Run a stress test with 10% lower rent and 15% higher fixed costs together. Lower your offer until it meets your limits.', '“We’d offer up to ___ because ___. Monthly cash flow changes from ___ to ___ under stress. Cash left is ___. Our weakest assumption is ___. We’d change our decision if ___.”', 'Each person decides alone whether to pursue, renegotiate or pass. Walk away if the use is barred, a serious risk is unresolved by the deadline, or no acceptable price meets both limits.'], []]
];
function checklist(ui, back) {
  const { main, h, flag, $, $$ } = ui, count = () => done.length === 6 ? 'All six steps done.' : `${done.length} of 6 steps done.`;
  main.innerHTML = h`<div class="top"><div>${back}<h1>Property checklist</h1><p>For a real rental in the Dallas area. <span id="count" role="status">${count()}</span></p></div><div class="row"><button class="btn" id="paper">Print</button><button class="btn" id="wipe">Clear ticks for the next property</button></div></div>
  <section class="card">${GUIDE.map(([t, ps, links], i) => h`<div class="check"><input type="checkbox" id="g${i}" data-g="${i}" ${flag(done.includes(i), 'checked')}><div class="prose"><label for="g${i}">${i + 1}. ${t}</label>${ps.map(x => h`<p>${x}</p>`)}${links.length > 0 && h`<p class="small">${links.map((l, j) => h`${j > 0 && ', '}<a href="${l[1]}" target="_blank" rel="noopener noreferrer">${l[0]}</a>`)}</p>`}</div></div>`)}</section><p class="soft small">Links and guidance come from v1.6. Confirm current local rules before relying on them.</p>`.s;
  for (const n of $$('[data-g]')) n.onchange = () => { const i = +n.dataset.g; done = n.checked ? [...done, i] : done.filter(v => v !== i); keep(); $('#count').textContent = count(); };
  $('#wipe').onclick = () => { done = []; keep(); checklist(ui, back); }; $('#paper').onclick = () => print();
}

/* Lesson 4 */
function mixes(ui, back) {
  const { main, h, money, pct, goal, $, $$ } = ui, p = ui.profile(), list = holdings(p), total = () => weights.reduce((a, v) => a + v, 0);
  main.innerHTML = h`<div class="top"><div>${back}<h1>Practice mixes</h1><p>Split $100,000 for ${p.horizon} years. Before you choose, guess which mix has the best bad case. Every return here is an illustration, not a forecast.</p></div></div>
  <div class="split"><section class="card prose"><h2>Your split</h2><div class="row">${PRESETS.map(([n], i) => h`<button class="btn" data-mix="${i}">${n}</button>`)}</div><div class="fields">${ASSETS.map(([n], i) => h`<div class="f"><label for="w${i}">${n}</label><span class="unit"><input id="w${i}" data-w="${i}" type="number" inputmode="decimal" min="0" max="100" step="any" value="${weights[i]}"><i>%</i></span></div>`)}</div><p id="sum" role="status"></p><button class="btn" id="rest">Put the remainder in cash</button></section>
  <div class="stack"><section class="card" id="mixout"></section><section class="card"><h2>The four practice mixes</h2><div class="scroll" id="four"></div></section><section class="card"><h2>One asset at a time</h2><div class="scroll"><table class="plain"><thead><tr><th scope="col">All $100,000 in</th><th scope="col">After tax</th><th scope="col">Bad case</th><th scope="col">Time to sell</th></tr></thead><tbody>${list.map(x => h`<tr><td>${x.name}</td><td>${pct(x.a.ret)}</td><td>${pct(x.a.bad)}</td><td>${x.access}</td></tr>`)}</tbody></table></div><p class="soft small" style="margin-top:12px">Municipal bonds take the place of v1.6’s inflation-protected bond fund, which the new engine does not model. Rentals and businesses are bought without a loan, and real ones cost more than a small slice, so a slice may have to build up first.</p></section></div></div>`.s;
  const row = (n, w) => { const m = blend(list, w, p); return h`<tr><td>${n}</td><td>${pct(m.ret)}</td><td>${pct(m.spread.low)} to ${pct(m.spread.high)}</td><td>${pct(m.bad)}</td></tr>`; };
  const head = h`<thead><tr><th scope="col">Mix</th><th scope="col">After tax</th><th scope="col">8 of 10 outcomes</th><th scope="col">Bad case</th></tr></thead>`;
  $('#four').innerHTML = h`<table class="plain">${head}<tbody>${PRESETS.map(([n, w]) => row(n, w))}</tbody></table>`.s;
  const draw = () => {
    const t = total(), even = Math.abs(t - 100) < 1e-6; $('#sum').textContent = even ? 'Adds up to 100%.' : t < 100 ? `${+(100 - t).toFixed(2)}% still to place.` : `${+(t - 100).toFixed(2)}% too much. Lower something.`; $('#rest').hidden = t >= 100 || even;
    if (!even) { $('#mixout').innerHTML = '<h2>Your result</h2><p class="soft">Make the split add up to 100% to see it.</p>'; return; }
    const m = blend(list, weights, p), slow = weights.reduce((a, w, i) => a + (['Now', 'Days'].includes(list[i].access) ? 0 : w), 0);
    $('#mixout').innerHTML = h`<h2>Your result</h2><div class="answer" style="margin-top:12px"><div class="big">${pct(m.ret)}</div><p><strong>a year after tax over ${p.horizon} years.</strong> <span class="pill ${m.ret >= p.hurdle ? 'y' : 'n'}">${m.ret >= p.hurdle ? '✓ Reaches' : '✕ Misses'} your ${goal()}</span></p></div><dl class="stats line"><div><dt>8 of 10 outcomes, a year</dt><dd>${pct(m.spread.low)} to ${pct(m.spread.high)}</dd></div><div><dt>Chance of reaching ${goal()}</dt><dd>${pct(m.spread.beat, 0)}</dd></div><div><dt>Bad case, everything at once</dt><dd>${pct(m.bad)}</dd></div><div><dt>$100,000 becomes</dt><dd>${money(1e5 * (1 + m.ret / 100) ** p.horizon)}</dd></div><div><dt>Hard to sell quickly</dt><dd>${money(slow * 1000)}</dd><small>Allow months or years</small></div></dl><p class="soft small" style="margin-top:14px">Could you leave the hard-to-sell part alone for ${p.horizon} years? What would you do in the bad case?</p>`.s;
  };
  for (const n of $$('[data-w]')) n.oninput = () => { const v = n.valueAsNumber, valid = v >= 0 && v <= 100; if (valid) n.removeAttribute('aria-invalid'); else n.setAttribute('aria-invalid', 'true'); weights[+n.dataset.w] = valid ? v : 0; keep(); draw(); };
  const fill = w => { weights = [...w]; for (const n of $$('[data-w]')) { n.value = weights[+n.dataset.w]; n.removeAttribute('aria-invalid'); } keep(); draw(); };
  for (const n of $$('[data-mix]')) n.onclick = () => fill(PRESETS[+n.dataset.mix][1]);
  $('#rest').onclick = () => fill(weights.map((v, i) => i ? v : +(v + 100 - total()).toFixed(4)));
  draw();
}
globalThis.Learn = Object.freeze({ page, rental, area, holdings, blend, FIRST, REVISED, PRESETS, ASSETS });
})();
