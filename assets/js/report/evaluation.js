// Section 3, Evaluation: what to keep, what to fix, and the one test to run next, with how big it needs to be.
import { html, num, money, kv } from './format.js';
import { analysis, leverText, rate, cap } from './rules.js';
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
        ? html`<p><b>${cap(p.variable)}.</b></p><p>${p.hypothesis}</p>` : html`<p class="mut">Not enough data to pick a test yet.</p>`}</article></div>
    ${p ? nextTest(p, r, e) : ''}
    ${pick('note').length ? html`<h3 class="h">Also worth doing</h3><div class="card"><ul class="list">${pick('note').map(item)}</ul></div>` : ''}
    ${a.insights.filter(i => i.section === 'evaluation').map(insightCard)}`;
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
