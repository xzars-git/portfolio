// Formatting helpers and plain-English labels for the ads report. No DOM here, so Node tests can import it.

// ---------- safe HTML ----------
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC[c]);
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const part = v => (v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : v == null || v === false ? '' : esc(v));
// Tagged template: every interpolated value is escaped unless it is itself an html`` result. Arrays are joined.
export const html = (strings, ...vals) => new Safe(strings.reduce((out, s, i) => out + s + (i < vals.length ? part(vals[i]) : ''), ''));
// HTML the report built itself (for example, a section after its terms are marked). Never pass outside text here.
export const raw = s => new Safe(String(s));
// Only http(s) links reach an href.
export const href = u => (/^https?:\/\//i.test(u || '') ? u : null);
// An external link, or plain text when the URL isn't http(s).
export const link = (u, text) => (href(u) ? html`<a href="${href(u)}" target="_blank" rel="noopener">${text}</a>` : text);
// ---------- language ----------
// The report is written in English, and the English text is the key: t('{n} link clicks', { n }) looks the sentence up in the
// current language's dictionary (lang/id.js, lang/ja.js) and falls back to English, so a missing translation never breaks a page.
// th() does the same for HTML: the text is escaped, and html`` values passed in stay HTML.
export const LOCALES = { en: 'en-US', id: 'id-ID', ja: 'ja-JP' };
let LANG = 'en', DICT = {}, TERM_RE = {};
export const lang = () => LANG;
// table is lang/strings.js: STRINGS { English: [Indonesian, Japanese] } and TERMS { glossary key: [regex, regex] }.
export function setLang(code, table = {}) {
  LANG = LOCALES[code] ? code : 'en';
  const col = { id: 0, ja: 1 }[LANG], pick = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, v[col]]));
  DICT = col == null ? {} : pick(table.STRINGS);
  TERM_RE = col == null ? {} : pick(table.TERMS);
}
export const termRe = () => TERM_RE;
// Every key looked up with no translation in the current language. The tests check that it stays empty.
export const missing = new Set();
const look = s => { if (LANG !== 'en' && DICT[s] == null) missing.add(s); return DICT[s] ?? s; };
const fill = (s, vars, put, text) => s.split(/\{(\w+)\}/).map((p, i) => (i % 2 ? put(vars[p]) : text(p))).join('');
export const t = (s, vars = {}) => fill(look(s), vars, v => String(v ?? ''), x => x);
export const th = (s, vars = {}) => new Safe(fill(look(s), vars, part, esc));

// Joining words and sentences differs by language: Japanese has no spaces between sentences and ends them with 。
export const stop = () => (LANG === 'ja' ? '。' : '.');
export const sp = (...parts) => parts.filter(Boolean).join(LANG === 'ja' ? '' : ' ');
export const commas = items => items.join(LANG === 'ja' ? '、' : ', ');
export const list = (items, type = 'conjunction') => new Intl.ListFormat(LOCALES[LANG], { type }).format(items.map(String));
// Lower-cases the first letter ("Link CTR" → "link CTR"), but not an acronym's ("CTR tautan").
export const lower = s => (s && !/^[A-Z]{2}/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
// "1,234 landing page views" and "Cost per landing page view", for any metric.
export const count = (k, n) => t('{n} {metric}', { n: num(n), metric: lower(METRICS[k].label) });
export const costPer = k => t('Cost per {unit}', { unit: LANG === 'en' ? lower(METRICS[k].label).replace(/s$/, '') : lower(METRICS[k].label) });

// A definition list from [label, value] pairs. Pairs without a value are left out.
export const kv = pairs => html`<dl class="kv">${pairs.filter(p => p && p[1] != null && p[1] !== '')
  .map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;

// ---------- numbers ----------
const fin = v => v != null && v !== '' && Number.isFinite(+v);
export const num = (v, digits = 0) => (fin(v) ? (+v).toLocaleString(LOCALES[LANG], { maximumFractionDigits: digits }) : '—');
export const pct = (v, digits = 2) => (fin(v) ? `${num(v, digits)}%` : '—'); // Meta sends rates as percentages already
export function money(v, currency) {
  if (!fin(v)) return '—';
  if (!currency) return num(v, 2);
  if (currency === 'IDR') return `Rp${num(v)}`;
  try { return new Intl.NumberFormat(LOCALES[LANG], { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(v); }
  catch { return `${currency} ${num(v, 2)}`; }
}
// A benchmark's value: "1.93%", "3.8–12.3%", "$0.60" or "50 results in 7 days".
export function benchValue(b) {
  if (Array.isArray(b.value)) return `${b.value.map(v => num(v, 2)).join('–')}${b.unit === '%' ? '%' : ` ${t(b.unit)}`}`;
  return b.unit === '%' ? pct(b.value) : /^[A-Z]{3}$/.test(b.unit) ? money(b.value, b.unit) : `${num(b.value)} ${t(b.unit)}`;
}
export const fmt = (kind, v, currency) => (kind === 'money' ? money(v, currency) : kind === 'pct' ? pct(v)
  : kind === 'dec' ? num(v, 2) : kind === 'int' ? num(v) : v ?? '—');

// ---------- dates ----------
const MONTHS = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] };
// "9 Dec 2026" (English, Indonesian) or "2026年12月9日" (Japanese). parts leaves out the year or the month in ranges.
const day = (y, mo, d, parts = 'ymd') => (LANG === 'ja'
  ? `${parts.includes('y') ? `${y}年` : ''}${parts.includes('m') ? `${+mo}月` : ''}${+d}日`
  : [+d, parts.includes('m') && MONTHS[LANG][mo - 1], parts.includes('y') && y].filter(Boolean).join(' '));
const utc = tz => {
  if (tz === 'Z') return 'UTC';
  const [, sign, h, m] = /([+-])(\d\d):?(\d\d)/.exec(tz);
  return `UTC${sign === '-' ? '−' : '+'}${+h}${m === '00' ? '' : `:${m}`}`;
};
// Meta sends times in the ad account's time zone ("2026-12-09T15:40:17+07:00"). The digits are already
// local to that zone, so they are shown as they are, with the offset, instead of in the viewer's zone.
export function when(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::\d\d(?:\.\d+)?)?(Z|[+-]\d\d:?\d\d)?)?$/.exec(iso || '');
  if (!m) return '—';
  const [, y, mo, d, hh, mm, tz] = m;
  return `${day(y, mo, d)}${hh ? `${LANG === 'ja' ? ' ' : ', '}${hh}:${mm}` : ''}${tz ? ` (${utc(tz)})` : ''}`;
}
// "9 Dec": a date without its year, for chart labels.
export function dayMonth(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || '');
  return m ? day(m[1], m[2], m[3], 'md') : '—';
}
// "2026-12-09", "2026-12-10" → "9–10 Dec 2026". Takes dates or full timestamps (their account-local date).
export function dateRange(a, b) {
  const x = /^(\d{4})-(\d\d)-(\d\d)/.exec(a || ''), y = /^(\d{4})-(\d\d)-(\d\d)/.exec(b || '');
  if (!x) return '—';
  if (!y || x[0] === y[0]) return when(x[0]);
  const [to, sep] = LANG === 'ja' ? ['〜', '〜'] : ['–', ' – '];
  if (x[1] !== y[1]) return `${when(x[0])}${sep}${when(y[0])}`;
  if (LANG === 'ja') return `${day(...x.slice(1))}${to}${day(...y.slice(1), x[2] !== y[2] ? 'md' : 'd')}`;
  if (x[2] !== y[2]) return `${day(...x.slice(1), 'md')}${sep}${when(y[0])}`;
  return `${+x[3]}${to}${when(y[0])}`;
}
export function duration(a, b) {
  const mins = Math.round((Date.parse(b) - Date.parse(a)) / 60000);
  if (!(mins > 0)) return null;
  const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
  const out = d ? [t(d > 1 ? '{n} days' : '{n} day', { n: d }), h && t('{n} h', { n: h })]
    : [h && t('{n} h', { n: h }), (m || !h) && t('{n} min', { n: m })];
  return out.filter(Boolean).join(LANG === 'ja' ? '' : ' ');
}
// A moment such as fetchedAt, in the viewer's own time zone.
export function local(iso) {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? new Date(ms).toLocaleString(LANG === 'en' ? 'en-GB' : LOCALES[LANG], { day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }) : '—';
}

// ---------- labels ----------
// API codes ("LANDING_PAGE_VIEWS") read fine in sentence case, so the maps below only hold the ones that don't.
export const sentence = code => {
  const s = String(code ?? '').replace(/[_.]+/g, ' ').trim().toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : '—';
};
export const label = (map, code) => (code == null ? '—' : t(map[code] || sentence(code)));

export const OBJECTIVES = { OUTCOME_AWARENESS: 'Awareness', OUTCOME_TRAFFIC: 'Traffic', OUTCOME_ENGAGEMENT: 'Engagement',
  OUTCOME_LEADS: 'Leads', OUTCOME_APP_PROMOTION: 'App promotion', OUTCOME_SALES: 'Sales' };
export const GOALS = { OFFSITE_CONVERSIONS: 'Conversions on the website', LEAD_GENERATION: 'Leads from an instant form',
  THRUPLAY: 'ThruPlay (video watched for 15 s or to the end)', VALUE: 'Purchase value' };
export const BILLING = { IMPRESSIONS: 'Impressions (charged per 1,000 times shown)', LINK_CLICKS: 'Link clicks (charged per click)' };
export const BIDS = { LOWEST_COST_WITHOUT_CAP: 'Highest volume (no cost limit)', LOWEST_COST_WITH_BID_CAP: 'Bid cap',
  COST_CAP: 'Cost per result goal', LOWEST_COST_WITH_MIN_ROAS: 'ROAS goal' };
export const STATUS = { active: 'Running', ended: 'Ended', paused: 'Paused', campaign_paused: 'Paused', adset_paused: 'Paused',
  with_issues: 'Has issues', pending_review: 'In review', disapproved: 'Rejected', in_process: 'Processing' };
export const statusLabel = s => label(STATUS, s == null ? null : String(s).toLowerCase());
export const RANKINGS = { ABOVE_AVERAGE: 'Above average', AVERAGE: 'Average', BELOW_AVERAGE_35: 'Below average (bottom 35%)',
  BELOW_AVERAGE_20: 'Below average (bottom 20%)', BELOW_AVERAGE_10: 'Below average (bottom 10%)', UNKNOWN: 'Not available' };
export const LEARNING = { LEARNING: 'In learning', SUCCESS: 'Learning complete', FAIL: 'Learning limited' };
export const DETAILED_TYPES = { work_positions: 'Job title', interests: 'Interest', behaviors: 'Behaviour', work_employers: 'Employer',
  industries: 'Industry', life_events: 'Life event', family_statuses: 'Family status', income: 'Income',
  education_schools: 'School', education_majors: 'Field of study' };
export const FORMATS = { asset_feed: 'One image per placement', carousel: 'Carousel', video: 'Video', image: 'Single image' };

export const PLATFORMS = { facebook: 'Facebook', instagram: 'Instagram', messenger: 'Messenger',
  audience_network: 'Audience Network', whatsapp: 'WhatsApp', threads: 'Threads', meta: 'Meta', tiktok: 'TikTok' };
// Position codes from targeting ("story") and from insights breakdowns ("instagram_stories"), without the platform prefix.
const POSITIONS = { feed: 'Feed', stream: 'Feed', story: 'Stories', stories: 'Stories', reels: 'Reels', right_hand_column: 'right column',
  marketplace: 'Marketplace', biz_disco_feed: 'Business Explore', profile_feed: 'profile feed', notification: 'notifications',
  explore: 'Explore', explore_home: 'Explore home', explore_grid_home: 'Explore home', ig_search: 'search results',
  search: 'search results', video_feeds: 'video feeds', instream_video: 'in-stream videos', status: 'Status',
  classic: 'native, banner and interstitial', an_classic: 'native, banner and interstitial', rewarded_video: 'rewarded videos',
  messenger_home: 'inbox', inbox: 'inbox', sponsored_messages: 'sponsored messages', profile_reels: 'profile reels', reels_overlay: 'Reels overlay' };
export const platformName = p => (p == null ? '—' : PLATFORMS[p] || sentence(p)); // brand names stay as they are
export function positionName(platform, position) {
  const code = String(position || '');
  const own = code.startsWith(`${platform}_`) ? code.slice(platform.length + 1) : code;
  return t(POSITIONS[own] || sentence(own).toLowerCase());
}
export const placementName = (platform, position) => (position ? `${platformName(platform)} ${positionName(platform, position)}` : platformName(platform));

const regions = {};
export function countryName(code) {
  try { return (regions[LANG] ||= new Intl.DisplayNames([LANG], { type: 'region' })).of(code) || code; } catch { return code ?? '—'; }
}
const GENDERS = { female: 'Women', male: 'Men', unknown: 'Unknown' };
export const genderName = g => (GENDERS[g] ? t(GENDERS[g]) : sentence(g));
export const ageName = a => String(a ?? '—').replace('-', '–');
export const hourName = h => String(h ?? '—').replace(/^(\d\d:\d\d):\d\d - (\d\d:\d\d):\d\d$/, '$1–$2');

// Normalized metric keys from api/meta.mjs → name, the Meta field behind it, and how to format it.
// lpv, viewContent, leads and contacts come from Meta's actions list (the largest of the overlapping action types).
// label is read in the current language; en keeps the English name.
const metric = (en, field, kind) => ({ get label() { return t(en); }, en, field, kind });
export const METRICS = {
  spend: metric('Amount spent', 'spend', 'money'),
  impressions: metric('Impressions', 'impressions', 'int'),
  reach: metric('Reach', 'reach', 'int'),
  frequency: metric('Frequency', 'frequency', 'dec'),
  cpm: metric('CPM (cost per 1,000 impressions)', 'cpm', 'money'),
  cpp: metric('Cost per 1,000 people reached', 'cpp', 'money'),
  clicks: metric('Clicks (all)', 'clicks', 'int'),
  ctr: metric('CTR (all)', 'ctr', 'pct'),
  cpc: metric('CPC (all)', 'cpc', 'money'),
  uniqueClicks: metric('Unique clicks (all)', 'unique_clicks', 'int'),
  uniqueCtr: metric('Unique CTR (all)', 'unique_ctr', 'pct'),
  linkClicks: metric('Link clicks', 'inline_link_clicks', 'int'),
  linkCtr: metric('Link CTR', 'inline_link_click_ctr', 'pct'),
  uniqueLinkClicks: metric('Unique link clicks', 'unique_inline_link_clicks', 'int'),
  costPerLinkClick: metric('Cost per link click', 'cost_per_inline_link_click', 'money'),
  outboundClicks: metric('Outbound clicks', 'outbound_clicks', 'int'),
  lpv: metric('Landing page views', 'actions: landing_page_view', 'int'),
  viewContent: metric('Content views', 'actions: view_content', 'int'),
  leads: metric('Leads', 'actions: lead', 'int'),
  contacts: metric('Contacts', 'actions: contact', 'int'),
  // Platforms without an API (data/manual/): no API field.
  videoViews: metric('Video views', undefined, 'int'),
  profileViews: metric('Profile views', undefined, 'int'),
  likes: metric('Likes', undefined, 'int'),
  follows: metric('New followers', undefined, 'int'),
};
export const PIXEL_EVENTS = { viewContent: 'ViewContent', leads: 'Lead', contacts: 'Contact' };

// Action types with a plain-English name. Others are shown by their Meta name only, rather than with a guessed meaning.
export const ACTIONS = {
  link_click: 'Link clicks', landing_page_view: 'Landing page views', omni_landing_page_view: 'Landing page views (all channels)',
  view_content: 'Content views', omni_view_content: 'Content views (all channels)',
  'offsite_conversion.fb_pixel_view_content': 'Content views (Meta Pixel)',
  lead: 'Leads', 'offsite_conversion.fb_pixel_lead': 'Leads (Meta Pixel)', 'onsite_conversion.lead_grouped': 'Leads (all instant forms)',
  contact_total: 'Contacts', contact_website: 'Contacts (website)', 'offsite_conversion.fb_pixel_contact': 'Contacts (Meta Pixel)',
  post_engagement: 'Post engagement', page_engagement: 'Page engagement', post_reaction: 'Post reactions', post: 'Post shares',
  comment: 'Post comments', like: 'Page likes', photo_view: 'Photo views', video_view: '3-second video plays',
  'onsite_conversion.post_net_like': 'Post likes (net)', 'onsite_conversion.post_unlike': 'Post unlikes',
  'onsite_conversion.post_save': 'Post saves', post_interaction_gross: 'Post interactions (gross)', post_interaction_net: 'Post interactions (net)',
};

// ---------- creative images ----------
const ratioOf = s => { const [w, h] = String(s).split(':').map(Number); return w / (h || 1); };
// Image URLs from Meta expire, so a copy saved in the repo (matched by aspect ratio) comes first,
// then Meta's URL, then the permalink. The page tries them in order when one fails to load.
export function imageSources(img, fallbacks = []) {
  const r = img.width && img.height ? img.width / img.height : null;
  const copy = r && (fallbacks || []).find(f => Math.abs(ratioOf(f.ratio) / r - 1) < 0.03);
  return [...new Set([copy && `/${copy.src.replace(/^\//, '')}`, href(img.url), href(img.permalink)].filter(Boolean))];
}
