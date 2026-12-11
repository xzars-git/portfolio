// Plain-English definitions for every technical term in the report, and the code that marks those terms in a section's HTML.
// Each term: term (its name), plain (what it is), formula and why (optional), field (the Meta API field), theory (RESEARCH.md id),
// re (where it appears in the English text). The first match of each term per paragraph becomes a button that opens the definition.
// In other languages the texts go through t(), and lang/strings.js gives each term its own pattern (termRe in format.js).
import { raw, lang, termRe } from './format.js';

export const TERMS = {
  // ---------- delivery and cost ----------
  impressions: { term: 'Impressions', re: /\bimpressions?\b/i, field: 'impressions',
    plain: 'How many times the ad was shown on a screen. One person can see it more than once, so this is not a count of people.' },
  reach: { term: 'Reach', re: /\bReach\b|\bpeople reached\b/, field: 'reach',
    plain: 'How many people saw the ad at least once. Meta estimates this number.',
    why: 'Compare it with impressions: the gap shows how often the same people saw the ad again.' },
  frequency: { term: 'Frequency', re: /\bfrequency\b/i, field: 'frequency', formula: 'Impressions ÷ reach', theory: 'T5',
    plain: 'How many times, on average, each person saw the ad.',
    why: 'Seeing an ad many times can tire people of it, but there is no fixed number that is "too high".' },
  cpm: { term: 'CPM (cost per mille)', re: /\bCPM\b/, field: 'cpm', formula: 'Amount spent ÷ impressions × 1,000',
    plain: 'What 1,000 impressions cost.',
    why: 'It shows how expensive the audience is. The audience, the season and the competition drive it, not only the ad.' },
  delivery: { term: 'Delivery', re: /\bdelivery\b/i,
    plain: 'Meta showing the ad: to whom, where and how often. Meta decides it in an auction, within your budget and audience.' },
  budget: { term: 'Budget', re: /\b(?:daily|lifetime|campaign) budget\b/i,
    plain: 'A daily budget is what Meta spends per day on average, so some days can be higher. A lifetime budget is one total for the whole schedule. A campaign budget is shared by all its ad sets.' },
  bidStrategy: { term: 'Bid strategy', re: /\bbid strategy\b/i,
    plain: 'How Meta bids for you in the ad auction. "Highest volume" spends the budget to get as many results as possible, with no limit on the cost of each one.' },
  billing: { term: 'Billing event', re: /\bCharged for\b|\bbilling event\b/i,
    plain: 'What Meta charges for. With impressions, you pay for each time the ad is shown, even when nobody clicks.' },
  costPerResult: { term: 'Cost per result', re: /\bcost per result\b/i, formula: 'Amount spent ÷ results',
    plain: 'The average cost of one result: the action the campaign was optimised for.' },

  // ---------- clicks ----------
  clicksAll: { term: 'Clicks (all)', re: /\bclicks \(all\)/i, field: 'clicks',
    plain: 'Every click on the ad: the link, the page name, likes, "see more" and so on.',
    why: 'Many of these clicks never reach the website. For traffic, link clicks are the better measure.' },
  ctr: { term: 'CTR (click-through rate)', re: /(?<!link )\bCTR\b|\bclick-through rate\b/i, field: 'ctr', formula: 'Clicks ÷ impressions × 100',
    plain: 'The share of impressions that led to a click. "CTR (all)" counts every kind of click. Link CTR counts only clicks on the link.' },
  linkClicks: { term: 'Link clicks', re: /\blink clicks?\b/i, field: 'inline_link_clicks',
    plain: "Clicks on the ad's link or button that lead to the destination, here the portfolio website." },
  linkCtr: { term: 'Link CTR', re: /\blink CTR\b/i, field: 'inline_link_click_ctr', formula: 'Link clicks ÷ impressions × 100', theory: 'T1',
    plain: 'The share of impressions that led to a click on the link.',
    why: 'It shows whether the ad itself makes people act: the Attention and Interest steps of AIDA.' },
  cpc: { term: 'CPC (cost per click)', re: /\bCPC\b/, field: 'cpc', formula: 'Amount spent ÷ clicks',
    plain: 'The average cost of one click. "CPC (all)" uses every kind of click.' },
  costPerLinkClick: { term: 'Cost per link click', re: /\bcost per link click\b/i, field: 'cost_per_inline_link_click',
    formula: 'Amount spent ÷ link clicks', plain: "The average cost of one click on the ad's link." },
  outboundClicks: { term: 'Outbound clicks', re: /\boutbound clicks?\b/i, field: 'outbound_clicks',
    plain: "Clicks that take people off Meta's apps, to another website." },
  unique: { term: 'Unique', re: /\bunique\b/i,
    plain: 'Each person counts once, even if they did it several times. Meta estimates these numbers.' },

  // ---------- on the website ----------
  pixel: { term: 'Meta Pixel', re: /\b(?:Meta )?Pixel\b/,
    plain: 'A small piece of code on the website. It tells Meta when a visitor from an ad does something, such as loading the page or downloading a file.',
    why: 'Without it, Meta can count clicks, but not what people do on the site.' },
  lpv: { term: 'Landing page views', re: /\blanding page views?\b/i, field: 'actions: landing_page_view',
    plain: "How many times someone clicked the ad's link and the page then finished loading. The Meta Pixel on the page reports it.",
    why: 'Unlike link clicks, it leaves out people who left before the page loaded.' },
  lpvRate: { term: 'Landing page view rate', re: /\blanding page view rate\b/i, formula: 'Landing page views ÷ link clicks × 100', theory: 'T3',
    plain: 'The share of link clicks where the page finished loading.',
    why: "A low rate points to a slow page, or to a Pixel that doesn't fire." },
  contentViews: { term: 'Content views', re: /\bcontent views?\b/i, field: 'actions: view_content',
    plain: 'Times the website sent the ViewContent event to Meta, for viewing a key page or item. What it means here is listed under "What counts as a result" on the Setup tab.' },
  viewContentRate: { term: 'Content view rate', re: /\bcontent view rate\b/i, formula: 'Content views ÷ landing page views × 100', theory: 'T3',
    plain: 'The share of visitors who sent the ViewContent event.' },
  leads: { term: 'Leads', re: /\bLeads\b/, field: 'actions: lead',
    plain: 'Times the website, or a Meta form, sent the Lead event: someone showed real interest, for example by signing up or downloading a file.' },
  leadRate: { term: 'Lead rate', re: /\blead rate\b/i, formula: 'Leads ÷ landing page views × 100', theory: 'T3',
    plain: 'The share of visitors who sent the Lead event.' },
  contacts: { term: 'Contacts', re: /\bContacts\b/, field: 'actions: contact',
    plain: 'Times the website sent the Contact event: someone tried to get in touch, for example by clicking an email or chat link.' },
  contactRate: { term: 'Contact rate', re: /\bcontact rate\b/i, formula: 'Contacts ÷ landing page views × 100', theory: 'T7',
    plain: 'The share of visitors who tried to get in touch.' },
  conversion: { term: 'Conversion', re: /\bconversions?\b/i,
    plain: 'An action you want people to take after the click, such as a sign-up, a download or a purchase.' },
  engagement: { term: 'Post and Page engagement', re: /\b(?:post|page) engagement\b/i,
    plain: 'All the actions people took on the ad, such as reactions, comments, shares and clicks. Page engagement also counts actions on the Facebook Page.' },
  rankings: { term: 'Ad rankings', re: /\b(?:quality|engagement|conversion) ranking\b|\brankings\b/i,
    plain: 'Quality, engagement and conversion rankings compare the ad with other ads that competed for the same people. "Not available" means Meta had too little data to compare.' },
  actions: { term: 'Actions', re: /\bActions\b|\bactions list\b/,
    plain: 'Everything Meta counted people doing after they saw the ad, from reactions to Pixel events. One event can appear under several names.' },

  // ---------- campaign setup ----------
  objective: { term: 'Objective', re: /\bObjective\b/,
    plain: 'The campaign goal chosen in Ads Manager, such as Awareness, Traffic or Leads. It decides which results Meta can optimise for.' },
  optimisation: { term: 'Optimisation goal', re: /\boptimi[sz](?:ed|ation)(?: for| goal)?\b/i,
    plain: 'The one result Meta tries to get as many of as possible for the budget. It shows the ad to the people it predicts are most likely to do it.',
    why: 'Meta gets what you ask for: optimise for landing page views and you get visits, not necessarily contacts.' },
  adSet: { term: 'Ad set', re: /\bad sets?\b/i,
    plain: 'The middle level of a campaign. It holds the budget, schedule, audience and placements. A campaign has one or more ad sets, and each ad set has one or more ads.' },
  specialAdCategory: { term: 'Special ad category', re: /\bspecial ad categor(?:y|ies)\b/i,
    plain: 'Ads about credit, jobs, housing, or social issues, elections and politics. They must be declared, and they get fewer targeting options.' },
  attribution: { term: 'Attribution setting', re: /\battribution(?: settings?| windows?)?\b|\b\d+-day (?:click|view)\b/i, theory: 'T6',
    plain: 'The time window in which an action counts for the ad. "7-day click, 1-day view" counts actions within 7 days of clicking the ad, or within 1 day of only seeing it.',
    why: 'A different window gives different numbers for the same ad, so compare results with the same setting.' },
  learning: { term: 'Learning phase', re: /\blearning(?: phase| limited)?\b/i, theory: 'T4',
    plain: 'The first days after launch or a big edit, while Meta tests who to show the ad to. Results and costs are less stable. An ad set usually leaves it after about 50 results in 7 days. When it can\'t, Meta shows "Learning limited".' },
  advantageAudience: { term: 'Advantage+ audience', re: /\bAdvantage\+ audience\b/i,
    plain: 'A Meta setting that lets the system find people beyond the audience you describe. The age range and interests become suggestions. Only a few settings, such as location and minimum age, stay fixed.' },
  detailedTargeting: { term: 'Detailed targeting', re: /\bdetailed targeting\b/i,
    plain: 'Targeting by interests, behaviours or job titles, such as "IT Recruiter". Meta builds these groups from activity on its apps.' },
  placements: { term: 'Placements', re: /\bplacements?\b/i,
    plain: 'Where the ad can appear, such as Facebook Feed, Instagram Stories or Reels. You can pick them yourself (manual placements) or let Meta choose (Advantage+ placements).' },
  audienceNetwork: { term: 'Audience Network', re: /\bAudience Network\b/,
    plain: 'Apps and websites from other companies that also show Meta ads.' },
  carousel: { term: 'Carousel', re: /\bcarousel\b/i,
    plain: 'An ad with 2 to 10 cards that people swipe through, each with its own image or video and link.' },
  enhancements: { term: 'Creative enhancements', re: /\benhancements?\b/i,
    plain: 'Automatic edits Meta can make to an ad, such as adjusting the image, adding music or changing the text, for each person and placement.' },
  cta: { term: 'Call to action (CTA)', re: /\bcall to action\b|\bCTA\b/i,
    plain: 'The button or line that tells people what to do next, such as "Learn more" or "Contact me".' },
  utm: { term: 'UTM tags', re: /\bUTM(?: tags?)?\b|\bURL tags\b/,
    plain: 'Tags added to the end of the link (utm_source, utm_campaign and so on). Website analytics read them to tell which ad a visit came from.' },

  // ---------- this report's own terms ----------
  api: { term: 'Marketing API', re: /\b(?:Marketing )?API\b/,
    plain: "Meta's official way for software to read ad data. This page reads it with read-only access, so it can't change the ads." },
  apiField: { term: 'Meta field', re: /\bMeta field\b/,
    plain: "The field's name in Meta's Marketing API, so anyone can check the number at the source." },
  snapshot: { term: 'Snapshot', re: /\bsnapshot\b/i,
    plain: 'A saved copy of the data. The page shows it when the live API is unavailable, and the badge at the top says so.' },
  benchmark: { term: 'Benchmark', re: /\bbenchmark(?!s \d{4})s?\b/i,
    plain: 'A typical value from other advertisers, used for comparison. It is context, not a target: the industry, country and audience all change it.' },
  likely: { term: 'Likely range', re: /\blikely(?= \d)/i, formula: 'Wilson score interval, 95% confidence', theory: 'T8',
    plain: 'The range the true rate probably falls in. With only a few people, chance moves a rate a lot, so the range is wide.' },
  confidence: { term: '95% confidence', re: /\b95% confidence\b/i, theory: 'T8',
    plain: 'A standard level of certainty. A 95% range catches the true value 95 times in 100. A test at 95% confidence wrongly calls a winner only 5 times in 100 when there is no real difference.' },
  power: { term: '80% power', re: /\b80% power\b/i, theory: 'T8',
    plain: 'If one version really is better by the amount tested, a test of this size spots it 8 times in 10.' },
  sampleSize: { term: 'Sample size', re: /\bsample size\b|\bsmall sample\b|\btest size\b/i, theory: 'T8',
    plain: 'How many people a test needs before a difference can be trusted. Small differences need far more people than big ones.' },
  baseline: { term: 'Baseline', re: /\bbaseline\b/i,
    plain: 'The current rate a test starts from. The test size is worked out from it.' },
  control: { term: 'Control', re: /\bthe control\b/i,
    plain: 'The current version in a test. Each new version is compared with it, with only one thing changed.' },
  hypothesis: { term: 'Hypothesis', re: /\bhypothes[ie]s\b/i,
    plain: 'A clear guess that a test can prove wrong, such as "If the page shows a contact button at the top, more visitors will get in touch."' },

  // ---------- marketing theory ----------
  funnel: { term: 'Marketing funnel', re: /\b(?:marketing )?funnel\b(?! benchmarks)/i, theory: 'T3',
    plain: 'The steps from seeing an ad to taking action. Fewer people reach each step, and the biggest drop shows where to work.' },
  stdc: { term: 'See-Think-Do-Care', re: /\bSee-Think-Do-Care\b|\bfunnel stage\b/i, theory: 'T2',
    plain: "Avinash Kaushik's way to group people by intent: See (everyone who could care), Think (people weighing a choice), Do (people ready to act) and Care (existing customers)." },
  aida: { term: 'AIDA', re: /\bAIDA\b/, theory: 'T1',
    plain: 'Attention, Interest, Desire, Action: the steps an ad leads people through. It is commonly credited to E. St. Elmo Lewis, but its origin is disputed.' },
  fatigue: { term: 'Ad fatigue', re: /\b(?:ad |creative )?fatigue\b/i, theory: 'T5',
    plain: 'When people have seen an ad too often, it works less well and each result costs more. Meta labels an ad "Creative fatigue" when its cost per result is at least twice that of your past ads.' },
  messageMatch: { term: 'Message match', re: /\bmessage match\b/i, theory: 'T7',
    plain: "The landing page repeats the ad's promise, so visitors know at once that they are in the right place." },
  activation: { term: 'Brand vs activation', re: /\bactivation\b|\bbrand building\b/i, theory: 'T9',
    plain: "Activation ads aim for a quick, measurable response, such as a click. Brand building creates memories that pay off over months and years. Binet and Field's research suggests a business needs both." },
};

// ---------- marking terms in HTML ----------
// Works on the report's own HTML (every interpolated value is already escaped, so tags never contain a bare ">").
// Text inside links, buttons, code and anything marked data-plain (charts, ad previews, status chips) stays as it is.
const SKIP = new Set(['a', 'button', 'code', 'pre', 'summary', 'script', 'style', 'textarea', 'select', 'svg']);
export const BLOCK = new Set(['p', 'li', 'dd', 'dt', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'td', 'th', 'figcaption', 'caption', 'div',
  'article', 'section', 'ul', 'ol', 'dl', 'table', 'tr', 'figure', 'small']);
const VOID = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'source', 'wbr', 'col', 'area']);
// The pattern for each term in the current language. A language without a pattern for a term leaves it unmarked.
export const reOf = key => (lang() === 'en' ? TERMS[key].re : termRe()[key]);
const finds = {};
const find = () => (finds[lang()] ||= Object.keys(TERMS).filter(reOf).map(key => [key, new RegExp(reOf(key).source, `${reOf(key).flags}g`)]));

// Walks the tags, so callers know when a paragraph starts or ends and whether text may be marked.
export function walk(src, onText, onBlock) {
  const stack = [];
  return src.split(/(<[^>]+>)/).map(part => {
    const m = /^<(\/?)([a-z][a-z0-9]*)([^>]*)>$/i.exec(part);
    if (!m) return stack.some(s => s.skip) ? part : onText(part);
    const [, close, tag, attrs] = m, name = tag.toLowerCase();
    if (BLOCK.has(name)) onBlock();
    if (close) {
      const i = stack.map(s => s.name).lastIndexOf(name);
      if (i >= 0) stack.length = i;
    } else if (!VOID.has(name) && !attrs.endsWith('/')) {
      stack.push({ name, skip: SKIP.has(name) || /\sdata-plain\b/.test(attrs) });
    }
    return part;
  }).join('');
}

// The first match of each term per paragraph becomes a button. Longer matches win where two overlap.
export function annotateHtml(src) {
  let seen = new Set();
  return raw(walk(String(src), text => {
    const hits = [];
    for (const [key, re] of find()) {
      if (seen.has(key)) continue;
      re.lastIndex = 0;
      for (let m; (m = re.exec(text));) hits.push({ key, start: m.index, end: m.index + m[0].length });
    }
    hits.sort((a, b) => a.start - b.start || b.end - a.end);
    let out = '', at = 0;
    for (const h of hits) {
      if (h.start < at || seen.has(h.key)) continue;
      out += `${text.slice(at, h.start)}<button type="button" class="term" data-term="${h.key}" aria-describedby="term-tip">${text.slice(h.start, h.end)}</button>`;
      at = h.end;
      seen.add(h.key);
    }
    return out + text.slice(at);
  }, () => { seen = new Set(); }));
}
