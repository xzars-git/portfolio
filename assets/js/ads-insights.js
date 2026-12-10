// Rule-based insight engine: turns raw ad numbers into plain-language findings.
// Pure functions, no DOM, so the same code runs in the page and in scripts/ads-insights.test.mjs.
// Benchmarks are rules of thumb for Meta Traffic campaigns, not guarantees.

export const BENCH = { linkCtr: 1.0, lpvRate: 70, minImpressions: 1000, minClicks: 100 };

export function metrics(t) {
  const d = (a, b) => (b ? a / b : 0);
  return {
    ...t,
    linkCtr: d(t.linkClicks, t.impressions) * 100,
    lpvRate: d(t.lpv, t.linkClicks) * 100,
    cpm: d(t.spend, t.impressions) * 1000,
    cpc: d(t.spend, t.linkClicks),
    costPerLpv: d(t.spend, t.lpv),
    frequency: d(t.impressions, t.reach),
    leadRate: d(t.leads, t.lpv) * 100,
  };
}

// Each insight: { level: good|warn|info, title, what (output), next (recommendation) }
export function insights(snap) {
  const m = metrics(snap.meta.totals);
  const out = [];
  const rp = n => 'Rp' + Math.round(n).toLocaleString('en-US');
  const pct = n => n.toFixed(2).replace(/\.?0+$/, '') + '%';

  if (m.impressions < BENCH.minImpressions || m.linkClicks < BENCH.minClicks)
    out.push({ level: 'info', title: 'Small sample: read these as signals, not proof',
      what: `${m.impressions} impressions and ${m.linkClicks} link clicks. One or two clicks can move the rates a lot.`,
      next: `Run until ~${BENCH.minClicks} link clicks before judging the creative or the audience.` });

  if (m.linkCtr >= BENCH.linkCtr * 2)
    out.push({ level: 'good', title: 'The creative stops the scroll',
      what: `Link CTR is ${pct(m.linkCtr)}, about ${(m.linkCtr / BENCH.linkCtr).toFixed(0)}× a typical ~${BENCH.linkCtr}% for traffic ads.`,
      next: 'Keep this creative as the control and A/B test one change at a time (headline or image).' });
  else if (m.linkCtr < BENCH.linkCtr)
    out.push({ level: 'warn', title: 'Few people click',
      what: `Link CTR is ${pct(m.linkCtr)}, below a typical ~${BENCH.linkCtr}%.`,
      next: 'Test a stronger hook in the first line and a clearer call to action.' });

  if (m.linkClicks) out.push(m.lpvRate >= BENCH.lpvRate
    ? { level: 'good', title: 'Clicks turn into real visits',
        what: `${pct(m.lpvRate)} of link clicks loaded the page (${m.lpv} of ${m.linkClicks}).`,
        next: 'The landing page is fast enough. Focus on what happens after people arrive.' }
    : { level: 'warn', title: 'People click but leave before the page loads',
        what: `Only ${pct(m.lpvRate)} of link clicks became landing page views.`,
        next: 'Check page speed on mobile and make sure the link opens the right page.' });

  if (m.lpv && m.contacts === 0)
    out.push({ level: 'warn', title: m.leads ? 'The funnel stops at contact' : 'Visitors don\'t take action',
      what: `${m.lpv} visits → ${m.leads} CV downloads → 0 contacts.`,
      next: 'Add a clear "Contact me" button above the fold and repeat it after each project.' });

  out.push({ level: 'info', title: 'Cost per visit',
    what: `${rp(m.spend)} bought ${m.lpv} visits, ${rp(m.costPerLpv)} each (CPM ${rp(m.cpm)}).`,
    next: 'Use cost per visit, not CPM, to compare markets: expensive markets can still give cheap visits.' });

  if (m.frequency < 1.5)
    out.push({ level: 'info', title: 'Most people saw the ad once',
      what: `Frequency is ${m.frequency.toFixed(2)}, so the audience is not tired of the ad yet.`,
      next: 'There is room to spend more on the same audience before the creative wears out.' });

  const share = rows => {
    const tot = rows.reduce((n, r) => n + r.impressions, 0);
    const top = [...rows].sort((a, b) => b.impressions - a.impressions)[0];
    return { top, pct: tot ? top.impressions / tot * 100 : 0 };
  };
  const bc = snap.meta.byCountry || [];
  if (bc.length > 1) {
    const { top, pct: p } = share(bc);
    if (p >= 80) out.push({ level: 'warn', title: `Delivery went almost all to ${top.name}`,
      what: `${pct(p)} of impressions were in ${top.name}; ${bc.filter(r => r !== top).map(r => `${r.name} got only ${r.impressions}`).join(', ')}.`,
      next: 'Meta chases the cheapest results. Split countries into separate ad sets if each market matters.' });
  }
  const bp = snap.meta.byPlacement || [];
  if (bp.length > 1) {
    const { top, pct: p } = share(bp);
    if (p >= 60) out.push({ level: 'info', title: `${top.name} did most of the work`,
      what: `${pct(p)} of impressions and ${top.lpv} of ${m.lpv} visits came from ${top.name}.`,
      next: 'Design the next creative for this placement first (9:16, text inside the safe zone).' });
  }

  if (snap.budgetCap)
    out.push({ level: m.spend <= snap.budgetCap ? 'good' : 'warn', title: 'Budget control',
      what: `${rp(m.spend)} of a ${rp(snap.budgetCap)} cap spent on Meta (${pct(m.spend / snap.budgetCap * 100)}).`,
      next: 'A prepaid balance is a hard stop: the ads pause at Rp0, whatever the settings say.' });

  const tk = snap.tiktok;
  if (tk && tk.targetMarkets && !tk.deliveredIn.some(c => tk.targetMarkets.includes(c)))
    out.push({ level: 'warn', title: 'TikTok views were cheap, but in the wrong market',
      what: `${tk.videoViews.toLocaleString('en-US')} views at CPM ${rp(tk.cpm)}, delivered in ${tk.deliveredIn.join(', ')}, not ${tk.targetMarkets.join(' / ')}.`,
      next: 'Cheap views outside the target market are not results. Check location delivery before comparing costs.' });

  return out;
}
