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
// A definition list from [label, value] pairs. Pairs without a value are left out.
export const kv = pairs => html`<dl class="kv">${pairs.filter(p => p && p[1] != null && p[1] !== '')
  .map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;

// ---------- numbers ----------
const fin = v => v != null && v !== '' && Number.isFinite(+v);
export const num = (v, digits = 0) => (fin(v) ? (+v).toLocaleString('en-US', { maximumFractionDigits: digits }) : '—');
export const pct = (v, digits = 2) => (fin(v) ? `${num(v, digits)}%` : '—'); // Meta sends rates as percentages already
export function money(v, currency) {
  if (!fin(v)) return '—';
  if (!currency) return num(v, 2);
  if (currency === 'IDR') return `Rp${num(v)}`;
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(v); }
  catch { return `${currency} ${num(v, 2)}`; }
}
// A benchmark's value: "1.93%", "3–6%", "$0.60" or "50 optimisation events in 7 days".
export function benchValue(b) {
  if (Array.isArray(b.value)) return `${b.value.join('–')}${b.unit === '%' ? '%' : ` ${b.unit}`}`;
  return b.unit === '%' ? `${b.value}%` : /^[A-Z]{3}$/.test(b.unit) ? money(b.value, b.unit) : `${b.value} ${b.unit}`;
}
export const fmt = (kind, v, currency) => (kind === 'money' ? money(v, currency) : kind === 'pct' ? pct(v)
  : kind === 'dec' ? num(v, 2) : kind === 'int' ? num(v) : v ?? '—');

// ---------- dates ----------
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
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
  return `${+d} ${MON[mo - 1]} ${y}${hh ? `, ${hh}:${mm}` : ''}${tz ? ` (${utc(tz)})` : ''}`;
}
// "2026-12-09", "2026-12-10" → "9–10 Dec 2026". Takes dates or full timestamps (their account-local date).
export function dateRange(a, b) {
  const x = /^(\d{4})-(\d\d)-(\d\d)/.exec(a || ''), y = /^(\d{4})-(\d\d)-(\d\d)/.exec(b || '');
  if (!x) return '—';
  if (!y || x[0] === y[0]) return when(x[0]);
  if (x[1] !== y[1]) return `${when(x[0])} – ${when(y[0])}`;
  if (x[2] !== y[2]) return `${+x[3]} ${MON[x[2] - 1]} – ${when(y[0])}`;
  return `${+x[3]}–${when(y[0])}`;
}
export function duration(a, b) {
  const mins = Math.round((Date.parse(b) - Date.parse(a)) / 60000);
  if (!(mins > 0)) return null;
  const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
  if (d) return `${d} day${d > 1 ? 's' : ''}${h ? ` ${h} h` : ''}`;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}
// A moment such as fetchedAt, in the viewer's own time zone.
export function local(iso) {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }) : '—';
}

// ---------- labels ----------
// API codes ("LANDING_PAGE_VIEWS") read fine in sentence case, so the maps below only hold the ones that don't.
export const sentence = code => {
  const s = String(code ?? '').replace(/[_.]+/g, ' ').trim().toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : '—';
};
export const label = (map, code) => (code == null ? '—' : map[code] || sentence(code));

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
export const platformName = p => label(PLATFORMS, p);
export function positionName(platform, position) {
  const code = String(position || '');
  const own = code.startsWith(`${platform}_`) ? code.slice(platform.length + 1) : code;
  return POSITIONS[own] || sentence(own).toLowerCase();
}
export const placementName = (platform, position) => (position ? `${platformName(platform)} ${positionName(platform, position)}` : platformName(platform));

let regions;
export function countryName(code) {
  try { return (regions ||= new Intl.DisplayNames(['en'], { type: 'region' })).of(code) || code; } catch { return code ?? '—'; }
}
export const genderName = g => ({ female: 'Women', male: 'Men', unknown: 'Unknown' })[g] || sentence(g);
export const ageName = a => String(a ?? '—').replace('-', '–');
export const hourName = h => String(h ?? '—').replace(/^(\d\d:\d\d):\d\d - (\d\d:\d\d):\d\d$/, '$1–$2');

// Normalized metric keys from api/meta.mjs → name, the Meta field behind it, and how to format it.
// lpv, viewContent, leads and contacts come from Meta's actions list (the largest of the overlapping action types).
export const METRICS = {
  spend: { label: 'Amount spent', field: 'spend', kind: 'money' },
  impressions: { label: 'Impressions', field: 'impressions', kind: 'int' },
  reach: { label: 'Reach', field: 'reach', kind: 'int' },
  frequency: { label: 'Frequency', field: 'frequency', kind: 'dec' },
  cpm: { label: 'CPM (cost per 1,000 impressions)', field: 'cpm', kind: 'money' },
  cpp: { label: 'Cost per 1,000 people reached', field: 'cpp', kind: 'money' },
  clicks: { label: 'Clicks (all)', field: 'clicks', kind: 'int' },
  ctr: { label: 'CTR (all)', field: 'ctr', kind: 'pct' },
  cpc: { label: 'CPC (all)', field: 'cpc', kind: 'money' },
  uniqueClicks: { label: 'Unique clicks (all)', field: 'unique_clicks', kind: 'int' },
  uniqueCtr: { label: 'Unique CTR (all)', field: 'unique_ctr', kind: 'pct' },
  linkClicks: { label: 'Link clicks', field: 'inline_link_clicks', kind: 'int' },
  linkCtr: { label: 'Link CTR', field: 'inline_link_click_ctr', kind: 'pct' },
  uniqueLinkClicks: { label: 'Unique link clicks', field: 'unique_inline_link_clicks', kind: 'int' },
  costPerLinkClick: { label: 'Cost per link click', field: 'cost_per_inline_link_click', kind: 'money' },
  outboundClicks: { label: 'Outbound clicks', field: 'outbound_clicks', kind: 'int' },
  lpv: { label: 'Landing page views', field: 'actions: landing_page_view', kind: 'int' },
  viewContent: { label: 'Content views', field: 'actions: view_content', kind: 'int' },
  leads: { label: 'Leads', field: 'actions: lead', kind: 'int' },
  contacts: { label: 'Contacts', field: 'actions: contact', kind: 'int' },
  // Platforms without an API (data/manual/): no API field.
  videoViews: { label: 'Video views', kind: 'int' },
  profileViews: { label: 'Profile views', kind: 'int' },
  likes: { label: 'Likes', kind: 'int' },
  follows: { label: 'New followers', kind: 'int' },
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
