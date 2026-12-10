// The ads report page (/ads/): the campaign index, or one campaign's report in tabs (/ads/?c=<key>#<tab>).
// Numbers come from /api/meta, or from the saved snapshot in /data/snapshots/ when the API is unavailable (always, locally).
import { html, label, money, dateRange, statusLabel, platformName, OBJECTIVES } from './format.js';
import { renderSetup } from './setup.js';
import { renderResults } from './results.js';
import { renderEvaluation } from './evaluation.js';
import { renderRaw, rawTables, toCsv } from './raw.js';
import { renderIndex, summaryOf } from './list.js';
import { TERMS, annotateHtml } from './glossary.js';

const SECTIONS = [
  { id: 'setup', label: 'Setup', render: renderSetup },
  { id: 'results', label: 'Results', render: renderResults },
  { id: 'evaluation', label: 'Evaluation', render: renderEvaluation },
  { id: 'raw', label: 'Raw data', render: renderRaw },
];
const app = document.getElementById('app');

async function getJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error || `HTTP ${res.status}`);
  return body;
}
// A snapshot is a saved API response (the JSON download on the Raw data tab works). It keeps the status
// it had when it was saved, so correct that once the end date has passed.
const snapshot = key => getJSON(`/data/snapshots/${key}.json`).then(r => {
  r.source = 'snapshot';
  if (Date.parse(r.campaign?.end) < Date.now()) r.status = 'ended';
  return r;
});

function badge(source, at) {
  const b = document.getElementById('src');
  b.hidden = !source;
  b.className = `badge${source === 'live' ? '' : ' snap'}`;
  b.textContent = source === 'live' ? '● LIVE · Meta API'
    : `SNAPSHOT${at ? ` · ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}`;
}
function show(content) {
  app.innerHTML = String(content);
  app.removeAttribute('aria-busy');
}
function message(title, text) {
  badge(null);
  show(html`<div class="card note"><h1 class="h">${title}</h1><p>${text}</p><p><a class="btn" href="/ads/">See all ad reports</a></p></div>`);
}

async function index(config) {
  let items, source = 'live';
  try {
    items = (await getJSON('/api/meta?list')).campaigns;
  } catch {
    source = 'snapshot';
    items = await Promise.all(config.campaigns.map(e => snapshot(e.key).then(summaryOf, () => null)));
  }
  badge(source);
  show(html`<h1 class="ptitle">Ad campaigns I ran</h1>
    <p class="sub">Real campaigns, paid with my own money. Each report shows the setup, the decisions behind it
      and every number Meta returned, pulled live from the Meta Marketing API.</p>
    ${renderIndex(config.campaigns, items)}`);
}

async function report(entry, benchmarks) {
  let data, apiError = null;
  try {
    data = await getJSON(`/api/meta?c=${entry.key}`);
  } catch (err) {
    apiError = err.name === 'TimeoutError' ? 'timeout' : err.message;
    try { data = await snapshot(entry.key); } catch {
      return message('Report unavailable', 'Neither the live data nor the saved copy could be loaded. Please try again later.');
    }
  }
  const title = entry.title || data.campaign?.name || entry.key;
  document.title = `${title} · Ads report`;
  badge(data.source, data.fetchedAt);
  const ctx = { report: data, entry, benchmarks, apiError };
  const facts = [platformName(entry.platform), label(OBJECTIVES, data.campaign?.objective), statusLabel(data.status),
    data.period?.start && dateRange(data.period.start, data.period.end), data.totals && `${money(data.totals.spend, data.currency)} spent`];
  show(html`<h1 class="ptitle">${title}</h1>
    <p class="chips">${facts.filter(Boolean).map(f => html`<span class="chip">${f}</span>`)}</p>
    <div class="tabs" role="tablist" aria-label="Report sections">${SECTIONS.map((s, i) => html`<button type="button" role="tab"
      id="tab-${s.id}" aria-controls="${s.id}" aria-selected="false" tabindex="-1"><span class="n">${i + 1}</span>${s.label}</button>`)}</div>
    ${SECTIONS.map(s => html`<section class="panel" id="${s.id}" role="tabpanel" aria-labelledby="tab-${s.id}" hidden>${section(s, ctx)}</section>`)}`);
  tabs();
  downloads(data);
}

// One broken section shouldn't take the whole report down.
function section(s, ctx) {
  try { return annotateHtml(s.render(ctx)); } catch (err) {
    console.error(`ads report: ${s.id}`, err);
    return html`<p class="card note">This part couldn't be shown. The other tabs still work.</p>`;
  }
}

function tabs() {
  const list = [...app.querySelectorAll('[role=tab]')];
  const panel = t => document.getElementById(t.getAttribute('aria-controls'));
  const select = id => {
    for (const t of list) {
      const on = t.getAttribute('aria-controls') === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panel(t).hidden = !on;
    }
    // If the reader had scrolled into the old tab, start the new one at its top.
    const p = document.getElementById(id);
    if (p.getBoundingClientRect().top < 0) p.scrollIntoView({ block: 'start' });
  };
  const fromHash = () => SECTIONS.find(s => `#${s.id}` === location.hash)?.id || SECTIONS[0].id;
  list.forEach((t, i) => {
    t.addEventListener('click', () => {
      select(t.getAttribute('aria-controls'));
      history.replaceState(null, '', `#${t.getAttribute('aria-controls')}`);
    });
    t.addEventListener('keydown', e => {
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault();
      const next = list[(j + list.length) % list.length];
      next.click();
      next.focus();
    });
  });
  addEventListener('hashchange', () => select(fromHash()));
  select(fromHash());
}

function downloads(r) {
  app.addEventListener('click', e => {
    const id = e.target.closest('[data-download]')?.dataset.download;
    if (!id) return;
    const day = String(r.fetchedAt || '').slice(0, 10);
    if (id === 'json') return save(`${r.key}-${day}.json`, JSON.stringify(r, null, 2), 'application/json');
    const t = rawTables(r).find(x => x.id === id);
    if (t) save(`${r.key}-${t.id}-${day}.csv`, toCsv(t), 'text/csv;charset=utf-8');
  });
}
function save(name, text, type) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Image URLs from Meta expire: try the next source in data-fallback, then show a placeholder. Error events don't bubble.
document.addEventListener('error', e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !('fallback' in img.dataset)) return;
  const [next, ...rest] = img.dataset.fallback.split(' ').filter(Boolean);
  if (next) {
    img.dataset.fallback = rest.join(' ');
    img.src = next;
  } else {
    img.replaceWith(Object.assign(document.createElement('div'), { className: 'noimg', textContent: 'Image no longer available' }));
  }
}, true);

// One shared definition popover for the marked terms. Hover or focus shows it; a click or tap keeps it open
// until a second tap, a click elsewhere or Esc. It is positioned in page coordinates, so it scrolls with the term.
const tip = Object.assign(document.createElement('div'), { id: 'term-tip', role: 'tooltip', hidden: true });
document.body.append(tip);
let shownFor = null, pinned = false;
function showTip(btn) {
  const t = TERMS[btn.dataset.term];
  if (!t) return;
  tip.replaceChildren(...[['b', t.term], ['p', t.plain], t.formula && ['p', t.formula, 'f'], t.why && ['p', t.why],
    t.field && ['p', `Meta field: ${t.field}`, 'f']].filter(Boolean)
    .map(([tag, text, cls]) => Object.assign(document.createElement(tag), { textContent: text, className: cls || '' })));
  tip.hidden = false;
  const r = btn.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  const below = r.bottom + 8 + h <= innerHeight || r.top < h + 8;
  tip.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8)) + scrollX}px`;
  tip.style.top = `${(below ? r.bottom + 6 : r.top - h - 6) + scrollY}px`;
  shownFor = btn;
}
function hideTip() { tip.hidden = true; shownFor = null; pinned = false; }
document.addEventListener('mouseover', e => { const b = e.target.closest?.('.term'); if (b && !pinned) showTip(b); });
document.addEventListener('mouseout', e => {
  const b = e.target.closest?.('.term');
  if (b && b === shownFor && !pinned && !b.contains(e.relatedTarget)) hideTip();
});
document.addEventListener('focusin', e => { if (e.target.matches?.('.term') && !pinned) showTip(e.target); });
document.addEventListener('focusout', e => { if (e.target === shownFor) hideTip(); });
document.addEventListener('click', e => {
  const b = e.target.closest?.('.term');
  if (!b) return tip.contains(e.target) || hideTip();
  if (pinned && shownFor === b) return hideTip();
  showTip(b);
  pinned = true;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && shownFor) hideTip(); });
addEventListener('resize', () => shownFor && hideTip());

const key = new URLSearchParams(location.search).get('c');
try {
  const [config, benchmarks] = await Promise.all([getJSON('/data/campaigns.json'), getJSON('/data/benchmarks.json').catch(() => ({}))]);
  const entry = key && config.campaigns.find(c => c.key === key);
  if (!key) await index(config);
  else if (!entry) message('Campaign not found', `There's no public report called "${key}".`);
  else await report(entry, benchmarks);
} catch (err) {
  console.error('ads report', err);
  message('Something went wrong', 'The report could not load. Please try again later.');
}
