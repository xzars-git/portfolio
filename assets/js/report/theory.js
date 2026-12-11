// Section 4, Theory: the ideas behind the rules. Each card says what the idea is, how the report uses it, what it shows
// in this campaign, which insights cite it, and where it comes from. P = primary source (the author or the platform),
// S = someone else's summary. Every source was checked against the original page on the `checked` date (RESEARCH.md).
// Source titles stay in their original language; everything else goes through t().
import { html, num, link, label, benchValue, when, OBJECTIVES, t, sp, lower, count, stop } from './format.js';
import { analysis, rate, range, actionName } from './rules.js';

const src = (title, url, kind, note = '', checked = '2026-12-11') => ({ title, url, kind, note, checked });

const STAGES = { OUTCOME_AWARENESS: ['See', 'reach and frequency'], OUTCOME_TRAFFIC: ['See and Think', 'link clicks and landing page views'],
  OUTCOME_ENGAGEMENT: ['See and Think', 'engagement'], OUTCOME_LEADS: ['Think and Do', 'leads and cost per lead'],
  OUTCOME_SALES: ['Do', 'purchases and cost per purchase'], OUTCOME_APP_PROMOTION: ['Do', 'installs'] };

// live(ctx, analysis) returns the "In this campaign" line. Without one, the card shows the first citing insight's finding.
export const THEORIES = {
  T1: { name: 'AIDA',
    idea: 'An ad moves people through four steps: it wins Attention, then Interest, then Desire, and then asks for one Action. The model is commonly credited to E. St. Elmo Lewis, but a 2024 study found little evidence for that and credits Frank Dukesmith and Arthur F. Sheldon.',
    use: 'Impressions stand for attention, link clicks for interest, landing page views for desire, and leads or contacts for action.',
    live: ({ report: r, entry: e = {} }) => {
      if (r.totals.impressions == null || r.totals.linkClicks == null) return null;
      const tt = r.totals, act = ['leads', 'contacts'].filter(k => e.pixelEvents?.[k] || tt[k] > 0)
        .map(k => t('{n} {action}', { n: num(tt[k] || 0), action: actionName(k, e) }));
      return sp(t('Attention: {impressions}. Interest: {clicks}. Desire: {lpv}.',
        { impressions: count('impressions', tt.impressions), clicks: count('linkClicks', tt.linkClicks), lpv: count('lpv', tt.lpv || 0) }),
      act.length && t('Action: {actions}.', { actions: act.join('; ') }));
    },
    sources: [src('Iwamoto (2024), The origin of AIDA, Japan Marketing History Review', 'https://www.jstage.jst.go.jp/article/jmhr/3/2/3_150/_article/-char/en', 'P'),
      src('Wikipedia: AIDA (marketing)', 'https://en.wikipedia.org/wiki/AIDA_(marketing)', 'S', 'The acronym itself first appeared in print in 1921.')] },
  T2: { name: 'See-Think-Do-Care',
    idea: 'Group people by intent, not by funnel position. See: everyone who could be interested, with no intent to buy yet. Think: a little intent. Do: strong intent, close to acting. Care: customers who came back more than once. Each group needs its own content and its own measures.',
    use: "The report places each campaign's objective in a stage and judges it on that stage's measures.",
    live: ({ report: r }) => { const s = STAGES[r.campaign?.objective];
      return s && t('A {objective} campaign speaks to the {stage} audience, so judge it on {measures}.',
        { objective: lower(label(OBJECTIVES, r.campaign.objective)), stage: t(s[0]), measures: t(s[1]) }); },
    sources: [src('Avinash Kaushik (2015), See, Think, Do, Care winning combo', 'https://www.kaushik.net/avinash/see-think-do-care-win-content-marketing-measurement/', 'P')] },
  T3: { name: 'Marketing funnel',
    idea: 'People move step by step from seeing an ad to acting on it, and every step loses some of them. The rate at each step shows where people drop off.',
    use: 'The chain in Results shows each step, and the next test goes to the weakest one.',
    live: (ctx, a) => a.levers.length && `${a.levers.map(l => `${l.label} ${rate(l.rate)}`).join(' → ')}${stop()}`,
    sources: [src('PushON (2022), See Think Do Care vs the marketing funnel', 'https://www.pushon.co.uk/blog/see-think-do-care-vs-the-marketing-funnel', 'S'),
      src('MHI Media (2026), Meta Ads Funnel Benchmarks', 'https://mhigrowthengine.com/blog/meta-ads-funnel-benchmarks-2026/', 'S',
        'The landing page view rate benchmark.', '2026-12-10')] },
  T4: { name: 'Learning phase',
    idea: "After a new ad set or a significant edit, Meta's delivery system explores how to deliver it, so results are less stable and usually cost more. An ad set usually leaves this phase after about 50 results within a week of its last significant edit. If it can't get there, Ads Manager shows Learning limited.",
    use: "Results from the learning phase are labelled as unstable. When Meta doesn't report the stage, the report estimates it from the first 7 days.",
    sources: [src('Meta Business Help Center: About the learning phase', 'https://www.facebook.com/business/help/112167992830700', 'P',
      'Meta also says to avoid frequent budget changes, which can restart learning.')] },
  T5: { name: 'Ad fatigue',
    idea: "When the same people see an ad too often, they engage less and each result costs more. Ads Manager shows Creative fatigue when an ad's cost per result is at least twice that of your past ads, and Creative limited when it is higher but less than twice. No frequency number is bad in itself.",
    use: "With 3 or more days of data, the report flags fatigue when the later days cost at least twice as much per result as the earlier days: Meta's 2× line, applied to the ad's own days.",
    sources: [src('Meta Business Help Center: About creative fatigue recommendations', 'https://www.facebook.com/business/help/1346816142327858', 'P'),
      src('Jon Loomer (2025), Creative fatigue', 'https://www.jonloomer.com/creative-fatigue-meta-ads/', 'S'),
      src('Jon Loomer (2025), Frequency is not your problem', 'https://pubcast.jonloomer.com/frequency-is-not-your-problem/', 'S')] },
  T6: { name: 'Attribution windows',
    idea: 'A result counts for an ad only if it happens within a set time after someone clicks, views or engages with the ad. For website results Meta offers 1 or 7 days after a link click, 1 day after a view, and 1 day after another kind of engagement.',
    use: 'Next to conversion numbers, the report says which window counted them. With a view window, someone who never clicked can still count.',
    sources: [src('Meta Business Help Center: About attribution models and settings', 'https://www.facebook.com/business/help/460276478298895', 'P'),
      src('Jon Loomer (2026), Meta ads attribution', 'https://www.jonloomer.com/meta-ads-attribution-2026/', 'S',
        'The default for website results: 7-day click, 1-day engage-through and 1-day view.')] },
  T7: { name: 'Message match',
    idea: "The landing page should repeat what the ad promised, in the same words, near the top. When visitors can't find the offer the ad made, they leave. A different look alone matters less.",
    use: "When people visit but don't act, the next test is a page that repeats the ad's promise with one clear button.",
    sources: [src("Unbounce (2019), I wanted to convert on your landing page, but I couldn't", 'https://unbounce.com/landing-pages/why-your-landing-page-didnt-convert/', 'P'),
      src('Leadpages (2026), Landing page message match', 'https://leadpages.com/blog/landing-page-message-match', 'S')] },
  T8: { name: 'Sample size',
    idea: "Small samples give noisy rates. Decide the sample size before a test, and don't stop it as soon as a difference looks real: checking again and again makes false winners more likely. The usual standard is 95% confidence and 80% power.",
    use: "Every rate has a likely range (a Wilson interval), and the next test comes with the number of people it needs (Evan Miller's formula).",
    live: (ctx, a) => { const L = a.levers.filter(l => l.x > 0), s = a.plan?.size;
      return L.length && sp(t('Likely {ranges}.', { ranges: L.map(l => `${l.label} ${range(l.ci)}`).join('; ') }),
        s && t('A fair test of the next change needs about {n} {unit} per version.', { n: num(s.each), unit: s.unit })); },
    sources: [src('Evan Miller (2010), How not to run an A/B test', 'https://www.evanmiller.org/how-not-to-run-an-ab-test.html', 'P'),
      src('Evan Miller, Sample size calculator', 'https://www.evanmiller.org/ab-testing/sample-size.html', 'P')] },
  T9: { name: 'Brand vs activation',
    idea: "Activation campaigns bring quick responses you can measure in days. Brand building grows sales slowly, over months and years. Binet and Field's study of about 1,000 campaigns in the IPA databank suggests putting at least 60% of the budget into brand building: the 60:40 rule, a guideline rather than a law. A later IPA report found that the best mix depends on the brand and its situation.",
    use: "A small paid test is activation, so the report doesn't judge long-term brand effects from it.",
    sources: [src('IPA: Les Binet and Peter Field, key works', 'https://ipa.co.uk/knowledge/effectiveness-research-analysis/les-binet-peter-field', 'P',
      'Lists The Long and the Short of It (2013) and Effectiveness in Context (2018).'),
      src('Thinkbox: The Long and the Short of It', 'https://www.thinkbox.tv/research/thinkbox-research/the-long-and-the-short-of-it', 'S')] },
};

export const theoryChip = id => html`<a class="chip" href="#theory-${id.toLowerCase()}">${t(THEORIES[id].name)}</a>`;

const KIND = { P: 'Primary', S: 'Summary' };

function card(id, th, ctx, a) {
  const cited = a.insights.filter(i => i.theory.includes(id));
  const refs = [...cited.map(i => [`#ins-${i.id}`, i.title]), ...(id === 'T8' && a.plan ? [['#next-test', t('The next test')]] : [])];
  const line = ctx.report.totals && (th.live ? th.live(ctx, a) : cited[0]?.what);
  return html`<article class="card th" id="theory-${id.toLowerCase()}">
    <h4 data-plain>${t(th.name)}</h4><p>${t(th.idea)}</p><p><b>${t('In this report:')}</b> ${t(th.use)}</p>
    <p class="ks"><b>${t('In this campaign:')}</b> ${line || t('Not measured in this campaign.')}</p>
    ${refs.length ? html`<p class="ks">${t('Used in:')} ${refs.map(([href, text], i) => html`${i ? ' · ' : ''}<a href="${href}">${text}</a>`)}</p>` : ''}
    <ul class="src">${th.sources.map(s => html`<li><span class="chip" data-plain>${t(KIND[s.kind])}</span> ${link(s.url, s.title)}${s.note ? ` ${t(s.note)}` : ''}${
      s.checked ? '' : ` ${t('Not yet checked against the original page.')}`}</li>`)}</ul></article>`;
}

export function renderTheory(ctx) {
  const a = analysis(ctx), bm = ctx.benchmarks || {};
  // The benchmarks only apply to the funnel rates, so a report without them (TikTok Promote) shows none.
  const used = a.levers.length ? [...Object.values(bm[ctx.report.campaign?.objective] || {}), ...Object.values(bm.ALL || {})].filter(b => b?.source) : [];
  const latest = Object.values(THEORIES).flatMap(x => x.sources.map(s => s.checked)).filter(Boolean).sort().pop();
  return html`<p class="sub">${t('The ideas behind the insights. "Primary" means the author or the platform itself; "Summary" means someone else\'s write-up. Sources were last checked against the original pages on {date}.', { date: when(latest) })}</p>
    <div class="theory">${Object.entries(THEORIES).map(([id, x]) => card(id, x, ctx, a))}</div>
    ${used.length ? html`<h3 class="h">${t('Benchmarks')}</h3><div class="card"><ul class="list">${used.map(b => html`<li><b>${t(b.label)}:</b> ${benchValue(b)}${stop()}
      ${link(b.url, b.source)}${b.region ? ` (${t(b.region)})` : ''}${stop()}${b.note ? ` ${t(b.note)}` : ''}${
      b.verified === false ? ` ${t('Not yet checked against the original report.')}` : ''}</li>`)}</ul></div>` : ''}`;
}
