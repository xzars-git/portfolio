// The ads report page (/ads/): the campaign index, or one campaign's report in tabs (/ads/?c=<key>#<tab>).
// Meta numbers come from /api/meta, or from the saved snapshot in /data/snapshots/ when the API is unavailable (always, locally).
// Platforms without an API (TikTok Promote) are entered by hand in /data/manual/.
// The app bar switches the language (English, Indonesian, Japanese) and the theme. Both are shared with the portfolio home
// page through localStorage. A language change re-renders the page from the data already loaded.
import { html, label, money, dateRange, statusLabel, platformName, OBJECTIVES, LOCALES, t, lang, setLang } from './format.js';
import { renderSetup } from './setup.js';
import { renderResults, renderSummary } from './results.js';
import { renderEvaluation } from './evaluation.js';
import { renderTheory } from './theory.js';
import { renderRaw, rawTables, toCsv } from './raw.js';
import { renderIndex, summaryOf } from './list.js';
import { annotateHtml } from './glossary.js';
import { initPopover } from './popover.js';

const SECTIONS = [
  { id: 'setup', label: 'Setup', render: renderSetup },
  { id: 'results', label: 'Results', render: renderResults },
  { id: 'evaluation', label: 'Evaluation', render: renderEvaluation },
  { id: 'theory', label: 'Theory', render: renderTheory },
  { id: 'raw', label: 'Raw data', render: renderRaw },
];
const app = document.getElementById('app');
let current = null; // the report on screen, for the downloads

// Each URL is fetched once per page load, so a language change re-renders without new requests. A failure is kept too.
const cache = new Map();
function getJSON(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url, { signal: AbortSignal.timeout(15000) }).then(async res => {
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) throw new Error(body?.error || `HTTP ${res.status}`);
      return body;
    }));
  }
  return cache.get(url);
}
// A snapshot is a saved API response (the JSON download on the Raw data tab works). It keeps the status
// it had when it was saved, so correct that once the end date has passed.
const snapshot = key => getJSON(`/data/snapshots/${key}.json`).then(r => {
  r.source = 'snapshot';
  if (Date.parse(r.campaign?.end) < Date.now()) r.status = 'ended';
  return r;
});
// One campaign's report, from wherever its numbers live. apiError says why a Meta report fell back to its snapshot.
async function load(entry) {
  if (entry.platform !== 'meta') return { data: await getJSON(`/data/manual/${entry.key}.json`), apiError: null };
  try {
    return { data: await getJSON(`/api/meta?c=${entry.key}`), apiError: null };
  } catch (err) {
    return { data: await snapshot(entry.key), apiError: err.name === 'TimeoutError' ? 'timeout' : err.message };
  }
}

function badge(source, at) {
  const b = document.getElementById('src');
  b.hidden = !source;
  b.className = `badge${source === 'live' ? '' : ' snap'}`;
  b.textContent = source === 'live' ? t('● LIVE · Meta API') : source === 'manual' ? t('ENTERED BY HAND · no API')
    : `${t('SNAPSHOT')}${at ? ` · ${new Date(at).toLocaleDateString(lang() === 'en' ? 'en-GB' : LOCALES[lang()], { day: 'numeric', month: 'short' })}` : ''}`;
}
function show(content) {
  app.innerHTML = String(content);
  app.removeAttribute('aria-busy');
}
// The Ads / Report plates name the index page. A report has its own title, so they make room for it.
const plates = on => { document.querySelector('.brand').hidden = !on; };
function message(title, text) {
  badge(null);
  plates(true);
  current = null;
  show(html`<div class="card note"><h1 class="h">${title}</h1><p>${text}</p><p><a class="btn" href="/ads/">${t('See all ad reports')}</a></p></div>`);
}

async function index(config) {
  const meta = config.campaigns.filter(e => e.platform === 'meta'), other = config.campaigns.filter(e => e.platform !== 'meta');
  let source = 'live';
  const [metaItems, otherItems] = await Promise.all([
    getJSON('/api/meta?list').then(d => d.campaigns, () => {
      source = 'snapshot';
      return Promise.all(meta.map(e => snapshot(e.key).then(summaryOf, () => null)));
    }),
    Promise.all(other.map(e => getJSON(`/data/manual/${e.key}.json`).then(summaryOf, () => null))),
  ]);
  const items = [...metaItems, ...otherItems];
  badge(source);
  plates(true);
  current = null;
  document.title = `${t('Ads reports')} · Arsenius Purbandono`;
  show(html`<h1 class="ptitle">${t('Ad campaigns I ran')}</h1>
    <p class="sub">${t('Real campaigns, paid with my own money. Each report shows the setup, the decisions behind it and every number Meta returned, pulled live from the Meta Marketing API.')}</p>
    ${renderIndex(config.campaigns, items)}`);
}

async function report(entry, benchmarks, config) {
  // Campaigns to compare with load at the same time. One that fails to load is left out of the comparison.
  const others = (entry.compareWith || []).map(k => config.campaigns.find(c => c.key === k)).filter(Boolean);
  const [main, compare] = await Promise.all([load(entry).catch(() => null),
    Promise.all(others.map(e => load(e).then(x => ({ entry: e, report: x.data }), () => null)))]);
  if (!main) return message(t('Report unavailable'), t('Neither the live data nor the saved copy could be loaded. Please try again later.'));
  const { data, apiError } = main;
  const title = entry.title ? t(entry.title) : data.campaign?.name || entry.key;
  document.title = `${title} · ${t('Ads report')}`;
  badge(data.source, data.fetchedAt);
  const ctx = { report: data, entry, benchmarks, apiError, compare: compare.filter(Boolean) };
  const facts = [platformName(entry.platform), label(OBJECTIVES, data.campaign?.objective), statusLabel(data.status),
    data.period?.start && dateRange(data.period.start, data.period.end), data.totals && t('{amount} spent', { amount: money(data.totals.spend, data.currency) })];
  current = data;
  plates(false);
  show(html`<h1 class="ptitle">${title}</h1>
    <p class="chips">${facts.filter(Boolean).map(f => html`<span class="chip">${f}</span>`)}</p>
    ${section({ id: 'summary', render: renderSummary }, ctx)}
    <div class="tabs" role="tablist" aria-label="${t('Report sections')}">${SECTIONS.map((s, i) => html`<button type="button" role="tab"
      id="tab-${s.id}" aria-controls="${s.id}" aria-selected="false" tabindex="-1"><span class="n">${i + 1}</span>${t(s.label)}</button>`)}</div>
    ${SECTIONS.map(s => html`<section class="panel" id="${s.id}" role="tabpanel" aria-labelledby="tab-${s.id}" hidden>${section(s, ctx)}</section>`)}`);
  tabs();
}

// One broken section shouldn't take the whole report down.
function section(s, ctx) {
  try { return annotateHtml(s.render(ctx)); } catch (err) {
    console.error(`ads report: ${s.id}`, err);
    return html`<p class="card note">${t("This part couldn't be shown. The other tabs still work.")}</p>`;
  }
}

function tabs() {
  const list = [...app.querySelectorAll('[role=tab]')];
  const panel = x => document.getElementById(x.getAttribute('aria-controls'));
  const select = id => {
    for (const x of list) {
      const on = x.getAttribute('aria-controls') === id;
      x.setAttribute('aria-selected', String(on));
      x.tabIndex = on ? 0 : -1;
      panel(x).hidden = !on;
    }
    // If the reader had scrolled into the old tab, start the new one at its top.
    const p = document.getElementById(id);
    if (p.getBoundingClientRect().top < 0) p.scrollIntoView({ block: 'start' });
  };
  // #<tab> opens that tab. Any other #<id> (an insight, a theory card) opens the tab that holds it and scrolls to it.
  const route = () => {
    let el = null;
    try { el = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch {}
    const p = el?.closest('[role=tabpanel]');
    if (!p) return select(SECTIONS.find(s => `#${s.id}` === location.hash)?.id || SECTIONS[0].id);
    select(p.id);
    if (el !== p) el.scrollIntoView({ block: 'start' });
  };
  list.forEach((x, i) => {
    x.addEventListener('click', () => {
      select(x.getAttribute('aria-controls'));
      history.replaceState(null, '', `#${x.getAttribute('aria-controls')}`);
    });
    x.addEventListener('keydown', e => {
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault();
      const next = list[(j + list.length) % list.length];
      next.click();
      next.focus();
    });
  });
  window.onhashchange = route; // replaced, not added, on every re-render
  route();
}

app.addEventListener('click', e => {
  const id = e.target.closest('[data-download]')?.dataset.download, r = current;
  if (!id || !r) return;
  const day = String(r.fetchedAt || '').slice(0, 10);
  if (id === 'json') return save(`${r.key}-${day}.json`, JSON.stringify(r, null, 2), 'application/json');
  const tb = rawTables(r).find(x => x.id === id);
  if (tb) save(`${r.key}-${tb.id}-${day}.csv`, toCsv(tb), 'text/csv;charset=utf-8');
});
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
    img.replaceWith(Object.assign(document.createElement('div'), { className: 'noimg', textContent: t('Image no longer available') }));
  }
}, true);

// ---------- app bar: theme and language ----------
const root = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)'), themeBtn = document.getElementById('themeBtn');
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, drop: k => { try { localStorage.removeItem(k); } catch {} } };
const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : mq.matches);
// SVG, not ☀/☾: in the mono font the sun glyph looks like an asterisk. The button shows the theme it switches to.
const svg = shapes => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${shapes}</svg>`;
const ICONS = {
  sun: svg('<circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>'),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
};
function paintTheme() {
  const d = isDark();
  themeBtn.innerHTML = ICONS[d ? 'sun' : 'moon'];
  themeBtn.setAttribute('aria-label', t(d ? 'Light mode' : 'Dark mode'));
}
themeBtn.addEventListener('click', () => {
  const next = isDark() ? 'light' : 'dark';
  // Back to following the system when the choice matches it, as on the home page.
  if ((next === 'dark') === mq.matches) { delete root.dataset.theme; store.drop('theme'); } else { root.dataset.theme = next; store.set('theme', next); }
  paintTheme();
});
mq.addEventListener('change', paintTheme);
paintTheme();

const LANGS = ['en', 'id', 'ja'];
const firstLang = () => [new URLSearchParams(location.search).get('lang'), store.get('lang'), (navigator.language || 'en').slice(0, 2)]
  .find(l => LANGS.includes(l)) || 'en';
async function useLang(code) {
  try { setLang(code, code === 'en' ? {} : await import('./lang/strings.js')); } catch (err) {
    console.error('ads report: language', err);
    setLang('en');
  }
  root.lang = lang();
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang()));
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
  paintTheme();
}
for (const b of document.querySelectorAll('[data-lang]')) {
  b.addEventListener('click', async () => {
    const code = b.dataset.lang;
    if (code === lang()) return;
    store.set('lang', code);
    const u = new URL(location);
    u.searchParams.set('lang', code);
    history.replaceState(null, '', u);
    const y = scrollY;
    await useLang(code);
    await main();
    scrollTo(0, y);
  });
}

async function main() {
  const key = new URLSearchParams(location.search).get('c');
  try {
    const [config, benchmarks] = await Promise.all([getJSON('/data/campaigns.json'), getJSON('/data/benchmarks.json').catch(() => ({}))]);
    const entry = key && config.campaigns.find(c => c.key === key);
    if (!key) await index(config);
    else if (!entry) message(t('Campaign not found'), t('There\'s no public report called "{key}".', { key }));
    else await report(entry, benchmarks, config);
  } catch (err) {
    console.error('ads report', err);
    message(t('Something went wrong'), t('The report could not load. Please try again later.'));
  }
}

initPopover();
await useLang(firstLang());
await main();
