// Section 4, Raw data: every number the API returned, as tables with CSV downloads, plus the untouched API response.
import { html, kv, fmt, num, money, local, when, dateRange, sentence, label, statusLabel, RANKINGS, METRICS, ACTIONS,
  countryName, platformName, positionName, genderName, ageName, hourName, t } from './format.js';

// Hand-entered reports (data/manual/) only have the numbers the platform's screens showed.
const keysIn = list => Object.keys(METRICS).filter(k => list.some(x => x[k] != null));

const RESULTS = ['spend', 'impressions', 'reach', 'clicks', 'linkClicks', 'lpv', 'viewContent', 'leads', 'contacts'];
const DAY = ['spend', 'impressions', 'reach', 'frequency', 'clicks', 'linkClicks', 'lpv', 'viewContent', 'leads', 'contacts'];
const WHY = { token_expired: 'the access token expired', rate_limited: "Meta's rate limit was hit", not_configured: "the API isn't set up here",
  upstream_timeout: 'Meta took too long', timeout: 'Meta took too long', upstream_failed: 'Meta returned an error' };

// Each table has columns (name, Meta field, how to show a value) and rows of raw values. The CSV uses the raw values.
export function rawTables(r) {
  const cur = r.currency, tt = r.totals || {}, b = r.breakdowns || {}, manual = r.source === 'manual';
  const metrics = keys => keys.map(k => ({ label: METRICS[k].label, field: METRICS[k].field, num: true, show: v => fmt(METRICS[k].kind, v, cur) }));
  const breakdown = (id, title, note, list, dims, keys = RESULTS) => {
    const ks = manual ? keysIn(list || []) : keys;
    return { id, title: t(title), note: note && t(note), missing: list == null, columns: [...dims.map(d => ({ ...d, label: t(d.label) })), ...metrics(ks)],
      rows: (list || []).map(row => [...dims.map(d => row.dims?.[d.field] ?? null), ...ks.map(k => row[k] ?? null)]) };
  };
  const bySpend = list => list && [...list].sort((x, y) => (y.spend || 0) - (x.spend || 0));
  return [
    { id: 'totals', title: t('Totals'), note: manual ? t('Every number the {platform} screens showed for the whole campaign.', { platform: platformName(r.platform) })
        : t('Every total Meta returned for the whole campaign.'), missing: !r.totals,
      columns: [{ label: t('Metric'), wrap: true }, ...(manual ? [] : [{ label: t('Meta field'), code: true }]),
        { label: t('Value'), num: true, show: (v, row) => fmt(row.at(-1), v, cur) }],
      rows: Object.entries(METRICS).filter(([k]) => tt[k] != null).map(([k, m]) => [m.label, ...(manual ? [] : [m.field]), tt[k], m.kind]) },
    { id: 'actions', title: t('Actions'), missing: !r.totals,
      note: t('Everything Meta counted after people saw the ad. Several names can describe the same event, so these rows overlap.'),
      columns: [{ label: t('Action'), wrap: true, show: (v, row) => v || html`<span class="mut">${sentence(row[1])}</span>` }, { label: t('Meta field'), code: true },
        { label: t('Count'), num: true, show: v => num(v) }, { label: t('Cost per action'), num: true, show: v => money(v, cur) }],
      rows: Object.entries(tt.actions || {}).sort((x, y) => y[1] - x[1]).map(([type, n]) => [ACTIONS[type] ? t(ACTIONS[type]) : null, type, n, tt.costPerAction?.[type] ?? null]) },
    breakdown('country', 'By country', null, bySpend(b.country), [{ label: 'Country', field: 'country', show: countryName }]),
    breakdown('placement', 'By placement', null, bySpend(b.placement), [{ label: 'Platform', field: 'publisher_platform', show: platformName },
      { label: 'Position', field: 'platform_position', show: (v, row) => positionName(row[0], v) }]),
    breakdown('ageGender', 'By age and gender', null, b.ageGender, [{ label: 'Age', field: 'age', show: ageName },
      { label: 'Gender', field: 'gender', show: genderName }]),
    breakdown('hourOfDay', 'By hour of day', "Hours in the ad account's time zone. Meta doesn't report reach or results by hour.", b.hourOfDay,
      [{ label: 'Hour', field: 'hourly_stats_aggregated_by_advertiser_time_zone', show: hourName }], ['spend', 'impressions', 'clicks', 'linkClicks']),
    { id: 'daily', title: t('By day'), note: t("Days in the ad account's time zone."), missing: r.daily == null,
      columns: [{ label: t('Date'), field: 'date_start', show: when }, ...metrics(DAY)],
      rows: (r.daily || []).map(d => [d.date, ...DAY.map(k => d[k] ?? null)]) },
    { id: 'ads', title: t('Ads'), missing: false,
      note: t("Meta's rankings compare an ad with other ads that competed for the same people. Meta only shows them when it has enough data."),
      columns: [{ label: t('Ad'), wrap: true }, { label: t('Status'), field: 'effective_status', show: statusLabel },
        ...[['Quality ranking', 'quality_ranking'], ['Engagement ranking', 'engagement_rate_ranking'], ['Conversion ranking', 'conversion_rate_ranking']]
          .map(([l, field]) => ({ label: t(l), field, show: v => label(RANKINGS, v) })),
        ...metrics(['spend', 'impressions', 'linkClicks', 'lpv'])],
      rows: (r.ads || []).map(a => [a.name, a.effectiveStatus, a.rankings?.quality ?? null, a.rankings?.engagement ?? null,
        a.rankings?.conversion ?? null, ...['spend', 'impressions', 'linkClicks', 'lpv'].map(k => a.results?.[k] ?? null)]) },
  ].filter(x => !manual || (!x.missing && x.rows.length)); // "Meta didn't return this" makes no sense for a hand-entered report
}

export function toCsv(tb) {
  const cell = v => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = tb.columns.map(c => (c.field ? `${c.label} (${c.field})` : c.label));
  return `﻿${[head, ...tb.rows.map(row => tb.columns.map((_, i) => row[i]))].map(row => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

function table(tb) {
  const body = tb.missing ? html`<p class="mut">${t("Meta didn't return this part this time.")}</p>`
    : !tb.rows.length ? html`<p class="mut">${t('No data yet.')}</p>`
    : html`<div class="tbl" tabindex="0" role="region" aria-label="${tb.title}"><table>
      <thead><tr>${tb.columns.map(c => html`<th scope="col" class="${c.num ? 'n' : ''}">${c.label}${c.field ? html`<small>${c.field}</small>` : ''}</th>`)}</tr></thead>
      <tbody>${tb.rows.map(row => html`<tr>${tb.columns.map((c, i) => html`<td class="${c.num ? 'n' : c.wrap ? 'w' : ''}">${
        c.code ? html`<code>${row[i]}</code>` : c.show ? c.show(row[i], row) : row[i] ?? '—'}</td>`)}</tr>`)}</tbody></table></div>`;
  return html`<section class="card">
    <div class="rt-h"><h4 id="t-${tb.id}">${tb.title}</h4>${tb.rows.length ? html`<button type="button" class="btn sm" data-download="${tb.id}">CSV</button>` : ''}</div>
    ${tb.note ? html`<p class="mut">${tb.note}</p>` : ''}${body}</section>`;
}

export function renderRaw({ report: r, apiError }) {
  return html`<div class="card"><h4>${t('About this data')}</h4>${kv([
    [t('Source'), r.source === 'live' ? t('Live, from the Meta Marketing API')
      : r.source === 'manual' ? t('Entered by hand from the {platform} screens, which have no API', { platform: platformName(r.platform) })
      : html`${t('Saved snapshot')}${apiError ? html` <span class="mut">(${t('live data unavailable: {why}', { why: WHY[apiError] ? t(WHY[apiError]) : apiError })})</span>` : ''}`],
    [t('Fetched'), r.fetchedAt ? local(r.fetchedAt) : null],
    [t('API version'), r.apiVersion ? html`<code>${r.apiVersion}</code>` : null],
    [t('Results counted with'), r.attribution?.setting ? html`${t(r.attribution.label)} <code>${r.attribution.setting}</code>` : null],
    [t('Currency'), r.currency],
    [t('Data period'), r.period?.start ? dateRange(r.period.start, r.period.end) : null],
    [t('Missing parts'), r.warnings?.length ? r.warnings.join(', ') : t('None')],
  ])}<p><button type="button" class="btn sm" data-download="json">${t('Download everything (JSON)')}</button></p></div>
  ${r.source === 'manual' ? '' : html`<p class="mut">${t("Landing page views, content views, leads and contacts come from Meta's actions list. When Meta reports one event under several names, the report takes the largest number, never the sum, so nothing is counted twice.")}</p>`}
  ${rawTables(r).map(table)}
  ${r.raw ? html`<details class="card rawjson"><summary>${t('The API response before any processing (JSON)')}</summary>
    <pre>${JSON.stringify(r.raw, null, 2)}</pre></details>` : ''}`;
}
