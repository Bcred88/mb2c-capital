/* Pages, charts and saving. All user text goes through h``, which escapes it. */
(() => {
'use strict';
const E = Engine, S = Store, $ = (q, n = document) => n.querySelector(q), $$ = (q, n = document) => [...n.querySelectorAll(q)];
class Raw { constructor(s) { this.s = s; } }
const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const out = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(out).join('') : v == null || v === false ? '' : esc(v);
const h = (t, ...v) => new Raw(t.map((s, i) => s + (i < v.length ? out(v[i]) : '')).join(''));
const flag = (on, s) => new Raw(on ? s : '');
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const money = v => v == null ? '—' : usd.format(Math.abs(v) < .5 ? 0 : v).replace('-', '−');
const pct = (v, d = 1) => v == null ? '—' : ((Math.abs(v) < .5 / 10 ** d ? 0 : v).toFixed(d) + '%').replace('-', '−');
const goal = () => pct(doc.profile.hurdle, doc.profile.hurdle % 1 ? 1 : 0);
const fmt = (v, u) => v == null ? '—' : u === '$' || u === 'money' ? money(v) : u === '%' || u === 'pct' ? pct(v) : v.toFixed(2) + '×';
const points = v => { const t = Math.abs(v).toFixed(1); return t + (t === '1.0' ? ' point' : ' points'); };
const LABEL = { idea: 'Considering', owned: 'Owned', passed: 'Passed' };
const debounce = (fn, ms = 120) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };

/* ---------- State ---------- */
const KEY = 'mb2c-capital-v2', LINK = 'mb2c-capital-github';
let doc, sort = { key: 'ret', up: false }, filter = { group: '', status: '' }, trial = '';
let storageOK = true, pending = 0, linked = null, handle = null, pass = null, fileTimer, dirtyFile = false;
const stored = (area, k) => { try { return JSON.parse(globalThis[area].getItem(k)); } catch { return null; } };
const fresh = () => ({ ...S.blank(), items: S.examples() });
try { const saved = localStorage.getItem(KEY); doc = saved ? S.read(JSON.parse(saved)) : fresh(); }
catch {
  // Never overwrite a saved copy that could not be read: set it aside first.
  doc = fresh();
  try { const broken = localStorage.getItem(KEY); if (broken) localStorage.setItem(KEY + '-unreadable', broken); } catch { storageOK = false; }
}
linked = stored('sessionStorage', LINK) || stored('localStorage', LINK);
function persist() { try { localStorage.setItem(KEY, JSON.stringify(doc)); storageOK = true; } catch { storageOK = false; } }
function changed(it) {
  if (it) { it.updated = Date.now(); it.example = false; }
  pending++; persist();
  if (handle) { dirtyFile = true; clearTimeout(fileTimer); fileTimer = setTimeout(autosave, 1800); }
  status();
}
const autosave = () => syncFile().catch(e => toast(e.message));
/* Swap in a merged document but keep the same item objects, because an open page is editing them. */
function adopt(next) {
  const mine = new Map(doc.items.map(i => [i.id, i]));
  next.items = next.items.map(i => mine.has(i.id) ? Object.assign(mine.get(i.id), i) : i);
  doc = next; persist();
}
function status() {
  const n = $('#saved'); n.classList.toggle('warn', !storageOK);
  n.textContent = !storageOK ? 'Not saved: this browser blocks storage. Download a copy.' : handle ? (dirtyFile ? 'Saving to ' : 'Saved to ') + handle.name
    : linked ? (pending ? 'Changes not yet sent to GitHub' : 'Saved here, linked to GitHub') : 'Saved in this browser';
}
const cache = new Map();
function analyze(it) {
  const k = it.id + JSON.stringify([it.type, it.x, doc.profile]);
  if (!cache.has(k)) { if (cache.size > 200) cache.clear(); cache.set(k, E.analyze(it, doc.profile)); }
  return cache.get(k);
}
const find = id => doc.items.find(i => i.id === id);
let toastTimer;
function toast(msg, action, run) {
  const n = $('#toast'); n.innerHTML = h`<span>${msg}</span>${action && h`<button>${action}</button>`}`.s; n.hidden = false;
  if (action) $('button', n).onclick = () => { n.hidden = true; run(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { n.hidden = true; }, action ? 9000 : 6500);
}
function dialog(body, setup) {
  const d = $('#dialog');
  return new Promise(done => { d.innerHTML = body.s; d.returnValue = ''; d.onclose = () => done(d.returnValue || null); setup?.(d); d.showModal(); });
}

/* ---------- Charts ---------- */
const nice = span => { const p = 10 ** Math.floor(Math.log10(span)), m = span / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
function scale(list) {
  let lo = 0, hi = doc.profile.hurdle;
  for (const a of list) if (a.spread) { lo = Math.min(lo, a.spread.low, a.ret); hi = Math.max(hi, a.spread.high, a.ret); }
  lo = Math.max(lo, -25) - 2; hi = Math.min(hi, 30) + 2;
  return { lo, hi, x: v => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)) };
}
function strip(a, sc, tall = 60) {
  const r = a.spread, y = tall / 2, need = sc.x(doc.profile.hurdle), zero = sc.x(0);
  const say = a.ret == null ? 'No result' : `Expected ${pct(a.ret)} a year.` + (r ? ` Eight times in ten between ${pct(r.low)} and ${pct(r.high)}, middle ${pct(r.mid)}.` : '');
  return h`<svg role="img" aria-label="${say}" height="${tall}"><title>${say}</title><rect width="100%" height="100%" fill="transparent"/>
  <line x1="${zero}%" x2="${zero}%" y1="0" y2="${tall}" stroke="var(--line)"/><line x1="${need}%" x2="${need}%" y1="0" y2="${tall}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 3"/>
  ${r && h`<rect x="${sc.x(r.low)}%" width="${Math.max(.6, sc.x(r.high) - sc.x(r.low))}%" y="${y - 6}" height="12" rx="4" fill="var(--data-soft)"/><line x1="${sc.x(r.mid)}%" x2="${sc.x(r.mid)}%" y1="${y - 6}" y2="${y + 6}" stroke="var(--data)" stroke-width="2"/>`}
  ${a.ret != null && h`<circle cx="${sc.x(a.ret)}%" cy="${y}" r="6" fill="var(--data)" stroke="var(--card)" stroke-width="2"/>`}</svg>`;
}
function axis(sc) {
  const step = nice((sc.hi - sc.lo) / 5), t = []; for (let v = Math.ceil(sc.lo / step) * step; v <= sc.hi; v += step) t.push(v);
  return h`<svg height="34" aria-hidden="true">${t.map(v => sc.x(v) > 3 && sc.x(v) < 97 && h`<text x="${sc.x(v)}%" y="29" text-anchor="middle" font-size="12" fill="var(--soft)">${pct(v, 0)}</text>`)}<text x="${sc.x(doc.profile.hurdle)}%" y="12" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink)">You need ${goal()}</text></svg>`;
}
const stripKey = h`<div class="legend"><span><svg width="14" height="14"><circle cx="7" cy="7" r="6" fill="var(--data)"/></svg>Expected return if your assumptions hold</span><span><i style="background:var(--data-soft)"></i>Where 8 of 10 simulated outcomes land</span><span><svg width="4" height="14"><line x1="2" x2="2" y1="0" y2="14" stroke="var(--data)" stroke-width="2"/></svg>Middle outcome</span></div>`;
function wealth(node, a) {
  const pts = a.years, W = Math.max(280, node.clientWidth), H = 270, L = 62, Rr = 14, T = 12, B = 30, last = pts.length - 1;
  const sets = [['Your assumptions', 'total', 'var(--data)', ''], ['Bad case', 'bad', 'var(--alt)', ''], ['Your required return', 'target', 'var(--mute)', '5 4']];
  const vals = pts.flatMap(p => sets.map(s => p[s[1]])).filter(v => v != null);
  let lo = Math.min(0, ...vals), hi = Math.max(...vals, 1); const step = nice((hi - lo) / 4); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const X = i => L + i * (W - L - Rr) / last, Y = v => T + (hi - v) / (hi - lo) * (H - T - B), ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  const path = k => { let pen = false; return pts.map((p, i) => { if (p[k] == null) { pen = false; return ''; } const c = (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[k]).toFixed(1); pen = true; return c; }).join(''); };
  const every = Math.ceil(pts.length / (W < 480 ? 6 : 11));
  node.innerHTML = h`<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="After-tax wealth by year. The same figures are in the year-by-year table." tabindex="0">
  ${ticks.map(v => h`<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="var(--soft)">${compact.format(v)}</text>`)}
  ${pts.map((p, i) => i % every === 0 && h`<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--soft)">${i || 'Today'}</text>`)}
  ${sets.map(s => h`<path d="${path(s[1])}" fill="none" stroke="${s[2]}" stroke-width="2" stroke-dasharray="${s[3]}" stroke-linejoin="round"/>`)}<line class="hair" y1="${T}" y2="${H - B}" stroke="var(--ink)" style="display:none"/></svg><div class="tip" hidden></div>
  <div class="legend" style="padding-inline:0">${sets.map(s => h`<span><svg width="20" height="8"><line x1="0" x2="20" y1="4" y2="4" stroke="${s[2]}" stroke-width="2" stroke-dasharray="${s[3]}"/></svg>${s[0]}</span>`)}</div>`.s;
  const svg = $('svg', node), tip = $('.tip', node), hair = $('.hair', node); let at = last;
  const show = i => {
    at = Math.max(0, Math.min(last, i)); const p = pts[at], x = X(at); hair.setAttribute('x1', x); hair.setAttribute('x2', x); hair.style.display = ''; tip.hidden = false;
    tip.innerHTML = h`${at ? 'Year ' + at : 'Today'}${sets.map(s => h`<div>${s[0]} <b>${money(p[s[1]])}</b></div>`)}`.s;
    tip.style.left = Math.max(0, x > W / 2 ? x - tip.offsetWidth - 12 : x + 12) + 'px';
  }, hide = () => { hair.style.display = 'none'; tip.hidden = true; };
  svg.onpointermove = svg.onpointerdown = e => { const b = svg.getBoundingClientRect(); show(Math.round(((e.clientX - b.left) * W / b.width - L) / ((W - L - Rr) / last))); };
  svg.onpointerleave = hide; svg.onblur = hide; svg.onfocus = () => show(at);
  svg.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show(at + d); } };
}
const bars = rows => {
  const top = Math.max(...rows.map(r => r[1]), 1), sum = rows.reduce((a, r) => a + r[1], 0);
  return h`<div class="bars">${rows.map(([k, v]) => h`<span>${k}</span><div><div class="bar" style="width:${Math.max(0, v / top * 100)}%"></div></div><span>${money(v)} <span class="soft">${pct(sum ? v / sum * 100 : 0, 0)}</span></span>`)}</div>`;
};

/* ---------- Fields ---------- */
const field = (d, v, scope) => {
  const id = scope + '-' + d.key;
  return h`<div class="f"><label for="${id}">${d.label}</label>${d.unit === 'pick'
    ? h`<select id="${id}" data-k="${d.key}">${d.options.map(o => h`<option value="${o[0]}" ${flag(o[0] === v, 'selected')}>${o[1]}</option>`)}</select>`
    : h`<span class="unit ${d.unit === '$' ? 'pre' : ''}"><input id="${id}" data-k="${d.key}" type="number" inputmode="decimal" step="any" min="${d.min}" max="${d.max}" value="${+v.toFixed(4)}"><i>${d.unit}</i></span>`}${d.hint && h`<small>${d.hint}</small>`}</div>`;
};
function bind(node, defs, target, done) {
  for (const n of $$('[data-k]', node)) {
    const d = defs.find(z => z.key === n.dataset.k);
    n.oninput = () => {
      if (d.unit !== 'pick') {
        const v = n.valueAsNumber;
        if (!(Number.isFinite(v) && v >= d.min && v <= d.max)) { n.setAttribute('aria-invalid', 'true'); return; }
        n.removeAttribute('aria-invalid');
      }
      target()[d.key] = E.cleanField(d, d.unit === 'pick' ? n.value : n.valueAsNumber); done();
    };
    n.onchange = () => {
      if (!n.hasAttribute('aria-invalid')) return;
      toast(`${d.label} must be between ${d.min.toLocaleString('en-US', { maximumFractionDigits: 2 })} and ${d.max.toLocaleString('en-US')}. The last valid number was kept.`);
      n.value = target()[d.key]; n.removeAttribute('aria-invalid');
    };
  }
}

/* ---------- Compare ---------- */
const main = $('#main');
function compare() {
  const p = doc.profile;
  main.innerHTML = h`<div class="top"><div><h1 id="lead"></h1><p>Every investment is measured the same way: after tax, over the same years, on the cash you put in.</p></div><button class="btn main" id="add">Add investment</button></div>
  ${doc.items.some(i => i.example) && h`<div class="note"><span>These are made-up examples to show how it works. Edit one to make it yours, or clear them and start fresh.</span><button class="btn" id="clear">Clear examples</button></div>`}
  ${!doc.reviewed && h`<div class="note"><span>Returns use placeholder tax rates (32% federal, 15% gains, no state tax). Set yours before relying on a ranking.</span><a class="btn" href="#assumptions">Set tax rates</a></div>`}
  <div class="controls"><label>Compare over<span class="unit"><input data-k="horizon" type="number" min="3" max="30" value="${p.horizon}"><i>yr</i></span></label><label>Return you need, after tax<span class="unit"><input data-k="hurdle" type="number" step="any" min="0" max="50" value="${p.hurdle}"><i>%</i></span></label>
  <label>Asset type<select id="group"><option value="">All types</option>${[...new Set(Object.values(E.TYPES).map(t => t.group))].map(g => h`<option ${flag(filter.group === g, 'selected')}>${g}</option>`)}</select></label>
  <label>Status<select id="stat"><option value="">Considering and owned</option>${S.STATUS.map(s => h`<option value="${s}" ${flag(filter.status === s, 'selected')}>${LABEL[s]}</option>`)}</select></label></div>
  <section class="card cmp" id="table" aria-label="Comparison"></section>`.s;
  $('#add').onclick = addDialog;
  if ($('#clear')) $('#clear').onclick = () => {
    const before = doc.items, gone = { ...doc.gone };
    for (const i of doc.items) if (i.example) doc.gone[i.id] = Date.now();
    doc.items = doc.items.filter(i => !i.example); changed(); route();
    toast('Examples cleared.', 'Undo', () => { doc.items = before; doc.gone = gone; changed(); route(); });
  };
  const draw = debounce(table, 80);
  bind($('.controls'), E.PROFILE, () => doc.profile, () => { doc.profileAt = Date.now(); changed(); draw(); });
  $('#group').onchange = e => { filter.group = e.target.value; table(); };
  $('#stat').onchange = e => { filter.status = e.target.value; table(); };
  table();
}
const COLS = [['name', 'Investment'], ['ret', 'Return after tax'], ['beat', 'Chance of reaching it'], ['bad', 'Bad case'], ['grows', '$100,000 becomes'], ['invest', 'Cash needed']];
function table() {
  if (!$('#table')) return;
  const p = doc.profile, shown = i => (!filter.group || E.TYPES[i.type].group === filter.group) && (filter.status ? i.status === filter.status : i.status !== 'passed');
  const rows = doc.items.filter(shown).map(i => ({ i, a: analyze(i) }));
  const val = r => (sort.key === 'name' ? r.i.name.toLowerCase() : sort.key === 'beat' ? r.a.spread?.beat : r.a[sort.key]) ?? -1e9;
  rows.sort((m, n) => { const a = val(m), b = val(n); return (a < b ? -1 : a > b ? 1 : 0) * (sort.up ? 1 : -1); });
  const reach = rows.filter(r => r.a.ret != null && r.a.ret >= p.hurdle).length, sc = scale(rows.map(r => r.a));
  $('#lead').textContent = rows.length ? `${reach} of ${rows.length} reach your ${goal()} over ${p.horizon} years` : 'Compare any investment on equal terms';
  const head = ([k, l]) => h`<th scope="col" ${flag(sort.key === k, `aria-sort="${sort.up ? 'ascending' : 'descending'}"`)}><button data-sort="${k}">${l}${sort.key === k ? (sort.up ? ' ↑' : ' ↓') : ''}</button></th>`;
  $('#table').innerHTML = !rows.length ? '<div style="padding:36px 22px"><h2>Nothing to compare here yet</h2><p class="soft">Add an investment, or change the filters above.</p></div>' : h`<table><thead><tr>${head(COLS[0])}<th scope="col" class="strip" aria-label="Range of yearly returns">${axis(sc)}</th>${COLS.slice(1).map(head)}</tr></thead><tbody>${rows.map(({ i, a }) => h`<tr><td><a href="#item/${i.id}">${i.name}</a><div class="soft small">${E.TYPES[i.type].name}${i.status !== 'idea' && ', ' + LABEL[i.status].toLowerCase()}</div></td><td class="strip">${strip(a, sc)}</td>
  <td data-l="After tax"><span class="ret">${pct(a.ret)}</span></td><td data-l="Chance">${a.spread ? pct(a.spread.beat, 0) : '—'}</td><td data-l="Bad case">${pct(a.bad)}</td><td data-l="$100,000 becomes">${money(a.grows)}</td><td data-l="Cash needed">${money(a.invest)}</td></tr>`)}</tbody></table>${stripKey}`.s;
  for (const b of $$('[data-sort]')) b.onclick = () => { const k = b.dataset.sort; sort = { key: k, up: sort.key === k ? !sort.up : k === 'name' }; table(); $(`[data-sort=${k}]`).focus(); };
}
async function addDialog() {
  const groups = [...new Set(Object.values(E.TYPES).map(t => t.group))];
  const choice = await dialog(h`<form method="dialog"><h2>What do you want to evaluate?</h2>${groups.map(g => h`<h3 style="margin-top:16px">${g}</h3><div class="choices">${Object.entries(E.TYPES).filter(([, t]) => t.group === g).map(([k, t]) => h`<button class="btn" value="new:${k}">${t.name}</button>`)}</div>`)}
  <details><summary>Start from a Dallas-area market in v1.6</summary><p class="soft small">Adds a buy case and a build case with the dated sources from your old file. Asking prices go stale, so check them first.</p><div class="choices">${MARKETS.map(m => h`<button class="btn" value="market:${m.key}">${m.name}</button>`)}</div></details><button class="btn" value="">Cancel</button></form>`);
  if (!choice) return;
  const [kind, k] = choice.split(':');
  if (kind === 'new') { const it = S.make(k, 'New ' + E.TYPES[k].name.toLowerCase(), {}); doc.items.push(it); changed(it); location.hash = 'item/' + it.id; return; }
  addMarket(k); route();
}
function addMarket(k) {
  const m = MARKETS.find(z => z.key === k), sources = m.sources.map(s => ({ label: `${s[0]}: ${s[1].toLocaleString('en-US')}. ${s[2]}`, url: s[3] }));
  ['Buy: ', 'Build: '].forEach((t, n) => { const it = S.make('property', t + m.name, m.scenarios[n], { sources, notes: 'Carried over from v1.6, not rechecked. ' + m.note }); doc.items.push(it); changed(it); });
  toast('Added a buy case and a build case for ' + m.name + '.');
}

/* ---------- One investment ---------- */
function detail(id) {
  const it = find(id); if (!it) { location.replace('#compare'); return; }
  const t = E.TYPES[it.type], defs = E.all(it.type);
  main.innerHTML = h`<div class="top"><div style="flex:1;min-width:260px"><a href="#compare" class="small">All investments</a><input class="name" id="name" aria-label="Name" maxlength="120" value="${it.name}"><p class="small">${t.name}</p></div><div class="row"><div class="seg" role="group" aria-label="Status">${S.STATUS.map(s => h`<button data-s="${s}" aria-pressed="${it.status === s}">${LABEL[s]}</button>`)}</div><button class="btn" id="copy">Duplicate</button><button class="btn" id="share">Share this one</button><button class="btn danger" id="del">Delete</button></div></div>
  <div class="split"><section class="card inputs" id="inputs" aria-label="Assumptions">${t.fields.map(([name, fs], i) => h`<details ${flag(i < 3 && innerWidth > 900, 'open')}><summary>${name}</summary><div class="fields">${fs.map(d => field(d, it.x[d.key], 'x'))}</div></details>`)}</section>
  <div class="stack"><div class="stack" id="results"></div>
  <section class="card"><h2>Evidence</h2><label for="notes">Why you believe these numbers, and what still needs checking</label><textarea id="notes" maxlength="20000">${it.notes}</textarea><div id="sources" style="margin-top:12px"></div><form class="form noprint" id="srcform" style="margin-top:12px"><label>Source<input name="label" maxlength="300" required placeholder="Lease comps, June"></label><label>Web address (optional)<input name="url" maxlength="2000" inputmode="url"></label><button class="btn">Add source</button></form></section>
  <section class="card"><h2>Decisions and family views</h2><p class="soft small">Each entry keeps the expected return at the time, so you can look back at what you knew.</p><form class="form noprint" id="logform" style="margin:12px 0 16px"><label>Name<input name="who" maxlength="80" required></label><label>View<select name="call">${S.CALLS.map(c => h`<option>${c}</option>`)}</select></label><label>Highest price (optional)<input name="max" type="number" min="0" step="any"></label><label class="wide">Reason, and the strongest argument against<textarea name="text" maxlength="5000" required></textarea></label><button class="btn main">Record</button></form><ul class="log" id="log"></ul></section></div></div>`.s;
  const redraw = debounce(() => { if (location.hash === '#item/' + id && find(id)) draw(it); });
  bind($('#inputs'), defs, () => it.x, () => { changed(it); redraw(); });
  $('#name').oninput = e => { it.name = e.target.value.trim() || t.name; changed(it); };
  $('#notes').oninput = e => { it.notes = e.target.value; changed(it); };
  for (const b of $$('[data-s]')) b.onclick = () => { it.status = b.dataset.s; changed(it); for (const c of $$('[data-s]')) c.setAttribute('aria-pressed', c === b); };
  $('#copy').onclick = () => { const c = S.make(it.type, it.name + ' (copy)', it.x, { notes: it.notes, sources: it.sources }); doc.items.push(c); changed(c); location.hash = 'item/' + c.id; toast('Duplicated. Change what differs, then compare the two.'); };
  $('#share').onclick = () => { download(JSON.stringify({ ...S.blank(), profile: doc.profile, items: [it] }, null, 1), slug(it.name) + '.json'); toast('Saved a file with this investment, its notes and your tax and return assumptions. Nothing else from your portfolio is in it.'); };
  $('#del').onclick = () => {
    const was = doc.gone[id]; doc.items = doc.items.filter(i => i.id !== id); doc.gone[id] = Date.now(); changed(); location.hash = 'compare';
    toast(`Deleted “${it.name}”.`, 'Undo', () => { if (was) doc.gone[id] = was; else delete doc.gone[id]; doc.items.push(it); changed(it); route(); });
  };
  const src = () => {
    $('#sources').innerHTML = it.sources.length ? h`<ul class="log">${it.sources.map((s, i) => h`<li><div class="row"><span>${s.url ? h`<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label || s.url}</a>` : s.label}</span><button class="btn quiet noprint" data-rm="${i}" aria-label="Remove source ${s.label}">Remove</button></div></li>`)}</ul>`.s : '';
    for (const b of $$('[data-rm]')) b.onclick = () => { it.sources.splice(+b.dataset.rm, 1); changed(it); src(); };
  };
  const log = () => { $('#log').innerHTML = [...it.journal].reverse().map(j => h`<li><div class="row"><strong>${j.who}: ${j.call}${j.max != null && ', up to ' + money(j.max)}</strong><span class="soft small">${j.at ? new Date(j.at).toLocaleDateString('en-US', { dateStyle: 'medium' }) : ''}${j.ret != null && ', expected ' + pct(j.ret)}</span></div>${j.text}</li>`.s).join(''); };
  $('#srcform').onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target), url = f.get('url').trim();
    if (url && !/^https?:\/\//i.test(url)) return toast('Web addresses must start with https://');
    it.sources.push({ label: f.get('label').trim(), url }); e.target.reset(); changed(it); src();
  };
  $('#logform').onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target), m = f.get('max');
    it.journal.push({ id: S.uid(), at: Date.now(), who: f.get('who').trim(), call: f.get('call'), max: m ? Number(m) : null, text: f.get('text').trim(), ret: analyze(it).ret });
    e.target.reset(); changed(it); log();
  };
  src(); log(); draw(it);
}
function draw(it) {
  const p = doc.profile, a = analyze(it), gap = a.ret == null ? null : a.ret - p.hurdle, sc = scale([a]), lim = E.solve(it.type, it.x, p), sens = E.sensitivity(it.type, it.x, p), openYears = $('#years')?.open;
  const best = a.years.slice(1).filter(y => y.ret != null).reduce((m, y) => !m || y.ret > m.ret ? y : m, null);
  const win = it.type === 'home' ? a.years.find(y => y.ret != null && y.ret >= p.hurdle) : null, exact = it.type === 'bond';
  const all = sens.flatMap(s => [s.down, s.up]).concat(a.ret ?? 0), lo = Math.min(...all), hi = Math.max(...all), X = v => hi > lo ? (v - lo) / (hi - lo) * 100 : 50;
  const show = (v, u) => exact && u === '$' ? '$' + v.toFixed(2) : fmt(v, u);
  $('#results').innerHTML = h`<section class="card"><div class="answer"><div class="big">${pct(a.ret)}</div><p><strong>a year after tax over ${p.horizon} years.</strong> ${gap == null ? 'No cash is invested, so there is no return to measure. Raise the down payment.' : h`<span class="pill ${gap >= 0 ? 'y' : 'n'}">${gap >= 0 ? '✓ Reaches' : '✕ Misses'} your ${goal()}</span> ${Math.abs(gap) < .05 ? 'Right at the line.' : `By ${points(gap)}.`}${it.type === 'home' ? (win ? ` Owning beats renting from year ${win.year}.` : ` Renting and investing the difference at ${goal()} comes out ahead.`) : ''}`}</p></div>
  <div class="strip" style="margin-top:14px">${axis(sc)}${strip(a, sc, 40)}</div>
  <dl class="stats line"><div><dt>Chance of reaching ${goal()}</dt><dd>${a.spread ? pct(a.spread.beat, 0) : '—'}</dd></div><div><dt>Chance of losing money</dt><dd>${a.spread ? pct(a.spread.loss, 0) : '—'}</dd></div><div><dt>Bad case, a year</dt><dd>${pct(a.bad)}</dd></div><div><dt>Before tax, a year</dt><dd>${pct(a.before)}</dd></div><div><dt>After tax and inflation</dt><dd>${pct(a.real)}</dd></div><div><dt>Internal rate of return</dt><dd>${pct(a.irr)}</dd></div><div><dt>Cash needed today</dt><dd>${money(a.invest)}</dd></div><div><dt>${a.npv < 0 ? 'Short of your requirement by' : 'Worth above your requirement'}</dt><dd>${money(a.npv == null ? null : Math.abs(a.npv))}</dd><small>In today’s dollars</small></div></dl></section>
  ${lim.length > 0 && h`<section class="card"><h2>What it takes to reach ${goal()}</h2><dl class="stats" style="margin-top:14px">${lim.map(l => h`<div><dt>${l.label}</dt><dd>${l.value == null ? 'Not reachable' : show(l.value, l.unit)}</dd><small>${l.value == null ? 'No realistic value gets there on its own' : 'You entered ' + show(l.now, l.unit)}</small></div>`)}</dl><p class="soft small" style="margin-top:14px">Each changes one number and holds the rest.</p></section>`}
  <section class="card"><h2>What you would have after tax if you sold each year</h2><div class="chart" id="chart" style="margin-top:12px"></div><p class="soft small">${best && `The best year to sell on these assumptions is year ${best.year}, at ${pct(best.ret)} a year. `}Includes cash collected along the way.</p>
  <details id="years" ${flag(openYears, 'open')}><summary>Year by year</summary><div class="scroll"><table class="plain"><thead><tr>${['Year', 'Cash flow after tax', 'Value', 'Debt', 'Net if sold', 'Total wealth', 'Return if sold'].map(c => h`<th scope="col">${c}</th>`)}</tr></thead><tbody>${a.years.map(y => h`<tr><td>${y.year || 'Today'}</td><td>${money(y.year ? y.cash : -a.invest)}</td><td>${money(y.value)}</td><td>${money(y.debt)}</td><td>${money(y.exit)}</td><td>${money(y.total)}</td><td>${pct(y.ret)}</td></tr>`)}</tbody></table></div></details></section>
  ${sens.length > 0 && a.ret != null && h`<section class="card"><h2>Which assumption matters most</h2><p class="soft small">How far the yearly return moves when each one is off by the amount shown. Longer bars deserve more homework.</p><div style="display:grid;gap:14px;margin-top:16px">${sens.map(s => { const l = Math.min(s.down, s.up), r = Math.max(s.down, s.up); return h`<div class="tor"><span>${s.label} <span class="soft">±${s.step}</span></span><div class="t"><i style="left:${X(l)}%;width:${Math.max(.5, X(r) - X(l))}%"></i><u style="left:${X(a.ret)}%"></u></div><span>${pct(l)} to ${pct(r)}</span></div>`; })}</div></section>`}
  ${a.facts.length > 0 && h`<section class="card"><h2>Key figures</h2><dl class="stats" style="margin-top:14px">${a.facts.map(f => h`<div><dt>${f.label}</dt><dd>${fmt(f.value, f.fmt)}</dd>${f.hint && h`<small>${f.hint}</small>`}</div>`)}</dl></section>`}`.s;
  wealth($('#chart'), a);
}

/* ---------- Portfolio ---------- */
function portfolioPage() {
  const p = doc.profile, own = doc.items.filter(i => i.status === 'owned'), ideas = doc.items.filter(i => i.status === 'idea'), list = own.map(analyze), now = E.portfolio(list, p);
  if (!own.length) { main.innerHTML = '<div class="top"><div><h1>Your portfolio is empty</h1><p>Open an investment and mark it Owned. For something you already hold, enter what it is worth today rather than what you paid, set buying costs to 0, and add your tax basis so gains are taxed correctly.</p></div><a class="btn main" href="#compare">Go to investments</a></div>'; return; }
  if (!ideas.some(i => i.id === trial)) trial = '';
  const idea = find(trial), next = idea && E.portfolio([...list, analyze(idea)], p), worth = a => a.run.value[0] ?? a.x.price + (a.x.works || 0);
  const n = list.map(worth).reduce((m, v, i, all) => v > all[m] ? i : m, 0);
  const rows = [['Net worth', t => money(t.equity)], ['Expected return, after tax', t => pct(t.ret)], ['Range, 8 of 10 outcomes', t => t.spread ? pct(t.spread.low) + ' to ' + pct(t.spread.high) : '—'], ['Chance of reaching ' + goal(), t => t.spread ? pct(t.spread.beat, 0) : '—'], ['Bad case for everything at once', t => pct(t.bad)], ['First-year cash flow, after tax', t => money(t.income)], ['Available within days', t => money(t.ready)], ['Debt as a share of assets', t => pct(t.assets ? t.debt / t.assets * 100 : 0, 0)]];
  main.innerHTML = h`<div class="top"><div><h1>${money(now.equity)} net worth across ${own.length} ${own.length === 1 ? 'holding' : 'holdings'}</h1><p>${own[n].name} is the largest at ${pct(worth(list[n]) / now.assets * 100, 0)} of assets. Returns look forward from today’s values.</p></div></div>
  <div class="two"><section class="card"><h2>What you own</h2>${bars(now.groups)}</section><section class="card"><h2>How quickly you could sell it</h2>${bars(now.access)}<p class="soft small" style="margin-top:12px">Net of debt.</p></section></div>
  <section class="card"><div class="top"><h2>${idea ? 'Before and after adding it' : 'The whole portfolio'}</h2><label style="width:300px" class="noprint">Test adding an idea<select id="trial"><option value="">None</option>${ideas.map(i => h`<option value="${i.id}" ${flag(i.id === trial, 'selected')}>${i.name}</option>`)}</select></label></div><div class="scroll"><table class="plain" style="margin-top:10px"><thead><tr><th scope="col">Measure</th><th scope="col">Now</th>${next && h`<th scope="col">With ${idea.name}</th>`}</tr></thead><tbody>${rows.map(([l, f]) => h`<tr><td>${l}</td><td>${f(now)}</td>${next && h`<td><strong>${f(next)}</strong></td>`}</tr>`)}</tbody></table></div>${next && h`<p class="soft small" style="margin-top:10px">Treats the ${money(analyze(idea).invest)} as new money. If it would come from something you own, lower that holding first.</p>`}</section>
  <section class="card"><h2>Holdings</h2><div class="scroll"><table class="plain"><thead><tr><th scope="col">Name</th><th scope="col">Value</th><th scope="col">Debt</th><th scope="col">Share of assets</th><th scope="col">Return after tax</th></tr></thead><tbody>${own.map((i, k) => h`<tr><td><a href="#item/${i.id}">${i.name}</a></td><td>${money(worth(list[k]))}</td><td>${money(list[k].run.debt[0])}</td><td>${pct(worth(list[k]) / now.assets * 100, 0)}</td><td>${pct(list[k].ret)}</td></tr>`)}</tbody></table></div></section>`.s;
  $('#trial').onchange = e => { trial = e.target.value; portfolioPage(); $('#trial').focus(); };
}

/* ---------- Assumptions ---------- */
function assumptions() {
  main.innerHTML = h`<div class="top"><div><h1>Your assumptions</h1><p>These apply to every investment, so changing one re-ranks everything.</p></div>${!doc.reviewed && h`<button class="btn main" id="fine">These are right for me</button>`}</div><div class="split"><section class="card" id="prof"><h2>Goals and taxes</h2><div class="fields" style="margin-top:14px">${E.PROFILE.map(d => field(d, doc.profile[d.key], 'p'))}</div></section>
  <section class="card prose"><h2>How the numbers work</h2><p><strong>One yardstick.</strong> The after-tax return compares the cash you put in with everything you end up with. Income received early earns the spare-cash rate until the end, and any shortfall is funded at that same rate. This is a modified internal rate of return. The ordinary internal rate of return is shown too, but it flatters investments that pay early.</p>
  <p><strong>Ranges.</strong> Each investment is run through ${E.PATHS} simulated futures using its yearly swing. Everything shares the same simulated stock market and interest rates, so holdings rise and fall together to the degree you set. The middle outcome sits below the expected one because losses take larger gains to recover.</p>
  <p><strong>Bad case.</strong> The value falls by the amount you set and stays lower, with reduced income throughout. It is a stress test, not a worst case.</p><p><strong>Taxes included</strong></p><ul><li>Depreciation on buildings (27.5 years for homes, 39 for commercial), recaptured at up to 25% on sale</li><li>Rental losses carried forward until income or a sale uses them</li><li>Municipal, Treasury and corporate interest taxed differently, plus bond discounts and premiums</li><li>The home sale exclusion, and the 28% ceiling on collectibles</li></ul>
  <p><strong>Not included</strong></p><ul><li>Live market prices. You enter every number and its source</li><li>Mortgage interest deductions on a home, the 20% business income deduction, like-kind exchanges, the alternative minimum tax and inheritance step-up</li><li>Losses are assumed to offset other gains, except on homes and collectibles</li><li>Depreciation you took before today on something you own is taxed as an ordinary long-term gain, not recaptured</li></ul><p class="soft">Growth, swing and correlation defaults are illustrations, not forecasts. This is a calculator, not investment or tax advice. Check tax treatment with your CPA before acting.</p></section></div>`.s;
  if ($('#fine')) $('#fine').onclick = () => { doc.reviewed = true; changed(); location.hash = 'compare'; };
  bind($('#prof'), E.PROFILE, () => doc.profile, () => { doc.profileAt = Date.now(); doc.reviewed = true; changed(); });
}

/* ---------- Saving ---------- */
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'investment';
function download(content, name, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const askPass = async wrong => {
  let v = ''; const r = await dialog(h`<form method="dialog"><h2>This file is locked</h2><p class="soft">${wrong ? 'That passphrase did not work. Try again.' : 'Enter the passphrase used to save it.'}</p><label style="margin:14px 0">Passphrase<input type="password" id="pp" autocomplete="off"></label><div class="row"><button class="btn main" value="ok">Unlock</button><button class="btn" value="">Cancel</button></div></form>`, d => { $('#pp', d).oninput = e => { v = e.target.value; }; });
  return r ? v : null;
};
async function absorb(str) { const r = await S.unpack(str, pass, askPass); if (r.pass) pass = r.pass; adopt(S.merge(doc, S.read(r.raw))); }
let busy = false;
async function once(fn) { if (busy) throw Error('A sync is already running. Try again in a moment.'); busy = true; try { return await fn(); } finally { busy = false; status(); } }
/* Both targets read and combine before writing, so two people's edits survive. */
async function syncFile() {
  if (busy) { clearTimeout(fileTimer); fileTimer = setTimeout(autosave, 1500); return; }
  await once(async () => {
    const file = await handle.getFile(); if (file.size) await absorb(await file.text());
    dirtyFile = false;
    try { const text = await S.pack(doc, pass), w = await handle.createWritable(); await w.write(text); await w.close(); } catch (e) { dirtyFile = true; throw e; }
  });
}
const syncGit = () => once(async () => {
  const g = S.github(linked), info = await g.info();
  if (!info.private && !pass) throw Error(linked.repo + ' is public, so anyone could read your finances. Make it private, or set a passphrase first.');
  for (let i = 0; i < 3; i++) {
    const cur = await g.get(); if (cur) await absorb(cur.text);
    const sent = pending; if (await g.put(await S.pack(doc, pass), cur?.sha)) { pending -= sent; return; }
  }
  throw Error('GitHub did not accept the file. Someone else may be saving; try again in a moment.');
});
const db = (mode, fn) => new Promise((ok, no) => {
  const o = indexedDB.open('mb2c', 1); o.onupgradeneeded = () => o.result.createObjectStore('h'); o.onerror = no;
  o.onsuccess = () => { try { const r = fn(o.result.transaction('h', mode).objectStore('h')); r.onsuccess = () => ok(r.result); r.onerror = no; } catch (e) { no(e); } };
});
async function useFile(f) {
  handle = f;
  try { await syncFile(); await db('readwrite', s => s.put(f, 'file')).catch(() => {}); route(); toast('Connected to ' + f.name + '. Changes now save there on their own.'); }
  catch (e) { handle = null; route(); throw e; }
}
async function openFiles(files) {
  for (const f of files) try {
    if (f.size > 1e7) throw Error('That file is too large to be an MB2C file.');
    const r = await S.unpack(await f.text(), pass, askPass), old = S.legacy(r.raw);
    if (old) { doc.items.push(...old.items); changed(); location.hash = 'compare'; route(); toast(`Added ${old.items.length} from your v1.6 file. ${old.notes.join(' ')}`); continue; }
    const incoming = S.read(r.raw), n = incoming.items.length;
    const choice = await dialog(h`<form method="dialog"><h2>Open ${f.name}</h2><p class="soft" style="margin-bottom:16px">It has ${n} ${n === 1 ? 'investment' : 'investments'}. Adding keeps yours and uses the newest version of any that match. Replacing removes everything saved in this browser.</p><div class="row"><button class="btn main" value="add">Add to mine</button><button class="btn danger" value="replace">Replace mine</button><button class="btn" value="">Cancel</button></div></form>`);
    if (!choice) continue;
    const before = structuredClone(doc);
    if (choice === 'add') adopt(S.merge(doc, incoming)); else { handle = null; doc = incoming; }
    changed(); location.hash = 'compare'; route(); toast('Opened ' + f.name + '.', 'Undo', () => { doc = before; changed(); route(); });
  } catch (e) { toast(e.message); }
}
/* A leading = + or @ would run as a formula in a spreadsheet. */
const cell = v => { let s = String(v ?? ''); if (/^[=+@\t\r]|^-(?![\d.])/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
function csv() {
  const p = doc.profile, r = v => v == null ? '' : +v.toFixed(2);
  const head = ['Name', 'Type', 'Status', 'Cash needed', 'Return after tax %', 'Before tax %', 'IRR %', 'Chance of reaching ' + p.hurdle + '% (%)', 'Low (1 in 10) %', 'High (9 in 10) %', 'Bad case %', '$100,000 becomes'];
  return [head, ...doc.items.map(i => { const a = analyze(i); return [i.name, E.TYPES[i.type].name, LABEL[i.status], r(a.invest), r(a.ret), r(a.before), r(a.irr), r(a.spread?.beat), r(a.spread?.low), r(a.spread?.high), r(a.bad), r(a.grows)]; })].map(x => x.map(cell).join(',')).join('\r\n');
}
function storage() {
  const can = 'showSaveFilePicker' in window;
  main.innerHTML = h`<div class="top"><div><h1>Save and share</h1><p>The app and your numbers are separate files, so you can give anyone the app without giving them your finances. Everything you type is also kept in this browser.</p></div></div><div class="two">
  <section class="card prose"><h2>iCloud Drive</h2>${can ? h`<p>${handle ? h`Connected to <strong>${handle.name}</strong>. Changes save there a moment after you make them.` : 'Pick a file in an iCloud Drive folder and changes save there on their own. Share that folder with family and each person’s edits are combined.'}</p><div class="row">${handle ? h`<button class="btn main" id="fsync">Sync now</button><button class="btn" id="foff">Disconnect</button>` : h`<button class="btn main" id="fnew">Create a file</button><button class="btn" id="fopen">Connect an existing file</button><button class="btn" id="fagain" hidden>Reconnect</button>`}</div>` : h`<p>This browser cannot save to a file on its own. Download everything below and put that file in iCloud Drive, or use Chrome or Edge on a Mac for automatic saving.</p>`}</section>
  <section class="card prose"><h2>GitHub</h2>${linked ? h`<p>Linked to <strong>${linked.repo}</strong>. Each sync combines both copies, and GitHub keeps every earlier version.</p><div class="row"><button class="btn main" id="gsync">Sync now</button><button class="btn" id="goff">Unlink</button></div>` : h`<p>Best for a full history of changes and for using several devices.</p><ol class="small"><li><a href="https://github.com/new" target="_blank" rel="noopener noreferrer">Create a private repository</a> for the data, such as mb2c-data, with a README.</li><li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Create a fine-grained token</a> limited to that repository, with Contents set to read and write.</li><li>Enter both here.</li></ol><form class="form" id="gform"><label>Repository<input name="repo" required placeholder="owner/mb2c-data" autocomplete="off"></label><label>File name<input name="path" required value="portfolio.json"></label><label class="wide">Token<input name="token" type="password" required autocomplete="off"></label><label class="wide"><input type="checkbox" name="keep"> Remember the token in this browser. Only on a computer you control.</label><button class="btn main">Link and sync</button></form>`}</section>
  <section class="card prose"><h2>Files</h2><p>Open an MB2C file, including a worksheet, case or office file saved from v1.6.</p><div class="row"><button class="btn main" id="open">Open a file</button><button class="btn" id="down">Download everything</button><button class="btn" id="csv">Spreadsheet (CSV)</button><button class="btn" id="print">Print comparison</button><input type="file" id="files" accept=".json,application/json" multiple hidden></div></section>
  <section class="card prose"><h2>Passphrase</h2><p>${pass ? 'On. Files you save are encrypted, and you will be asked for the passphrase once each visit.' : 'Off. Turn it on to encrypt what is saved to iCloud, GitHub and full downloads.'} It does not cover the copy kept in this browser, the spreadsheet or single investments you share. If you forget it, those files cannot be recovered.</p>${globalThis.crypto?.subtle ? h`<div class="row"><button class="btn" id="pset">${pass ? 'Change passphrase' : 'Set a passphrase'}</button>${pass && h`<button class="btn" id="poff">Turn off</button>`}</div>` : h`<p class="soft">Not available in this browser from a local file.</p>`}</section></div>`.s;
  const on = (id, fn) => { const n = $('#' + id); if (n) n.onclick = async () => { n.disabled = true; try { await fn(); } catch (e) { if (e.name !== 'AbortError') toast(e.message); } finally { n.disabled = false; } }; };
  const types = [{ description: 'MB2C portfolio', accept: { 'application/json': ['.json'] } }], allow = async f => await f.requestPermission({ mode: 'readwrite' }) === 'granted' && useFile(f);
  on('fnew', async () => useFile(await showSaveFilePicker({ suggestedName: 'mb2c-portfolio.json', types })));
  on('fopen', async () => { const [f] = await showOpenFilePicker({ types }); await allow(f); });
  on('fsync', async () => { await syncFile(); route(); toast('Synced.'); });
  on('foff', async () => { handle = null; await db('readwrite', s => s.delete('file')).catch(() => {}); route(); });
  if (can && !handle) db('readonly', s => s.get('file')).then(f => { const n = $('#fagain'); if (f && n) { n.hidden = false; n.textContent = 'Reconnect ' + f.name; on('fagain', () => allow(f)); } }).catch(() => {});
  on('gsync', async () => { await syncGit(); route(); toast('Synced with GitHub.'); });
  on('goff', () => { linked = null; try { sessionStorage.removeItem(LINK); localStorage.removeItem(LINK); } catch {} route(); });
  if ($('#gform')) $('#gform').onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target), b = $('button', e.target), repo = f.get('repo').trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return toast('Enter the repository as owner/name.');
    b.disabled = true; linked = { repo, path: f.get('path').trim(), token: f.get('token').trim() };
    try { await syncGit(); try { globalThis[f.get('keep') ? 'localStorage' : 'sessionStorage'].setItem(LINK, JSON.stringify(linked)); } catch {} route(); toast('Linked and synced with GitHub.'); }
    catch (x) { linked = null; b.disabled = false; status(); toast(x.message); }
  };
  on('open', () => $('#files').click()); $('#files').onchange = e => { const f = [...e.target.files]; e.target.value = ''; openFiles(f); };
  on('down', async () => download(await S.pack(doc, pass), 'mb2c-portfolio-' + new Date().toLocaleDateString('en-CA') + '.json'));
  on('csv', () => download('\ufeff' + csv(), 'mb2c-comparison.csv', 'text/csv'));
  on('print', () => { location.hash = 'compare'; setTimeout(print, 300); });
  on('pset', async () => {
    let a = ''; const r = await dialog(h`<form method="dialog"><h2>Set a passphrase</h2><p class="soft">Use at least 12 characters. Write it down somewhere safe, because it cannot be reset.</p><label style="margin-top:14px">Passphrase<input type="password" id="p1" minlength="12" required autocomplete="new-password"></label><label style="margin:12px 0">Repeat it<input type="password" id="p2" required autocomplete="new-password"></label><div class="row"><button class="btn main" value="ok">Set passphrase</button><button class="btn" value="" formnovalidate>Cancel</button></div></form>`, d => { $('#p1', d).oninput = $('#p2', d).oninput = () => { a = $('#p1', d).value; $('#p2', d).setCustomValidity(a === $('#p2', d).value ? '' : 'The two do not match.'); }; });
    if (r) { pass = a; changed(); route(); toast('Passphrase set. It applies from the next save.'); }
  });
  on('poff', () => { pass = null; changed(); route(); });
}

/* ---------- Routing ---------- */
const lessons = { main, h, flag, money, pct, goal, $, $$, toast, dialog, download, addMarket, profile: () => doc.profile };
function route() {
  const [page, id] = (location.hash.slice(1) || 'compare').split('/');
  for (const a of $$('nav a')) { if (a.hash === '#' + (page === 'item' ? 'compare' : page)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  if (page === 'item') detail(id); else if (page === 'portfolio') portfolioPage(); else if (page === 'assumptions') assumptions(); else if (page === 'storage') storage(); else if (page === 'learn') Learn.page(id, lessons); else compare();
  status();
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
let lastWidth = innerWidth;
addEventListener('resize', debounce(() => { if (innerWidth === lastWidth || !$('#chart')) return; lastWidth = innerWidth; const it = find(location.hash.split('/')[1]); if (it) wealth($('#chart'), analyze(it)); }));
addEventListener('storage', e => { if (e.key === KEY && e.newValue) try { adopt(S.merge(doc, S.read(JSON.parse(e.newValue)))); if (!/^#(item|learn)/.test(location.hash)) route(); } catch {} });
addEventListener('beforeunload', e => { if (!storageOK || dirtyFile) e.preventDefault(); });
route();
})();
