// The campaign index: one card per allowlisted campaign, with its headline number.
import { html, num, money, dateRange, statusLabel, platformName, t, th } from './format.js';

const HEADLINE = { OUTCOME_TRAFFIC: ['lpv', 'landing page views'], OUTCOME_LEADS: ['leads', 'leads'],
  OUTCOME_AWARENESS: ['reach', 'people reached'], OUTCOME_ENGAGEMENT: ['clicks', 'clicks'], VIDEO_VIEWS: ['videoViews', 'video views'] };

// The list API's item shape, built from a saved report when the API is unavailable.
export const summaryOf = r => ({ key: r.key, name: r.campaign?.name, objective: r.campaign?.objective, status: r.status,
  start: r.campaign?.start, end: r.campaign?.end, currency: r.currency, totals: r.totals });

export function renderIndex(campaigns, items = []) {
  const by = Object.fromEntries(items.filter(Boolean).map(i => [i.key, i]));
  return html`<div class="cards">${campaigns.map(e => card(e, by[e.key]))}</div>`;
}

function card(e, d) {
  const [k, what] = HEADLINE[d?.objective] || ['linkClicks', 'link clicks'];
  return html`<a class="card camp" href="?c=${e.key}">
    <p class="chips"><span class="chip">${platformName(e.platform)}</span>${d?.status ? html`<span class="chip">${statusLabel(d.status)}</span>` : ''}</p>
    <h2>${e.title ? t(e.title) : d?.name || e.key}</h2>
    ${d?.totals ? html`<p class="big">${th('{n} {metric}', { n: html`<b>${num(d.totals[k])}</b>`, metric: t(what) })}</p>
      <p class="mut">${t('{amount} spent', { amount: money(d.totals.spend, d.currency) })}${d.start ? ` · ${dateRange(d.start, d.end || d.start)}` : ''}</p>`
      : html`<p class="mut">${t(d?.error ? 'Live numbers are unavailable right now.' : 'No results yet.')}</p>`}
    <span class="go">${t('Open the report →')}</span></a>`;
}
