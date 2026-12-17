/** 1 brings new characters up from below, -1 down from above. */
export type RollDirection = 1 | -1;

interface RunningRoll {
  target: string;
  finish: () => void;
}

const running = new WeakMap<HTMLElement, RunningRoll>();

/** The curve that the swap sheet's exchange rate rolls with. */
const ROLL = 'cubic-bezier(0.32, 0.72, 0, 1)';
/** Space between the characters on a reel, in em. */
const ROW = 1.2;
/**
 * The opening that characters roll through. It fades them at the top and
 * bottom; the padding keeps tails clear of the fade without moving anything.
 */
const WINDOW = {
  paddingBlock: '0.15em',
  marginBlock: '-0.15em',
  maskImage:
    'linear-gradient(to bottom, transparent, #000 0.24em, #000 calc(100% - 0.24em), transparent)',
};

const prefersReducedMotion = (element: HTMLElement) =>
  element.ownerDocument.defaultView?.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches ?? true;

/** Sets text at once. A roll already heading to the same text carries on. */
export function setText(element: HTMLElement, text: string) {
  const roll = running.get(element);
  if (roll?.target === text) return;
  roll?.finish();
  if (element.textContent !== text) element.textContent = text;
}

const isDigit = (character?: string) =>
  character !== undefined && /\d/.test(character);

/** What passes through a column, top to bottom, and where it starts and ends. */
function columnStrip(
  from: string | undefined,
  to: string | undefined,
  direction: RollDirection,
) {
  if (isDigit(from) && isDigit(to)) {
    // Digits count through every value between them, up or down.
    const low = Math.min(Number(from), Number(to));
    const high = Math.max(Number(from), Number(to));
    const strip = Array.from({ length: high - low + 1 }, (_, index) =>
      String(low + index),
    );
    return { strip, start: Number(from) - low, end: Number(to) - low };
  }
  const strip = direction === 1 ? [from, to] : [to, from];
  return direction === 1
    ? { strip, start: 0, end: 1 }
    : { strip, start: 1, end: 0 };
}

/** Rolls each character up or down to its next value, like a counter. */
export function rollText(
  element: HTMLElement,
  text: string,
  direction: RollDirection,
  align: 'start' | 'end' = 'start',
  /** A price that keeps ticking rolls its digits together, and sooner. */
  isTicking = false,
) {
  running.get(element)?.finish();
  const previous = element.textContent ?? '';
  if (previous === text) return;
  if (!previous || prefersReducedMotion(element)) {
    element.textContent = text;
    return;
  }

  const frameDocument = element.ownerDocument;
  const makeCharacter = (character = '') => {
    const span = frameDocument.createElement('span');
    span.textContent = character;
    span.style.display = 'inline-block';
    return span;
  };
  const measure = (value: string) => {
    const characters = Array.from(value, makeCharacter);
    element.replaceChildren(...characters);
    return characters.map((span) => span.getBoundingClientRect().width);
  };
  const previousWidths = measure(previous);
  const nextWidths = measure(text);

  // Pairs characters from the edge that stays put.
  const count = Math.max(previous.length, text.length);
  const previousOffset = align === 'end' ? count - previous.length : 0;
  const nextOffset = align === 'end' ? count - text.length : 0;
  const animations: Animation[] = [];
  const columns = Array.from({ length: count }, (_, index) => {
    const from: string | undefined = previous[index - previousOffset];
    const to: string | undefined = text[index - nextOffset];
    const { strip, start, end } = columnStrip(from, to, direction);

    const column = frameDocument.createElement('span');
    Object.assign(column.style, {
      position: 'relative',
      display: 'inline-block',
    });
    // Holds the column's height and baseline.
    const holder = makeCharacter(to ?? from);
    holder.style.visibility = 'hidden';
    const reel = frameDocument.createElement('span');
    Object.assign(reel.style, { position: 'absolute', top: '0', left: '0' });
    strip.forEach((character, position) => {
      const span = makeCharacter(character);
      Object.assign(span.style, {
        position: 'absolute',
        top: `${position * ROW}em`,
        left: '0',
      });
      reel.append(span);
    });
    column.append(holder, reel);

    const timing = {
      duration: isTicking ? 420 : 560,
      delay: isTicking ? 0 : index * 24,
      easing: ROLL,
      fill: 'both',
    } as const;
    const widthOf = (widths: number[], position: number) =>
      `${widths[position] ?? 0}px`;
    animations.push(
      column.animate(
        [
          { width: widthOf(previousWidths, index - previousOffset) },
          { width: widthOf(nextWidths, index - nextOffset) },
        ],
        timing,
      ),
    );
    if (from !== to) {
      animations.push(
        reel.animate(
          [
            { transform: `translateY(${-start * ROW}em)` },
            { transform: `translateY(${-end * ROW}em)` },
          ],
          timing,
        ),
      );
    }
    if (from === undefined || to === undefined) {
      const isLeaving = to === undefined;
      animations.push(
        column.animate(
          [{ opacity: isLeaving ? 1 : 0 }, { opacity: isLeaving ? 0 : 1 }],
          {
            duration: 200,
            delay: isLeaving ? 0 : timing.delay,
            fill: 'both',
          },
        ),
      );
    }
    return column;
  });
  element.replaceChildren(...columns);
  Object.assign(element.style, WINDOW);

  const finish = () => {
    if (running.get(element) !== roll) return;
    running.delete(element);
    animations.forEach((animation) => animation.cancel());
    Object.keys(WINDOW).forEach((property) => {
      Object.assign(element.style, { [property]: '' });
    });
    element.textContent = text;
  };
  const roll: RunningRoll = { target: text, finish };
  running.set(element, roll);
  // Canceling rejects these promises, which only happens after finishing.
  Promise.all(animations.map((animation) => animation.finished)).then(
    finish,
    () => undefined,
  );
}

/** Eases in a caption that has just replaced another one. */
export function slideIn(element: HTMLElement, direction: RollDirection) {
  if (prefersReducedMotion(element)) return;
  element.animate(
    [
      { opacity: 0, transform: `translateY(${6 * direction}px)` },
      { opacity: 1, transform: 'translateY(0)' },
    ],
    { duration: 360, delay: 60, easing: ROLL, fill: 'backwards' },
  );
}
