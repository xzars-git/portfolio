// node scripts/meta-api.test.mjs — api/meta.mjs against a fake Graph API, plus checks on the real data files.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash, createHmac } from 'node:crypto';
import { run, configErrors, usagePct } from '../api/meta.mjs';

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message); }
}

// ---------- fake Graph API ----------
const CID = '120000000000001';
const config = { campaigns: [
  { key: 'traffic-test', platform: 'meta', metaCampaignId: CID },
  { key: 'manual-test', platform: 'tiktok' },
  { key: 'broken-test', platform: 'meta', metaCampaignId: '' },
] };
const env = { META_ACCESS_TOKEN: 'SECRET_TOKEN', META_AD_ACCOUNT_ID: 'act_987654321', META_API_VERSION: 'v27.0' };
const ENDED = Date.parse('2026-12-11T12:00:00+07:00');
const RUNNING = Date.parse('2026-12-10T12:00:00+07:00');

const A = (type, value) => ({ action_type: type, value: String(value) });
const actions = [A('link_click', 63), A('landing_page_view', 54), A('offsite_conversion.fb_pixel_view_content', 5),
  A('offsite_conversion.fb_pixel_lead', 3), A('lead', 3)];
const page = rows => ({ data: rows });
const campaign = { id: CID, name: 'Meme – Why hire me – v1', objective: 'OUTCOME_TRAFFIC', status: 'ACTIVE', effective_status: 'ACTIVE',
  buying_type: 'AUCTION', start_time: '2026-12-09T13:00:00+0700', special_ad_categories: [] };
const DATA = {
  campaign: () => campaign,
  campaignList: () => ({ ...campaign, adsets: { data: [{ id: '222', end_time: '2026-12-10T23:59:00+0700' }] } }),
  adsets: () => page([{
    id: '222', name: 'MY+SG – HR interests – 25-50', status: 'ACTIVE', effective_status: 'ACTIVE',
    optimization_goal: 'LANDING_PAGE_VIEWS', billing_event: 'IMPRESSIONS', bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
    daily_budget: '25000', start_time: '2026-12-09T13:00:00+0700', end_time: '2026-12-10T23:59:00+0700', destination_type: 'UNDEFINED',
    attribution_spec: [{ event_type: 'CLICK_THROUGH', window_days: 1 }], learning_stage_info: { status: 'SUCCESS', conversions: 54 },
    targeting: {
      age_min: 25, age_max: 65, age_range: [25, 55], geo_locations: { countries: ['MY', 'SG'], location_types: ['home', 'recent'] },
      flexible_spec: [{ interests: [{ id: '1', name: 'Recruitment' }, { id: '2', name: 'Human resources' }] }, { work_positions: [{ id: '3', name: 'Recruiter' }] }],
      publisher_platforms: ['facebook', 'instagram'], facebook_positions: ['feed', 'story', 'facebook_reels'],
      instagram_positions: ['stream', 'story', 'reels'], device_platforms: ['mobile', 'desktop'], targeting_automation: { advantage_audience: 1 },
    },
  }]),
  ads: () => page([{ id: '333', name: 'Meme – Why hire me – v1', status: 'ACTIVE', effective_status: 'ACTIVE', adset_id: '222' }]),
  creatives: () => page([{ id: '333', creative: {
    id: '444', call_to_action_type: 'LEARN_MORE', url_tags: 'utm_source=meta&utm_medium=paid', thumbnail_url: 'https://scontent.example/t.jpg',
    object_story_spec: { page_id: '555', instagram_user_id: '666' },
    asset_feed_spec: {
      images: [{ hash: 'hsq', adlabels: [{ name: 'sq' }] }, { hash: 'htall', adlabels: [{ name: 'tall' }] }],
      bodies: [{ text: 'Dear MY & SG companies, please hire me.' }], titles: [{ text: 'Flutter dev, open to MY / SG' }],
      link_urls: [{ website_url: 'https://arsenius-portfolio.vercel.app/' }], call_to_action_types: ['LEARN_MORE'],
      asset_customization_rules: [
        { customization_spec: { age_min: 13, age_max: 65 }, image_label: { name: 'sq' }, priority: 3 }, // no platforms = the default image
        { customization_spec: { publisher_platforms: ['instagram', 'whatsapp'], instagram_positions: ['story', 'reels'] }, image_label: { name: 'tall' }, priority: 1 },
      ],
    },
  } }]),
  totals: () => page([{
    account_id: '987654321', spend: '28668', impressions: '1117', reach: '1003', frequency: '1.113659', cpm: '25665.17', clicks: '80',
    ctr: '7.16', cpc: '358.35', inline_link_clicks: '63', inline_link_click_ctr: '5.64', cost_per_inline_link_click: '455.05',
    outbound_clicks: [A('outbound_click', 60)], actions, cost_per_action_type: [A('landing_page_view', 530.89)],
    objective: 'OUTCOME_TRAFFIC', optimization_goal: 'LANDING_PAGE_VIEWS', account_currency: 'IDR', attribution_setting: '1d_view_7d_click',
    date_start: '2026-12-09', date_stop: '2026-12-10',
  }]),
  listInsights: () => page([{ spend: '28668', impressions: '1117', reach: '1003', clicks: '80', inline_link_clicks: '63', actions, account_currency: 'IDR' }]),
  adResults: () => page([{ ad_id: '333', quality_ranking: 'AVERAGE', engagement_rate_ranking: 'ABOVE_AVERAGE_35', conversion_rate_ranking: 'UNKNOWN',
    spend: '28668', impressions: '1117', inline_link_clicks: '63', actions }]),
  daily: () => page([
    { date_start: '2026-12-09', spend: '9000', impressions: '400', reach: '390', frequency: '1.02', inline_link_clicks: '20', actions: [A('landing_page_view', 17)] },
    { date_start: '2026-12-10', spend: '19668', impressions: '717', reach: '650', frequency: '1.1', inline_link_clicks: '43', actions: [A('landing_page_view', 37)] },
  ]),
  country: () => page([{ country: 'MY', spend: '28387', impressions: '1113', inline_link_clicks: '63', actions }, { country: 'SG', spend: '281', impressions: '4' }]),
  placement: () => ({ data: [{ publisher_platform: 'instagram', platform_position: 'instagram_reels', spend: '25708', impressions: '1014', inline_link_clicks: '55' }],
    paging: { next: 'https://graph.facebook.com/v27.0/next-page' } }),
  nextPage: () => page([{ publisher_platform: 'facebook', platform_position: 'facebook_reels', spend: '1997', impressions: '78', inline_link_clicks: '7' }]),
  ageGender: () => page([{ age: '25-34', gender: 'male', spend: '10000', impressions: '400', inline_link_clicks: '20' }]),
  hourOfDay: () => page([{ hourly_stats_aggregated_by_advertiser_time_zone: '20:00:00 - 20:59:59', spend: '3000', impressions: '120', inline_link_clicks: '9' }]),
  adimages: () => page([
    { hash: 'hsq', url: 'https://scontent.example/sq.jpg', permalink_url: 'https://www.facebook.com/ads/image/?d=sq', width: 1080, height: 1080 },
    { hash: 'htall', url: 'https://scontent.example/tall.jpg', permalink_url: 'https://www.facebook.com/ads/image/?d=tall', width: 1080, height: 1920 },
  ]),
  account: () => ({ id: 'act_987654321', currency: 'IDR' }),
  sentences: () => ({ id: '222/targetingsentencelines', targetingsentencelines: [
    { content: 'Location - Living In:', children: ['Malaysia', 'Singapore'] },
    { content: 'Language:', children: ['English (UK), English (US) or Malay'] },
  ] }),
};
const BREAKDOWN_ROUTES = { country: 'country', 'publisher_platform,platform_position': 'placement', 'age,gender': 'ageGender',
  hourly_stats_aggregated_by_advertiser_time_zone: 'hourOfDay' };

function route(path, p) {
  const fields = p.fields || '';
  if (path === CID) return fields.includes('adsets{') ? 'campaignList' : 'campaign';
  if (path === `${CID}/adsets`) return 'adsets';
  if (path === '222/targetingsentencelines') return 'sentences';
  if (path === `${CID}/ads`) return fields.startsWith('id,creative{') ? 'creatives' : 'ads';
  if (path === `${CID}/insights`) {
    if (p.level === 'ad') return 'adResults';
    if (p.time_increment) return 'daily';
    if (p.breakdowns) return BREAKDOWN_ROUTES[p.breakdowns];
    return fields.includes('attribution_setting') ? 'totals' : 'listInsights';
  }
  if (path === 'act_987654321/adimages') return 'adimages';
  if (path === 'act_987654321') return 'account';
  if (path === 'next-page') return 'nextPage';
  throw new Error(`unexpected Graph call: ${path}`);
}

const json = (body, status = 200, headers = {}) => ({ ok: status < 400, status, headers: new Headers(headers), json: async () => body });
const metaError = code => () => json({ error: { message: 'boom', code } }, 400);
let calls = [];
const fakeMeta = (overrides = {}) => async (url, opts) => {
  calls.push({ url, auth: opts.headers.Authorization });
  const u = new URL(url);
  const name = route(u.pathname.replace('/v27.0/', ''), Object.fromEntries(u.searchParams));
  return (overrides[name] || (() => json(DATA[name]())))();
};
// `search` is the raw query string, exactly as the function receives it.
const call = (search, overrides, extra = {}) => {
  calls = [];
  return run(extra.method || 'GET', search, { config, env: extra.env || env, fetchImpl: extra.fetchImpl || fakeMeta(overrides),
    now: extra.now || ENDED, state: extra.state || { coolUntil: 0 }, sleep: async () => {} });
};
const REPORT = 'c=traffic-test';

// ---------- campaign report ----------
await test('report: campaign, ad set, budget and attribution', async () => {
  const { status, body: b, cache } = await call(REPORT);
  assert.equal(status, 200);
  assert.equal(b.source, 'live');
  assert.equal(b.currency, 'IDR');
  assert.equal(b.status, 'ended');
  assert.match(cache, /^s-maxage=86400/);
  assert.deepEqual(b.period, { start: '2026-12-09', end: '2026-12-10' });
  // The numbers use the insights setting; the ad set keeps its own (narrower) setting.
  assert.deepEqual(b.attribution, { setting: '1d_view_7d_click', label: '7-day click, 1-day view' });
  assert.equal(b.campaign.objective, 'OUTCOME_TRAFFIC');
  assert.equal(b.campaign.end, '2026-12-10T23:59:00+07:00');
  const s = b.adsets[0];
  assert.deepEqual(s.budget, { type: 'daily', amount: 25000 }); // IDR has no x100 offset
  assert.deepEqual(s.schedule, { start: '2026-12-09T13:00:00+07:00', end: '2026-12-10T23:59:00+07:00' });
  assert.equal(s.attribution, '1-day click');
  assert.equal(s.destinationType, null);
  assert.deepEqual(s.learningStage, { status: 'SUCCESS', conversions: 54 });
  assert.deepEqual(s.summary[1], { label: 'Language:', items: ['English (UK), English (US) or Malay'] });
});

await test('report: targeting and placements', async () => {
  const t = (await call(REPORT)).body.adsets[0].targeting;
  assert.deepEqual(t.countries, ['MY', 'SG']);
  assert.deepEqual([t.ageMin, t.ageMax], [25, 65]);
  assert.deepEqual(t.ageSuggestion, { min: 25, max: 55 });
  assert.deepEqual(t.genders, []);
  assert.deepEqual(t.detailed.map(g => g.map(i => i.name)), [['Recruitment', 'Human resources'], ['Recruiter']]);
  assert.equal(t.advantageAudience, true);
  assert.equal(t.placements.automatic, false);
  assert.deepEqual(t.placements.positions.instagram, ['stream', 'story', 'reels']);
});

await test('report: totals and action groups', async () => {
  const t = (await call(REPORT)).body.totals;
  assert.deepEqual([t.spend, t.impressions, t.reach, t.linkClicks], [28668, 1117, 1003, 63]);
  assert.deepEqual([t.lpv, t.viewContent, t.leads, t.contacts], [54, 5, 3, 0]); // lead types overlap: max, not sum
  assert.deepEqual([t.linkCtr, t.outboundClicks, t.costPerAction.landing_page_view], [5.64, 60, 530.89]);
});

await test('report: creative with placement images resolved to permalinks', async () => {
  const ad = (await call(REPORT)).body.ads[0];
  const c = ad.creative;
  assert.equal(c.format, 'asset_feed');
  assert.equal(c.body, 'Dear MY & SG companies, please hire me.');
  assert.deepEqual([c.cta, c.link, c.urlTags], ['LEARN_MORE', 'https://arsenius-portfolio.vercel.app/', 'utm_source=meta&utm_medium=paid']);
  assert.deepEqual(c.images.map(i => [i.default, i.placements]), [[true, []], [false, ['instagram story', 'instagram reels', 'whatsapp']]]);
  assert.deepEqual([c.images[1].permalink, c.images[1].height], ['https://www.facebook.com/ads/image/?d=tall', 1920]);
  assert.deepEqual(ad.rankings, { quality: 'AVERAGE', engagement: 'ABOVE_AVERAGE_35', conversion: 'UNKNOWN' });
});

await test('report: breakdowns, paging and daily rows', async () => {
  const b = (await call(REPORT)).body;
  assert.deepEqual(b.breakdowns.country.map(r => [r.dims.country, r.lpv]), [['MY', 54], ['SG', 0]]);
  assert.deepEqual(b.breakdowns.placement.map(r => r.dims.platform_position), ['instagram_reels', 'facebook_reels']);
  assert.equal(b.breakdowns.hourOfDay[0].linkClicks, 9);
  assert.deepEqual(b.daily.map(d => [d.date, d.lpv]), [['2026-12-09', 17], ['2026-12-10', 37]]);
  assert.deepEqual(b.warnings, []);
});

await test('report: currency comes from the account only when nothing was delivered', async () => {
  await call(REPORT);
  assert.ok(!calls.some(c => new URL(c.url).pathname.endsWith('/act_987654321')), 'no account call when insights have the currency');
  const { body } = await call(REPORT, { totals: () => json(page([])) });
  assert.deepEqual([body.totals, body.currency, body.adsets[0].budget.amount], [null, 'IDR', 25000]);
});

await test('security: token and ad account ID never leave the server', async () => {
  const text = JSON.stringify((await call(REPORT)).body);
  assert.ok(!text.includes('987654321'), 'ad account ID in the response');
  assert.ok(!text.includes('SECRET_TOKEN'), 'token in the response');
  assert.ok(calls.length >= 10);
  assert.ok(calls.every(c => c.auth === 'Bearer SECRET_TOKEN' && !c.url.includes('SECRET_TOKEN')), 'token must go in the header only');
  assert.ok(calls.every(c => c.url.startsWith('https://graph.facebook.com/v27.0/')));
});

await test('security: only the exact URLs are accepted, so the cache can\'t be skipped', async () => {
  for (const search of ['c=traffic-test&t=1', 'list=1', 'list&x', 'c=traffic%2Dtest', 'C=traffic-test', 'c=traffic-test&list', 'c=a&c=b', '']) {
    const r = await call(search);
    assert.deepEqual([search, r.status, calls.length], [search, 400, 0]);
  }
});

await test('security: paging links to other hosts are not followed', async () => {
  const { body } = await call(REPORT, {
    placement: () => json({ data: [{ publisher_platform: 'instagram', platform_position: 'feed' }], paging: { next: 'https://evil.example/steal' } }),
  });
  assert.equal(body.breakdowns.placement.length, 1);
  assert.ok(!calls.some(c => c.url.includes('evil.example')));
});

await test('running campaign: status active, cached 1 hour', async () => {
  const { body, cache } = await call(REPORT, {}, { now: RUNNING });
  assert.equal(body.status, 'active');
  assert.match(cache, /^s-maxage=3600/);
});

await test('optional calls fail softly into warnings, cached only 5 minutes', async () => {
  const { status, body, cache } = await call(REPORT, { ageGender: metaError(100), creatives: metaError(100), sentences: metaError(100) });
  assert.equal(status, 200);
  assert.deepEqual(body.warnings.sort(), ['ageGender', 'creatives', 'targetingSummary']);
  assert.equal(body.breakdowns.ageGender, null);
  assert.equal(body.ads[0].creative, null);
  assert.equal(body.adsets[0].summary, null);
  assert.match(cache, /^s-maxage=300/);
});

// ---------- errors ----------
await test('expired token → 503 token_expired, not cached', async () => {
  const r = await call(REPORT, { campaign: metaError(190) });
  assert.deepEqual([r.status, r.body, r.cache], [503, { error: 'token_expired' }, 'no-store']);
});

await test('rate limit → 503, then 5 minutes without calling Meta', async () => {
  const state = { coolUntil: 0 };
  const first = await call(REPORT, { totals: metaError(17) }, { state });
  assert.deepEqual([first.status, first.body], [503, { error: 'rate_limited' }]);
  const second = await call(REPORT, {}, { state, now: ENDED + 60e3 });
  assert.deepEqual([second.status, calls.length], [503, 0]);
  const later = await call(REPORT, {}, { state, now: ENDED + 6 * 60e3 });
  assert.equal(later.status, 200);
  // A rate limit on an optional call also starts the cooldown.
  const soft = { coolUntil: 0 };
  assert.equal((await call(REPORT, { daily: metaError(80004) }, { state: soft })).status, 200);
  assert.ok(soft.coolUntil > ENDED);
});

await test('network failure and timeout map to generic errors', async () => {
  const net = await call(REPORT, {}, { fetchImpl: async () => { throw new TypeError('fetch failed'); } });
  assert.deepEqual([net.status, net.body], [502, { error: 'upstream_failed' }]);
  const slow = await call(REPORT, {}, { fetchImpl: async () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }); } });
  assert.deepEqual([slow.status, slow.body], [504, { error: 'upstream_timeout' }]);
});

await test('reliability: a transient Meta error is retried once; rate limits and auth errors are not', async () => {
  let n = 0;
  const flaky = () => (++n === 1
    ? json({ error: { message: 'Service temporarily unavailable', code: 2, is_transient: true, fbtrace_id: 'T1' } }, 500) : json(DATA.totals()));
  assert.equal((await call(REPORT, { totals: flaky })).status, 200);
  assert.equal(n, 2);
  for (const code of [17, 190, 100]) {
    let tries = 0;
    await call(REPORT, { totals: () => (tries++, metaError(code)()) });
    assert.equal(tries, 1, `code ${code} must not be retried`);
  }
  let down = 0;
  const r = await call(REPORT, { totals: () => (down++, json({ error: { message: 'down', code: 1 } }, 503)) });
  assert.deepEqual([r.status, down], [502, 2], 'one retry, then a generic error');
});

await test('rate limits: high usage in Meta\'s headers starts the cooldown before Meta blocks the token', async () => {
  const usage = JSON.stringify({ 123: [{ type: 'ads_insights', call_count: 95, total_cputime: 10, total_time: 12, estimated_time_to_regain_access: 0 }] });
  const busy = { coolUntil: 0 };
  assert.equal((await call(REPORT, { campaign: () => json(DATA.campaign(), 200, { 'x-business-use-case-usage': usage }) }, { state: busy })).status, 200);
  assert.ok(busy.coolUntil > ENDED, 'cooldown started');
  const calm = { coolUntil: 0 };
  await call(REPORT, { campaign: () => json(DATA.campaign(), 200, { 'x-app-usage': '{"call_count":20,"total_cputime":5,"total_time":5}' }) }, { state: calm });
  assert.equal(calm.coolUntil, 0);
  assert.equal(usagePct(new Headers({ 'x-fb-ads-insights-throttle': '{"app_id_util_pct":91.5,"acc_id_util_pct":3}' })), 91.5);
  assert.equal(usagePct(new Headers({ 'x-ad-account-usage': 'not json' })), 0);
  assert.equal(usagePct(undefined), 0);
});

await test('security: appsecret_proof is sent only when META_APP_SECRET is set, on every call and page', async () => {
  await call(REPORT);
  assert.ok(calls.every(c => !c.url.includes('appsecret_proof')));
  await call(REPORT, {}, { env: { ...env, META_APP_SECRET: 'APP_SECRET' } });
  const want = createHmac('sha256', 'APP_SECRET').update('SECRET_TOKEN').digest('hex');
  assert.ok(calls.length >= 10 && calls.every(c => new URL(c.url).searchParams.get('appsecret_proof') === want));
  assert.ok(calls.some(c => c.url.includes('/next-page?')), 'paging links are signed too');
  assert.ok(calls.every(c => !c.url.includes('APP_SECRET')), 'the secret itself never leaves the server');
});

await test('request validation', async () => {
  assert.equal((await call(REPORT, {}, { method: 'POST' })).status, 405);
  assert.equal((await call('c=nope')).status, 404);
  assert.equal((await call('c=manual-test')).status, 404);
  assert.equal(calls.length, 0, 'unknown campaigns must not reach Meta');
  assert.deepEqual((await call('c=broken-test')).body, { error: 'config_error' });
  assert.deepEqual((await call(REPORT, {}, { env: {} })).body, { error: 'not_configured' });
});

// ---------- list ----------
await test('list: only valid allowlisted Meta campaigns', async () => {
  const { status, body } = await call('list');
  assert.equal(status, 200);
  assert.deepEqual(body.campaigns.map(c => c.key), ['traffic-test']);
  const c = body.campaigns[0];
  assert.deepEqual([c.status, c.end, c.currency, c.totals.lpv, c.totals.spend], ['ended', '2026-12-10T23:59:00+07:00', 'IDR', 54, 28668]);
});

await test('list: one broken campaign does not break the list; expired token does', async () => {
  assert.deepEqual((await call('list', { campaignList: metaError(100) })).body.campaigns, [{ key: 'traffic-test', error: 'upstream_failed' }]);
  assert.equal((await call('list', { campaignList: metaError(190) })).status, 503);
});

// ---------- the real data files ----------
await test('configErrors catches bad keys, duplicates and missing IDs', () => {
  const errors = configErrors({ campaigns: [{ key: 'Bad Key', platform: 'tiktok' }, { key: 'a', platform: 'meta', metaCampaignId: '1234567' }, { key: 'a', platform: 'meta' }] });
  assert.equal(errors.length, 3);
});

const real = JSON.parse(readFileSync(new URL('../data/campaigns.json', import.meta.url), 'utf8'));
const bench = JSON.parse(readFileSync(new URL('../data/benchmarks.json', import.meta.url), 'utf8'));

await test('data/benchmarks.json: every benchmark has a value and a source', () => {
  for (const [objective, group] of Object.entries(bench)) {
    if (objective.startsWith('$')) continue;
    for (const [name, b] of Object.entries(group)) {
      assert.ok('value' in b && b.source && /^https:\/\//.test(b.url) && typeof b.verified === 'boolean', `${objective}.${name}`);
    }
  }
});

await test('data/campaigns.json: creatives exist and benchmarks resolve', () => {
  for (const c of real.campaigns) {
    for (const f of c.creativeFallback || []) assert.ok(existsSync(new URL(`../${f.src}`, import.meta.url)), `missing ${f.src}`);
    for (const s of c.successCriteria || []) {
      if (s.benchmark) assert.ok(bench[s.benchmark.split('.')[0]]?.[s.benchmark.split('.')[1]], `unknown benchmark ${s.benchmark}`);
    }
  }
});

await test('data/campaigns.json: no config errors', () => {
  assert.deepEqual(configErrors(real), []);
});

// Snapshots are downloaded and committed by hand, so guard every public file against a pasted token or account ID.
await test('security: no access token, ad account ID or account_id in any public file', () => {
  const text = /\.(json|js|mjs|html|css|csv|md|svg|txt)$/i;
  const files = [
    ...readdirSync(new URL('../', import.meta.url)).filter(f => text.test(f)),
    ...['data', 'assets', 'api', 'ads'].flatMap(root => readdirSync(new URL(`../${root}/`, import.meta.url), { recursive: true })
      .filter(f => text.test(f)).map(f => `${root}/${f.replaceAll('\\', '/')}`)),
  ];
  assert.ok(files.length > 20);
  const bad = files.flatMap(f => {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    return [/EAA[A-Za-z0-9]{30,}/, /act_\d{6,}/, /"account_id"/].filter(re => re.test(s)).map(re => `${f}: ${re}`);
  });
  assert.deepEqual(bad, []);
});

await test('security: headers in vercel.json; the CSP allows exactly the page\'s inline script', () => {
  const vc = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const get = (src, key) => vc.headers.find(h => h.source === src)?.headers.find(h => h.key === key)?.value;
  assert.equal(get('/(.*)', 'X-Content-Type-Options'), 'nosniff');
  assert.equal(get('/(.*)', 'X-Frame-Options'), 'DENY');
  assert.ok(get('/(.*)', 'Referrer-Policy') && get('/(.*)', 'Permissions-Policy'));
  const [csp, csp2] = ['/ads', '/ads/(.*)'].map(s => get(s, 'Content-Security-Policy'));
  assert.ok(csp && csp === csp2, 'the same enforced CSP on /ads and /ads/…');
  assert.ok(!JSON.stringify(vc).includes('Report-Only'), 'the CSP is enforced, not report-only');
  assert.match(csp, /object-src 'none'.*base-uri 'none'.*frame-ancestors 'none'/);
  assert.doesNotMatch(csp.match(/script-src[^;]*/)[0], /unsafe/, 'scripts stay strict');
  const page = readFileSync(new URL('../ads/index.html', import.meta.url), 'utf8');
  for (const [, body] of page.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    assert.ok(csp.includes(`'sha256-${createHash('sha256').update(body).digest('base64')}'`), 'an inline script is missing from the CSP');
  }
  assert.doesNotMatch(page, /\son[a-z]+\s*=/i, 'no inline event handlers');
  assert.match(get('/api/(.*)', 'Content-Security-Policy'), /default-src 'none'/);
  assert.ok(!existsSync(new URL('../api/meta-insights.mjs', import.meta.url)), 'the old account-wide endpoint stays deleted');
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exitCode = failed ? 1 : 0;
