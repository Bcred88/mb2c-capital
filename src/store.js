/* Portfolio document: checking, merging, v1.6 import, encryption, GitHub. */
(() => {
'use strict';
const { TYPES, inputs, profile, PROFILE, payment } = Engine;
const STATUS = ['idea', 'owned', 'passed'], CALLS = ['Note', 'Buy', 'Hold', 'Investigate', 'Pass', 'Sell'];
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => (b % 36).toString(36)).join('') + Date.now().toString(36);
const text = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
const time = v => Number.isFinite(v) && v >= 0 ? v : 0;
const link = v => /^https?:\/\//i.test(v) ? text(v, 2000) : '';
const object = v => !!v && typeof v === 'object' && !Array.isArray(v);
const list = v => Array.isArray(v) ? v.filter(object) : [];
const safeId = v => typeof v === 'string' && /^[\w-]{1,60}$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v);

function item(o) {
  if (!object(o) || !Object.hasOwn(TYPES, o.type)) return null;
  return { id: safeId(o.id) ? o.id : uid(), type: o.type, name: text(o.name, 120) || TYPES[o.type].name, status: STATUS.includes(o.status) ? o.status : 'idea', example: o.example === true,
    x: inputs(o.type, o.x), notes: text(o.notes, 20000), sources: list(o.sources).slice(0, 50).map(s => ({ label: text(s.label, 300), url: link(s.url) })),
    journal: list(o.journal).slice(0, 500).map(j => ({ id: safeId(j.id) ? j.id : uid(), at: time(j.at), who: text(j.who, 80), call: CALLS.includes(j.call) ? j.call : 'Note', max: Number.isFinite(j.max) ? j.max : null, text: text(j.text, 5000), ret: Number.isFinite(j.ret) ? j.ret : null })),
    updated: time(o.updated) };
}
function read(o) {
  if (!object(o) || o.app !== 'mb2c' || o.version !== 2) throw Error('This is not an MB2C portfolio file.');
  const gone = {}; if (object(o.gone)) for (const [k, v] of Object.entries(o.gone)) if (safeId(k)) gone[k] = time(v);
  return { app: 'mb2c', version: 2, profile: profile(o.profile), profileAt: time(o.profileAt), items: list(o.items).slice(0, 1000).map(item).filter(Boolean), gone, reviewed: o.reviewed === true };
}
const blank = () => ({ app: 'mb2c', version: 2, profile: profile({}), profileAt: 0, items: [], gone: {}, reviewed: false });

/* The newest edit of each investment wins. Notes from both copies are kept. */
function merge(a, b) {
  const gone = { ...a.gone }; for (const [k, v] of Object.entries(b.gone)) gone[k] = Math.max(gone[k] || 0, v);
  const map = new Map(a.items.map(i => [i.id, i]));
  for (const i of b.items) {
    const j = map.get(i.id); if (!j) { map.set(i.id, i); continue; }
    const win = i.updated > j.updated ? i : j, notes = new Map([...i.journal, ...j.journal].map(n => [n.id, n]));
    map.set(i.id, { ...win, journal: [...notes.values()].sort((m, n) => m.at - n.at) });
  }
  const p = b.profileAt > a.profileAt ? b : a;
  return { app: 'mb2c', version: 2, profile: p.profile, profileAt: p.profileAt, items: [...map.values()].filter(i => !(gone[i.id] >= i.updated)), gone, reviewed: a.reviewed || b.reviewed };
}

/* ---------- v1.6 files ---------- */
const make = (type, name, x, extra = {}) => item({ id: uid(), type, name, x, updated: Date.now(), ...extra });
function legacy(o) {
  const notes = [];
  if (object(o) && o.version === 1 && Array.isArray(o.scenarios) && o.scenarios.length === 2) {
    const [buy, build] = o.scenarios;
    return { notes, items: [make('property', 'Buy: ' + text(o.name, 85), buy), make('property', 'Build: ' + text(o.name, 85), { ...build, sqft: o.homeSize || 0 })] };
  }
  if (!object(o) || o.version !== 16 || !Array.isArray(o.deal)) return null;
  const items = [], n = v => Number(v) || 0;
  for (const row of Array.isArray(o.assets) ? o.assets : []) {
    if (!Array.isArray(row) || !(n(row[2]) > 0)) continue;
    const [name, kind] = row, value = n(row[2]), debt = n(row[3]), income = n(row[4]), pct = income / value * 100;
    let made;
    if (kind === 'Property') {
      // v1.6 stored one income figure after the loan, so rebuild a rent that reproduces it.
      const pay = debt ? payment(debt, 7, 30) : 0;
      made = make('property', name, { price: value, fees: 0, down: (1 - debt / value) * 100, rent: Math.max(0, income / 12 + pay), vacancy: 0, management: 0, tax: 0, insurance: 0, other: Math.max(0, -(income / 12 + pay)) }, { notes: 'Imported from v1.6, which stored only yearly income after the loan (' + Math.round(income) + '). Rent here is a stand-in that assumes a 7%, 30-year loan. Replace the rent, costs and loan terms with real figures.' });
    } else {
      const [type, x] = { Cash: ['cash', { amount: value, yield: pct }], Stocks: ['stock', { amount: value, yield: pct }], Bonds: ['bond', { amount: value, coupon: pct }], Art: ['art', { price: value, premium: 0, salesTax: 0, upkeep: Math.max(0, -pct) }] }[kind] || ['other', { amount: value, entry: 0, yield: Math.max(0, pct), fee: Math.max(0, -pct) }];
      made = make(type, name, x, { notes: 'Imported from v1.6.' + (debt ? ' It had debt of ' + Math.round(debt) + ', which this type does not include.' : '') });
      if (debt) notes.push((name || kind) + ' had debt that could not be carried over. It is recorded in the notes.');
    }
    made.status = 'owned'; items.push(made);
  }
  const d = o.deal;
  if (n(d[1]) > 0) {
    const labels = ['Source and date', 'Comparable rents', 'Supply and job trends', 'Rental rights and restrictions', 'Unverified assumptions'];
    items.push(make('property', d[0] || 'v1.6 rental case', { price: n(d[1]), fees: 0, down: (1 - n(d[2]) / n(d[1])) * 100, rent: n(d[3]), other: n(d[4]), tax: 0, insurance: 0, management: 0, vacancy: n(d[5]), rate: n(d[6]), term: n(d[7]) || 30, drop: n(d[10]) },
      { notes: [...(Array.isArray(o.research) ? o.research : []).map((v, i) => typeof v === 'string' && v.trim() ? labels[i] + ': ' + v : ''), 'Monthly expenses from v1.6 are entered as one figure under repairs, HOA and other.'].filter(Boolean).join('\n\n'),
        journal: (Array.isArray(o.logs) ? o.logs : []).filter(l => typeof l === 'string').map(l => ({ at: 0, who: 'v1.6 journal', call: 'Note', text: l })) }));
  } else if (Array.isArray(o.logs) && o.logs.length) notes.push('The v1.6 decision journal was not imported because the file has no rental case to attach it to. Keep the old file.');
  return { items, notes };
}

/* ---------- Encryption (AES-256-GCM, key from passphrase) ---------- */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
const un64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
const ROUNDS = 600000;
async function key(pass, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function pack(doc, pass) {
  const plain = JSON.stringify(doc, null, 1); if (!pass) return plain;
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pass, salt), new TextEncoder().encode(plain));
  return JSON.stringify({ app: 'mb2c-locked', version: 2, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) });
}
/* ask(wrong) returns a passphrase, or null to cancel. */
async function unpack(str, pass, ask) {
  let o; try { o = JSON.parse(str); } catch { throw Error('That file could not be read. Choose an MB2C .json file.'); }
  if (o?.app !== 'mb2c-locked') return { raw: o, pass: null };
  let wrong = false, attempt = pass;
  for (;;) {
    attempt ||= await ask(wrong); if (!attempt) throw Error('Cancelled. The file is still locked.');
    try { const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(o.iv) }, await key(attempt, un64(o.salt)), un64(o.data)); return { raw: JSON.parse(new TextDecoder().decode(bytes)), pass: attempt }; }
    catch { wrong = true; attempt = null; }
  }
}

/* ---------- GitHub contents API ---------- */
function github({ repo, path, token }) {
  const call = async (url, opt = {}) => {
    let r; try { r = await fetch('https://api.github.com/repos/' + repo + url, { ...opt, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' } }); }
    catch { throw Error('Could not reach GitHub. Check your connection; your work is still saved on this device.'); }
    if (r.status === 401) throw Error('GitHub did not accept the token. It may have expired.');
    if (r.status === 403) throw Error('The token cannot do that. Give it “Contents: read and write” for this repository.');
    return r;
  };
  const file = '/contents/' + path.split('/').map(encodeURIComponent).join('/');
  return {
    async info() { const r = await call(''); if (r.status === 404) throw Error('GitHub cannot find ' + repo + '. Check the name and that the token covers it.'); if (!r.ok) throw Error('GitHub returned error ' + r.status + '.'); return r.json(); },
    async get() { const r = await call(file); if (r.status === 404) return null; if (!r.ok) throw Error('GitHub returned error ' + r.status + '.'); const o = await r.json(); if (!o.content) throw Error('The file on GitHub is empty or larger than 1 MB.'); return { sha: o.sha, text: new TextDecoder().decode(un64(o.content)) }; },
    async put(str, sha) { const r = await call(file, { method: 'PUT', body: JSON.stringify({ message: 'Update portfolio', content: b64(new TextEncoder().encode(str)), ...(sha ? { sha } : {}) }) }); if (r.status === 409 || r.status === 422) return null; if (!r.ok) throw Error('GitHub returned error ' + r.status + '.'); return (await r.json()).content.sha; }
  };
}

/* ---------- Illustrative examples ---------- */
const EXAMPLES = [
  ['property', 'Example: rental house', {}], ['commercial', 'Example: small retail strip', {}], ['fund', 'Example: apartment fund', {}], ['home', 'Example: own our home vs. rent', {}],
  ['stock', 'Example: U.S. stock index fund', {}], ['bond', 'Example: corporate bond', {}], ['bond', 'Example: in-state municipal bond', { kind: 'muni', coupon: 4, loss: .05 }], ['cash', 'Example: Treasury bills', { kind: 'treasury' }],
  ['art', 'Example: painting at auction', {}], ['other', 'Example: gold', {}], ['business', 'Example: local service business', {}]
];
const examples = () => EXAMPLES.map(([type, name, x], i) => item({ id: 'ex-' + i, type, name, x, example: true, updated: 1 }));
globalThis.Store = Object.freeze({ STATUS, CALLS, uid, item, read, blank, merge, legacy, pack, unpack, github, examples, make });
})();
