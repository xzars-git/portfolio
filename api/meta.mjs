// Meta Ads report API, read-only. Env: META_ACCESS_TOKEN (ads_read), META_AD_ACCOUNT_ID, optional META_API_VERSION,
// optional META_APP_SECRET (adds appsecret_proof to every call, so a leaked token alone can't be used from elsewhere).
//   GET /api/meta?list     → a summary of every allowlisted Meta campaign
//   GET /api/meta?c=<key>  → setup + results for one allowlisted campaign
// Only campaign IDs from data/campaigns.json reach the Graph API, the token never leaves the server,
// and the ad account ID is never returned. Only those two exact URLs are accepted, so extra query
// parameters can't skip the CDN cache and use up Meta's rate limit.
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const CONFIG = JSON.parse(readFileSync(new URL('../data/campaigns.json', import.meta.url), 'utf8'));
const STATE = { coolUntil: 0 }; // per warm function instance
const COOLDOWN_MS = 5 * 60 * 1000;
const USAGE_LIMIT = 90; // % of a Meta rate limit; above this, rest before Meta starts refusing calls

// Currencies whose budgets Meta stores without the x100 offset (Marketing API currency docs).
const NO_OFFSET = new Set(['CLP', 'COP', 'CRC', 'HUF', 'ISK', 'IDR', 'JPY', 'KRW', 'PYG', 'TWD', 'VND']);

// Friendly metrics built from Meta action types. The types overlap (`lead` already includes the Pixel lead),
// so each metric takes the largest matching value, never the sum.
const ACTION_GROUPS = {
  lpv: ['landing_page_view', 'omni_landing_page_view'],
  viewContent: ['offsite_conversion.fb_pixel_view_content', 'omni_view_content'],
  leads: ['offsite_conversion.fb_pixel_lead', 'lead', 'onsite_conversion.lead_grouped'],
  contacts: ['contact_total', 'contact_website', 'offsite_conversion.fb_pixel_contact'],
};

const TOTAL_FIELDS = 'spend,impressions,reach,frequency,cpm,cpp,clicks,ctr,cpc,unique_clicks,unique_ctr,' +
  'inline_link_clicks,inline_link_click_ctr,unique_inline_link_clicks,cost_per_inline_link_click,outbound_clicks,' +
  'actions,cost_per_action_type,objective,optimization_goal,account_currency,attribution_setting,date_start,date_stop';
const ROW_FIELDS = 'spend,impressions,reach,clicks,inline_link_clicks,actions';
const CAMPAIGN_FIELDS = 'id,name,objective,status,effective_status,buying_type,start_time,stop_time,daily_budget,lifetime_budget,special_ad_categories';
const ADSET_FIELDS = 'id,name,status,effective_status,optimization_goal,billing_event,bid_strategy,daily_budget,lifetime_budget,' +
  'start_time,end_time,destination_type,attribution_spec,learning_stage_info,targeting';
const CREATIVE_FIELDS = 'id,name,title,body,call_to_action_type,image_url,image_hash,thumbnail_url,url_tags,object_type,object_story_spec,asset_feed_spec';
const BREAKDOWNS = {
  country: 'country',
  placement: 'publisher_platform,platform_position',
  ageGender: 'age,gender',
  hourOfDay: 'hourly_stats_aggregated_by_advertiser_time_zone',
};

const isMetaId = id => /^\d{5,25}$/.test(id || '');

// Problems in data/campaigns.json. The API skips bad entries; the test suite fails on them.
export function configErrors(config) {
  const seen = new Set();
  return (config.campaigns || []).flatMap(c => {
    const errors = [];
    if (!/^[a-z0-9-]{1,64}$/.test(c.key || '')) errors.push(`${c.key}: key must use lowercase letters, digits and dashes`);
    if (seen.has(c.key)) errors.push(`${c.key}: duplicate key`);
    seen.add(c.key);
    if (c.platform === 'meta' && !isMetaId(c.metaCampaignId)) errors.push(`${c.key}: metaCampaignId must be the numeric campaign ID from Ads Manager`);
    return errors;
  });
}

// ---------- Graph API ----------
const isRateLimit = code => [4, 17, 32, 613].includes(code) || (code >= 80000 && code < 80100);
class MetaError extends Error {
  constructor(err = {}, status) {
    super(err.message || `HTTP ${status}`);
    this.code = err.code;
    this.trace = err.fbtrace_id || null; // the ID Meta support asks for
    // Worth one more try: a dropped connection, a Meta 5xx, or an error Meta marks as transient. Never a rate limit
    // (retrying makes it last longer) and never a timeout (a second 9 s wait could outlast the function).
    this.transient = !isRateLimit(err.code) && (err.code === 'network' || status >= 500 || err.is_transient === true);
  }
}
const ERROR_NAMES = { 190: 'token_expired', 10: 'permission_denied', timeout: 'upstream_timeout' };
const errorName = e => ERROR_NAMES[e.code] ||
  (isRateLimit(e.code) ? 'rate_limited' : e.code >= 200 && e.code < 300 ? 'permission_denied' : 'upstream_failed');
const ERROR_STATUS = { token_expired: 503, rate_limited: 503, upstream_timeout: 504 };

// Meta reports how much of each rate limit is used, in percent, in these response headers.
const USAGE_HEADERS = ['x-app-usage', 'x-ad-account-usage', 'x-business-use-case-usage', 'x-fb-ads-insights-throttle'];
const USAGE_KEYS = new Set(['call_count', 'total_cputime', 'total_time', 'acc_id_util_pct', 'app_id_util_pct']);
export function usagePct(headers) {
  let max = 0;
  const visit = (v, k) => {
    if (v && typeof v === 'object') for (const [k2, v2] of Object.entries(v)) visit(v2, k2);
    else if (USAGE_KEYS.has(k) && Number.isFinite(+v)) max = Math.max(max, +v);
    else if (k === 'estimated_time_to_regain_access' && +v > 0) max = 100; // already blocked
  };
  for (const h of USAGE_HEADERS) {
    const raw = headers?.get?.(h);
    if (raw) try { visit(JSON.parse(raw)); } catch { /* a malformed header is not worth failing the request */ }
  }
  return max;
}

function graphClient(env, fetchImpl, sleep) {
  const base = `https://graph.facebook.com/${env.META_API_VERSION || 'v27.0'}/`;
  const proof = env.META_APP_SECRET ? createHmac('sha256', env.META_APP_SECRET).update(env.META_ACCESS_TOKEN).digest('hex') : null;
  const signed = url => {
    if (!proof) return url;
    const u = new URL(url);
    u.searchParams.set('appsecret_proof', proof);
    return String(u);
  };
  const client = { usage: 0 };
  const once = async url => {
    let r;
    try {
      r = await fetchImpl(url, { headers: { Authorization: `Bearer ${env.META_ACCESS_TOKEN}` }, signal: AbortSignal.timeout(9000) });
    } catch (e) {
      throw new MetaError({ message: e.message, code: e.name === 'TimeoutError' ? 'timeout' : 'network' });
    }
    client.usage = Math.max(client.usage, usagePct(r.headers));
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new MetaError(j.error, r.status);
    return j;
  };
  const call = async url => {
    try {
      return await once(url);
    } catch (e) {
      if (!e.transient) throw e;
      await sleep(250 + Math.random() * 250); // jitter, so parallel calls don't retry in lockstep
      return once(url);
    }
  };
  client.one = (path, params) => call(signed(`${base}${path}?${new URLSearchParams(params)}`));
  // Every row of an edge, following Meta's paging links (only ever to graph.facebook.com).
  client.all = async (path, params) => {
    const rows = [];
    let url = `${base}${path}?${new URLSearchParams({ limit: '500', ...params })}`;
    for (let page = 0; page < 20 && url; page++) {
      const j = await call(signed(url));
      rows.push(...(j.data || []));
      url = j.paging?.next?.startsWith('https://graph.facebook.com/') ? j.paging.next : null;
    }
    return rows;
  };
  return client;
}

// ---------- normalizing ----------
const num = v => Number(v) || 0;
const actionMap = list => Object.fromEntries((list || []).map(a => [a.action_type, num(a.value)]));
// Meta writes "+0700"; ISO 8601 (and Date.parse everywhere) wants "+07:00". Keeps the account's time zone.
const iso = t => (t ? String(t).replace(/([+-]\d\d)(\d\d)$/, '$1:$2') : null);

function metricsRow(r = {}) {
  const actions = actionMap(r.actions);
  const row = { spend: num(r.spend), impressions: num(r.impressions), reach: num(r.reach), clicks: num(r.clicks), linkClicks: num(r.inline_link_clicks) };
  for (const [name, types] of Object.entries(ACTION_GROUPS)) row[name] = Math.max(0, ...types.map(t => actions[t] || 0));
  row.actions = actions;
  return row;
}

const totals = t => ({
  ...metricsRow(t),
  frequency: num(t.frequency), cpm: num(t.cpm), cpp: num(t.cpp), ctr: num(t.ctr), cpc: num(t.cpc),
  uniqueClicks: num(t.unique_clicks), uniqueCtr: num(t.unique_ctr),
  linkCtr: num(t.inline_link_click_ctr), uniqueLinkClicks: num(t.unique_inline_link_clicks),
  costPerLinkClick: num(t.cost_per_inline_link_click),
  outboundClicks: actionMap(t.outbound_clicks).outbound_click || 0,
  costPerAction: actionMap(t.cost_per_action_type),
});

function budget(o, currency) {
  const div = NO_OFFSET.has(currency) ? 1 : 100;
  if (num(o.daily_budget)) return { type: 'daily', amount: num(o.daily_budget) / div };
  if (num(o.lifetime_budget)) return { type: 'lifetime', amount: num(o.lifetime_budget) / div };
  return null;
}

const ATTRIBUTION = { CLICK_THROUGH: 'click', VIEW_THROUGH: 'view', ENGAGED_VIDEO_VIEW: 'engaged view' };
const attributionLabel = spec => (spec?.length
  ? spec.map(s => `${s.window_days}-day ${ATTRIBUTION[s.event_type] || String(s.event_type).toLowerCase().replace(/_/g, ' ')}`).join(', ')
  : null);
// Insights name the setting used for their numbers, e.g. "1d_view_7d_click". It can differ from the ad set's own setting.
const SETTING_WORDS = ['click', 'view', 'ev'];
const settingLabel = s => {
  const parts = [...String(s || '').matchAll(/(\d+)d_(click|view|ev)(?=_|$)/g)].sort((a, b) => SETTING_WORDS.indexOf(a[2]) - SETTING_WORDS.indexOf(b[2]));
  return parts.length ? parts.map(([, days, w]) => `${days}-day ${w === 'ev' ? 'engaged view' : w}`).join(', ') : s || null;
};

const GENDERS = { 1: 'male', 2: 'female' };
const DETAILED_KEYS = ['interests', 'behaviors', 'work_positions', 'work_employers', 'industries', 'life_events',
  'family_statuses', 'income', 'education_schools', 'education_majors'];
const detailedGroup = g => DETAILED_KEYS.flatMap(type => (g[type] || []).map(i => ({ type, name: i.name ?? String(i.id) })));

function targeting(t = {}) {
  const geo = t.geo_locations || {};
  const top = detailedGroup(t);
  return {
    countries: geo.countries || [],
    regions: (geo.regions || []).map(r => r.name),
    cities: (geo.cities || []).map(c => c.name),
    locationTypes: geo.location_types || [],
    excludedCountries: t.excluded_geo_locations?.countries || [],
    ageMin: t.age_min ?? null,
    ageMax: t.age_max ?? null,
    ageSuggestion: t.age_range ? { min: t.age_range[0], max: t.age_range[1] } : null,
    genders: (t.genders || []).map(g => GENDERS[g] || String(g)), // empty = everyone
    locales: t.locales || [], // Meta locale IDs; names are in the ad set's `summary`
    // People must match every group, and any one item inside a group. With Advantage+ audience on,
    // these groups and ageSuggestion are only suggestions: Meta may show the ad to people outside them.
    detailed: [top, ...(t.flexible_spec || []).map(detailedGroup)].filter(g => g.length),
    excluded: t.exclusions ? detailedGroup(t.exclusions) : [],
    customAudiences: (t.custom_audiences || []).map(a => a.name),
    excludedCustomAudiences: (t.excluded_custom_audiences || []).map(a => a.name),
    advantageAudience: t.targeting_automation?.advantage_audience === 1,
    placements: t.publisher_platforms
      ? {
          automatic: false,
          platforms: t.publisher_platforms,
          positions: Object.fromEntries(t.publisher_platforms.map(p => [p, t[`${p}_positions`] || []])),
          devices: t.device_platforms || [],
        }
      : { automatic: true },
  };
}

const placementList = spec => (spec?.publisher_platforms || [])
  .flatMap(p => (spec[`${p}_positions`] || [null]).map(pos => (pos ? `${p} ${pos}` : p)));
const firstText = list => list?.[0]?.text ?? null;

function creative(c) {
  const story = c.object_story_spec || {};
  const ld = story.link_data || {}, vd = story.video_data || {}, pd = story.photo_data || {};
  const feed = c.asset_feed_spec;
  let images;
  if (feed?.images?.length) {
    // Placement asset customization: each image has a label, and rules map labels to placements.
    const rules = feed.asset_customization_rules || [];
    images = feed.images.map(img => {
      const labels = (img.adlabels || []).map(l => l.name);
      const own = rules.filter(r => labels.includes(r.image_label?.name));
      return { hash: img.hash || null, url: img.url || null, placements: own.flatMap(r => placementList(r.customization_spec)),
        // A rule without platforms covers every placement that no other rule names.
        default: own.some(r => !r.customization_spec?.publisher_platforms) };
    });
  } else if (ld.child_attachments) {
    images = ld.child_attachments.map(a => ({ hash: a.image_hash || null, url: a.picture || null, placements: [],
      card: { title: a.name || null, description: a.description || null } }));
  } else {
    const hash = ld.image_hash || pd.image_hash || c.image_hash || null;
    const url = c.image_url || ld.picture || pd.url || vd.image_url || null;
    images = hash || url ? [{ hash, url, placements: [] }] : [];
  }
  return {
    id: c.id,
    format: feed ? 'asset_feed' : ld.child_attachments ? 'carousel' : vd.video_id ? 'video' : 'image',
    body: c.body || ld.message || vd.message || firstText(feed?.bodies),
    title: c.title || ld.name || vd.title || firstText(feed?.titles),
    description: ld.description || firstText(feed?.descriptions),
    cta: c.call_to_action_type || ld.call_to_action?.type || vd.call_to_action?.type || feed?.call_to_action_types?.[0] || null,
    link: ld.link || vd.call_to_action?.value?.link || feed?.link_urls?.[0]?.website_url || null,
    urlTags: c.url_tags || null,
    thumbnailUrl: c.thumbnail_url || null,
    images,
    variants: feed ? { bodies: (feed.bodies || []).map(b => b.text), titles: (feed.titles || []).map(t => t.text) } : null,
  };
}

// A campaign ends at its stop time, or when every ad set has an end time.
function endTime(campaign, adsets) {
  if (campaign.stop_time) return iso(campaign.stop_time);
  if (!adsets.length || !adsets.every(a => a.end_time)) return null;
  return adsets.map(a => iso(a.end_time)).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
}
const lifecycle = (campaign, end, now) => (end && Date.parse(end) < now ? 'ended'
  : campaign.effective_status === 'ACTIVE' ? 'active' : String(campaign.effective_status || 'unknown').toLowerCase());

const noAccountId = body => JSON.parse(JSON.stringify(body, (k, v) => (k === 'account_id' ? undefined : v)));

// ---------- modes ----------
async function listCampaigns(entries, g, now) {
  const campaigns = await Promise.all(entries.map(async e => {
    try {
      const [c, rows] = await Promise.all([
        g.one(e.metaCampaignId, { fields: 'id,name,objective,effective_status,start_time,stop_time,adsets{end_time}' }),
        g.all(`${e.metaCampaignId}/insights`, { fields: `${ROW_FIELDS},account_currency`, date_preset: 'maximum' }),
      ]);
      const end = endTime(c, c.adsets?.data || []);
      return { key: e.key, name: c.name, objective: c.objective, status: lifecycle(c, end, now), start: iso(c.start_time), end,
        currency: rows[0]?.account_currency || null, totals: rows[0] ? metricsRow(rows[0]) : null };
    } catch (err) {
      if (['token_expired', 'rate_limited'].includes(errorName(err))) throw err;
      console.error('meta list', e.key, err.code, err.trace, err.message);
      return { key: e.key, error: errorName(err) };
    }
  }));
  return { source: 'live', fetchedAt: new Date(now).toISOString(), campaigns };
}

async function campaignReport(entry, g, env, now) {
  const id = entry.metaCampaignId;
  const acct = String(env.META_AD_ACCOUNT_ID || '').replace(/^act_/, '');
  const preset = { date_preset: 'maximum' };
  const warnings = new Set();
  let rateLimited = false;
  // Nice-to-have calls: a failure becomes a warning, not an error page.
  const optional = (name, promise) => promise.catch(err => {
    warnings.add(name);
    rateLimited ||= errorName(err) === 'rate_limited';
    console.error('meta optional', name, err.code, err.trace, err.message);
    return null;
  });
  const insights = params => g.all(`${id}/insights`, { ...preset, ...params });

  const [campaign, adsets, ads, totalRows, creatives, adRows, daily, ...breakdownRows] = await Promise.all([
    g.one(id, { fields: CAMPAIGN_FIELDS }),
    g.all(`${id}/adsets`, { fields: ADSET_FIELDS }),
    g.all(`${id}/ads`, { fields: 'id,name,status,effective_status,adset_id' }),
    insights({ fields: TOTAL_FIELDS }),
    optional('creatives', g.all(`${id}/ads`, { fields: `id,creative{${CREATIVE_FIELDS}}` })),
    optional('adResults', insights({ level: 'ad', fields: `ad_id,quality_ranking,engagement_rate_ranking,conversion_rate_ranking,${ROW_FIELDS}` })),
    optional('daily', insights({ fields: `${ROW_FIELDS},frequency,date_start`, time_increment: '1' })),
    ...Object.entries(BREAKDOWNS).map(([name, spec]) => optional(name, insights({
      breakdowns: spec,
      // The hourly breakdown doesn't support reach or actions.
      fields: name === 'hourOfDay' ? 'spend,impressions,clicks,inline_link_clicks' : ROW_FIELDS,
    }))),
  ]);

  const t = totalRows[0] || {};
  const creativeBy = Object.fromEntries((creatives || []).map(a => [a.id, a.creative]));
  const resultBy = Object.fromEntries((adRows || []).map(r => [r.ad_id, r]));
  const normAds = ads.map(a => {
    const r = resultBy[a.id];
    return {
      id: a.id, name: a.name, status: a.status, effectiveStatus: a.effective_status, adsetId: a.adset_id,
      creative: creativeBy[a.id] ? creative(creativeBy[a.id]) : null,
      rankings: r ? { quality: r.quality_ranking, engagement: r.engagement_rate_ranking, conversion: r.conversion_rate_ranking } : null,
      results: r ? metricsRow(r) : null,
    };
  });

  // Second round: image hashes → URLs (permalink_url is the stable one; creative image URLs expire),
  // Meta's plain-language targeting summary per ad set, and the account currency, which insights
  // already carry unless nothing has been delivered yet.
  const hashes = [...new Set(normAds.flatMap(a => a.creative?.images.map(i => i.hash) || []).filter(Boolean))];
  const [found, summaries, account] = await Promise.all([
    hashes.length && acct ? optional('images', g.all(`act_${acct}/adimages`, { hashes: JSON.stringify(hashes), fields: 'hash,url,permalink_url,width,height' })) : null,
    Promise.all(adsets.map(a => optional('targetingSummary', g.one(`${a.id}/targetingsentencelines`, {})
      .then(j => (j.targetingsentencelines || []).map(l => ({ label: l.content, items: l.children || [] })))))),
    !t.account_currency && acct ? optional('currency', g.one(`act_${acct}`, { fields: 'currency' })) : null,
  ]);
  const currency = t.account_currency || account?.currency || null;
  const byHash = Object.fromEntries((found || []).map(i => [i.hash, i]));
  for (const img of normAds.flatMap(a => a.creative?.images || [])) {
    const m = byHash[img.hash];
    if (m) Object.assign(img, { url: img.url || m.url || null, permalink: m.permalink_url || null, width: m.width ?? null, height: m.height ?? null });
  }

  const end = endTime(campaign, adsets);
  const status = lifecycle(campaign, end, now);
  const breakdowns = Object.fromEntries(Object.entries(BREAKDOWNS).map(([name, spec], i) => [name,
    breakdownRows[i] && breakdownRows[i].map(r => ({ dims: Object.fromEntries(spec.split(',').map(d => [d, r[d]])), ...metricsRow(r) }))]));

  const body = noAccountId({
    source: 'live', platform: 'meta', key: entry.key,
    fetchedAt: new Date(now).toISOString(), apiVersion: env.META_API_VERSION || 'v27.0', currency, status,
    period: { start: t.date_start || null, end: t.date_stop || null },
    // The setting behind the numbers in this response. Each ad set also has its own setting (adsets[].attribution).
    attribution: { setting: t.attribution_setting || null, label: settingLabel(t.attribution_setting) },
    campaign: {
      id: campaign.id, name: campaign.name, objective: campaign.objective, status: campaign.status,
      effectiveStatus: campaign.effective_status, buyingType: campaign.buying_type,
      start: iso(campaign.start_time), end, budget: budget(campaign, currency),
      specialAdCategories: campaign.special_ad_categories || [],
    },
    adsets: adsets.map((a, i) => ({
      id: a.id, name: a.name, status: a.status, effectiveStatus: a.effective_status,
      optimizationGoal: a.optimization_goal, billingEvent: a.billing_event, bidStrategy: a.bid_strategy || null,
      destinationType: a.destination_type && a.destination_type !== 'UNDEFINED' ? a.destination_type : null, budget: budget(a, currency),
      schedule: { start: iso(a.start_time), end: iso(a.end_time) },
      attribution: attributionLabel(a.attribution_spec),
      learningStage: a.learning_stage_info ? { status: a.learning_stage_info.status, conversions: a.learning_stage_info.conversions ?? null } : null,
      targeting: targeting(a.targeting),
      summary: summaries[i] || null,
    })),
    ads: normAds,
    totals: totalRows.length ? totals(t) : null,
    breakdowns,
    daily: daily && daily.map(r => ({ date: r.date_start, frequency: num(r.frequency), ...metricsRow(r) })),
    warnings: [...warnings],
    raw: { campaign, adsets, ads: ads.map(a => ({ ...a, creative: creativeBy[a.id] || null })), insights: totalRows[0] || null },
  });
  // Partial data is only cached briefly, so a complete version replaces it soon.
  return { body, rateLimited, maxAge: warnings.size ? 300 : status === 'ended' ? 86400 : 3600 };
}

// Pure request logic, so the tests can run it with a fake fetch. `search` is the raw query string.
export async function run(method, search, { config = CONFIG, env = process.env, fetchImpl = fetch, now = Date.now(), state = STATE,
  sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const reply = (status, body, maxAge = 0) => ({
    status, body, cache: maxAge ? `s-maxage=${maxAge}, stale-while-revalidate=86400` : 'no-store',
  });
  if (method !== 'GET' && method !== 'HEAD') return reply(405, { error: 'method_not_allowed' });
  const key = /^c=([a-z0-9-]{1,64})$/.exec(search)?.[1];
  if (search !== 'list' && !key) return reply(400, { error: 'bad_request' });
  if (!env.META_ACCESS_TOKEN) return reply(503, { error: 'not_configured' });

  const entries = (config.campaigns || []).filter(c => c.platform === 'meta');
  const entry = key && entries.find(e => e.key === key);
  if (key && !entry) return reply(404, { error: 'not_found' });
  if (entry && !isMetaId(entry.metaCampaignId)) return reply(500, { error: 'config_error' });
  // After a rate limit, leave Meta alone for a while: every extra call makes the limit last longer.
  if (now < state.coolUntil) return reply(503, { error: 'rate_limited' });

  const g = graphClient(env, fetchImpl, sleep);
  try {
    if (!entry) {
      for (const e of entries.filter(e => !isMetaId(e.metaCampaignId))) console.error('meta config: bad metaCampaignId for', e.key);
      return reply(200, await listCampaigns(entries.filter(e => isMetaId(e.metaCampaignId)), g, now), 3600);
    }
    const { body, maxAge, rateLimited } = await campaignReport(entry, g, env, now);
    if (rateLimited) state.coolUntil = now + COOLDOWN_MS;
    return reply(200, body, maxAge);
  } catch (err) {
    if (!(err instanceof MetaError)) {
      console.error('meta internal', err);
      return reply(500, { error: 'internal_error' });
    }
    const name = errorName(err);
    if (name === 'rate_limited') state.coolUntil = now + COOLDOWN_MS;
    console.error('meta upstream', err.code, err.trace, err.message);
    return reply(ERROR_STATUS[name] || 502, { error: name });
  } finally {
    // Close to a limit: rest now, before Meta blocks the token (a block lasts longer than our cooldown).
    if (g.usage >= USAGE_LIMIT) {
      state.coolUntil = Math.max(state.coolUntil, now + COOLDOWN_MS);
      console.warn('meta usage high, cooling down', g.usage);
    }
  }
}

export default async function handler(req, res) {
  const out = await run(req.method, String(req.url || '').split('?')[1] || '');
  res.setHeader('Cache-Control', out.cache);
  res.status(out.status).json(out.body);
}
