// One shared definition popover for the terms glossary.js marks. Hover or focus shows it; a click or tap keeps it open
// until a second tap, a click elsewhere or Esc. It is positioned in page coordinates, so it scrolls with the term.
import { TERMS } from './glossary.js';
import { THEORIES } from './theory.js';
import { t } from './format.js';

export function initPopover() {
  const tip = Object.assign(document.createElement('div'), { id: 'term-tip', role: 'tooltip', hidden: true });
  document.body.append(tip);
  let shownFor = null, pinned = false;

  function show(btn) {
    const d = TERMS[btn.dataset.term];
    if (!d) return;
    tip.replaceChildren(...[['b', t(d.term)], ['p', t(d.plain)], d.formula && ['p', t(d.formula), 'f'], d.why && ['p', t(d.why)],
      d.field && ['p', t('Meta field: {field}', { field: d.field }), 'f'],
      THEORIES[d.theory] && ['p', t('More in the Theory tab: {name}.', { name: t(THEORIES[d.theory].name) }), 'f']].filter(Boolean)
      .map(([tag, text, cls]) => Object.assign(document.createElement(tag), { textContent: text, className: cls || '' })));
    tip.hidden = false;
    const r = btn.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const below = r.bottom + 8 + h <= innerHeight || r.top < h + 8;
    tip.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8)) + scrollX}px`;
    tip.style.top = `${(below ? r.bottom + 6 : r.top - h - 6) + scrollY}px`;
    shownFor = btn;
  }
  function hide() { tip.hidden = true; shownFor = null; pinned = false; }

  document.addEventListener('mouseover', e => { const b = e.target.closest?.('.term'); if (b && !pinned) show(b); });
  document.addEventListener('mouseout', e => {
    const b = e.target.closest?.('.term');
    if (b && b === shownFor && !pinned && !b.contains(e.relatedTarget)) hide();
  });
  document.addEventListener('focusin', e => { if (e.target.matches?.('.term') && !pinned) show(e.target); });
  document.addEventListener('focusout', e => { if (e.target === shownFor) hide(); });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('.term');
    if (!b) return tip.contains(e.target) || hide();
    if (pinned && shownFor === b) return hide();
    show(b);
    pinned = true;
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && shownFor) hide(); });
  addEventListener('resize', () => shownFor && hide());
}
