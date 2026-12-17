/** 1 rolls upward to the next value, -1 rolls back down. */
export type RollDirection = 1 | -1;

interface RunningRoll {
  target: string;
  finish: () => void;
}

const running = new WeakMap<HTMLElement, RunningRoll>();

const SETTLE = 'cubic-bezier(0.2, 1.25, 0.35, 1)';
const GLIDE = 'cubic-bezier(0.22, 1, 0.36, 1)';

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

/**
 * Swaps one value for another, character by character: the old one lifts away
 * while the new one settles in behind it.
 */
export function rollText(
  element: HTMLElement,
  text: string,
  direction: RollDirection,
  align: 'start' | 'end' = 'start',
) {
  running.get(element)?.finish();
  const previous = element.textContent ?? '';
  if (previous === text) return;
  if (!previous || prefersReducedMotion(element)) {
    element.textContent = text;
    return;
  }

  const frameDocument = element.ownerDocument;
  const makeLayer = (value: string) => {
    const layer = frameDocument.createElement('span');
    layer.style.display = 'inline-block';
    layer.style.whiteSpace = 'pre';
    const characters = Array.from(value, (character) => {
      const span = frameDocument.createElement('span');
      span.textContent = character;
      span.style.display = 'inline-block';
      return span;
    });
    layer.append(...characters);
    return { layer, characters };
  };

  const previousWidth = element.getBoundingClientRect().width;
  element.textContent = text;
  const nextWidth = element.getBoundingClientRect().width;

  const incoming = makeLayer(text);
  const outgoing = makeLayer(previous);
  outgoing.layer.setAttribute('aria-hidden', 'true');
  Object.assign(outgoing.layer.style, {
    position: 'absolute',
    top: '0',
    [align === 'start' ? 'left' : 'right']: '0',
    pointerEvents: 'none',
  });
  element.replaceChildren(incoming.layer, outgoing.layer);

  const hidden = (offset: number) => ({
    opacity: 0,
    filter: 'blur(4px)',
    transform: `translateY(${offset}em)`,
  });
  const shown = { opacity: 1, filter: 'blur(0)', transform: 'translateY(0)' };
  const animations = [
    ...outgoing.characters.map((span, index) =>
      span.animate([shown, hidden(-0.45 * direction)], {
        duration: 180,
        delay: index * 6,
        easing: 'cubic-bezier(0.4, 0, 1, 1)',
        fill: 'both',
      }),
    ),
    ...incoming.characters.map((span, index) =>
      span.animate([hidden(0.45 * direction), shown], {
        duration: 440,
        delay: 50 + index * 22,
        easing: SETTLE,
        fill: 'both',
      }),
    ),
  ];
  if (align === 'start') {
    // Lets whatever follows the value glide along instead of jumping.
    animations.push(
      element.animate(
        [{ width: `${previousWidth}px` }, { width: `${nextWidth}px` }],
        {
          duration: 420,
          // When shrinking, the old characters get out of the way first.
          delay: nextWidth < previousWidth ? 120 : 0,
          easing: GLIDE,
          fill: 'backwards',
        },
      ),
    );
  }

  const finish = () => {
    if (running.get(element) !== roll) return;
    running.delete(element);
    animations.forEach((animation) => animation.cancel());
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
    { duration: 360, delay: 60, easing: GLIDE, fill: 'backwards' },
  );
}
