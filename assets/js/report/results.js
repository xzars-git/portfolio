// Section 2, Results: the headline numbers, how the result was made step by step, what the data says,
// and where and who saw the ad. Every chart's numbers are also in the Raw data tab.
import { html, num, pct, money, benchValue, link, placementName, countryName, genderName, ageName, when, dayMonth,
  t, th, costPer, count } from './format.js';
import { analysis, actionName, rate, range, cap, UNITS } from './rules.js';
import { theoryChip } from './theory.js';

const STATUS = { above: ['▲', 'Above benchmark'], within: ['✓', 'Within typical range'], unclear: ['?', 'Too early to tell'],
  below: ['▼', 'Below benchmark'], none: ['–', 'No benchmark'] };
export const statusChip = s => html`<span class="chip st st-${s}" data-plain><span aria-hidden="true">${STATUS[s][0]}</span> ${t(STATUS[s][1])}</span>`;
const LEVELS = { works: ['✓', 'Works'], fix: ['✕', 'Fix'], note: ['i', 'Note'] };
export const insightCard = i => html`<article class="card ins ${i.level}" id="ins-${i.id}">
  <p class="tag"><span aria-hidden="true">${LEVELS[i.level][0]}</span> ${t(LEVELS[i.level][1])}</p>
  <h4>${i.title}</h4><p>${i.what}</p>
  ${i.theory.length ? html`<p class="chips">${i.theory.map(theoryChip)}</p>` : ''}</article>`;
export const source = b => html`${link(b.url, b.source)}${b.region ? ` (${t(b.region)})` : ''}${
  b.verified === false ? t(', not yet checked against the original report') : ''}`;
const per = (a, b) => (b > 0 ? a / b : null);

export function renderResults(ctx) {
  const a = analysis(ctx), r = ctx.report;
  if (!r.totals) return html`<div class="card note"><p>${t("No results yet. Meta hasn't reported any delivery for this campaign.")}</p></div>`;
  return html`<div class="kpis">${a.kpis.map(kpi)}</div>
    <p class="ks">${t('"Likely" is the range the true rate probably falls in (95% confidence). The fewer people, the wider it is.')}</p>
    <h3 class="h">${t('What the data says')}</h3>
    <div class="insights">${a.insights.filter(i => i.section === 'results').map(insightCard)}</div>
    ${a.levers.length ? chain(r, ctx.entry || {}, a) : ''}
    ${whereWho(r)}${daily(r, a.goal)}
    <p><a href="#raw">${t('See every number in the raw data')}</a></p>`;
}

function kpi(k) {
  const l = k.lever, b = l?.bench;
  return html`<article class="card kpi${k.main ? ' main' : ''}">
    <h3>${k.label}</h3><p class="big">${k.value}</p>
    ${k.meter != null ? html`<p class="meter" aria-hidden="true"><i style="width:${k.meter.toFixed(1)}%"></i></p>` : ''}
    ${k.sub ? html`<p class="ks">${k.sub}</p>` : ''}
    ${l ? html`<p class="ks">${t('Likely {range}', { range: range(l.ci) })}${b ? ` · ${t('benchmark {value}', { value: benchValue(b) })}` : ''}</p>
      <p>${statusChip(l.status)}</p>${b ? html`<p class="ks ksrc">${th('Source: {source}', { source: source(b) })}</p>` : ''}` : ''}</article>`;
}

// The 10-second version, above the tabs: the result, what worked, what to fix and the next test. Each line links to its detail.
export function renderSummary(ctx) {
  const a = analysis(ctx), r = ctx.report, tt = r.totals;
  if (!tt) return '';
  const first = level => a.insights.find(i => i.level === level && i.section === 'results');
  const works = first('works'), fix = first('fix');
  const rows = [
    [t('Result'), html`<b>${count(a.goal, tt[a.goal])}</b>${tt[a.goal] > 0
      ? html` <span class="mut">· ${t('{cost} each', { cost: money(tt.spend / tt[a.goal], r.currency) })}</span>` : ''}`, '#results'],
    works && [t('Works'), works.title, `#ins-${works.id}`],
    fix && [t('Fix'), fix.title, `#ins-${fix.id}`],
    a.plan && [t('Test next'), cap(a.plan.variable), '#next-test'],
  ].filter(Boolean);
  return html`<section class="card sum" aria-labelledby="sum-h"><h2 id="sum-h">${t('In short')}</h2>
    <dl>${rows.map(([k, v, href]) => html`<dt>${k}</dt><dd><a href="${href}">${v}</a></dd>`)}</dl></section>`;
}

// Amount spent → impressions → link clicks → landing page views, then what visitors did.
function chain(r, e, a) {
  const tt = r.totals, L = Object.fromEntries(a.levers.map(l => [l.key, l]));
  const goal = k => (a.goal === k ? html` <span class="chip">${t('Optimised for')}</span>` : '');
  const node = (k, v, name) => html`<li class="node"><b>${v}</b> ${t(name)}${goal(k)}</li>`;
  const op = text => html`<li class="op">${text}</li>`;
  const acts = a.levers.filter(l => l.key !== 'linkCtr' && l.key !== 'lpvRate');
  return html`<h3 class="h">${t('How the result was made')}</h3><div class="card"><ol class="chain">${[
    node('spend', money(tt.spend, r.currency), 'spent'),
    tt.cpm > 0 && op(t('at {cpm} per 1,000 impressions (CPM)', { cpm: money(tt.cpm, r.currency) })),
    node('impressions', num(tt.impressions), 'impressions'),
    L.linkCtr && op(t('× {rate} clicked the link (link CTR)', { rate: rate(L.linkCtr.rate) })),
    L.linkCtr && node('linkClicks', num(tt.linkClicks), 'link clicks'),
    L.lpvRate && op(t('× {rate} loaded the page (landing page view rate)', { rate: rate(L.lpvRate.rate) })),
    L.lpvRate && node('lpv', num(tt.lpv), 'landing page views'),
  ]}</ol>${acts.length ? html`<p class="then">${t('Then, of the {n} {unit}:', { n: num(acts[0].n), unit: t(UNITS[acts[0].from]) })}</p>
    <ul class="branches">${acts.map(l => html`<li><b>${num(l.x)}</b> ${actionName(l.to, e)} <span class="mut">(${rate(l.rate)})</span>${goal(l.to)}</li>`)}</ul>` : ''}
  </div>`;
}

// ---------- where and who: one bar chart per breakdown, by impressions ----------
const FIELDS = ['impressions', 'linkClicks', 'lpv', 'spend'];
function group(rows, name) {
  const m = new Map();
  for (const x of rows || []) {
    const k = name(x.dims || {}), g = m.get(k) || { name: k, impressions: 0, linkClicks: 0, lpv: 0, spend: 0 };
    for (const f of FIELDS) g[f] += x[f] || 0;
    m.set(k, g);
  }
  return [...m.values()];
}
const byImpressions = rows => rows.sort((x, y) => y.impressions - x.impressions);

function whereWho(r) {
  const b = r.breakdowns || {};
  const charts = [
    ['Country', byImpressions(group(b.country, d => countryName(d.country)))],
    ['Placement', byImpressions(group(b.placement, d => placementName(d.publisher_platform, d.platform_position)))],
    ['Age', group(b.ageGender, d => ageName(d.age)).sort((x, y) => (parseInt(x.name) || 999) - (parseInt(y.name) || 999))],
    ['Gender', byImpressions(group(b.ageGender, d => genderName(d.gender)))],
  ].filter(([, rows]) => rows.some(x => x.impressions > 0)); // the bars measure impressions
  if (!charts.length) return '';
  return html`<h3 class="h">${t('Where and who')}</h3><p class="ks">${t('Impressions in each group. Hover or focus a bar for clicks, visits and spend.')}</p>
    <div class="grid2">${charts.map(([title, rows]) => bars(t(title), rows, r.currency))}</div>`;
}

function bars(title, rows, cur) {
  // More than 8 groups: the smallest fold into "Other", so no bar is too thin to read.
  const shown = rows.length > 8 ? [...rows.slice(0, 7), group(rows.slice(7).map(x => ({ ...x, dims: {} })), () => t('Other ({n})', { n: rows.length - 7 }))[0]] : rows;
  const total = rows.reduce((n, x) => n + x.impressions, 0), max = Math.max(...shown.map(x => x.impressions), 1);
  return html`<figure class="card chart"><figcaption><h3>${title}</h3></figcaption><ul class="bars" data-plain>${shown.map(x => {
    const share = pct(per(x.impressions, total) * 100, 1);
    const tip = t('{name}: {impressions} impressions ({share}), {clicks} link clicks, {lpv} landing page views, {spend} spent',
      { name: x.name, impressions: num(x.impressions), share, clicks: num(x.linkClicks), lpv: num(x.lpv), spend: money(x.spend, cur) });
    return html`<li tabindex="0" data-tip="${tip}"><span class="sr">${tip}</span><span class="bn" aria-hidden="true">${x.name}</span>
      <span class="bt" aria-hidden="true"><i style="--w:${(x.impressions / max).toFixed(3)}"></i><span class="bv">${num(x.impressions)} <small>${share}</small></span></span></li>`;
  })}</ul></figure>`;
}

// ---------- day by day: small multiples, one measure each, never two scales on one chart ----------
function daily(r, goal) {
  const days = (r.daily || []).filter(d => d.date);
  if (!days.length) return '';
  const charts = [
    [t('Impressions'), d => d.impressions, v => num(v)],
    [t('Link CTR'), d => (d.impressions > 0 ? (d.linkClicks || 0) / d.impressions * 100 : null), rate],
    [costPer(goal), d => per(d.spend, d[goal]), v => money(v, r.currency)],
  ];
  return html`<h3 class="h">${t('Day by day')}</h3><div class="multiples">${charts.map(c => columns(...c, days))}</div>`;
}

function columns(title, get, f, days) {
  const vals = days.map(get), max = Math.max(0, ...vals.filter(v => v != null));
  // With many days, label only the peak and the last day. The rest are in the tooltip and the raw data.
  const many = days.length > 7, peak = vals.indexOf(max), last = days.length - 1;
  return html`<figure class="card chart"><figcaption><h3>${title}</h3></figcaption><ol class="cols" data-plain>${days.map((d, i) => {
    const v = vals[i], tip = `${when(d.date)}: ${v == null ? t('no data') : f(v)}`;
    const h = v != null && max > 0 ? Math.max(2, Math.round(v / max * 110)) : 0;
    return html`<li tabindex="0" data-tip="${tip}"${i > last / 2 ? html` class="r"` : ''}><span class="sr">${tip}</span>
      <span class="cv" aria-hidden="true">${v != null && (!many || i === peak || i === last) ? f(v) : ''}</span>
      <i style="height:${h}px"></i><span class="cd" aria-hidden="true">${!many || i === 0 || i === last ? dayMonth(d.date) : ''}</span></li>`;
  })}</ol></figure>`;
}
