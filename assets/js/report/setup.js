// Section 1, Setup: the goal, the settings Meta ran with, the audience, the placements, the ad itself and the decisions behind it.
// The campaign's own texts (goal, decisions, notes) come from data/campaigns.json in English and go through t() like the rest.
import { html, link, kv, money, num, fmt, benchValue, when, duration, sentence, label, statusLabel, OBJECTIVES, GOALS, BILLING, BIDS, LEARNING,
  DETAILED_TYPES, FORMATS, METRICS, PIXEL_EVENTS, platformName, positionName, placementName, countryName, genderName, imageSources,
  t, th, lang, stop, list, commas, lower } from './format.js';

// See-Think-Do-Care stage → the matching AIDA step.
const FUNNEL = { see: ['See', 'Attention'], think: ['Think', 'Interest'], do: ['Do', 'Action'], care: ['Care', null] };
const OPS = { '>=': '≥', '<=': '≤', '>': '>', '<': '<', '=': '=' };
const RATIOS = [['1:1', 1], ['4:5', 0.8], ['9:16', 0.5625], ['1.91:1', 1.91], ['16:9', 16 / 9]];
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const age = n => (n >= 65 ? '65+' : n);
const budgetText = (b, cur) => t(b.type === 'daily' ? '{amount} per day' : '{amount} in total', { amount: money(b.amount, cur) });
const schedule = (start, end) => html`${when(start)} → ${end ? when(end) : t('no end date')}`;
const tx = s => (s ? t(s) : s);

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
      ${e.goal ? html`<h3>${t('Goal')}</h3><p>${t(e.goal)}</p>` : ''}
      ${e.hypothesis ? html`<h3>${t('Hypothesis')}</h3><p>${t(e.hypothesis)}</p>` : ''}
      ${stages.length ? html`<p class="chips"><span class="chip">${t('Funnel stage: {stages}', { stages: stages.map(s => t(s[0])).join(' → ') })}</span>${
        aida.length ? html`<span class="chip">${t('AIDA: {steps}', { steps: aida.map(s => t(s)).join(' → ') })}</span>` : ''}</p>` : ''}
    </article>
    ${criteria.length ? html`<article class="card"><h3>${t('Success criteria')}</h3>
      <ul class="list">${criteria.map(c => criterion(c, r, bm))}</ul></article>` : ''}
  </div>`;
}

function criterion(c, r, bm) {
  const m = METRICS[c.metric] || { label: sentence(c.metric), kind: 'int' };
  const b = c.benchmark ? c.benchmark.split('.').reduce((o, k) => o?.[k], bm) : null;
  const target = b ? benchValue(b) : fmt(m.kind, c.value, r.currency);
  return html`<li><b>${m.label} ${OPS[c.op] || c.op} ${target}</b>
    <span class="chip ${c.setBeforeLaunch ? 'ok' : 'warn'}">${t(c.setBeforeLaunch ? 'Set before launch' : 'Set after launch')}</span>
    ${b ? html`<small>${th('Benchmark: {label}. Source: {source}.', { label: `${t(b.label)}${b.region ? ` (${t(b.region)})` : ''}`,
      source: html`${link(b.url, b.source)}${b.verified === false ? t(', not yet checked against the original report') : ''}` })}</small>` : ''}
    ${c.note ? html`<small>${t(c.note)}</small>` : ''}</li>`;
}

function campaign(r, e) {
  const c = r.campaign || {};
  const dur = c.start && c.end ? duration(c.start, c.end) : null;
  return html`<h3 class="h">${t('Campaign settings')}</h3><div class="card">${kv([
    [t('Objective'), label(OBJECTIVES, c.objective)],
    [t('Status'), statusLabel(r.status)],
    [t('Schedule'), c.start ? html`${schedule(c.start, c.end)}${dur ? html` <span class="mut">(${dur})</span>` : ''}` : null],
    [t('Campaign budget'), c.budget ? budgetText(c.budget, r.currency) : r.adsets?.length ? t('Set on each ad set') : null],
    [t('My spending cap'), e.budgetCap ? money(e.budgetCap, r.currency) : null],
    [t('Results counted with'), r.attribution?.setting
      ? html`${t(r.attribution.label || r.attribution.setting)} <code>${r.attribution.setting}</code>` : null],
    [t('Special ad category'), c.specialAdCategories ? c.specialAdCategories.map(sentence).join(', ') || t('None') : null],
  ])}</div>`;
}

function adset(a, r) {
  const tg = a.targeting || {};
  const c = r.campaign || {};
  const own = a.schedule?.start && (a.schedule.start !== c.start || a.schedule.end !== c.end);
  const learning = a.learningStage && `${label(LEARNING, a.learningStage.status)}${
    a.learningStage.conversions != null ? ` ${t('({n} results so far)', { n: num(a.learningStage.conversions) })}` : ''}`;
  return html`<h3 class="h">${t('Ad set: {name}', { name: a.name })}</h3>
  <div class="grid2">
    <div class="card"><h4>${t('Delivery')}</h4>${kv([
      [t('Optimised for'), label(GOALS, a.optimizationGoal)],
      [t('Charged for'), label(BILLING, a.billingEvent)],
      [t('Bid strategy'), a.bidStrategy ? label(BIDS, a.bidStrategy) : null],
      [t('Budget'), a.budget ? budgetText(a.budget, r.currency) : null],
      [t('Schedule'), own ? schedule(a.schedule.start, a.schedule.end) : null],
      [t('Attribution setting'), tx(a.attribution)],
      [t('Learning phase'), learning || t('Not reported by Meta')],
      [t('Results happen on'), a.destinationType ? t(sentence(a.destinationType)) : null],
    ])}</div>
    <div class="card"><h4>${t('Audience')}</h4>${audience(a)}</div>
  </div>
  ${tg.advantageAudience ? advantage(tg) : ''}
  <div class="card"><h4>${t('Placements')}</h4>${placements(tg.placements)}</div>`;
}

// Meta's own plain-language summary of the targeting, or the same facts from the targeting spec when it's missing.
// Meta writes the summary in English only, so the other languages build it from the spec.
function audience(a) {
  return kv(a.summary?.length && lang() === 'en'
    ? a.summary.filter(l => !/^placements/i.test(l.label))
      .map(l => [l.label.replace(/:\s*$/, ''), l.items.join(l.items.some(i => /[,:]/.test(i)) ? '; ' : ', ')])
    : targetingLines(a.targeting || {}));
}
function targetingLines(tg) {
  const items = (v, f = x => x) => (v?.length ? commas(v.map(f)) : null);
  return [
    [t('Location'), items([...(tg.countries || []).map(countryName), ...(tg.regions || []), ...(tg.cities || [])])],
    [t('Excluded locations'), items(tg.excludedCountries, countryName)],
    [t('Age'), tg.ageMin ? `${tg.ageMin}–${age(tg.ageMax ?? 65)}` : null],
    [t('Gender'), items(tg.genders, genderName) || t('All')],
    ...(tg.detailed || []).map((g, i) => [t(i ? 'And also match' : 'People who match'), groupText(g)]),
    [t('Excluding people who match'), tg.excluded?.length ? groupText(tg.excluded) : null],
    [t('Custom audiences'), items(tg.customAudiences)],
    [t('Excluded custom audiences'), items(tg.excludedCustomAudiences)],
    [t('Advantage+ audience'), t(tg.advantageAudience ? 'On' : 'Off')],
  ];
}
function groupText(items) {
  const by = {};
  for (const i of items) (by[i.type] ||= []).push(i.name);
  return Object.entries(by).map(([type, names]) => `${label(DETAILED_TYPES, type)}: ${names.join(', ')}`).join('; ');
}

function advantage(tg) {
  const soft = [tg.ageSuggestion && t('the age range ({range})', { range: `${tg.ageSuggestion.min}–${age(tg.ageSuggestion.max)}` }),
    tg.detailed?.length && t('the detailed targeting')].filter(Boolean);
  return html`<div class="card note"><h4>${t('Advantage+ audience was on')}</h4>
    <p>${t('Meta treated {settings} as suggestions, not limits.', { settings: soft.length ? list(soft) : t('the audience settings') })}
    ${tg.ageMin ? t('Only the location and the minimum age ({age}) were fixed, so the ad could reach anyone there who was old enough.', { age: tg.ageMin })
      : t('Only the location and the minimum age were fixed, so the ad could reach anyone there who was old enough.')}
    <a href="#results">${t('See who actually saw it in the results')}</a>${stop()}</p></div>`;
}

function placements(p) {
  if (!p || p.automatic) return html`<p>${t('Advantage+ placements: Meta chose where to show the ad.')}</p>`;
  const platforms = p.platforms || [];
  return html`<div class="plats">${platforms.map(pl => html`<div><b>${platformName(pl)}</b><p class="chips">${
    (p.positions?.[pl]?.length ? p.positions[pl] : [null]).map(pos =>
      html`<span class="chip">${pos ? cap(positionName(pl, pos)) : t('All positions')}</span>`)}</p></div>`)}</div>
    <p class="mut">${t('Devices: {devices}.', { devices: p.devices?.length ? list(p.devices.map(d => lower(t(sentence(d))))) : t('all') })}${
      platforms.includes('audience_network') ? '' : ` ${t('Audience Network: off.')}`}</p>`;
}

function ads(r, e) {
  const items = (r.ads || []).filter(a => a.creative);
  if (!items.length) return savedCopies(e);
  return html`<h3 class="h">${t(items.length > 1 ? 'The ads' : 'The ad')}</h3>
    <p class="mut">${t('Approximate previews: each image is shown with the placements Meta used it for. The real apps look slightly different.')}</p>
    ${items.map(a => adCard(a, r, e))}`;
}
function savedCopies(e) {
  const imgs = e.creativeFallback || [];
  return imgs.length ? html`<h3 class="h">${t('The ad')}</h3><p class="mut">${t("Meta didn't return the ad details this time. These are saved copies of the images.")}</p>
    <div class="mocks" data-plain>${imgs.map(f => html`<figure class="mock"><img src="/${f.src.replace(/^\//, '')}" alt="${t('Ad image, {ratio}', { ratio: f.ratio })}" loading="lazy">
      <figcaption><b>${f.ratio}</b> · ${t(f.label)}</figcaption></figure>`)}</div>` : '';
}

function adCard(ad, r, e) {
  const c = ad.creative, v = c.variants || {};
  const more = (items, name) => (items?.length > 1 ? [t(name), html`<ul>${items.map(x => html`<li>${x}</li>`)}</ul>`] : null);
  return html`<article class="card">
    <h4>${ad.name}</h4>
    <p class="chips"><span class="chip">${statusLabel(ad.effectiveStatus)}</span><span class="chip">${label(FORMATS, c.format)}</span></p>
    <div class="mocks" data-plain>${(c.images || []).map(img => mock(img, c, e))}</div>
    ${kv([
      [t('Primary text'), c.body],
      [t('Headline'), c.title],
      [t('Description'), c.description],
      [t('Button'), c.cta ? t(sentence(c.cta)) : null],
      [t('Link'), c.link ? link(c.link, c.link.replace(/^https?:\/\//, '')) : null],
      [t('URL tags'), c.urlTags ? html`<span class="chips">${c.urlTags.split('&').filter(Boolean).map(x => html`<code>${x}</code>`)}</span>` : null],
      more(v.bodies, 'Primary text variations'),
      more(v.titles, 'Headline variations'),
    ])}
  </article>`;
}

// The ad copy itself stays as it ran; only the labels around it are translated.
function mock(img, c, e) {
  const srcs = imageSources(img, e.creativeFallback);
  const ratio = img.width && img.height ? img.width / img.height : 1;
  const kind = ratio < 0.8 ? 'story' : ratio > 1.4 ? 'wide' : 'feed';
  const name = RATIOS.find(([, x]) => Math.abs(x / ratio - 1) < 0.03)?.[0];
  const where = img.default ? t('All other placements')
    : img.placements?.length ? img.placements.map(p => placementName(...p.split(' '))).join(', ') : t('All placements');
  const who = e.advertiser || t('Advertiser');
  const domain = c.link ? c.link.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : '';
  const pic = srcs.length
    ? html`<img src="${srcs[0]}" data-fallback="${srcs.slice(1).join(' ')}" alt="${t('Ad image used in: {where}', { where })}"${
      img.width ? html` width="${img.width}" height="${img.height}"` : ''} loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : html`<div class="noimg">${t('Image not available')}</div>`;
  const cta = c.cta ? html`<span class="cta">${sentence(c.cta)}</span>` : '';
  const head = html`<div class="mh"><span class="av" aria-hidden="true">${who[0]}</span><span><b>${who}</b><small>Sponsored</small></span></div>`;
  const title = img.card?.title ?? c.title;
  const screen = kind === 'story' ? html`${pic}${head}${cta ? html`<div class="sc">${cta}</div>` : ''}`
    : kind === 'wide' ? html`${pic}<div class="mf"><span><b>${title}</b><small>${domain}</small></span></div>`
    : html`${head}${c.body ? html`<p class="mt">${c.body}</p>` : ''}${pic}<div class="mf"><span><small>${domain}</small><b>${title}</b></span>${cta}</div>`;
  return html`<figure class="mock ${kind}"><div class="phone">${screen}</div>
    <figcaption><b>${name || t('Image')}</b>${img.width ? ` · ${img.width}×${img.height}` : ''}<br>${t('Used in: {where}', { where })}</figcaption></figure>`;
}

function tracking(r, e) {
  const lpv = (r.adsets || []).some(a => a.optimizationGoal === 'LANDING_PAGE_VIEWS');
  const pairs = [
    lpv ? [METRICS.lpv.label, t('Clicked the ad, then the page finished loading. Counted by the Meta Pixel.')] : null,
    ...Object.entries(e.pixelEvents || {}).map(([k, what]) =>
      [METRICS[k]?.label || sentence(k), th('{what}. Meta Pixel event {event}.', { what: t(what), event: html`<code>${PIXEL_EVENTS[k] || k}</code>` })]),
  ];
  return pairs.some(Boolean) ? html`<h3 class="h">${t('What counts as a result')}</h3><div class="card">${kv(pairs)}</div>` : '';
}

function decisions(e) {
  const d = e.decisions || [], n = e.notes || [];
  if (!d.length && !n.length) return '';
  return html`<h3 class="h">${t('Decisions and why')}</h3>
    ${d.length ? html`<ol class="dec">${d.map(x => html`<li class="card"><b>${t(x.decision)}</b><p>${t(x.why)}</p>${
      x.evidence ? html`<small>${t(x.evidence)}</small>` : ''}</li>`)}</ol>` : ''}
    ${n.length ? html`<div class="card note"><h4>${t('Notes')}</h4>${n.map(x => html`<p>${t(x)}</p>`)}</div>` : ''}`;
}
