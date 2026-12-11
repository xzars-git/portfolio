// Section 3, Evaluation: what to keep, what to fix, and the one test to run next, with how big it needs to be.
import { html, num, pct, money, kv, platformName, countryName, METRICS } from './format.js';
import { analysis, leverText, rate, cap, resultKey, targetsOf } from './rules.js';
import { theoryChip } from './theory.js';
import { statusChip, insightCard } from './results.js';

// Two significant digits: Rp1,293,238 → Rp1,300,000. A test size is an estimate, not a quote.
const round = v => { const p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
const item = i => html`<li><b>${i.title}.</b> ${i.next}</li>`;
const column = (cls, icon, title, items) => html`<article class="card ev ${cls}"><h3><span aria-hidden="true">${icon}</span> ${title}</h3>${
  items.length ? html`<ul class="list">${items.map(item)}</ul>` : html`<p class="mut">Nothing here.</p>`}</article>`;

export function renderEvaluation(ctx) {
  const a = analysis(ctx), r = ctx.report, e = ctx.entry || {}, p = a.plan;
  if (!r.totals) return html`<div class="card note"><p>No results yet, so there is nothing to evaluate.</p></div>`;
  const pick = level => a.insights.filter(i => i.level === level && i.next);
  return html`<div class="cols3">${column('keep', '✓', 'Keep', pick('works'))}${column('fix', '✕', 'Fix', pick('fix'))}
      <article class="card ev test"><h3><span aria-hidden="true">→</span> Test next</h3>${p
        ? html`<p><b>${cap(p.variable)}.</b></p><p>${p.hypothesis}</p>`
        : html`<p class="mut">${a.levers.length ? 'Not enough data to pick a test yet.' : 'There are no funnel steps to test here, so the fixes come first.'}</p>`}</article></div>
    ${p ? nextTest(p, r, e) : ''}
    ${pick('note').length ? html`<h3 class="h">Also worth doing</h3><div class="card"><ul class="list">${pick('note').map(item)}</ul></div>` : ''}
    ${a.insights.filter(i => i.section === 'evaluation').map(insightCard)}
    ${compare(ctx)}`;
}

// The same message on other platforms (compareWith in campaigns.json). The goals and units differ, so the table puts
// money, the main result and where each ad ran side by side, without naming a winner.
function compare(ctx) {
  const all = [{ entry: ctx.entry || {}, report: ctx.report }, ...(ctx.compare || [])].filter(c => c.report?.totals);
  if (all.length < 2) return '';
  const cols = all.map(({ entry: e, report: r }) => {
    const t = r.totals, k = resultKey(r), rows = r.breakdowns?.country || [];
    const m = rows.some(x => x.impressions > 0) ? 'impressions' : k, total = rows.reduce((n, x) => n + (x[m] || 0), 0);
    const where = rows.filter(x => x[m] > 0).sort((x, y) => y[m] - x[m]).map(x => `${countryName(x.dims.country)} ${pct(x[m] / total * 100, 1)}`);
    const targets = targetsOf(r, e);
    return { e, name: `${platformName(e.platform)}${r === ctx.report ? ' (this report)' : ''}`, cells: [
      money(t.spend, r.currency),
      `${num(t[k])} ${METRICS[k].label.toLowerCase()}`,
      t[k] > 0 ? money(t.spend / t[k], r.currency) : '—',
      where.length ? `${where.join(', ')} of ${METRICS[m].label.toLowerCase()}` : '—',
      targets.length ? targets.map(countryName).join(', ') : '—',
    ] };
  });
  const rows = ['Spent', 'Main result', 'Cost per result', 'Delivered in', 'Target market'];
  return html`<h3 class="h">Compared with other platforms</h3><div class="card">
    <div class="tbl" tabindex="0" role="region" aria-label="Compared with other platforms"><table class="cmp">
      <thead><tr><td></td>${cols.map(c => html`<th scope="col">${c.e === ctx.entry ? c.name : html`<a href="?c=${c.e.key}">${c.name}</a>`}</th>`)}</tr></thead>
      <tbody>${rows.map((label, i) => html`<tr><th scope="row">${label}</th>${cols.map(c => html`<td class="w">${c.cells[i]}</td>`)}</tr>`)}</tbody>
    </table></div>
    <p class="ks">Each ad was optimised for a different result, so the costs are not directly comparable. Where it ran, and what people did next, tell you more.</p></div>`;
}

function nextTest(p, r, e) {
  const f = p.focus, s = p.size;
  return html`<h3 class="h" id="next-test">The next test</h3><div class="card">${kv([
    ['Step to improve', html`${f.label}: ${rate(f.rate)} <span class="mut">(${leverText(f, e)})</span> ${statusChip(f.status)}`],
    ['One change', p.variable],
    ['Keep the same', p.keep],
    ['Hypothesis', p.hypothesis],
    ['Judge it on', f.label],
    ['Test size', sizeText(p, r, e)],
  ])}${s?.times > 1 ? html`<p class="ks">Lesson: this campaign can point to a weak step, but it is too small to prove that one version beats another.</p>` : ''}
    <p class="chips">${theoryChip('T8')}</p></div>`;
}

// People needed per version to spot a 50% lift (Evan Miller's formula), and what that would cost at this campaign's prices.
function sizeText(p, r, e) {
  const s = p.size;
  if (!s) return 'Not enough data to work out a test size.';
  const lift = `a ${s.lever.label.toLowerCase()} of ${rate(s.from)} from ${rate(s.to)} (50% higher)`;
  const each = html`<b>${num(s.each)} ${s.unit}</b> per version, ${num(2 * s.each)} in total`;
  const cost = s.cost ? `: about ${money(round(s.cost), r.currency)}, ${num(s.times, s.times < 10 ? 1 : 0)}× what this campaign spent${
    s.days ? `, or about ${num(s.days)} days at its pace` : ''}` : '';
  return s.lever === p.focus
    ? html`To tell ${lift} with 95% confidence and 80% power takes about ${each}${cost}.`
    : html`There's no baseline yet (${leverText(p.focus, e)}), and a test size needs a rate above 0. For scale, telling ${lift} takes about ${each}${cost}.`;
}
