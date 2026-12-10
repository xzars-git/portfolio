// Section 1, Setup: the goal, the settings Meta ran with, the audience, the placements, the ad itself and the decisions behind it.
import { html, href, kv, money, num, fmt, when, duration, sentence, label, statusLabel, OBJECTIVES, GOALS, BILLING, BIDS, LEARNING,
  DETAILED_TYPES, FORMATS, METRICS, PIXEL_EVENTS, platformName, positionName, placementName, countryName, genderName, imageSources } from './format.js';

// See-Think-Do-Care stage → the matching AIDA step.
const FUNNEL = { see: ['See', 'Attention'], think: ['Think', 'Interest'], do: ['Do', 'Action'], care: ['Care', null] };
const OPS = { '>=': '≥', '<=': '≤', '>': '>', '<': '<', '=': '=' };
const RATIOS = [['1:1', 1], ['4:5', 0.8], ['9:16', 0.5625], ['1.91:1', 1.91], ['16:9', 16 / 9]];
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const age = n => (n >= 65 ? '65+' : n);
const link = (u, text) => (href(u) ? html`<a href="${href(u)}" target="_blank" rel="noopener">${text}</a>` : text);
const budgetText = (b, cur) => `${money(b.amount, cur)} ${b.type === 'daily' ? 'per day' : 'in total'}`;
const schedule = (start, end) => html`${when(start)} → ${end ? when(end) : 'no end date'}`;

export function renderSetup({ report: r, entry: e = {}, benchmarks = {} }) {
  return html`${plan(e, r, benchmarks)}${campaign(r, e)}${(r.adsets || []).map(a => adset(a, r))}${ads(r, e)}${tracking(r, e)}${decisions(e)}`;
}

function plan(e, r, bm) {
  const stages = String(e.funnelStage || '').split('-').map(s => FUNNEL[s]).filter(Boolean);
  const aida = stages.map(s => s[1]).filter(Boolean);
  const criteria = e.successCriteria || [];
  if (!e.goal && !e.hypothesis && !criteria.length) return '';
  return html`<div class="grid2">
    <article class="card">
      ${e.goal ? html`<h3>Goal</h3><p>${e.goal}</p>` : ''}
      ${e.hypothesis ? html`<h3>Hypothesis</h3><p>${e.hypothesis}</p>` : ''}
      ${stages.length ? html`<p class="chips"><span class="chip">Funnel stage: ${stages.map(s => s[0]).join(' → ')}</span>${
        aida.length ? html`<span class="chip">AIDA: ${aida.join(' → ')}</span>` : ''}</p>` : ''}
    </article>
    ${criteria.length ? html`<article class="card"><h3>Success criteria</h3>
      <ul class="list">${criteria.map(c => criterion(c, r, bm))}</ul></article>` : ''}
  </div>`;
}

function criterion(c, r, bm) {
  const m = METRICS[c.metric] || { label: sentence(c.metric), kind: 'int' };
  const b = c.benchmark ? c.benchmark.split('.').reduce((o, k) => o?.[k], bm) : null;
  const target = b ? benchValue(b) : fmt(m.kind, c.value, r.currency);
  return html`<li><b>${m.label} ${OPS[c.op] || c.op} ${target}</b>
    <span class="chip ${c.setBeforeLaunch ? 'ok' : 'warn'}">${c.setBeforeLaunch ? 'Set before launch' : 'Set after launch'}</span>
    ${b ? html`<small>Benchmark: ${b.label}${b.region ? ` (${b.region})` : ''}. Source: ${link(b.url, b.source)}${
      b.verified === false ? ', not yet checked against the original report' : ''}.</small>` : ''}
    ${c.note ? html`<small>${c.note}</small>` : ''}</li>`;
}
function benchValue(b) {
  if (Array.isArray(b.value)) return `${b.value.join('–')}${b.unit === '%' ? '%' : ` ${b.unit}`}`;
  return b.unit === '%' ? `${b.value}%` : /^[A-Z]{3}$/.test(b.unit) ? money(b.value, b.unit) : `${b.value} ${b.unit}`;
}

function campaign(r, e) {
  const c = r.campaign || {};
  const dur = c.start && c.end ? duration(c.start, c.end) : null;
  return html`<h3 class="h">Campaign settings</h3><div class="card">${kv([
    ['Objective', label(OBJECTIVES, c.objective)],
    ['Status', statusLabel(r.status)],
    ['Schedule', c.start ? html`${schedule(c.start, c.end)}${dur ? html` <span class="mut">(${dur})</span>` : ''}` : null],
    ['Campaign budget', c.budget ? budgetText(c.budget, r.currency) : 'Set on each ad set'],
    ['My spending cap', e.budgetCap ? money(e.budgetCap, r.currency) : null],
    ['Results counted with', r.attribution?.setting
      ? html`${r.attribution.label || r.attribution.setting} <code>${r.attribution.setting}</code>` : null],
    ['Special ad category', c.specialAdCategories?.length ? c.specialAdCategories.map(sentence).join(', ') : 'None'],
  ])}</div>`;
}

function adset(a, r) {
  const t = a.targeting || {};
  const c = r.campaign || {};
  const own = a.schedule?.start && (a.schedule.start !== c.start || a.schedule.end !== c.end);
  const learning = a.learningStage && `${label(LEARNING, a.learningStage.status)}${
    a.learningStage.conversions != null ? ` (${num(a.learningStage.conversions)} results so far)` : ''}`;
  return html`<h3 class="h">Ad set: ${a.name}</h3>
  <div class="grid2">
    <div class="card"><h4>Delivery</h4>${kv([
      ['Optimised for', label(GOALS, a.optimizationGoal)],
      ['Charged for', label(BILLING, a.billingEvent)],
      ['Bid strategy', a.bidStrategy ? label(BIDS, a.bidStrategy) : null],
      ['Budget', a.budget ? budgetText(a.budget, r.currency) : null],
      ['Schedule', own ? schedule(a.schedule.start, a.schedule.end) : null],
      ['Attribution setting', a.attribution],
      ['Learning phase', learning || 'Not reported by Meta'],
      ['Results happen on', a.destinationType ? sentence(a.destinationType) : null],
    ])}</div>
    <div class="card"><h4>Audience</h4>${audience(a)}</div>
  </div>
  ${t.advantageAudience ? advantage(t) : ''}
  <div class="card"><h4>Placements</h4>${placements(t.placements)}</div>`;
}

// Meta's own plain-language summary of the targeting, or the same facts from the targeting spec when it's missing.
function audience(a) {
  return kv(a.summary?.length
    ? a.summary.filter(l => !/^placements/i.test(l.label))
      .map(l => [l.label.replace(/:\s*$/, ''), l.items.join(l.items.some(i => /[,:]/.test(i)) ? '; ' : ', ')])
    : targetingLines(a.targeting || {}));
}
function targetingLines(t) {
  const list = (v, f = x => x) => (v?.length ? v.map(f).join(', ') : null);
  return [
    ['Location', list([...(t.countries || []).map(countryName), ...(t.regions || []), ...(t.cities || [])])],
    ['Excluded locations', list(t.excludedCountries, countryName)],
    ['Age', t.ageMin ? `${t.ageMin}–${age(t.ageMax ?? 65)}` : null],
    ['Gender', list(t.genders, genderName) || 'All'],
    ...(t.detailed || []).map((g, i) => [i ? 'And also match' : 'People who match', groupText(g)]),
    ['Excluding people who match', t.excluded?.length ? groupText(t.excluded) : null],
    ['Custom audiences', list(t.customAudiences)],
    ['Excluded custom audiences', list(t.excludedCustomAudiences)],
    ['Advantage+ audience', t.advantageAudience ? 'On' : 'Off'],
  ];
}
function groupText(items) {
  const by = {};
  for (const i of items) (by[i.type] ||= []).push(i.name);
  return Object.entries(by).map(([type, names]) => `${label(DETAILED_TYPES, type)}: ${names.join(', ')}`).join('; ');
}

function advantage(t) {
  const soft = [t.ageSuggestion && `the age range (${t.ageSuggestion.min}–${age(t.ageSuggestion.max)})`,
    t.detailed?.length && 'the detailed targeting'].filter(Boolean);
  return html`<div class="card note"><h4>Advantage+ audience was on</h4>
    <p>Meta treated ${soft.length ? soft.join(' and ') : 'the audience settings'} as suggestions, not limits.
    Only the location and the minimum age${t.ageMin ? ` (${t.ageMin})` : ''} were fixed, so the ad could reach anyone there who was old enough.
    <a href="#raw">See who actually saw it in the raw data</a>.</p></div>`;
}

function placements(p) {
  if (!p || p.automatic) return html`<p>Advantage+ placements: Meta chose where to show the ad.</p>`;
  const platforms = p.platforms || [];
  return html`<div class="plats">${platforms.map(pl => html`<div><b>${platformName(pl)}</b><p class="chips">${
    (p.positions?.[pl]?.length ? p.positions[pl] : [null]).map(pos =>
      html`<span class="chip">${pos ? cap(positionName(pl, pos)) : 'All positions'}</span>`)}</p></div>`)}</div>
    <p class="mut">Devices: ${p.devices?.length ? p.devices.map(d => sentence(d).toLowerCase()).join(' and ') : 'all'}.${
      platforms.includes('audience_network') ? '' : ' Audience Network: off.'}</p>`;
}

function ads(r, e) {
  const list = (r.ads || []).filter(a => a.creative);
  if (!list.length) return savedCopies(e);
  return html`<h3 class="h">The ad${list.length > 1 ? 's' : ''}</h3>
    <p class="mut">Approximate previews: each image is shown with the placements Meta used it for. The real apps look slightly different.</p>
    ${list.map(a => adCard(a, r, e))}`;
}
function savedCopies(e) {
  const imgs = e.creativeFallback || [];
  return imgs.length ? html`<h3 class="h">The ad</h3><p class="mut">Meta didn't return the ad details this time. These are saved copies of the images.</p>
    <div class="mocks">${imgs.map(f => html`<figure class="mock"><img src="/${f.src.replace(/^\//, '')}" alt="Ad image, ${f.ratio}" loading="lazy">
      <figcaption><b>${f.ratio}</b> · ${f.label}</figcaption></figure>`)}</div>` : '';
}

function adCard(ad, r, e) {
  const c = ad.creative, v = c.variants || {};
  const more = (list, name) => (list?.length > 1 ? [name, html`<ul>${list.map(x => html`<li>${x}</li>`)}</ul>`] : null);
  return html`<article class="card">
    <h4>${ad.name}</h4>
    <p class="chips"><span class="chip">${statusLabel(ad.effectiveStatus)}</span><span class="chip">${label(FORMATS, c.format)}</span></p>
    <div class="mocks">${(c.images || []).map(img => mock(img, c, e))}</div>
    ${kv([
      ['Primary text', c.body],
      ['Headline', c.title],
      ['Description', c.description],
      ['Button', c.cta ? sentence(c.cta) : null],
      ['Link', c.link ? link(c.link, c.link.replace(/^https?:\/\//, '')) : null],
      ['URL tags', c.urlTags ? html`<span class="chips">${c.urlTags.split('&').filter(Boolean).map(t => html`<code>${t}</code>`)}</span>` : null],
      more(v.bodies, 'Primary text variations'),
      more(v.titles, 'Headline variations'),
    ])}
  </article>`;
}

function mock(img, c, e) {
  const srcs = imageSources(img, e.creativeFallback);
  const ratio = img.width && img.height ? img.width / img.height : 1;
  const kind = ratio < 0.8 ? 'story' : ratio > 1.4 ? 'wide' : 'feed';
  const name = RATIOS.find(([, x]) => Math.abs(x / ratio - 1) < 0.03)?.[0];
  const where = img.default ? 'All other placements'
    : img.placements?.length ? img.placements.map(p => placementName(...p.split(' '))).join(', ') : 'All placements';
  const who = e.advertiser || 'Advertiser';
  const domain = c.link ? c.link.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : '';
  const pic = srcs.length
    ? html`<img src="${srcs[0]}" data-fallback="${srcs.slice(1).join(' ')}" alt="Ad image used in: ${where}"${
      img.width ? html` width="${img.width}" height="${img.height}"` : ''} loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : html`<div class="noimg">Image not available</div>`;
  const cta = c.cta ? html`<span class="cta">${sentence(c.cta)}</span>` : '';
  const head = html`<div class="mh"><span class="av" aria-hidden="true">${who[0]}</span><span><b>${who}</b><small>Sponsored</small></span></div>`;
  const title = img.card?.title ?? c.title;
  const screen = kind === 'story' ? html`${pic}${head}${cta ? html`<div class="sc">${cta}</div>` : ''}`
    : kind === 'wide' ? html`${pic}<div class="mf"><span><b>${title}</b><small>${domain}</small></span></div>`
    : html`${head}${c.body ? html`<p class="mt">${c.body}</p>` : ''}${pic}<div class="mf"><span><small>${domain}</small><b>${title}</b></span>${cta}</div>`;
  return html`<figure class="mock ${kind}"><div class="phone">${screen}</div>
    <figcaption><b>${name || 'Image'}</b>${img.width ? ` · ${img.width}×${img.height}` : ''}<br>Used in: ${where}</figcaption></figure>`;
}

function tracking(r, e) {
  const lpv = (r.adsets || []).some(a => a.optimizationGoal === 'LANDING_PAGE_VIEWS');
  const pairs = [
    lpv ? [METRICS.lpv.label, 'Clicked the ad, then the page finished loading. Counted by the Meta Pixel.'] : null,
    ...Object.entries(e.pixelEvents || {}).map(([k, what]) =>
      [METRICS[k]?.label || sentence(k), html`${what}. Meta Pixel event <code>${PIXEL_EVENTS[k] || k}</code>.`]),
  ];
  return pairs.some(Boolean) ? html`<h3 class="h">What counts as a result</h3><div class="card">${kv(pairs)}</div>` : '';
}

function decisions(e) {
  const d = e.decisions || [], n = e.notes || [];
  if (!d.length && !n.length) return '';
  return html`<h3 class="h">Decisions and why</h3>
    ${d.length ? html`<ol class="dec">${d.map(x => html`<li class="card"><b>${x.decision}</b><p>${x.why}</p>${
      x.evidence ? html`<small>${x.evidence}</small>` : ''}</li>`)}</ol>` : ''}
    ${n.length ? html`<div class="card note"><h4>Notes</h4>${n.map(t => html`<p>${t}</p>`)}</div>` : ''}`;
}
