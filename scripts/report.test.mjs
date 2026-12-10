// node scripts/report.test.mjs — the report page's helpers and sections, rendered from the saved snapshot.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { html, esc, when, dateRange, duration, money, pct, placementName, imageSources } from '../assets/js/report/format.js';
import { renderSetup } from '../assets/js/report/setup.js';
import { renderRaw, rawTables, toCsv } from '../assets/js/report/raw.js';
import { renderIndex, summaryOf } from '../assets/js/report/list.js';

const json = p => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const config = json('data/campaigns.json'), benchmarks = json('data/benchmarks.json');
const entry = config.campaigns.find(c => c.key === 'hire-me-meme-2026-12');
const snap = json(`data/snapshots/${entry.key}.json`);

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

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exitCode = failed ? 1 : 0;
