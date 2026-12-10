// node scripts/ads-insights.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { metrics, insights } from '../assets/js/ads-insights.js';

const snap = JSON.parse(readFileSync(new URL('../data/ads-snapshot.json', import.meta.url)));
const m = metrics(snap.meta.totals);
assert.equal(m.linkCtr.toFixed(2), '5.75');
assert.equal(m.lpvRate.toFixed(1), '85.7');
assert.equal(Math.round(m.costPerLpv), 576);

const titles = insights(snap).map(i => i.title);
for (const t of ['Small sample: read these as signals, not proof', 'The creative stops the scroll',
  'Clicks turn into real visits', 'The funnel stops at contact', 'TikTok views were cheap, but in the wrong market'])
  assert.ok(titles.includes(t), t);

// Weak campaign flips the verdicts.
const weak = insights({ meta: { totals: { spend: 50000, impressions: 5000, reach: 2000, linkClicks: 20, lpv: 8, viewContent: 0, leads: 0, contacts: 0 } } });
assert.ok(weak.some(i => i.title === 'Few people click'));
assert.ok(weak.some(i => i.title.startsWith('People click but leave')));
assert.ok(weak.some(i => i.title.startsWith('Small sample'))); // 20 clicks is still small
console.log('ads-insights: ok');
