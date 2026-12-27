/* Run: jsc src/engine.js src/markets.js tests/engine.test.js  (see build.sh) */
let bad = 0, n = 0;
const near = (name, got, want, tol = 1e-6) => { n++; if (!(Math.abs(got - want) <= tol)) { bad++; print('FAIL ' + name + ': got ' + got + ', want ' + want); } };
const ok = (name, v) => { n++; if (!v) { bad++; print('FAIL ' + name); } };
const E = Engine, P = o => E.profile({ ...o }), free = o => ({ ...P(o), untaxed: true });
const item = (type, x = {}) => ({ id: type, type, x });

// 1. Untaxed property results must equal the v1.6 model for every Dallas-area case.
for (const m of MARKETS) m.scenarios.forEach((s, i) => {
  const r = E.run('property', E.inputs('property', s), free({ horizon: 10 })), old = m.check[i];
  near(m.key + ' cash', r.invest, old.cash, .01);
  for (let y = 1; y <= 10; y++) { near(m.key + ' income ' + y, r.cash[y], old.income[y], .01); if (old.sale[y] != null) near(m.key + ' sale ' + y, r.exit[y], old.sale[y], .01); }
});
// 2. Loan: $100,000 at 6% over 30 years is $599.55 a month.
near('payment', E.payment(1e5, 6, 30), 599.5505, .0001); near('zero-rate loan', E.payment(36000, 0, 30), 100); near('paid off', E.owed(1e5, 6, 30, 360), 0);
// 3. Bonds: par bond yields its coupon; a ten-year 5% bond priced for 6% is 92.561.
near('par yield', E.bondYield({ price: 100, coupon: 5, years: 10 }), 5, 1e-6); near('bond price', E.priceAt(5, 6, 20), 92.5613, .0001);
const bond = (x, p) => E.analyze(item('bond', { loss: 0, ...x }), P(p));
{ // Held to maturity with coupons reinvested at the same 5% (2.5% semiannual, annual reinvestment).
  const r = E.run('bond', E.inputs('bond', { loss: 0, coupon: 5, years: 10 }), free({ horizon: 10 })); near('coupons', r.cash[1], 5000, 1e-6); near('principal', r.cash[10], 105000, 1e-6); near('irr', E.irr(r, 10), 5, 1e-6); }
near('muni untaxed', bond({ kind: 'muni', coupon: 4 }, { safe: 0 }).irr, 4, 1e-6);
near('muni TEY', bond({ kind: 'muni', coupon: 4 }, { ordinary: 32, niit: 3.8 }).facts[2].value, 4 / .642, 1e-6);
near('in vs out of state', bond({ kind: 'muniOut', coupon: 4 }, { state: 10 }).irr, 3.6, 1e-6);
{ const r = E.run('bond', E.inputs('bond', { loss: 0, price: 90, coupon: 5, years: 10 }), P({ horizon: 10, ordinary: 30, niit: 0 })); // face 111,111; discount taxed as ordinary
  near('market discount', r.cash[10], 111111.111 * (1 + .05 * .7) - 11111.111 * .3, .01); }
{ const r = E.run('bond', E.inputs('bond', { loss: 0, price: 98, coupon: 5, years: 10 }), P({ horizon: 10, ordinary: 30, gains: 15, niit: 0 })), face = 1e7 / 98;
  near('minor discount', r.cash[10], face * 1.035 - face * .02 * .15, .01); }
// 4. Cash and stocks, by hand.
near('bank cash', E.analyze(item('cash', { yield: 4 }), P({ ordinary: 25, niit: 0 })).ret, 3, 1e-9);
{ const a = E.analyze(item('stock', { growth: 7, yield: 0, fee: 0 }), P({ gains: 15, niit: 0, horizon: 10 })); near('stock gain tax', a.years[10].exit, 1e5 * (1 + (1.07 ** 10 - 1) * .85), .01); }
// 5. Art: collectible rate, capped at 28%.
{ const a = E.analyze(item('art', { price: 1000, premium: 0, salesTax: 0, upkeep: 0, selling: 0, appreciation: 10 }), P({ ordinary: 37, niit: 0, horizon: 5 })); near('art tax', a.years[5].exit, 1000 + 1000 * (1.1 ** 5 - 1) * .72, .001); }
// 6. Home: no tax below the exclusion, and cash flow is rent avoided less costs.
{ const x = { price: 5e5, down: 100, fees: 0, rent: 3000, renters: 0, tax: 10000, insurance: 3500, upkeep: 1, hoa: 0 }, r = E.run('home', E.inputs('home', x), P({}));
  near('home cash', r.cash[1], 36000 - 18500); near('home exit', r.exit[10], 5e5 * 1.03 ** 10 * .94, .01); }
// 7. Property tax: recapture at 25%, remainder as gain, by hand for an all-cash, zero-growth rental.
{ const x = { price: 275000, fees: 0, down: 100, building: 100, rent: 2000, vacancy: 0, management: 0, tax: 0, insurance: 0, other: 0, growth: 0, inflation: 0, appreciation: 0, selling: 0 };
  const r = E.run('property', E.inputs('property', x), P({ ordinary: 32, gains: 15, niit: 0 })); near('taxed rent', r.cash[1], 24000 - 14000 * .32, .01); near('recapture', r.exit[10], 275000 - 1e5 * .25, .01); }
// 8. Commercial: price at a 6% cap, sale at the same cap, no growth means a flat value.
{ const r = E.run('commercial', E.inputs('commercial', { price: 1e6, gross: 1e5, vacancy: 0, opex: 40000, reserve: 0, growth: 0, inflation: 0, exitCap: 6 }), P({})); near('cap value', r.value[10], 1e6, .01); near('NOI', r.noi[1], 60000, .01); }
// 9. Fund: no fees, no growth, distributions of 5% return the capital; promote takes 20% above the pref.
{ const q = { entry: 0, fee: 0, growth: 0, yield: 5, promote: 0, life: 5 }; near('plain fund', E.irr(E.run('fund', E.inputs('fund', q), free({})), 10), 5, 1e-6);
  const r = E.run('fund', E.inputs('fund', { entry: 0, fee: 0, growth: 10, yield: 0, pref: 0, promote: 20, life: 5 }), free({})); near('promote', r.cash[5], 1e5 * (1 + (1.1 ** 5 - 1) * .8), .01); }
// 10. General properties for every type.
for (const type in E.TYPES) for (const horizon of [3, 10, 30]) {
  const p = P({ horizon }), a = E.analyze(item(type), p), k = type + ' ' + horizon;
  ok(k + ' finite', [a.ret, a.bad, a.npv, a.grows, a.before].every(Number.isFinite) && a.years.length === horizon + 1);
  ok(k + ' bad case is worse', a.bad < a.ret); ok(k + ' range ordered', a.spread.low <= a.spread.mid && a.spread.mid <= a.spread.high);
  ok(k + ' tax does not help', a.before >= a.ret - 1e-9);
  for (const s of E.solve(type, a.x, p)) if (s.value != null && s.key !== 'sqft') near(k + ' solve ' + s.key, E.yardstick(E.run(type, { ...a.x, [s.key]: s.value }, p), p), p.hurdle, 1e-4);
}
// 11. Combining imperfectly related holdings narrows the range.
{ const p = P({}), a = E.analyze(item('stock'), p), b = E.analyze({ id: 'g', type: 'other', x: { growth: 6 } }, p), t = E.portfolio([a, { ...b }], p); ok('diversification', t.spread.high - t.spread.low < a.spread.high - a.spread.low); near('assets', t.assets, 1e5 + 24750); }
print(bad ? bad + ' of ' + n + ' checks failed' : 'All ' + n + ' checks passed'); if (bad) quit(1);
{ const p = Engine.profile({}), home = Engine.analyze({ id: 'h', type: 'home', x: {} }, p), t = Engine.portfolio([home], p); if (Math.abs(t.income - (home.run.cash[1] - 36300)) > .01) { print('FAIL home income excludes avoided rent'); quit(1); } }
