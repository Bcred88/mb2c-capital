globalThis.crypto ||= { getRandomValues: a => { for (let i = 0; i < a.length; i++) a[i] = Math.random() * 256; return a; } };
load('src/store.js');
{ let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) { bad++; print('FAIL ' + name); } }, S = Store;
  const doc = items => ({ ...S.blank(), items }), a = S.make('stock', 'A', {}), older = { ...a, updated: 5, name: 'old' }, newer = { ...a, updated: 9, name: 'new' };
  ok('newest wins', S.merge(doc([older]), doc([newer])).items[0].name === 'new' && S.merge(doc([newer]), doc([older])).items[0].name === 'new');
  ok('deletion holds', S.merge(doc([older]), { ...doc([]), gone: { [a.id]: 6 } }).items.length === 0);
  ok('edit after deletion survives', S.merge(doc([newer]), { ...doc([]), gone: { [a.id]: 6 } }).items.length === 1);
  const note = id => ({ id, at: 1, who: 'x', call: 'Buy', text: id });
  ok('notes from both kept', S.merge(doc([{ ...older, journal: [note('one')] }]), doc([{ ...newer, journal: [note('two')] }])).items[0].journal.length === 2);
  const evil = S.read({ app: 'mb2c', version: 2, items: [{ type: 'stock', x: { amount: 'junk', growth: 1e99, reinvest: '<b>' }, sources: [{ label: 'x', url: 'javascript:alert(1)' }] }, { type: 'constructor' }, null], gone: JSON.parse('{"__proto__":5}') });
  ok('bad input cleaned', evil.items.length === 1 && evil.items[0].x.amount === 1e5 && evil.items[0].x.growth === 50 && evil.items[0].x.reinvest === 'yes' && evil.items[0].sources[0].url === '');
  let threw = false; try { S.read({ version: 16 }); } catch { threw = true; } ok('wrong file refused', threw);
  const old = S.legacy({ version: 16, assets: [['House', 'Property', '400000', '250000', '6000'], ['Fund', 'Stocks', '100000', '20000', '1500'], ['', 'Property', '', '', '']], deal: ['Oak St', '300000', '225000', '2600', '700', '5', '6', '29.5', '2', '10', '15', '20000'], research: ['Redfin', '', '', '', ''], logs: ['Decided to wait'] });
  const p = Engine.profile({}), house = old.items[0], r = Engine.run('property', house.x, { ...p, untaxed: true });
  ok('v1.6 office imported', old.items.length === 3 && old.notes.length === 1 && house.status === 'owned'); ok('v1.6 income preserved', Math.abs(r.cash[1] - 6000) < 1 && Math.abs(r.debt[0] - 250000) < 1);
  const deal = Engine.run('property', old.items[2].x, { ...p, untaxed: true }), pay = Engine.payment(225000, 6, 29.5); ok('v1.6 case matches', Math.abs(deal.cash[1] / 12 - (2600 * .95 - 700 - pay)) < .01); ok('v1.6 journal kept', old.items[2].journal[0].text === 'Decided to wait');
  const sheet = S.legacy({ version: 1, name: 'T', homeSize: 1800, scenarios: MARKETS[0].scenarios }); ok('v1.6 worksheet', sheet.items.length === 2 && sheet.items[1].x.sqft === 1800 && sheet.items[1].x.works === 396000);
  print(bad ? bad + ' of ' + n + ' storage checks failed' : 'All ' + n + ' storage checks passed'); if (bad) quit(1); }
