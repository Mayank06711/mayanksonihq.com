// Read more: long text shows a few lines (the browser adds the "…") and a small button opens the
// rest in place. Nothing is removed: the full text stays in the page for search engines, the AI
// and screen readers. The shortening CSS only applies under html.js, so without JS all text shows.
//
// Two kinds:
//   .clamp             one paragraph cut to --lines lines. Its button appears only when the text
//                      really runs longer than that, and is re-checked when the width changes.
//   [data-more-group]  a block whose .more-detail parts stay hidden until the button is pressed.
//                      The button goes after the element marked data-more-after (or the last child).

let count = 0;

const LABEL_MORE = 'Read more <span aria-hidden="true">↓</span>';
const LABEL_LESS = 'Read less <span aria-hidden="true">↑</span>';

function makeButton(target: HTMLElement): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'more';
  if (!target.id) target.id = `more-${++count}`;
  b.setAttribute('aria-controls', target.id);
  b.setAttribute('aria-expanded', 'false');
  b.innerHTML = LABEL_MORE;
  b.addEventListener('click', () => {
    const open = target.classList.toggle('open');
    b.setAttribute('aria-expanded', String(open));
    b.innerHTML = open ? LABEL_LESS : LABEL_MORE;
  });
  return b;
}

export function initReadMore() {
  const clamps = new Map<HTMLElement, HTMLButtonElement>();
  document.querySelectorAll<HTMLElement>('.clamp').forEach((el) => {
    const b = makeButton(el);
    b.hidden = true;
    el.after(b);
    clamps.set(el, b);
  });

  const measure = () => {
    clamps.forEach((b, el) => {
      if (el.classList.contains('open')) return;
      b.hidden = el.scrollHeight <= el.clientHeight + 2;
    });
  };
  measure();
  // the web font changes line lengths once it arrives
  document.fonts?.ready.then(measure);
  let t = 0;
  addEventListener('resize', () => {
    clearTimeout(t);
    t = window.setTimeout(measure, 150);
  });

  document.querySelectorAll<HTMLElement>('[data-more-group]').forEach((g) => {
    if (!g.querySelector('.more-detail')) return;
    const anchor = g.querySelector<HTMLElement>('[data-more-after]') ?? (g.lastElementChild as HTMLElement);
    anchor.after(makeButton(g));
  });
}
