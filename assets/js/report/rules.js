// The rule engine: turns a report into headline cards, funnel rates, insights and the next test to run.
// Pure functions with no DOM, so the page and scripts/report.test.mjs run the same code.
// Every sentence goes through t() whole, with its numbers as {placeholders}, so each language can order the words its own way.
import { num, pct, money, benchValue, METRICS, placementName, platformName, countryName, genderName, ageName, when,
  t, sp, list, commas, lower, count, costPer } from './format.js';

export const UNITS = { impressions: 'impressions', linkClicks: 'link clicks', lpv: 'visitors' };
const unit = k => t(UNITS[k]);

const Z = 1.96, Z_POWER = 0.8416; // 95% confidence, 80% power

// Wilson score interval: where the true rate of x successes in n tries probably lies (95%), in percent.
export function wilson(x, n) {
  if (!(n > 0)) return null;
  const p = Math.min(Math.max(x, 0), n) / n, z2 = Z * Z, d = 1 + z2 / n;
  const mid = p + z2 / (2 * n), half = Z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n));
  return { low: Math.max(0, (mid - half) / d) * 100, high: Math.min(1, (mid + half) / d) * 100 };
}

// People needed in each version to tell rate p1 from rate p2 (0–1). Same formula as Evan Miller's calculator.
export const sampleSize = (p1, p2) =>
  Math.ceil((Z * Math.sqrt(2 * p1 * (1 - p1)) + Z_POWER * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2 / (p2 - p1) ** 2);

const per = (a, b) => (b > 0 ? a / b : null);
const sum = (rows, k) => rows.reduce((n, x) => n + (x[k] || 0), 0);
export const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const ends = b => (Array.isArray(b.value) ? b.value : [b.value, b.value]);
const biggest = (rows, k) => [...rows].sort((a, b) => (b[k] || 0) - (a[k] || 0))[0];
export const rate = v => pct(v, v < 10 ? 2 : 1);
export const range = ci => `${num(ci.low, 1)}–${pct(ci.high, 1)}`;
const source = b => (b.region ? t('{source}, {region} data', { source: b.source, region: t(b.region) }) : b.source);

// The count each optimisation goal is judged on.
const GOAL_RESULT = { LANDING_PAGE_VIEWS: 'lpv', LINK_CLICKS: 'linkClicks', OFFSITE_CONVERSIONS: 'leads', LEAD_GENERATION: 'leads',
  QUALITY_LEAD: 'leads', IMPRESSIONS: 'impressions', REACH: 'reach' };
const OBJECTIVE_RESULT = { OUTCOME_TRAFFIC: 'lpv', OUTCOME_LEADS: 'leads', OUTCOME_AWARENESS: 'reach', VIDEO_VIEWS: 'videoViews' };
export const resultKey = r => GOAL_RESULT[r.adsets?.[0]?.optimizationGoal] || OBJECTIVE_RESULT[r.campaign?.objective] || 'linkClicks';

// above/below: even the far end of the likely range beats/misses the benchmark. within: the likely range
// starts inside the typical range. unclear: it crosses the benchmark. none: nothing to compare with.
function status(ci, b) {
  if (!ci || b?.unit !== '%') return 'none';
  const [lo, hi] = ends(b);
  return ci.low > hi ? 'above' : ci.high < lo ? 'below' : ci.low >= lo ? 'within' : 'unclear';
}

const ACTION_RATES = { viewContent: 'Content view rate', leads: 'Lead rate', contacts: 'Contact rate' };

// The funnel as rates: link CTR, landing page view rate, then each tracked action per visitor
// (per click when leads come from instant forms and never reach a landing page).
export function levers(r, e = {}, bm = {}) {
  const t0 = r.totals || {};
  const base = t0.lpv > 0 || !t0.leads ? 'lpv' : 'linkClicks';
  return [
    ['linkCtr', 'Link CTR', 'linkClicks', 'impressions', bm[r.campaign?.objective]?.ctr],
    ...(base === 'lpv' ? [['lpvRate', 'Landing page view rate', 'lpv', 'linkClicks', bm.ALL?.lpvRate]] : []),
    ...Object.keys(ACTION_RATES).filter(k => e.pixelEvents?.[k] || t0[k] > 0)
      .map(k => [`${k}Rate`, ACTION_RATES[k], k, base, k === 'leads' ? bm.ALL?.landingPageConversion : null]),
  ].filter(([, , to, from]) => t0[from] > 0 && t0[to] != null).map(([key, label, to, from, bench]) => {
    const x = t0[to] || 0, n = t0[from], ci = wilson(x, n);
    return { key, label: t(label), to, from, x, n, rate: Math.min(x, n) / n * 100, ci, bench: bench || null, status: status(ci, bench) };
  });
}

// What a tracked action means, from the campaign's own wording: "downloaded the CV or portfolio PDF", else "leads".
export const actionName = (k, e = {}) => lower(e.pixelEvents?.[k] ? t(e.pixelEvents[k]) : METRICS[k].label);

export function leverText(l, e = {}) {
  const v = { x: num(l.x), n: num(l.n), unit: unit(l.from), action: actionName(l.to, e) };
  if (l.key === 'linkCtr') return t('{x} link clicks from {n} impressions', v);
  if (l.key === 'lpvRate') return t('{x} of {n} link clicks loaded the page', v);
  return e.pixelEvents?.[l.to] ? t('{x} of {n} {unit} {action}', v) : t('{x} {action} from {n} {unit}', v);
}

// ---------- headline cards ----------
const KPIS = { OUTCOME_TRAFFIC: ['result', 'spend', 'linkCtr', 'lpvRate', 'leadsRate', 'contactsRate'],
  OUTCOME_LEADS: ['result', 'spend', 'leadsRate', 'linkCtr', 'lpvRate', 'contactsRate'],
  VIDEO_VIEWS: ['result', 'spend', 'profileViews', 'likes', 'follows'] };

function kpis(r, e, L, goal) {
  const tt = r.totals, cur = r.currency;
  const cards = {
    result: { label: METRICS[goal].label, value: num(tt[goal]), main: true,
      sub: sp(tt[goal] && t('{cost} each.', { cost: money(per(tt.spend, tt[goal]), cur) }),
        t('The result {platform} optimised for.', { platform: platformName(r.platform || e.platform || 'meta') })) },
    spend: { label: METRICS.spend.label, value: money(tt.spend, cur), meter: e.budgetCap ? Math.min(100, tt.spend / e.budgetCap * 100) : null,
      sub: e.budgetCap ? t('{share} of the {cap} cap', { share: pct(tt.spend / e.budgetCap * 100, 0), cap: money(e.budgetCap, cur) }) : null },
    reach: tt.reach != null && { label: t('People reached'), value: num(tt.reach),
      sub: tt.frequency ? t('Each saw it {n} times on average', { n: num(tt.frequency, 1) }) : null },
  };
  return (KPIS[r.campaign?.objective] || ['result', 'spend', 'linkCtr', 'reach']).map(k => {
    if (cards[k]) return cards[k];
    const l = L.find(x => x.key === k);
    if (l) return { label: l.label, value: rate(l.rate), lever: l, sub: leverText(l, e) };
    return tt[k] != null && METRICS[k] && { label: METRICS[k].label, value: num(tt[k]) };
  }).filter(Boolean);
}

// ---------- rules ----------
// Each rule reads the report and returns one insight or null. theory lists the ids of the cards in theory.js.
const insight = (id, level, title, what, next, why = [], theory = [], section = 'results') =>
  ({ id, level, section, title: t(title), what, next: next && t(next), why, theory });

function smallSample({ t: tt, L }) {
  if (!(tt.linkClicks < 100)) return null;
  const spread = l => l.ci.high / Math.max(l.ci.low, 0.1);
  const widest = L.filter(l => l.x > 0).sort((a, b) => spread(b) - spread(a))[0];
  const v = { clicks: num(tt.linkClicks), lpv: num(tt.lpv) };
  return insight('small-sample', 'note', 'Small sample: read the rates as signals, not proof',
    sp(tt.lpv ? t('{clicks} link clicks and {lpv} landing page views.', v) : t('{clicks} link clicks.', v),
      widest ? t('With numbers this small, one or two people move a rate a lot: the true {rate} is probably between {low} and {high}.',
        { rate: lower(widest.label), low: pct(widest.ci.low, 1), high: pct(widest.ci.high, 1) })
        : t('With numbers this small, one or two people move a rate a lot.')),
    'Judge the ad on more data before making big changes. "The next test" above shows how much a fair test needs.', ['linkClicks'], ['T8']);
}

function clickRate({ L }) {
  const l = L.find(x => x.key === 'linkCtr'), b = l?.bench;
  if (!b || l.status === 'none') return null;
  const [lo] = ends(b);
  const v = { rate: rate(l.rate), range: range(l.ci), times: num(l.rate / lo, 1), share: pct(l.rate / lo * 100, 0), bench: benchValue(b), source: source(b) };
  const [level, title, next] = {
    above: ['works', 'The ad stops the scroll', 'Keep this ad as the control, and test one change at a time against it.'],
    within: ['note', 'Clicks are in line with the benchmark', 'Try a stronger hook to lift the click-through rate.'],
    unclear: ['note', 'Too early to compare clicks with the benchmark', 'Wait for more impressions before changing the ad.'],
    below: ['fix', 'Too few people click', 'Test a stronger first line or image, and keep everything else the same.'],
  }[l.status];
  return insight('ctr', level, title, l.rate >= lo
    ? t('Link CTR was {rate} (likely {range}), about {times}× the {bench} benchmark ({source}).', v)
    : t('Link CTR was {rate} (likely {range}), {share} of the {bench} benchmark ({source}).', v), next, ['linkCtr', 'linkClicks', 'impressions'], ['T1']);
}

function visitRate({ L }) {
  const l = L.find(x => x.key === 'lpvRate'), b = l?.bench;
  if (!b || l.status === 'none') return null;
  const good = ['works', 'Clicks turn into real visits', 'Page speed is not the problem. Work on what visitors do after they arrive.'];
  const [level, title, next] = {
    above: good, within: good,
    unclear: ['note', 'Too early to judge how many clicks become visits', 'Wait for more clicks before working on page speed.'],
    below: ['fix', 'People click, then leave before the page loads', 'Check the page speed on a phone, and check that the Meta Pixel fires on the page.'],
  }[l.status];
  return insight('visit-rate', level, title, t('{rate} of link clicks loaded the page ({x} of {n}, likely {range}). The typical range is {bench} ({source}).',
    { rate: rate(l.rate), x: num(l.x), n: num(l.n), range: range(l.ci), bench: benchValue(b), source: b.source }), next, ['lpv', 'linkClicks'], ['T3']);
}

function contactGap({ t: tt, e }) {
  const ev = e.pixelEvents || {};
  if (!ev.contacts || !(tt.lpv > 0) || tt.contacts > 0) return null;
  const others = ['viewContent', 'leads'].filter(k => ev[k]);
  const did = [...others, 'contacts'].map(k => t('{n} {action}', { n: num(k === 'contacts' ? 0 : tt[k] || 0), action: actionName(k, e) }));
  return insight('contact-gap', 'fix', others.some(k => tt[k] > 0) ? "Visitors look around but don't get in touch" : 'No visitor got in touch',
    t('{n} landing page views: {did}.', { n: num(tt.lpv), did: commas(did) }),
    "Repeat the ad's promise at the top of the page, with one clear contact button next to it.", ['lpv', 'leads', 'contacts'], ['T7']);
}

// The countries the campaign was meant for: the plan in campaigns.json, plus the ad sets' location targeting.
export const targetsOf = (r, e = {}) => [...new Set([...(e.targetMarkets || []), ...(r.adsets || []).flatMap(a => a.targeting?.countries || [])])];
const names = codes => list(codes.map(countryName));

function countries({ r, e, goal }) {
  const rows = r.breakdowns?.country, targets = targetsOf(r, e);
  if (!rows?.length || !targets.length) return null;
  // Without impressions (TikTok Promote only shows views), measure delivery in the campaign's own result.
  const k = rows.some(x => x.impressions > 0) ? 'impressions' : goal, total = sum(rows, k);
  const delivered = rows.filter(x => x[k] > 0).map(x => x.dims.country);
  if (total > 0 && !delivered.some(c => targets.includes(c))) return insight('countries', 'fix', 'The ad ran outside the target market',
    t('All {n} were in {where}. The target was {targets}.', { n: count(k, total), where: names(delivered), targets: names(targets) }),
    'Results outside the target market are not results, however cheap. Check where the ad is delivered before comparing costs.', [k]);
  if (targets.length < 2) return null;
  const top = biggest(rows, 'impressions'), share = per(top.impressions, sum(rows, 'impressions')) * 100;
  if (!(share >= 80)) return null;
  const name = countryName(top.dims.country);
  const rest = targets.filter(c => c !== top.dims.country)
    .map(c => t('{country} got {n}', { country: countryName(c), n: num(rows.find(x => x.dims.country === c)?.impressions || 0) }));
  return { ...insight('countries', 'fix', 'Almost all delivery went to {country}', t('{country} got {share} of impressions; {rest}.',
    { country: name, share: pct(share, 1), rest: commas(rest) }),
  'Meta puts the budget where results are cheapest. If each country matters, give each one its own ad set and budget.', ['impressions']),
  title: t('Almost all delivery went to {country}', { country: name }) };
}

function placements({ r, t: tt }) {
  const rows = r.breakdowns?.placement;
  if (!(rows?.length > 1)) return null;
  const top = biggest(rows, 'impressions'), share = per(top.impressions, sum(rows, 'impressions')) * 100;
  if (!(share >= 60)) return null;
  const { publisher_platform: p, platform_position: pos } = top.dims;
  const v = { name: placementName(p, pos), share: pct(share, 0), lpv: num(top.lpv), total: num(tt.lpv) };
  return { ...insight('placements', 'note', '{name} did most of the work',
    tt.lpv ? t('{name} got {share} of impressions and {lpv} of the {total} landing page views.', v) : t('{name} got {share} of impressions.', v),
    null, ['impressions', 'lpv']),
  title: t('{name} did most of the work', v),
  next: /reels|stor/.test(pos || '') ? t('Design the next ad for {name} first: vertical 9:16, with the text away from the edges.', v)
    : t('Design the next ad for {name} first.', v) };
}

function learning({ r, bm }) {
  const sets = r.adsets || [], need = bm.ALL?.learningPhase?.value || 50;
  const calm = 'Avoid big edits: a new audience, a new ad or frequent budget changes can restart learning.';
  const stage = sets.map(a => a.learningStage).find(s => s?.status), said = stage?.status;
  if (said === 'FAIL') return { ...insight('learning', 'fix', 'Learning limited',
    t('Meta reported "learning limited": the ad set can\'t reach about {n} results in 7 days.', { n: need }), null, [], ['T4']),
  next: t('Raise the budget or combine ad sets, so one ad set can reach about {n} results a week.', { n: need }) };
  if (said === 'LEARNING') return insight('learning', 'note', 'Still in the learning phase', stage.conversions != null
    ? t('Meta reported that the ad set is still learning ({n} results so far), so delivery and costs are not stable yet.', { n: num(stage.conversions) })
    : t('Meta reported that the ad set is still learning, so delivery and costs are not stable yet.'), calm, [], ['T4']);
  if (said === 'SUCCESS') return insight('learning', 'works', 'Out of the learning phase', t('Meta reported that the ad set finished learning, so delivery is stable.'),
    'Keep the setup stable, so it stays out of learning.', [], ['T4']);
  const k = GOAL_RESULT[sets[0]?.optimizationGoal];
  if (sets.length !== 1 || !k || k === 'impressions' || k === 'reach') return null;
  const days = (r.daily || []).slice(0, 7);
  const events = days.length ? sum(days, k) : r.totals?.[k] || 0;
  const v = { events: count(k, events), need,
    span: days.length ? t(days.length > 1 ? '{n} days' : '{n} day', { n: days.length }) : t('the whole campaign') };
  return events >= need
    ? insight('learning', 'note', 'Probably out of the learning phase',
      t("{events} in {span}. Meta needs about {need} results in 7 days to finish learning. Meta didn't report the stage, so this is an estimate.", v), calm, [k], ['T4'])
    : { ...insight('learning', 'note', 'These results come from the learning phase',
      t('{events} in {span}. Meta needs about {need} results in 7 days to finish learning, so delivery was still settling.', v), null, [k], ['T4']),
    next: t('Judge a campaign after learning, or plan a budget that can reach about {n} results a week.', { n: need }) };
}

// Meta labels an ad "Creative fatigue" when its cost per result is at least twice that of past ads. Here the same 2× line
// compares the ad's later days with its earlier days.
function fatigue({ r, t: tt, goal, cur }) {
  const days = (r.daily || []).filter(d => d.impressions > 0);
  if (days.length >= 3) {
    const half = Math.floor(days.length / 2), cost = ds => per(sum(ds, 'spend'), sum(ds, goal));
    const early = cost(days.slice(0, half)), late = cost(days.slice(-half));
    if (early && late >= 2 * early) return insight('fatigue', 'fix', 'Signs of creative fatigue',
      t('{cost} rose from {early} in the first days to {late} in the last days. Meta uses the same 2× line for its "creative fatigue" label, compared with your past ads.',
        { cost: costPer(goal), early: money(early, cur), late: money(late, cur) }),
      'Refresh the ad with a new image or hook, or show it to new people.', ['spend', goal, 'frequency'], ['T5']);
  }
  if (tt.frequency > 0 && tt.frequency < 1.5) return insight('fatigue', 'note', 'No sign of ad fatigue',
    t('Frequency was {n}: most people saw the ad about once.', { n: num(tt.frequency, 2) }),
    'There is room to spend more on this audience before people get tired of the ad.', ['frequency'], ['T5']);
  return null;
}

function budget({ t: tt, e, cur }) {
  if (!e.budgetCap || !(tt.spend >= 0)) return null;
  const share = tt.spend / e.budgetCap * 100, v = { spent: money(tt.spend, cur), cap: money(e.budgetCap, cur) };
  return share <= 100
    ? insight('budget', 'works', 'Spending stayed under the cap', t('{spent} of the {cap} cap ({share}).', { ...v, share: pct(share, 0) }),
      'Keep a hard spending cap on every test.', ['spend'])
    : insight('budget', 'fix', 'Spending went over the cap', t('{spent}: {share} over the {cap} cap.', { ...v, share: pct(share - 100, 0) }),
      'Use a lifetime budget or a prepaid balance as a hard stop.', ['spend']);
}

const ageBounds = a => { const m = /^(\d+)(?:-(\d+)|\+)$/.exec(a || ''); return m && [+m[1], m[2] ? +m[2] : Infinity]; };

// With Advantage+ audience on, the age range and detailed targeting are only suggestions.
function advantage({ r }) {
  const a = (r.adsets || []).find(x => x.targeting?.advantageAudience && x.targeting.ageSuggestion);
  const rows = r.breakdowns?.ageGender;
  if (!a || !rows?.length) return null;
  const { min, max } = a.targeting.ageSuggestion, total = sum(rows, 'impressions');
  const share = test => per(sum(rows.filter(x => { const b = ageBounds(x.dims.age); return b && test(b); }), 'impressions'), total) * 100;
  const older = max < 65 ? share(([lo]) => lo >= max) : 0, younger = share(([, hi]) => hi < min);
  const v = { older: pct(older, 1), younger: pct(younger, 1), min, max: max >= 65 ? '65+' : max };
  const outside = older > 0 && younger > 0
    ? t('{older} of impressions went to people aged {max} and over, and {younger} went to people under {min}.', v)
    : older > 0 ? t('{older} of impressions went to people aged {max} and over.', v)
    : younger > 0 ? t('{younger} went to people under {min}.', v) : t('No age group fell fully outside it.');
  const wide = older + younger >= 20;
  return insight('advantage', wide ? 'fix' : 'note', wide ? 'Advantage+ audience went well beyond the suggestions' : 'Advantage+ audience mostly kept to the suggested ages',
    sp(t('The suggested age range was {min}–{max}.', v), outside,
      a.targeting.detailed?.length && t("Meta doesn't break results down by detailed targeting, so there's no way to check how many viewers matched it.")),
    'If the suggestions must be hard limits, switch Advantage+ audience off and use the original audience options.', ['impressions']);
}

const WINDOWS = { click: ['{n} day of a click', '{n} days of a click'], view: ['{n} day of a view', '{n} days of a view'],
  ev: ['{n} day of an engagement', '{n} days of an engagement'] };
const windows = s => list([...String(s).matchAll(/(\d+)d_(click|view|ev)/g)].sort((x, y) => (x[2] === 'click' ? -1 : y[2] === 'click' ? 1 : 0))
  .map(([, d, k]) => t(WINDOWS[k][d > 1 ? 1 : 0], { n: d })), 'disjunction');

function attribution({ r, t: tt }) {
  const a = r.attribution;
  if (!a?.setting || !(tt.lpv || tt.leads || tt.contacts || tt.viewContent)) return null;
  const own = [...new Set((r.adsets || []).map(x => x.attribution).filter(Boolean))];
  return insight('attribution', 'note', 'How these results were counted',
    sp(t('Meta counted a result if it happened within {windows}.', { windows: windows(a.setting) }),
      /view/.test(a.setting) && t('So someone who saw the ad but never clicked it can still count.'),
      own.some(x => x !== a.label) && t("The ad set's own setting is {own}, which Ads Manager shows by default, so its numbers may differ.",
        { own: commas(own.map(x => t(x))) })),
    null, ['leads', 'contacts'], ['T6']);
}

function oddRows({ r }) {
  const b = r.breakdowns || {};
  const odd = [
    ...(b.country || []).map(x => [countryName(x.dims.country), x]),
    ...(b.placement || []).map(x => [placementName(x.dims.publisher_platform, x.dims.platform_position), x]),
    ...(b.ageGender || []).map(x => [`${genderName(x.dims.gender)} ${ageName(x.dims.age)}`, x]),
    ...(r.daily || []).map(x => [when(x.date), x]),
  ].filter(([, x]) => x.lpv > x.linkClicks);
  if (!odd.length) return null;
  const [name, x] = odd[0], seen = t('{lpv} landing page views from {clicks} link clicks', { lpv: num(x.lpv), clicks: num(x.linkClicks) });
  return insight('odd-rows', 'note', 'Some groups show more visits than clicks',
    sp(odd.length === 1 ? t('{name} had {seen}.', { name, seen })
      : t('{n} groups had more landing page views than link clicks, for example {name}: {seen}.', { n: odd.length, name, seen }),
    t("Meta counts the two separately, so in small groups they don't always match. The report caps these rates at 100%.")),
    null, ['lpv', 'linkClicks']);
}

function activation({ r }) {
  if (!['OUTCOME_TRAFFIC', 'OUTCOME_LEADS', 'OUTCOME_SALES'].includes(r.campaign?.objective)) return null;
  return insight('activation', 'note', 'An activation test, not brand building',
    t("Traffic and lead campaigns measure quick responses. Long-term effects, like being remembered, come from brand building over months, so a short test can't show them."),
    null, [], ['T9'], 'evaluation');
}

const RULES = [smallSample, clickRate, visitRate, contactGap, countries, placements, learning, fatigue, budget, advantage, attribution, oddRows, activation];
const ORDER = { fix: 0, works: 1, note: 2 };

// ---------- the next test ----------
const TESTS = {
  linkCtr: ['the image or the first line of text', 'A stronger hook gets more people to click.', 'audience, budget and landing page'],
  lpvRate: ['the landing page speed', 'A faster page turns more clicks into visits.', 'ad, audience and budget'],
  viewContentRate: ['how the page presents the work', 'Clearer project cards get more visitors to open one.', 'ad, audience and budget'],
  leadsRate: ['the main call to action on the page', 'A clearer call to action gets more visitors to act.', 'ad, audience and budget'],
  contactsRate: ["a contact button at the top of the page that repeats the ad's promise",
    'Visitors get in touch more when the page asks them to, right where they land.', 'ad, audience and budget'],
};

// One change to test next, on the weakest step of the funnel, and how big a fair test of it would be.
export function nextTest(r, L) {
  if (!L.length) return null;
  const tt = r.totals;
  const gap = l => l.rate / Math.max(ends(l.bench || { value: 1 })[0], 1e-9);
  const worst = items => [...items].sort((a, b) => gap(a) - gap(b))[0];
  const focus = worst(L.filter(l => l.status === 'below')) || L.find(l => l.x === 0 && l.n >= 20)
    || worst(L.filter(l => l.status === 'unclear')) || L[0];
  const [variable, hypothesis, keep] = TESTS[focus.key].map(s => t(s));
  // A sample size needs a baseline rate above 0. Without one, size the nearest earlier step for scale.
  const ref = focus.x > 0 ? focus : L.slice(0, L.indexOf(focus)).reverse().find(l => l.x > 0);
  const p1 = ref && ref.x / ref.n, p2 = Math.min(p1 * 1.5, 0.99);
  let size = null;
  if (ref && p2 > p1) {
    const each = sampleSize(p1, p2), cost = tt.spend > 0 ? 2 * each * per(tt.spend, tt[ref.from]) : null;
    const days = (r.daily || []).filter(d => d.spend > 0).length, pace = days ? tt.spend / days : null;
    size = { lever: ref, from: p1 * 100, to: p2 * 100, each, unit: unit(ref.from), cost,
      times: cost && cost / tt.spend, days: cost && pace ? Math.ceil(cost / pace) : null };
  }
  return { focus, variable, hypothesis, keep, size };
}

// ---------- everything at once ----------
export function analyse({ report: r, entry: e = {}, benchmarks: bm = {} }) {
  const goal = resultKey(r), L = r.totals ? levers(r, e, bm) : [];
  if (!r.totals) return { goal, levers: L, kpis: [], insights: [], plan: null };
  const c = { r, e, bm, t: r.totals, L, goal, cur: r.currency };
  const insights = RULES.map(rule => rule(c)).filter(Boolean).sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  return { goal, levers: L, kpis: kpis(r, e, L, goal), insights, plan: nextTest(r, L) };
}
// Results and Evaluation share one analysis per report.
export const analysis = ctx => (ctx.analysis ||= analyse(ctx));
