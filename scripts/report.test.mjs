// node scripts/report.test.mjs — the report page's helpers and sections, rendered from the saved snapshot.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { html, esc, when, dateRange, duration, money, pct, placementName, imageSources } from '../assets/js/report/format.js';
import { renderSetup } from '../assets/js/report/setup.js';
import { renderRaw, rawTables, toCsv } from '../assets/js/report/raw.js';
import { renderIndex, summaryOf } from '../assets/js/report/list.js';
import { analyse, wilson, sampleSize } from '../assets/js/report/rules.js';
import { renderResults, renderSummary } from '../assets/js/report/results.js';
import { renderEvaluation } from '../assets/js/report/evaluation.js';
import { TERMS, annotateHtml, reOf } from '../assets/js/report/glossary.js';
import { setLang, missing, t } from '../assets/js/report/format.js';
import * as LANG_TABLE from '../assets/js/report/lang/strings.js';
import { THEORIES, renderTheory } from '../assets/js/report/theory.js';

const json = p => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const config = json('data/campaigns.json'), benchmarks = json('data/benchmarks.json');
const entry = config.campaigns.find(c => c.key === 'hire-me-meme-2026-12');
const snap = json(`data/snapshots/${entry.key}.json`);
// The first snapshot, frozen, so refreshing data/snapshots doesn't change what the rule tests expect.
const fixture = json(`scripts/fixtures/${entry.key}.json`);
const tiktokEntry = config.campaigns.find(c => c.key === 'tiktok-promote-2026-12');
const tiktok = json(`data/manual/${tiktokEntry.key}.json`);
const base = { ...fixture, breakdowns: null, attribution: null, adsets: [{ ...fixture.adsets[0], learningStage: null }] };

let failed = 0;
function test(name, fn) {
  try { fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message); }
}
const clean = s => assert.doesNotMatch(s, /undefined|NaN|\[object Object\]|>null</);
// Interpolated text is escaped, template text isn't, so either form counts.
const has = (s, list) => { for (const t of list) assert.ok(s.includes(t) || s.includes(esc(t)), `missing: ${t}`); };

test('html escapes values, keeps nested html, joins arrays, drops null and false', () => {
  const evil = '<img src=x onerror=alert(1)>"\'&';
  assert.equal(String(html`<p title="${evil}">${evil}</p>`),
    '<p title="&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;">&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;</p>');
  assert.equal(String(html`<ul>${['a', '<b>'].map(x => html`<li>${x}</li>`)}</ul>`), '<ul><li>a</li><li>&lt;b&gt;</li></ul>');
  assert.equal(String(html`${null}${undefined}${false}${0}`), '0');
});

test('times stay in the ad account zone; ranges and durations read naturally', () => {
  assert.equal(when('2026-12-09T15:40:17+07:00'), '9 Dec 2026, 15:40 (UTC+7)');
  assert.equal(when('2026-12-09T15:40:17-0430'), '9 Dec 2026, 15:40 (UTC−4:30)');
  assert.equal(when('2026-12-09'), '9 Dec 2026');
  assert.equal(when(null), '—');
  assert.equal(dateRange('2026-12-09', '2026-12-10'), '9–10 Dec 2026');
  assert.equal(dateRange('2026-11-30', '2026-12-02'), '30 Nov – 2 Dec 2026');
  assert.equal(dateRange('2026-12-30', '2027-01-02'), '30 Dec 2026 – 2 Jan 2027');
  assert.equal(dateRange('2026-12-09T15:40:17+07:00', '2026-12-09T23:00:00+07:00'), '9 Dec 2026');
  assert.equal(duration('2026-12-09T15:40:17+07:00', '2026-12-11T23:00:00+07:00'), '2 days 7 h');
  assert.equal(duration('2026-12-09T15:00:00+07:00', '2026-12-09T17:30:00+07:00'), '2 h 30 min');
  assert.equal(duration('2026-12-10', '2026-12-09'), null);
});

test('money and percentages', () => {
  assert.equal(money(30435, 'IDR'), 'Rp30,435');
  assert.equal(money(498.934426, 'IDR'), 'Rp499');
  assert.equal(money(0.6, 'USD'), '$0.60');
  assert.equal(money(null, 'IDR'), '—');
  assert.equal(pct(5.907173), '5.91%');
});

test('placement names cover targeting codes and breakdown codes', () => {
  assert.equal(placementName('instagram', 'instagram_reels'), 'Instagram Reels');
  assert.equal(placementName('instagram', 'stream'), 'Instagram Feed');
  assert.equal(placementName('facebook', 'right_hand_column'), 'Facebook right column');
  assert.equal(placementName('facebook', 'facebook_stories'), 'Facebook Stories');
  assert.equal(placementName('threads', 'threads_stream'), 'Threads Feed');
  assert.equal(placementName('whatsapp', 'status'), 'WhatsApp Status');
  assert.equal(placementName('whatsapp'), 'WhatsApp');
  assert.equal(placementName('facebook', 'brand_new_spot'), 'Facebook brand new spot');
});

test('image sources: saved copy (matched by ratio), then Meta URL, then permalink; http(s) only', () => {
  const fb = entry.creativeFallback;
  assert.deepEqual(imageSources({ width: 1080, height: 1920, url: 'https://x/a.jpg', permalink: 'https://x/p' }, fb),
    ['/assets/img/ads/hire-me-meme-2026-12/story-9x16.webp', 'https://x/a.jpg', 'https://x/p']);
  assert.deepEqual(imageSources({ width: 1200, height: 628, url: null }, fb), ['/assets/img/ads/hire-me-meme-2026-12/landscape-1.91x1.webp']);
  assert.deepEqual(imageSources({ width: 800, height: 1000, url: 'https://x/a.jpg' }, fb), ['https://x/a.jpg']);
  assert.deepEqual(imageSources({ url: 'javascript:alert(1)' }, fb), []);
});

test('setup section renders the snapshot', () => {
  const s = String(renderSetup({ report: snap, entry, benchmarks }));
  clean(s);
  has(s, [entry.goal, entry.hypothesis, 'Funnel stage: See → Think', 'Traffic', 'Landing page views', 'Rp25,000 per day', 'Rp50,000',
    'Set after launch', 'WordStream', 'Advantage+ audience was on', 'Malaysia', 'WhatsApp', 'Status', 'Audience Network: off',
    'All other placements', 'Instagram Reels', 'Approximate previews', 'Learn more', 'utm_source=meta', 'Downloaded the CV or portfolio PDF',
    ...entry.decisions.map(d => d.decision), ...entry.notes]);
  assert.ok(!s.includes('Placements:'), "Meta's one-line placements summary is replaced by the grouped list");
  for (const f of entry.creativeFallback) assert.ok(s.includes(`src="/${f.src}"`), `saved copy not used: ${f.src}`);
});

test('raw data section renders every table, and the CSV keeps raw values', () => {
  const s = String(renderRaw({ report: snap, apiError: 'token_expired' }));
  clean(s.replace(/<pre>[\s\S]*<\/pre>/, ''));
  has(s, ['Totals', 'Actions', 'By country', 'By placement', 'By age and gender', 'By hour of day', 'By day', 'Ads', 'Malaysia',
    'Instagram', 'the access token expired', snap.apiVersion, snap.attribution.setting, 'Landing page views']);
  const tables = rawTables(snap);
  assert.equal(tables.filter(t => t.rows.length).length, 8);
  const country = tables.find(t => t.id === 'country');
  assert.equal(country.rows.reduce((n, r) => n + r[1], 0), snap.totals.spend, 'country spend adds up to the total');
  const top = [...snap.breakdowns.country].sort((a, b) => b.spend - a.spend)[0];
  const csv = toCsv(country);
  assert.ok(csv.startsWith('﻿Country (country),Amount spent (spend),Impressions (impressions),'));
  assert.ok(csv.includes(`\r\n${top.dims.country},${top.spend},${top.impressions},`));
});

test('CSV quoting', () => {
  const csv = toCsv({ columns: [{ label: 'a' }, { label: 'b', field: 'f' }], rows: [['x,y', 'say "hi"\nok'], [null, 0]] });
  assert.equal(csv, '﻿a,b (f)\r\n"x,y","say ""hi""\nok"\r\n,0\r\n');
});

test('a report with missing optional parts still renders', () => {
  const thin = {
    ...snap, raw: undefined, daily: null, warnings: ['creatives', 'country', 'targetingSummary'],
    ads: snap.ads.map(a => ({ ...a, creative: null, rankings: null, results: null })),
    adsets: snap.adsets.map(a => ({ ...a, summary: null, learningStage: { status: 'LEARNING', conversions: 3 } })),
    breakdowns: { country: null, placement: [], ageGender: null, hourOfDay: null },
  };
  const s = String(renderSetup({ report: thin, entry, benchmarks })) + String(renderRaw({ report: thin }));
  clean(s);
  has(s, ['In learning (3 results so far)', 'Malaysia, Singapore', 'Job title: Talent manager', "Meta didn't return the ad details",
    "Meta didn't return this part", 'No data yet', 'creatives, country, targetingSummary']);
  const empty = { ...thin, totals: null, currency: null, period: { start: null, end: null }, attribution: { setting: null, label: null } };
  clean(String(renderSetup({ report: empty, entry: { key: 'x' } })) + String(renderRaw({ report: empty })));
});

test('campaign index', () => {
  const s = String(renderIndex(config.campaigns, [summaryOf(snap)]));
  clean(s);
  has(s, [`?c=${entry.key}`, entry.title, 'landing page views', `${money(snap.totals.spend, snap.currency)} spent`]);
  assert.ok(String(renderIndex(config.campaigns, [{ key: entry.key, error: 'upstream_failed' }])).includes('unavailable right now'));
  assert.ok(String(renderIndex(config.campaigns, [])).includes('No results yet'));
});

const ids = (a, level) => a.insights.filter(i => i.level === level).map(i => i.id);
const near = (v, want, tol, what) => assert.ok(Math.abs(v - want) <= tol, `${what}: ${v}, expected ${want} ± ${tol}`);
const words = a => a.insights.map(i => `${i.title} ${i.what} ${i.next ?? ''}`).join(' ');

test('Wilson interval and sample size', () => {
  const ci = wilson(70, 1185), half = wilson(5, 10);
  near(ci.low, 4.70, 0.01, 'low'); near(ci.high, 7.40, 0.01, 'high');
  near(half.low, 23.66, 0.01, 'low'); near(half.high, 76.34, 0.01, 'high');
  assert.equal(wilson(0, 0), null);
  assert.deepEqual(wilson(12, 11), wilson(11, 11), 'more successes than tries are capped');
  near(sampleSize(0.2, 0.25), 1030, 2, "Evan Miller's 20% → 25% example");
});

test('rules (a): this campaign', () => {
  const a = analyse({ report: fixture, entry, benchmarks });
  assert.equal(a.goal, 'lpv');
  assert.deepEqual(ids(a, 'fix'), ['contact-gap', 'countries']);
  assert.deepEqual(ids(a, 'works'), ['ctr', 'visit-rate', 'budget']);
  assert.deepEqual(ids(a, 'note'), ['small-sample', 'placements', 'learning', 'fatigue', 'advantage', 'attribution', 'odd-rows', 'activation']);
  assert.deepEqual(Object.fromEntries(a.levers.map(l => [l.key, l.status])),
    { linkCtr: 'above', lpvRate: 'within', viewContentRate: 'none', leadsRate: 'unclear', contactsRate: 'none' });
  assert.equal(a.plan.focus.key, 'contactsRate');
  assert.equal(a.plan.size.lever.key, 'leadsRate', 'no contacts yet, so the test is sized on the lead rate');
  near(a.plan.size.each, 1295, 2, 'visitors per version');
  clean(words(a));
  has(words(a), ['Malaysia got 99.6% of impressions', 'about 3.1× the 1.93% benchmark', '1.8% of impressions went to people aged 55 and over',
    'Women 25–34 had 12 landing page views from 11 link clicks', '0 clicked email, LinkedIn or GitHub', 'between 1.7% and 13.5%']);
});

const weak = { ...base,
  totals: { spend: 100000, impressions: 5000, reach: 2000, frequency: 2.5, linkClicks: 40, lpv: 18, viewContent: 0, leads: 0, contacts: 0 },
  daily: [[20000, 12, 8], [20000, 10, 6], [30000, 10, 3], [30000, 8, 1]]
    .map(([spend, linkClicks, lpv], i) => ({ date: `2026-12-0${i + 1}`, spend, impressions: 1250, linkClicks, lpv })) };
const leads = { ...base, campaign: { ...base.campaign, objective: 'OUTCOME_LEADS' }, daily: null,
  adsets: [{ ...base.adsets[0], optimizationGoal: 'OFFSITE_CONVERSIONS' }],
  totals: { spend: 60000, impressions: 3000, reach: 2500, frequency: 1.2, linkClicks: 90, lpv: 80, viewContent: 0, leads: 8, contacts: 2 } };
const leadsEntry = { key: 'leads-test', budgetCap: 100000, pixelEvents: { leads: 'Sent the contact form', contacts: 'Clicked the WhatsApp button' } };

test('rules (b): a weak campaign', () => {
  const a = analyse({ report: weak, entry, benchmarks });
  assert.deepEqual(ids(a, 'fix'), ['ctr', 'visit-rate', 'contact-gap', 'fatigue', 'budget']);
  assert.deepEqual(ids(a, 'works'), []);
  assert.equal(a.insights.find(i => i.id === 'learning').title, 'These results come from the learning phase');
  assert.equal(a.insights.find(i => i.id === 'contact-gap').title, 'No visitor got in touch');
  assert.equal(a.plan.focus.key, 'linkCtr');
  near(a.plan.size.each, 8342, 2, 'impressions per version');
  assert.equal(a.plan.size.days, 14);
  clean(words(a));
});

test('rules (c): a leads campaign', () => {
  const a = analyse({ report: leads, entry: leadsEntry, benchmarks });
  assert.equal(a.goal, 'leads');
  assert.deepEqual(a.kpis.map(k => k.label), ['Leads', 'Amount spent', 'Lead rate', 'Link CTR', 'Landing page view rate', 'Contact rate']);
  assert.equal(a.kpis[0].value, '8');
  assert.ok(!ids(a, 'fix').includes('contact-gap'), 'two contacts came in');
  assert.ok(!a.insights.some(i => i.id === 'ctr'), 'no CTR benchmark for lead campaigns yet');
  assert.equal(a.levers.find(l => l.key === 'leadsRate').status, 'within');
  has(words(a), ['8 leads in the whole campaign']);
  clean(words(a));
});

test('results and evaluation render the snapshot', () => {
  const ctx = { report: snap, entry, benchmarks };
  const s = String(renderResults(ctx)) + String(renderEvaluation(ctx));
  clean(s);
  has(s, ['Landing page views', 'Optimised for', 'Then, of the', 'What the data says', 'Where and who', 'Instagram Reels', 'Women',
    'Day by day', 'Cost per landing page view', 'Above benchmark', 'MHI Media', 'WordStream',
    'Keep', 'Fix', 'Test next', 'The next test', 'Also worth doing', 'Sample size', 'An activation test, not brand building', 'href="#raw"']);
  assert.ok(ctx.analysis, 'both tabs share one analysis');
});

test('rules (d): API down, snapshot with missing parts', () => {
  const ctx = { report: { ...base, source: 'snapshot', daily: null, ads: base.ads.map(a => ({ ...a, creative: null })) }, entry, benchmarks,
    apiError: 'token_expired' };
  const s = [renderSetup, renderResults, renderEvaluation, renderRaw].map(f => String(f(ctx))).join('');
  clean(s.replace(/<pre>[\s\S]*<\/pre>/, ''));
  has(s, ['the access token expired', 'How the result was made', 'The next test']);
  assert.ok(!s.includes('Where and who') && !s.includes('Day by day'), 'charts without data are left out');
  const empty = { ...ctx, report: { ...ctx.report, totals: null } };
  has(String(renderResults(empty)) + String(renderEvaluation({ ...empty })), ['No results yet', 'nothing to evaluate']);
});

// Independent of annotateHtml: drop the parts that are never marked, split the rest into paragraphs,
// and report any glossary term whose paragraph has no button for it.
function unmarked(page) {
  let s = page.replace(/<pre>[\s\S]*?<\/pre>|<(a|code|summary)\b[^>]*>[\s\S]*?<\/\1>|<button\b(?![^>]*class="term")[^>]*>[\s\S]*?<\/button>/g, '');
  for (let m; (m = /<([a-z][a-z0-9]*)\b[^>]*\sdata-plain\b[^>]*>/.exec(s));) { // remove data-plain elements, nested tags included
    const tag = m[1], re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
    re.lastIndex = m.index + m[0].length;
    for (let depth = 1, t; depth && (t = re.exec(s));) if (!(depth += t[1] ? -1 : 1)) s = s.slice(0, m.index) + s.slice(re.lastIndex);
  }
  const misses = [];
  for (const block of s.split(/<\/?(?:p|li|dd|dt|h[1-6]|td|th|figcaption|caption|div|article|section|ul|ol|dl|table|tr|figure|small)\b[^>]*>/)) {
    const marked = new Set([...block.matchAll(/data-term="(\w+)"/g)].map(m => m[1]));
    const text = block.replace(/<button[^>]*class="term"[^>]*>[^<]*<\/button>/g, ' ').replace(/<[^>]+>/g, '');
    for (const k of Object.keys(TERMS)) if (!marked.has(k) && reOf(k)?.test(text)) misses.push(`${k} in "${text.trim().slice(0, 70)}"`);
  }
  return misses;
}

test('glossary: every technical term is marked, and every mark has a definition', () => {
  for (const [k, t] of Object.entries(TERMS)) assert.ok(t.term && t.plain && t.re instanceof RegExp, `incomplete term: ${k}`);
  const cases = [[snap, entry, [{ entry: tiktokEntry, report: tiktok }]], [weak, entry], [leads, leadsEntry], [{ ...base, totals: null }, entry],
    [tiktok, tiktokEntry, [{ entry, report: snap }]]];
  const pages = cases.flatMap(([report, e, compare]) => {
    const ctx = { report, entry: e, benchmarks, apiError: 'token_expired', compare };
    return [renderSetup, renderResults, renderEvaluation, renderTheory, renderRaw].map(f => String(annotateHtml(f(ctx))));
  });
  const misses = [...new Set(pages.flatMap(unmarked))];
  assert.deepEqual(misses, [], `unmarked terms:\n      ${misses.slice(0, 8).join('\n      ')}`);
  for (const page of pages) {
    for (const [, k] of page.matchAll(/data-term="([^"]*)"/g)) assert.ok(TERMS[k], `no definition for "${k}"`);
    assert.doesNotMatch(page, /<(a|button|code)\b[^>]*>(?:(?!<\/\1>)[\s\S])*class="term"/, 'a term button inside a link, button or code');
  }
  const all = pages.join('');
  for (const k of ['cpm', 'linkCtr', 'lpvRate', 'likely', 'advantageAudience', 'attribution', 'learning', 'sampleSize', 'pixel', 'utm'])
    assert.ok(all.includes(`data-term="${k}"`), `never marked: ${k}`);
  assert.doesNotMatch(String(annotateHtml(renderResults({ report: snap, entry, benchmarks }))),
    /<(ul|ol) class="(?:bars|cols)" data-plain>(?:(?!<\/\1>)[\s\S])*class="term"/, 'chart rows stay plain');
});

test('theory: every card has sources, and insights and cards link to each other', () => {
  for (const [id, t] of Object.entries(THEORIES)) {
    assert.ok(t.name && t.idea && t.use && t.sources.length, `incomplete card: ${id}`);
    for (const s of t.sources) assert.ok(/^https:\/\//.test(s.url) && ['P', 'S'].includes(s.kind) && /^\d{4}-\d\d-\d\d$/.test(s.checked), `${id}: ${s.title}`);
  }
  for (const [report, e] of [[snap, entry], [weak, entry], [leads, leadsEntry]]) {
    const ctx = { report, entry: e, benchmarks };
    const page = [renderResults, renderEvaluation, renderTheory].map(f => String(f(ctx))).join('');
    clean(page);
    const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    const links = [...page.matchAll(/href="#([^"]+)"/g)].map(m => m[1]).filter(h => h !== 'raw');
    assert.deepEqual(links.filter(h => !ids.has(h)), [], 'links to missing ids');
    for (const i of analyse(ctx).insights) {
      assert.ok(ids.has(`ins-${i.id}`), `no card for insight ${i.id}`);
      for (const t of i.theory) assert.ok(THEORIES[t] && links.includes(`ins-${i.id}`), `${i.id} → ${t} isn't linked back`);
    }
    assert.equal(ids.size, [...page.matchAll(/\sid="/g)].length, 'ids are unique');
  }
  const s = String(renderTheory({ report: snap, entry, benchmarks }));
  has(s, ['theory-t1', 'Attention:', 'Primary', 'Summary', 'Meta Business Help Center', 'speaks to the See and Think audience', 'Likely Link CTR',
    'Unbounce Conversion Benchmark Report 2024', 'href="#next-test"']);
  assert.ok(!s.includes('Not yet checked'), 'every source and benchmark is checked');
  has(String(renderTheory({ report: { ...base, totals: null }, entry, benchmarks })), ['Not measured in this campaign']);
  for (const t of Object.values(TERMS)) if (t.theory) assert.ok(THEORIES[t.theory], `glossary points to a missing theory: ${t.theory}`);
});

test('manual TikTok report: every tab renders from the hand-entered numbers only', () => {
  const ctx = { report: tiktok, entry: tiktokEntry, benchmarks, compare: [{ entry, report: snap }] };
  const tabs = [renderSetup, renderResults, renderEvaluation, renderTheory, renderRaw].map(f => String(f(ctx)));
  tabs.forEach(clean);
  const a = analyse(ctx);
  assert.equal(a.goal, 'videoViews');
  assert.deepEqual([a.levers, a.plan], [[], null]);
  assert.deepEqual(a.kpis.map(k => [k.label, k.value]),
    [['Video views', '6,025'], ['Amount spent', 'Rp20,000'], ['Profile views', '46'], ['Likes', '37'], ['New followers', '0']]);
  assert.deepEqual(a.insights.map(i => [i.id, i.level]), [['countries', 'fix']]);
  has(words(a), ['The ad ran outside the target market', 'All 6,025 video views were in Indonesia. The target was Malaysia and Singapore.']);
  const s = tabs.join('');
  has(s, ['The result TikTok optimised for', 'Rp20,000 in total', 'TikTok Ads Manager needed at least Rp200,000', 'Compared with other platforms',
    'TikTok (this report)', 'href="?c=hire-me-meme-2026-12"', 'Indonesia 100% of video views', 'Entered by hand from the TikTok screens', 'New followers']);
  for (const no of ["Meta didn't return", 'Meta field', 'Special ad category', 'Set on each ad set', "from Meta's actions list", '<h3 class="h">Benchmarks</h3>',
    'How the result was made', 'Where and who'])
    assert.ok(!s.includes(no), `Meta-only text on the TikTok report: ${no}`);
});

test('the Meta report compares itself with the TikTok entry', () => {
  const s = String(renderEvaluation({ report: snap, entry, benchmarks, compare: [{ entry: tiktokEntry, report: tiktok }] }));
  has(s, ['Compared with other platforms', 'Meta (this report)', 'href="?c=tiktok-promote-2026-12"', 'Rp20,000', 'Malaysia, Singapore']);
  assert.match(s, /Malaysia \d+(\.\d)?%, Singapore \d+(\.\d)?% of impressions/, 'delivery shares, largest first');
  assert.ok(!String(renderEvaluation({ report: snap, entry, benchmarks })).includes('Compared with'), 'no table without a campaign to compare');
});

test('rules: no results yet', () => {
  const a = analyse({ report: { ...base, totals: null }, entry, benchmarks });
  assert.deepEqual([a.kpis, a.insights, a.plan], [[], [], null]);
});

test('page shell: every report module is preloaded, so the imports don\'t load one after another', () => {
  const page = readFileSync(new URL('../ads/index.html', import.meta.url), 'utf8');
  const preloaded = [...page.matchAll(/<link rel="modulepreload" href="\/assets\/js\/report\/([\w-]+\.js)">/g)].map(m => m[1]).sort();
  const modules = readdirSync(new URL('../assets/js/report/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'app.js').sort();
  assert.deepEqual(preloaded, modules);
  assert.match(page, /<noscript>/);
});

test('the old one-campaign page redirects to /ads/, and the portfolio links there', () => {
  const vc = json('vercel.json');
  for (const source of ['/ads-report.html', '/ads-report'])
    assert.deepEqual(vc.redirects.find(r => r.source === source), { source, destination: '/ads/', permanent: true });
  for (const f of ['ads-report.html', 'assets/js/ads-insights.js', 'data/ads-snapshot.json'])
    assert.ok(!existsSync(new URL(`../${f}`, import.meta.url)), `${f} should be gone`);
  const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!home.includes('ads-report') && home.includes('href="ads/"'));
});

test('summary card: the result, what worked, what to fix and the next test, each linked to its detail', () => {
  const s = String(renderSummary({ report: snap, entry, benchmarks }));
  has(s, ['In short', 'landing page views', 'href="#results"', 'href="#ins-ctr"', 'href="#ins-contact-gap"', 'href="#next-test"']);
  const tk = String(renderSummary({ report: tiktok, entry: tiktokEntry, benchmarks }));
  has(tk, ['6,025 video views', 'The ad ran outside the target market']);
  assert.ok(!tk.includes('next-test') && !tk.includes('Works'), 'rows without content are left out');
  assert.equal(String(renderSummary({ report: { ...base, totals: null }, entry, benchmarks })), '');
});

// Every text the report shows has an Indonesian and a Japanese version, and the glossary still marks its terms in both.
test('translations: every text has Indonesian and Japanese, with the same placeholders, and terms are marked', () => {
  const rows = readFileSync(new URL('../assets/js/report/lang/strings.js', import.meta.url), 'utf8').match(/^ {2}\[`[^`]*`/gm).map(r => r.slice(4, -1));
  assert.deepEqual(rows.filter((r, i) => rows.indexOf(r) !== i), [], 'each English text has one row');
  const holes = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
  for (const [en, tr] of Object.entries(LANG_TABLE.STRINGS)) {
    assert.ok(tr.length === 2 && tr.every(x => typeof x === 'string' && x.trim()), `incomplete row: ${en}`);
    for (const x of tr) assert.equal(holes(x), holes(en), `placeholders differ: "${en}" → "${x}"`);
  }
  // Texts outside the five tabs: the page shell (data-t), app.js and the popover (literal t() calls), and the whole glossary.
  const read = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const literal = ['assets/js/report/app.js', 'assets/js/report/popover.js'].map(read).join('')
    .matchAll(/\bth?\((['"])((?:\\.|(?!\1).)*)\1/g);
  const shell = read('ads/index.html').matchAll(/data-t(?:-label)?="([^"]*)"/g);
  const extra = [...[...literal].map(m => m[2].replace(/\\(.)/g, '$1')), ...[...shell].map(m => m[1]),
    ...Object.values(TERMS).flatMap(x => [x.term, x.plain, x.formula, x.why]).filter(Boolean),
    ...['Setup', 'Results', 'Evaluation', 'Theory', 'Raw data']];
  const stage = s => ({ ...snap, adsets: [{ ...snap.adsets[0], learningStage: s }] });
  const cases = [[snap, entry, [{ entry: tiktokEntry, report: tiktok }]], [weak, entry], [leads, entry], [{ ...base, totals: null }, entry],
    [tiktok, tiktokEntry, [{ entry, report: snap }]], [stage({ status: 'FAIL' }), entry], [stage({ status: 'LEARNING', conversions: 12 }), entry],
    [stage({ status: 'SUCCESS' }), entry], [{ ...snap, source: 'live' }, entry]];
  try {
    for (const code of ['id', 'ja']) {
      setLang(code, LANG_TABLE);
      missing.clear();
      const pages = cases.flatMap(([report, e, compare]) => [renderSummary, renderSetup, renderResults, renderEvaluation, renderTheory, renderRaw]
        .map(f => String(annotateHtml(f({ report, entry: e, benchmarks, apiError: 'token_expired', compare })))));
      pages.push(String(renderIndex(config.campaigns, [summaryOf(snap), { key: tiktokEntry.key, error: 'x' }])));
      extra.forEach(s => t(s));
      assert.deepEqual([...missing], [], `${code}: no translation for`);
      pages.forEach(clean);
      const misses = [...new Set(pages.flatMap(unmarked))];
      assert.deepEqual(misses, [], `${code}: unmarked terms:\n      ${misses.slice(0, 8).join('\n      ')}`);
      const all = pages.join('');
      for (const k of ['cpm', 'linkCtr', 'lpvRate', 'likely', 'advantageAudience', 'attribution', 'learning', 'sampleSize', 'pixel', 'utm', 'impressions', 'placements'])
        assert.ok(all.includes(`data-term="${k}"`), `${code}: never marked: ${k}`);
      assert.ok(!/Link CTR|landing page views|Amount spent/.test(all.replace(/<a\b[^>]*>[\s\S]*?<\/a>|<pre>[\s\S]*?<\/pre>|<code>[^<]*<\/code>/g, '')),
        `${code}: English left on the page`);
    }
  } finally { setLang('en'); }
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exitCode = failed ? 1 : 0;
