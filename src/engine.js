/* MB2C engine. No page access and no network: inputs in, numbers out.
   Rates are percentages (6 = 6%). Money is nominal dollars. Year 0 is today. */
(() => {
'use strict';
const f = (key, label, unit, def, min, max, hint = '') => ({ key, label, unit, def, min, max, hint });
const pick = (key, label, def, options, hint = '') => ({ key, label, unit: 'pick', def, options, hint });
const BIG = 1e10;
const risk = (vol, load, drop, cut) => ['Risk', [
  f('vol', 'Yearly swing in value', '%', vol, 0, 100, 'One standard deviation. Roughly two years in three land within this much of the expected growth.'),
  f('load', 'Moves with the stock market', 'x', load, -1, 1, '0 is unrelated, 1 is in lockstep. Used when holdings are combined.'),
  f('drop', 'Bad case: value falls', '%', drop, 0, 100),
  f('cut', 'Bad case: income falls', '%', cut, 0, 100)]];
const basisField = f('basis', 'Tax basis, if you already own it', '$', 0, 0, BIG, 'Leave at 0 for a new purchase. Otherwise enter what you paid plus improvements, less depreciation taken.');

const TYPES = {
  property: { name: 'Rental property', group: 'Real estate', access: 'Months', fields: [
    ['Purchase', [
      f('price', 'Price (or land price)', '$', 300000, 0, BIG, 'If you already own it, use what it is worth today.'),
      f('works', 'Renovation or construction', '$', 0, 0, BIG),
      f('fees', 'Closing and other fees', '$', 7500, 0, BIG),
      f('months', 'Months until rent starts', 'mo', 0, 0, 36),
      f('carry', 'Holding cost per month until then', '$', 0, 0, BIG, 'Include construction interest, taxes and utilities.'),
      f('value', 'Market value when ready', '$', 0, 0, BIG, 'Leave at 0 to use price plus works.'),
      f('sqft', 'Home size', 'sq ft', 0, 0, 1e6, 'Optional. Used for cost per square foot.')]],
    ['Loan', [f('down', 'Down payment (or current equity)', '%', 25, 0, 100), f('rate', 'Interest rate', '%', 7, 0, 50), f('term', 'Years left on loan', 'yr', 30, 1 / 12, 40)]],
    ['Rent and running costs', [
      f('rent', 'Monthly rent', '$', 2600, 0, BIG), f('vacancy', 'Vacancy', '%', 5, 0, 100), f('management', 'Management fee', '%', 8, 0, 100),
      f('tax', 'Property tax per year', '$', 5400, 0, BIG), f('insurance', 'Insurance per year', '$', 2400, 0, BIG),
      f('other', 'Repairs, HOA and other per month', '$', 175, 0, BIG)]],
    ['Growth and sale', [
      f('growth', 'Rent growth', '%', 2.5, -50, 50), f('inflation', 'Cost growth', '%', 3, -50, 50), f('appreciation', 'Property appreciation', '%', 3, -50, 50),
      f('selling', 'Selling cost', '%', 6, 0, 100), f('building', 'Share of cost that is building, not land', '%', 80, 0, 100, 'Only the building can be depreciated.'), basisField]],
    risk(12, .35, 20, 10)],
    solve: [['price', 'Most you should pay', 0, 5], ['rent', 'Rent you would need', 0, 5], ['appreciation', 'Appreciation you would need', -20, 40]],
    sens: [['appreciation', 1], ['rent', 0, 10], ['price', 0, 5], ['rate', 1], ['vacancy', 5], ['other', 0, 25]] },

  commercial: { name: 'Commercial property', group: 'Real estate', access: 'Months', fields: [
    ['Purchase', [f('price', 'Price', '$', 1500000, 0, BIG), f('works', 'Capital improvements', '$', 0, 0, BIG), f('fees', 'Closing and other fees', '$', 30000, 0, BIG)]],
    ['Loan', [f('down', 'Down payment (or current equity)', '%', 35, 0, 100), f('rate', 'Interest rate', '%', 7, 0, 50), f('term', 'Amortization', 'yr', 25, 1 / 12, 40)]],
    ['Income', [f('gross', 'Full-occupancy income per year', '$', 190000, 0, BIG, 'Rent plus expense recoveries from tenants.'), f('vacancy', 'Vacancy and credit loss', '%', 7, 0, 100),
      f('opex', 'Operating expenses per year', '$', 58000, 0, BIG), f('reserve', 'Capital and leasing reserve per year', '$', 8000, 0, BIG)]],
    ['Growth and sale', [f('growth', 'Income growth', '%', 2.5, -50, 50), f('inflation', 'Expense growth', '%', 3, -50, 50), f('exitCap', 'Cap rate at sale', '%', 8, .5, 50, 'A higher cap rate means a lower sale price.'),
      f('selling', 'Selling cost', '%', 4, 0, 100), f('building', 'Share of cost that is building, not land', '%', 80, 0, 100), basisField]],
    risk(14, .5, 25, 15)],
    solve: [['price', 'Most you should pay', 0, 5], ['exitCap', 'Highest cap rate you can sell at', .5, 40]],
    sens: [['exitCap', .5], ['gross', 0, 10], ['price', 0, 5], ['rate', 1], ['vacancy', 5]] },

  fund: { name: 'Private real estate or equity fund', group: 'Real estate', access: 'Years', fields: [
    ['Commitment', [f('amount', 'Amount invested', '$', 100000, 0, BIG), f('entry', 'Up-front fee', '%', 1, 0, 50), f('life', 'Years until the fund returns capital', 'yr', 7, 1, 30),
      f('haircut', 'Discount if you sell early', '%', 20, 0, 100)]],
    ['Return before fees', [f('yield', 'Cash distributions', '%', 5, 0, 100), f('growth', 'Growth in asset value', '%', 6, -50, 50), f('shelter', 'Share of distributions sheltered by depreciation', '%', 60, 0, 100, 'Tax is deferred until sale, not avoided.')]],
    ['Manager terms', [f('fee', 'Yearly management fee', '%', 1.5, 0, 20), f('pref', 'Preferred return to you first', '%', 7, 0, 50), f('promote', 'Manager share of profit above that', '%', 20, 0, 100)]],
    risk(16, .6, 35, 40)],
    solve: [['growth', 'Asset growth you would need', -20, 50]], sens: [['growth', 1], ['yield', 1], ['fee', .5], ['promote', 10]] },

  home: { name: 'Home: own vs. rent', group: 'Real estate', access: 'Months', fields: [
    ['Buying', [f('price', 'Home price', '$', 500000, 0, BIG), f('fees', 'Closing and moving costs', '$', 12500, 0, BIG), f('down', 'Down payment (or current equity)', '%', 20, 0, 100), f('rate', 'Interest rate', '%', 6.5, 0, 50), f('term', 'Years left on loan', 'yr', 30, 1 / 12, 40)]],
    ['Renting instead', [f('rent', 'Monthly rent for a similar home', '$', 3000, 0, BIG), f('renters', 'Renter’s insurance per year', '$', 300, 0, BIG), f('growth', 'Rent growth', '%', 3, -50, 50)]],
    ['Costs of owning', [f('tax', 'Property tax per year', '$', 10000, 0, BIG), f('insurance', 'Insurance per year', '$', 3500, 0, BIG), f('upkeep', 'Upkeep per year', '%', 1, 0, 20, 'Percentage of the purchase price, rising with costs.'), f('hoa', 'HOA per month', '$', 0, 0, BIG), f('inflation', 'Cost growth', '%', 3, -50, 50)]],
    ['Sale', [f('appreciation', 'Home appreciation', '%', 3, -50, 50), f('selling', 'Selling cost', '%', 6, 0, 100), basisField]],
    risk(12, .35, 20, 10)],
    solve: [['price', 'Most you should pay', 0, 5], ['rent', 'Rent at which owning wins', 0, 5], ['appreciation', 'Appreciation you would need', -20, 40]],
    sens: [['appreciation', 1], ['rent', 0, 10], ['price', 0, 5], ['rate', 1], ['upkeep', .5]] },

  stock: { name: 'Stocks or stock fund', group: 'Markets', access: 'Days', fields: [
    ['Investment', [f('amount', 'Amount', '$', 100000, 0, BIG), f('growth', 'Price growth', '%', 5.7, -50, 50), f('yield', 'Dividend yield', '%', 1.3, 0, 50), f('fee', 'Yearly fund cost', '%', .05, 0, 20),
      pick('reinvest', 'Dividends', 'yes', [['yes', 'Reinvest'], ['no', 'Take as cash']])]],
    ['Tax', [f('qualified', 'Share of dividends that are qualified', '%', 95, 0, 100), basisField]], risk(17, .95, 35, 20)],
    solve: [['growth', 'Price growth you would need', -20, 50]], sens: [['growth', 1], ['yield', .5], ['fee', .5]] },

  bond: { name: 'Bond or bond ladder', group: 'Markets', access: 'Days', bond: true, fields: [
    ['Bond', [pick('kind', 'Issuer', 'corporate', [['corporate', 'Corporate'], ['treasury', 'U.S. Treasury'], ['muni', 'Municipal, my state'], ['muniOut', 'Municipal, another state']]),
      f('amount', 'Amount', '$', 100000, 0, BIG), f('price', 'Price per $100 face', '$', 100, 1, 300), f('coupon', 'Coupon', '%', 5, 0, 30), f('years', 'Years to maturity', 'yr', 10, .5, 40),
      f('loss', 'Expected yearly default loss', '%', .2, 0, 20)]],
    ['Risk', [f('vol', 'Yearly swing in market yields', 'pts', 1, 0, 10), f('rise', 'Bad case: yields rise', 'pts', 2, 0, 15), f('drop', 'Bad case: principal never repaid', '%', 5, 0, 100)]]],
    solve: [['price', 'Most you should pay per $100', 1, 300, 'abs'], ['coupon', 'Coupon you would need', 0, 30]], sens: [['price', 0, 2], ['coupon', .5], ['loss', .5]] },

  cash: { name: 'Cash, CD or T-bill', group: 'Markets', access: 'Now', fields: [
    ['Cash', [f('amount', 'Amount', '$', 50000, 0, BIG), f('yield', 'Yield', '%', 3.5, 0, 50),
      pick('kind', 'Taxed as', 'bank', [['bank', 'Bank interest or CD'], ['treasury', 'Treasury (no state tax)'], ['muni', 'Municipal money fund']])]],
    ['Risk', [f('cut', 'Bad case: yield falls', '%', 50, 0, 100)]]],
    solve: [['yield', 'Yield you would need', 0, 50]], sens: [['yield', 1]] },

  business: { name: 'Private business', group: 'Other assets', access: 'Years', fields: [
    ['Purchase', [f('price', 'Price for your stake', '$', 400000, 0, BIG), f('fees', 'Deal costs', '$', 15000, 0, BIG), f('down', 'Cash down', '%', 50, 0, 100), f('rate', 'Loan rate', '%', 9.5, 0, 50), f('term', 'Loan term', 'yr', 10, 1 / 12, 40)]],
    ['Earnings', [f('earnings', 'Your share of yearly profit', '$', 95000, -BIG, BIG, 'After paying a market salary for any work you do.'), f('growth', 'Profit growth', '%', 3, -50, 50), f('payout', 'Share paid out to you', '%', 85, 0, 100)]],
    ['Sale', [f('multiple', 'Sale price as a multiple of profit', 'x', 4, 0, 100), f('selling', 'Selling cost', '%', 8, 0, 100), basisField]], risk(35, .6, 65, 40)],
    solve: [['price', 'Most you should pay', 0, 5], ['multiple', 'Sale multiple you would need', 0, 40]], sens: [['earnings', 0, 10], ['multiple', .5], ['price', 0, 5], ['growth', 1]] },

  art: { name: 'Art or collectible', group: 'Other assets', access: 'Months', fields: [
    ['Purchase', [f('price', 'Hammer or list price', '$', 50000, 0, BIG), f('premium', 'Buyer’s premium', '%', 26, 0, 100, 'Use 0 for something you already own.'), f('salesTax', 'Sales tax', '%', 8.25, 0, 30)]],
    ['Holding and sale', [f('appreciation', 'Appreciation', '%', 5, -50, 50), f('upkeep', 'Insurance, storage and care per year', '%', 1, 0, 50), f('selling', 'Seller’s commission', '%', 10, 0, 100), basisField]], risk(20, .3, 45, 0)],
    solve: [['appreciation', 'Appreciation you would need', -20, 60]], sens: [['appreciation', 1], ['premium', 5], ['selling', 5], ['upkeep', .5]] },

  other: { name: 'Gold, land, crypto or other', group: 'Other assets', access: 'Varies', fields: [
    ['Investment', [f('amount', 'Amount', '$', 25000, 0, BIG), f('entry', 'Cost to buy', '%', 1, 0, 100), f('growth', 'Price growth', '%', 4, -50, 50), f('yield', 'Income', '%', 0, 0, 100), f('fee', 'Yearly holding cost', '%', .4, 0, 50), f('exit', 'Cost to sell', '%', 1, 0, 100)]],
    ['Tax', [pick('treat', 'Gains taxed as', 'collectible', [['collectible', 'Collectible (gold, coins, wine)'], ['gain', 'Long-term gain (land, crypto)'], ['ordinary', 'Ordinary income']]), basisField]], risk(16, .05, 35, 0)],
    solve: [['growth', 'Price growth you would need', -20, 60]], sens: [['growth', 1], ['fee', .5], ['exit', 2]] }
};

const PROFILE = [
  f('horizon', 'Compare over', 'yr', 10, 3, 30), f('hurdle', 'Return you require, after tax', '%', 6, 0, 50),
  f('safe', 'Yield on spare cash, before tax', '%', 3.5, 0, 30, 'Income received along the way is assumed to earn this. Shortfalls are funded from it.'),
  f('inflation', 'Inflation', '%', 2.5, -5, 30),
  f('ordinary', 'Federal rate on ordinary income', '%', 32, 0, 60), f('gains', 'Federal rate on long-term gains', '%', 15, 0, 40),
  f('niit', 'Net investment income tax', '%', 3.8, 0, 10, 'Set to 0 if your income is below the threshold.'), f('state', 'State income tax', '%', 0, 0, 20, 'Texas has none.'),
  pick('filing', 'Filing status', 'joint', [['joint', 'Married filing jointly'], ['single', 'Single']], 'Sets the $500,000 or $250,000 home sale exclusion.'),
  pick('passive', 'Rental losses', 'carry', [['carry', 'Carry forward (usual)'], ['use', 'Deduct now (active or real estate professional)']])
];

const all = type => TYPES[type].fields.flatMap(s => s[1]);
const cleanField = (d, v) => {
  if (d.unit === 'pick') return d.options.some(o => o[0] === v) ? v : d.def;
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(d.max, Math.max(d.min, d.key === 'months' || d.key === 'horizon' ? Math.round(n) : n)) : d.def;
};
const clean = (defs, o) => Object.fromEntries(defs.map(d => [d.key, cleanField(d, o?.[d.key])]));
const inputs = (type, o) => clean(all(type), o);
const profile = o => clean(PROFILE, o);

/* ---------- Loans ---------- */
const annuity = (j, n) => j ? -Math.expm1(-n * Math.log1p(j)) / j : n;
const payment = (loan, rate, term) => loan / annuity(rate / 1200, Math.round(term * 12));
const owed = (loan, rate, term, m) => { const n = Math.round(term * 12), j = rate / 1200; return m >= n ? 0 : m <= 0 ? loan : loan * annuity(j, n - m) / annuity(j, n); };

function rates(p) {
  if (p.untaxed) return { ord: 0, treasury: 0, muniOut: 0, gain: 0, art: 0, recapture: 0, safe: p.safe / 100 };
  const extra = p.niit + p.state, r = x => x / 100, ord = r(p.ordinary + extra);
  return { ord, treasury: r(p.ordinary + p.niit), muniOut: r(p.state), gain: r(p.gains + extra), art: r(Math.min(28, p.ordinary) + extra),
    recapture: r(Math.min(25, p.ordinary) + extra), safe: p.safe / 100 * (1 - ord) };
}
const grow = (g, n) => (1 + g / 100) ** n;

/* Each model returns: invest (cash in today), cash[t], exit[t] (net if sold at
   the end of year t), value[t], debt[t]. s holds shocks: v and inc multiply
   value and income, y adds percentage points to bond yields. */
function realEstate(x, p, s, o) {
  const H = p.horizon, R = rates(p), base = x.price + x.works, loan = base * (1 - x.down / 100);
  const invest = base + x.fees + x.months * x.carry - loan, pay = loan ? payment(loan, x.rate, x.term) : 0, n = Math.round(x.term * 12);
  const kept = x.rent * (1 - x.vacancy / 100) * (1 - x.management / 100), fixed = (x.tax + x.insurance) / 12 + x.other;
  const basis = x.basis || base + x.fees, depMax = basis * x.building / 100, depMonth = depMax / (o.life * 12);
  const out = { invest, cash: [0], exit: [], value: [], debt: [], noi: [0], taxes: [0] };
  let dep = 0, carried = 0;
  for (let y = 0; y <= H; y++) {
    const to = 12 * y - x.months, from = Math.max(0, to - 12);
    if (y) {
      let noi = 0, service = 0, d = 0;
      for (let m = from; m < to; m++) {
        const age = Math.floor(m / 12);
        noi += kept * grow(x.growth, age) * s.inc[y] - fixed * grow(x.inflation, age);
        if (m < n) service += pay;
      }
      if (to > 0) d = Math.min(depMonth * (to - from), depMax - dep);
      dep += d;
      const interest = to > 0 ? service - (owed(loan, x.rate, x.term, from) - owed(loan, x.rate, x.term, to)) : 0;
      let taxable = noi - interest - d;
      if (taxable < 0 && p.passive !== 'use') { carried -= taxable; taxable = 0; }
      else if (taxable > 0) { const used = Math.min(carried, taxable); carried -= used; taxable -= used; }
      const tax = taxable * R.ord;
      out.cash.push(noi - service - tax); out.noi.push(noi); out.taxes.push(tax);
    }
    if (to < 0) { out.value.push(null); out.debt.push(null); out.exit.push(null); continue; }
    const value = o.value ? o.value(y) * s.v[y] : (x.value || base) * grow(x.appreciation, to / 12) * s.v[y], debt = owed(loan, x.rate, x.term, to);
    const net = value * (1 - x.selling / 100), gain = net - (basis - dep), rec = Math.max(0, Math.min(dep, gain));
    out.value.push(value); out.debt.push(debt);
    out.exit.push(net - debt - rec * R.recapture - (gain - rec) * R.gain + carried * R.ord);
  }
  return out;
}

const MODELS = {
  property: (x, p, s) => realEstate(x, p, s, { life: 27.5 }),
  commercial(x, p, s) {
    const noi = y => x.gross * (1 - x.vacancy / 100) * grow(x.growth, y) - (x.opex + x.reserve) * grow(x.inflation, y);
    const first = noi(0), start = x.price ? first / x.price : 0, end = x.exitCap / 100;
    // The cap rate drifts evenly from today's to the one expected at sale.
    const value = y => { const c = start > 0 ? start + (end - start) * y / p.horizon : end; return Math.max(0, noi(y) / c); };
    return realEstate({ ...x, months: 0, carry: 0, rent: x.gross / 12, management: 0, tax: x.opex, insurance: x.reserve, other: 0 }, p, s, { life: 39, value });
  },
  home(x, p, s) {
    const H = p.horizon, R = rates(p), loan = x.price * (1 - x.down / 100), pay = loan ? payment(loan, x.rate, x.term) : 0, n = Math.round(x.term * 12);
    const out = { invest: x.price + x.fees - loan, cash: [0], exit: [], value: [], debt: [] };
    for (let y = 0; y <= H; y++) {
      if (y) {
        const months = Math.max(0, Math.min(12, n - 12 * (y - 1))), up = grow(x.inflation, y - 1);
        out.cash.push(x.rent * 12 * grow(x.growth, y - 1) * s.inc[y] + x.renters * up - (x.tax + x.insurance + x.hoa * 12 + x.price * x.upkeep / 100) * up - pay * months);
      }
      const value = x.price * grow(x.appreciation, y) * s.v[y], debt = owed(loan, x.rate, x.term, 12 * y), net = value * (1 - x.selling / 100);
      // An owner who already has a tax basis on file is taken to have met the two-year test.
      const free = y >= 2 || x.basis ? (p.filing === 'joint' ? 500000 : 250000) : 0;
      out.value.push(value); out.debt.push(debt);
      out.exit.push(net - debt - Math.max(0, net - (x.basis || x.price + x.fees) - free) * R.gain);
    }
    return out;
  },
  fund(x, p, s) {
    const H = p.horizon, R = rates(p), out = { invest: x.amount, cash: [0], exit: [], value: [], debt: [] };
    let nav = x.amount * (1 - x.entry / 100), pref = x.amount, basis = x.amount, sheltered = 0;
    for (let y = 0; y <= H; y++) {
      let cash = 0;
      if (y && y <= x.life) {
        const dist = nav * x.yield / 100 * s.inc[y], shelter = dist * x.shelter / 100;
        nav *= (1 + x.growth / 100) * (s.v[y] / s.v[y - 1]) * (1 - x.fee / 100);
        pref = pref * (1 + x.pref / 100) - dist; basis -= shelter; sheltered += shelter;
        cash = dist - (dist - shelter) * R.ord;
      }
      const live = y <= x.life, gross = live ? nav - Math.max(0, nav - Math.max(0, pref)) * x.promote / 100 : 0;
      const sell = v => { const gain = v - basis, rec = Math.max(0, Math.min(sheltered, gain)); return v - rec * R.recapture - (gain - rec) * R.gain; };
      if (y && y <= x.life && y + 1 > x.life) { cash += sell(gross); out.value.push(0); out.exit.push(0); }
      else { out.value.push(gross); out.exit.push(live ? sell(gross * (1 - x.haircut / 100)) : 0); }
      if (y) out.cash.push(cash);
      out.debt.push(0);
    }
    return out;
  },
  stock: (x, p, s) => paper(x, p, s, { entry: 0, exit: 0, gain: rates(p).gain, income: rates(p).gain * x.qualified / 100 + rates(p).ord * (1 - x.qualified / 100), reinvest: x.reinvest === 'yes', inside: true }),
  other: (x, p, s) => paper(x, p, s, { entry: x.entry, exit: x.exit, gain: { collectible: rates(p).art, gain: rates(p).gain, ordinary: rates(p).ord }[x.treat], income: rates(p).ord, reinvest: false, inside: false }),
  cash(x, p, s) {
    const R = rates(p), t = { bank: R.ord, treasury: R.treasury, muni: 0 }[x.kind], out = { invest: x.amount, cash: [0], exit: [x.amount], value: [x.amount], debt: [0] };
    for (let y = 1; y <= p.horizon; y++) { const v = out.value[y - 1] * (1 + x.yield / 100 * s.inc[y] * (1 - t)); out.value.push(v); out.exit.push(v); out.cash.push(0); out.debt.push(0); }
    return out;
  },
  bond(x, p, s) {
    const R = rates(p), H = p.horizon, muni = x.kind.startsWith('muni'), t = { corporate: R.ord, treasury: R.treasury, muni: 0, muniOut: R.muniOut }[x.kind];
    const halves = Math.max(1, Math.round(x.years * 2)), face = x.price ? x.amount / x.price * 100 : 0, y0 = bondYield(x), left = h => (1 - x.loss / 100) ** (h / 2) * s.v[Math.min(H, Math.ceil(h / 2))];
    // Discounts smaller than a quarter point per full year count as capital gain.
    const discount = 100 - x.price, minor = discount < .25 * Math.floor(x.years), out = { invest: x.amount, cash: [0], exit: [], value: [], debt: [] };
    // A premium is written off evenly; a discount accrues evenly.
    const book = h => x.price < 100 ? x.price : x.price - (x.price - 100) * h / halves;
    const tax = (price, h) => {
      const gain = price - book(h); if (gain <= 0) return gain * R.gain;
      const accrued = discount > 0 && !minor ? Math.min(gain, discount * h / halves) : 0;
      return accrued * R.ord + (gain - accrued) * R.gain;
    };
    for (let y = 0; y <= H; y++) {
      const from = Math.min(halves, 2 * Math.max(0, y - 1)), to = Math.min(halves, 2 * y); let cash = 0;
      for (let h = from + 1; y && h <= to; h++) {
        const c = x.coupon / 2, off = !muni && x.price > 100 ? (x.price - 100) / halves : 0;
        cash += face / 100 * left(h) * (c - Math.max(0, c - off) * t);
      }
      if (y && from < halves && to === halves) { const paid = 100 * left(halves); cash += face / 100 * (paid - tax(paid, halves)); }
      if (to >= halves) { out.value.push(0); out.exit.push(0); }
      else { const q = priceAt(x.coupon, y0 + s.y[y], halves - to) * left(to); out.value.push(face * q / 100); out.exit.push(face / 100 * (q - tax(q, to))); }
      if (y) out.cash.push(cash);
      out.debt.push(0);
    }
    return out;
  },
  business(x, p, s) {
    const R = rates(p), loan = x.price * (1 - x.down / 100), pay = loan ? payment(loan, x.rate, x.term) : 0, n = Math.round(x.term * 12), out = { invest: x.price + x.fees - loan, cash: [0], exit: [], value: [], debt: [] };
    const start = x.earnings > 0 ? x.price / x.earnings : x.multiple, basis = x.basis || x.price + x.fees;
    for (let y = 0; y <= p.horizon; y++) {
      const debt = owed(loan, x.rate, x.term, 12 * y);
      if (y) {
        const e = x.earnings * grow(x.growth, y - 1) * s.inc[y], service = pay * Math.max(0, Math.min(12, n - 12 * (y - 1))), interest = service - (owed(loan, x.rate, x.term, 12 * (y - 1)) - debt);
        out.cash.push((e > 0 ? e * x.payout / 100 : e) - service - Math.max(0, e - interest) * R.ord);
      }
      const m = start + (x.multiple - start) * y / p.horizon, value = Math.max(0, x.earnings * grow(x.growth, y) * m * s.v[y]), net = value * (1 - x.selling / 100);
      out.value.push(value); out.debt.push(debt); out.exit.push(net - debt - (net - basis) * R.gain);
    }
    return out;
  },
  art(x, p, s) {
    const R = rates(p), invest = x.price * (1 + x.premium / 100) * (1 + x.salesTax / 100), out = { invest, cash: [0], exit: [], value: [], debt: [] };
    for (let y = 0; y <= p.horizon; y++) {
      const value = x.price * grow(x.appreciation, y) * s.v[y], net = value * (1 - x.selling / 100);
      if (y) out.cash.push(-out.value[y - 1] * x.upkeep / 100);
      out.value.push(value); out.debt.push(0); out.exit.push(net - Math.max(0, net - (x.basis || invest)) * R.art);
    }
    return out;
  }
};
// Losses on personal collectibles are generally not deductible, so art gets no tax benefit for one.
function paper(x, p, s, o) {
  let v = x.amount * (1 - o.entry / 100), basis = x.basis || x.amount; const out = { invest: x.amount, cash: [0], exit: [], value: [], debt: [] };
  for (let y = 0; y <= p.horizon; y++) {
    if (y) {
      const income = v * x.yield / 100 * s.inc[y] * (1 - o.income), cost = v * x.fee / 100;
      v *= (1 + x.growth / 100) * (s.v[y] / s.v[y - 1]) * (o.inside ? 1 - x.fee / 100 : 1);
      if (o.reinvest) { v += income; basis += income; }
      out.cash.push((o.reinvest ? 0 : income) - (o.inside ? 0 : cost));
    }
    const net = v * (1 - o.exit / 100);
    out.value.push(v); out.debt.push(0); out.exit.push(net - (net - basis) * o.gain);
  }
  return out;
}
function priceAt(coupon, y, halves) { const j = Math.max(-.9, y / 200); return coupon / 2 * annuity(j, halves) + 100 * (1 + j) ** -halves; }
function bondYield(x) { const h = Math.max(1, Math.round(x.years * 2)); return bisect(y => priceAt(x.coupon, y, h) - x.price, -50, 200); }

/* ---------- Common yardstick ---------- */
function bisect(fn, lo, hi) {
  let a = fn(lo), b = fn(hi);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a * b > 0) return null;
  if (a === 0) return lo; if (b === 0) return hi;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2, c = fn(m); if (a * c <= 0) hi = m; else { lo = m; a = c; } }
  return (lo + hi) / 2;
}
const calm = H => ({ v: Array(H + 1).fill(1), inc: Array(H + 1).fill(1), y: Array(H + 1).fill(0) });
const run = (type, x, p, s = calm(p.horizon)) => MODELS[type](x, p, s);

/* Income earns the spare-cash rate and shortfalls are funded from it. That gives one
   return per investment on equal terms, unlike IRR, which assumes income is
   reinvested at the investment's own rate. */
function flows(r, p, H = p.horizon) {
  const k = 1 + rates(p).safe; let put = Math.max(0, r.invest), got = Math.max(0, -r.invest) * k ** H;
  if (r.exit[H] == null) return null;
  const add = (c, t) => { if (c < 0) put -= c / k ** t; else got += c * k ** (H - t); };
  for (let t = 1; t <= H; t++) add(r.cash[t], t);
  add(r.exit[H], H);
  return { put, got };
}
const annual = (w, H) => !w || w.put < 1e-6 ? null : w.got <= 0 ? -100 : ((w.got / w.put) ** (1 / H) - 1) * 100;
const yardstick = (r, p, H = p.horizon) => annual(flows(r, p, H), H);
function irr(r, H) {
  if (r.exit[H] == null) return null;
  const npv = i => { let v = -r.invest; for (let t = 1; t <= H; t++) v += (r.cash[t] + (t === H ? r.exit[H] : 0)) / (1 + i / 100) ** t; return v; };
  return bisect(npv, -99, 1000);
}
function npv(r, p, H = p.horizon) { if (r.exit[H] == null) return null; const k = 1 + p.hurdle / 100; let v = -r.invest; for (let t = 1; t <= H; t++) v += r.cash[t] / k ** t; return v + r.exit[H] / k ** H; }
function badCase(type, x, p) {
  const s = calm(p.horizon);
  for (let y = 1; y <= p.horizon; y++) { s.v[y] = 1 - (x.drop || 0) / 100; s.inc[y] = 1 - (x.cut || 0) / 100; s.y[y] = x.rise || 0; }
  return s;
}

/* ---------- Simulation: same random years for every holding, so results compare and combine ---------- */
const PATHS = 2000, YEARS = 30;
function random(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function normals(seed) { const u = random(seed), a = new Float64Array(PATHS * (YEARS + 1)); for (let i = 0; i < a.length; i++) a[i] = Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()); return a; }
const market = normals(11), yields = normals(22);
const hash = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function simulate(id, type, x, p) {
  const H = p.horizon, own = normals(hash(id)), side = normals(hash(id + '/income')), put = new Float64Array(PATHS), got = new Float64Array(PATHS), bond = TYPES[type].bond;
  const sd = (x.vol || 0) / 100, load = x.load || 0, rest = Math.sqrt(1 - load * load), sdi = sd / 4;
  for (let i = 0; i < PATHS; i++) {
    const s = calm(H);
    for (let y = 1; y <= H; y++) {
      const k = i * (YEARS + 1) + y;
      if (bond) s.y[y] = s.y[y - 1] + (x.vol || 0) * yields[k];
      else { s.v[y] = s.v[y - 1] * Math.exp(sd * (load * market[k] + rest * own[k]) - sd * sd / 2); s.inc[y] = Math.exp(sdi * side[k] - sdi * sdi / 2); }
    }
    const w = flows(run(type, x, p, s), p); if (!w) return null;
    put[i] = w.put; got[i] = w.got;
  }
  return { put, got };
}
function spread(sim, p) {
  if (!sim) return null;
  const a = Array.from(sim.put, (v, i) => annual({ put: v, got: sim.got[i] }, p.horizon)); if (a.includes(null)) return null;
  a.sort((m, n) => m - n);
  const q = z => a[Math.round(z * (a.length - 1))], share = t => a.filter(v => v >= t).length / a.length * 100;
  return { low: q(.1), mid: q(.5), high: q(.9), beat: share(p.hurdle), loss: 100 - share(0) };
}

function analyze(item, p) {
  const { type } = item, x = inputs(type, item.x), H = p.horizon, r = run(type, x, p), bad = run(type, x, p, badCase(type, x, p));
  const w = flows(r, p), sim = simulate(item.id, type, x, p), k = 1 + rates(p).safe, ret = annual(w, H);
  const years = []; let bank = 0, bankBad = 0;
  for (let y = 0; y <= H; y++) {
    bank = bank * k + r.cash[y]; bankBad = bankBad * k + bad.cash[y];
    years.push({ year: y, cash: r.cash[y], value: r.value[y], debt: r.debt[y], exit: r.exit[y], total: r.exit[y] == null ? null : r.exit[y] + bank, bad: bad.exit[y] == null ? null : bad.exit[y] + bankBad,
      target: r.invest * (1 + p.hurdle / 100) ** y, ret: y ? yardstick(r, p, y) : null });
  }
  return { type, x, run: r, invest: r.invest, put: w?.put ?? null, ret, bad: yardstick(bad, p), before: yardstick(run(type, x, { ...p, untaxed: true }), { ...p, untaxed: true }), irr: irr(r, H), npv: npv(r, p),
    real: ret == null ? null : ((1 + ret / 100) / (1 + p.inflation / 100) - 1) * 100, grows: ret == null ? null : 100000 * Math.max(0, 1 + ret / 100) ** H,
    years, sim, spread: spread(sim, p), facts: facts(type, x, p, r) };
}

/* ---------- Limits and sensitivity ---------- */
function solve(type, raw, p) {
  const x = inputs(type, raw);
  return TYPES[type].solve.map(([key, label, lo, hi, mode]) => {
    const money = all(type).find(d => d.key === key).unit === '$' && mode !== 'abs';
    // Rent and price are searched up to five times today's figure.
    const top = money ? hi * Math.max(x[key], 1000) : hi, low = money ? Math.max(1, x[key] * .02) : lo;
    const v = bisect(n => { const a = yardstick(run(type, { ...x, [key]: n }, p), p); return a == null ? NaN : a - p.hurdle; }, low, top);
    return { key, label, value: v, now: x[key], unit: all(type).find(d => d.key === key).unit };
  }).concat(type === 'property' && x.works > 0 ? (() => {
    const v = bisect(n => { const a = yardstick(run(type, { ...x, works: n }, p), p); return a == null ? NaN : a - p.hurdle; }, 0, x.works * 5);
    const rows = [{ key: 'works', label: 'Most you should spend on construction', value: v, now: x.works, unit: '$' }];
    if (x.sqft && v != null) rows.push({ key: 'sqft', label: 'Highest builder quote per sq ft', value: v / x.sqft, now: x.works / x.sqft, unit: '$' });
    return rows;
  })() : []);
}
function sensitivity(type, raw, p) {
  const x = inputs(type, raw), defs = all(type);
  return TYPES[type].sens.filter(([k]) => x[k] || k === 'appreciation' || k === 'growth').map(([key, step, pct]) => {
    const d = defs.find(z => z.key === key), move = pct ? Math.abs(x[key]) * pct / 100 : step, at = n => yardstick(run(type, { ...x, [key]: Math.min(d.max, Math.max(d.min, n)) }, p), p);
    return { key, label: d.label, step: pct ? pct + '%' : step + (d.unit === '%' || d.unit === 'pts' ? ' pts' : d.unit), down: at(x[key] - move), up: at(x[key] + move) };
  }).filter(r => r.down != null && r.up != null).sort((a, b) => Math.abs(b.up - b.down) - Math.abs(a.up - a.down));
}
function facts(type, x, p, r) {
  const R = rates(p), out = [], add = (label, value, fmt, hint) => out.push({ label, value, fmt, hint });
  if (type === 'property' || type === 'commercial') {
    const c = type === 'commercial', noi = c ? x.gross * (1 - x.vacancy / 100) - x.opex - x.reserve : 12 * (x.rent * (1 - x.vacancy / 100) * (1 - x.management / 100) - (x.tax + x.insurance) / 12 - x.other);
    const base = x.price + x.works, loan = base * (1 - x.down / 100), pay = loan ? payment(loan, x.rate, x.term) * 12 : 0, worth = c ? x.price : x.value || base;
    add('Monthly cash flow before tax', (noi - pay) / 12, 'money', 'First full year, after loan payments.');
    add('Cap rate', worth ? noi / worth * 100 : null, 'pct', 'Yearly income before loan payments, divided by market value.');
    add('Debt coverage', pay ? noi / pay : null, 'x', 'Income divided by loan payments. Lenders often want at least 1.2×.');
    add('Cash-on-cash', r.invest > 0 ? (noi - pay) / r.invest * 100 : null, 'pct', 'First-year cash flow divided by cash invested.');
    if (!c) { const keep = (1 - x.vacancy / 100) * (1 - x.management / 100); add('Break-even rent', keep ? ((x.tax + x.insurance) / 12 + x.other + pay / 12) / keep : null, 'money', 'Monthly rent that covers every cost and the loan.');
      if (x.sqft && x.works) add('Construction per sq ft', x.works / x.sqft, 'money'); }
  }
  if (type === 'home') { const loan = x.price * (1 - x.down / 100), pay = loan ? payment(loan, x.rate, x.term) : 0, own = pay + (x.tax + x.insurance + x.price * x.upkeep / 100) / 12 + x.hoa;
    add('Monthly cost to own', own, 'money', 'Includes loan principal, which builds equity.'); add('Monthly cost to rent', x.rent + x.renters / 12, 'money'); add('Price-to-rent', x.rent ? x.price / x.rent / 12 : null, 'x', 'Home price divided by a year of rent.'); }
  if (type === 'bond') { const y = bondYield(x), t = { corporate: R.ord, treasury: R.treasury, muni: 0, muniOut: R.muniOut }[x.kind];
    // Tax applies to coupon income here; the headline return also taxes any discount.
    const net = y - x.coupon / x.price * 100 * t; add('Yield to maturity', y, 'pct'); add('Yield after tax', net, 'pct', 'Approximate. Before expected default losses.'); add('Taxable-equivalent yield', net / (1 - R.ord), 'pct', 'What a fully taxable bond would have to yield to match.'); }
  if (type === 'business') { add('Price-to-profit', x.earnings > 0 ? x.price / x.earnings : null, 'x'); add('First-year cash after tax and debt', r.cash[1], 'money'); }
  if (type === 'art') { const cost = r.invest, back = x.price * (1 - x.selling / 100); add('Lost if sold tomorrow', cost ? (1 - back / cost) * 100 : null, 'pct', 'Premium, tax and commission before any price change.'); }
  if (type === 'fund') add('Fees you pay first', x.entry + x.fee, 'pct', 'Up-front fee plus the first year’s management fee.');
  if (type === 'cash') { const t = { bank: R.ord, treasury: R.treasury, muni: 0 }[x.kind]; add('Yield after tax', x.yield * (1 - t), 'pct'); }
  if (type === 'stock') add('Dividend income in year one', x.amount * x.yield / 100, 'money');
  return out;
}

// Rent avoided by owning a home counts toward its return but is not money received.
function portfolio(list, p) {
  const H = p.horizon; let assets = 0, debt = 0, income = 0, ready = 0; const groups = new Map(), access = new Map(), put = new Float64Array(PATHS), got = new Float64Array(PATHS), total = { put: 0, got: 0 }, bad = { put: 0, got: 0 }; let ok = list.length > 0;
  for (const a of list) {
    const v = a.run.value[0] ?? a.x.price + (a.x.works || 0), d = a.run.debt[0] ?? v * (1 - a.x.down / 100), t = TYPES[a.type];
    assets += v; debt += d; income += a.run.cash[1] - (a.type === "home" ? a.x.rent * 12 + a.x.renters : 0); if (t.access === 'Now' || t.access === 'Days') ready += v - d;
    groups.set(t.name, (groups.get(t.name) || 0) + v); access.set(t.access, (access.get(t.access) || 0) + v - d);
    const w = flows(a.run, p), b = flows(run(a.type, a.x, p, badCase(a.type, a.x, p)), p);
    if (!w || !b || !a.sim) { ok = false; continue; }
    total.put += w.put; total.got += w.got; bad.put += b.put; bad.got += b.got;
    for (let i = 0; i < PATHS; i++) { put[i] += a.sim.put[i]; got[i] += a.sim.got[i]; }
  }
  return { assets, debt, equity: assets - debt, income, ready, groups: [...groups].sort((a, b) => b[1] - a[1]), access: [...access], ret: ok ? annual(total, H) : null, bad: ok ? annual(bad, H) : null, spread: ok ? spread({ put, got }, p) : null };
}

/* One portfolio from [analysis, weight] pairs, using the shared simulated years. */
function blend(parts, p) {
  const total = { put: 0, got: 0 }, bad = { put: 0, got: 0 }, put = new Float64Array(PATHS), got = new Float64Array(PATHS);
  for (const [a, w] of parts) {
    const f = flows(a.run, p), b = flows(run(a.type, a.x, p, badCase(a.type, a.x, p)), p);
    total.put += f.put * w; total.got += f.got * w; bad.put += b.put * w; bad.got += b.got * w;
    for (let i = 0; i < PATHS; i++) { put[i] += a.sim.put[i] * w; got[i] += a.sim.got[i] * w; }
  }
  return { ret: annual(total, p.horizon), bad: annual(bad, p.horizon), spread: spread({ put, got }, p) };
}

globalThis.Engine = Object.freeze({ TYPES, PROFILE, all, inputs, profile, cleanField, payment, owed, rates, run, calm, flows, yardstick, irr, npv, bondYield, priceAt, analyze, solve, sensitivity, portfolio, blend, PATHS });
})();
