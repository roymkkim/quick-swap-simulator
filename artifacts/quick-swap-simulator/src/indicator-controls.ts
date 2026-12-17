import {
  INDICATORS,
  indicatorOf,
  type Indicator,
  type IndicatorId,
  type IndicatorState,
  type OptionField,
  type OptionValue,
} from '@/indicators';
import type { IconName } from '@/phosphor-icons';

export const INDICATOR_ROW_ID = 'layout-indicator-row';

type ColorName =
  | 'text'
  | 'textAlt'
  | 'section'
  | 'onSheet'
  | 'sheet'
  | 'border'
  | 'overlay'
  | 'success'
  | 'inverse'
  | 'primary';

interface ControlOptions {
  frameDocument: Document;
  /** The phone's screen, which the sheets cover. */
  screen: HTMLElement;
  color: Record<ColorName, string>;
  /** Colors of an indicator's lines, in order. */
  lineColors: string[];
  makeIcon: (
    name: IconName,
    size: number,
    color: string,
    phosphorSize?: number,
  ) => HTMLElement;
  state: IndicatorState;
  onChange: () => void;
  onReset: (id: IndicatorId) => void;
  onChartMode: (mode: 'line' | 'candles') => void;
  /** Asks for the part of the chart above the settings to be in view. */
  onOpenSettings: (id: IndicatorId, sheetHeight: number) => void;
}

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

/**
 * Ways to choose indicators: a row of them above the chart, and a sheet that
 * lists them. Both lead to a second sheet with one indicator's settings.
 */
export function makeIndicatorControls({
  frameDocument,
  screen,
  color,
  lineColors,
  makeIcon,
  state,
  onChange,
  onReset,
  onChartMode,
  onOpenSettings,
}: ControlOptions) {
  const make = <T extends keyof HTMLElementTagNameMap>(
    tag: T,
    styles: Partial<CSSStyleDeclaration>,
    ...children: (Node | string)[]
  ) => {
    const element = frameDocument.createElement(tag);
    Object.assign(element.style, styles);
    element.append(...children);
    if (element instanceof Object && tag === 'button') {
      (element as HTMLButtonElement).type = 'button';
    }
    return element;
  };
  const reduceMotion = frameDocument.defaultView?.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  const body = { fontSize: '16px', fontWeight: '500', lineHeight: '24px' };

  const makeToggle = (
    label: string,
    isOn: boolean,
    onToggle: (next: boolean) => void,
  ) => {
    const knob = make('span', {
      width: '20px',
      height: '20px',
      borderRadius: '999px',
      background: isOn ? color.inverse : color.textAlt,
      transform: isOn ? 'translateX(16px)' : '',
      transition: `transform 200ms ${EASE}`,
    });
    const toggle = make(
      'button',
      {
        display: 'flex',
        alignItems: 'center',
        flex: '0 0 40px',
        width: '40px',
        height: '24px',
        padding: '2px',
        borderRadius: '999px',
        background: isOn ? color.success : color.onSheet,
        transition: 'background 200ms ease',
      },
      knob,
    );
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-checked', String(isOn));
    toggle.setAttribute('aria-label', label);
    toggle.addEventListener('click', (event) => {
      event.stopPropagation();
      const next = toggle.getAttribute('aria-checked') !== 'true';
      toggle.setAttribute('aria-checked', String(next));
      toggle.style.background = next ? color.success : color.onSheet;
      knob.style.background = next ? color.inverse : color.textAlt;
      knob.style.transform = next ? 'translateX(16px)' : '';
      onToggle(next);
    });
    return toggle;
  };

  const makeIconButton = (label: string, icon: HTMLElement) => {
    const button = make(
      'button',
      {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 24px',
        width: '24px',
        height: '24px',
      },
      icon,
    );
    button.setAttribute('aria-label', label);
    return button;
  };

  // Sheets
  const overlay = make('div', {
    position: 'absolute',
    inset: '0',
    zIndex: '80',
    display: 'none',
    overflow: 'hidden',
    fontFamily: 'Geist, sans-serif',
    transition: reduceMotion ? 'none' : 'background 240ms ease',
  });
  const makeSheet = () => {
    const sheet = make('section', {
      position: 'absolute',
      left: '0',
      right: '0',
      bottom: '0',
      maxHeight: '78%',
      overflowY: 'auto',
      padding: '16px 16px 40px',
      borderRadius: '24px 24px 0 0',
      borderTop: `1px solid ${color.border}`,
      background: color.sheet,
      color: color.text,
      boxSizing: 'border-box',
      transform: 'translateY(100%)',
      visibility: 'hidden',
      scrollbarWidth: 'none',
    });
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    overlay.append(sheet);
    return sheet;
  };
  const listSheet = makeSheet();
  const detailSheet = makeSheet();
  screen.append(overlay);

  let hideTimer: number | undefined;
  let opener: HTMLElement | null = null;
  /** Whether Back returns to the list, or there is no list to return to. */
  let cameFromList = false;

  const place = (sheet: HTMLElement, shown: boolean) => {
    // Visible at once when opening, so it can take focus; hidden after closing.
    sheet.style.transition = reduceMotion
      ? 'none'
      : `transform 300ms ${EASE}, visibility 0s ${shown ? 0 : 300}ms`;
    sheet.style.transform = shown ? 'translateY(0)' : 'translateY(100%)';
    sheet.style.visibility = shown ? 'visible' : 'hidden';
  };
  const show = (sheet: HTMLElement) => {
    frameDocument.defaultView?.clearTimeout(hideTimer);
    if (overlay.style.display === 'none') {
      opener = frameDocument.activeElement as HTMLElement | null;
      overlay.style.display = 'block';
      overlay.getBoundingClientRect();
    }
    // The settings leave the chart undimmed, so each change is easy to see.
    overlay.style.background =
      sheet === listSheet ? color.overlay : 'transparent';
    place(listSheet, sheet === listSheet);
    place(detailSheet, sheet === detailSheet);
    sheet.scrollTop = 0;
    sheet.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  };
  const close = () => {
    overlay.style.background = 'transparent';
    place(listSheet, false);
    place(detailSheet, false);
    hideTimer = frameDocument.defaultView?.setTimeout(
      () => {
        overlay.style.display = 'none';
      },
      reduceMotion ? 0 : 300,
    );
    opener?.focus({ preventScroll: true });
  };
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && overlay.style.display !== 'none') close();
  };
  frameDocument.addEventListener('keydown', closeOnEscape);

  const makeHeader = (title: string, onBack?: () => void) => {
    const closeButton = makeIconButton(
      'Close',
      makeIcon('close', 16, color.text),
    );
    closeButton.addEventListener('click', close);
    const header = make('div', {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      minHeight: '32px',
      marginBottom: '8px',
    });
    if (onBack) {
      const back = makeIconButton(
        'Back to indicators',
        makeIcon('chevron_left', 24, color.text),
      );
      back.style.marginLeft = '-6px';
      back.addEventListener('click', onBack);
      header.append(back);
    }
    const heading = make(
      'h2',
      { flex: '1', fontSize: '16px', fontWeight: '600', lineHeight: '24px' },
      title,
    );
    header.append(heading, closeButton);
    return header;
  };

  const setOn = (id: IndicatorId, on: boolean) => {
    state[id].on = on;
    onChange();
  };

  const openList = () => {
    listSheet.setAttribute('aria-label', 'Indicators');
    listSheet.replaceChildren(
      makeHeader('Indicators'),
      ...INDICATORS.map(({ id, name, description }) => {
        const open = make(
          'button',
          {
            display: 'flex',
            flex: '1',
            flexDirection: 'column',
            alignItems: 'flex-start',
            minWidth: '0',
            textAlign: 'left',
          },
          make('span', { ...body, color: color.text }, name),
          make(
            'span',
            { color: color.textAlt, fontSize: '14px', lineHeight: '20px' },
            description,
          ),
        );
        open.addEventListener('click', () => openDetail(id, true));
        const more = makeIconButton(
          `${name} settings`,
          makeIcon('chevron_right', 20, color.textAlt, 16),
        );
        more.addEventListener('click', () => openDetail(id, true));
        return make(
          'div',
          {
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            minHeight: '64px',
          },
          open,
          makeToggle(`Show ${name}`, state[id].on, (on) => setOn(id, on)),
          more,
        );
      }),
    );
    show(listSheet);
  };

  const makeField = (indicator: Indicator, field: OptionField) => {
    const { options } = state[indicator.id];
    const set = (key: string, value: OptionValue) => {
      options[key] = value;
      // Changing a setting is a request to see it.
      state[indicator.id].on = true;
      onChange();
      const shown = detailSheet.querySelector('[data-show] [role="switch"]');
      if (shown?.getAttribute('aria-checked') === 'false') {
        openDetail(indicator.id, cameFromList);
      }
    };
    const label = make(
      'span',
      { display: 'flex', flex: '1', alignItems: 'center', gap: '8px' },
      field.label,
    );
    const row = make(
      'div',
      {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        minHeight: '52px',
        fontSize: '16px',
        lineHeight: '24px',
      },
      label,
    );

    if (field.kind === 'toggle') {
      row.append(
        makeToggle(field.label, Boolean(options[field.key]), (on) =>
          set(field.key, on),
        ),
      );
      return row;
    }
    if (field.kind === 'choice') {
      const group = make('div', {
        display: 'flex',
        gap: '2px',
        padding: '2px',
        borderRadius: '999px',
        background: color.onSheet,
      });
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', field.label);
      const render = () =>
        group.replaceChildren(
          ...field.choices.map(([value, text]) => {
            const isActive = options[field.key] === value;
            const choice = make(
              'button',
              {
                height: '32px',
                padding: '0 12px',
                borderRadius: '999px',
                background: isActive ? color.sheet : 'transparent',
                color: isActive ? color.text : color.textAlt,
                fontSize: '14px',
                fontWeight: '500',
              },
              text,
            );
            choice.setAttribute('aria-pressed', String(isActive));
            choice.addEventListener('click', () => {
              set(field.key, value);
              render();
            });
            return choice;
          }),
        );
      render();
      row.append(group);
      return row;
    }

    const { key, min, max, step = 1, toggle } = field;
    if (field.color !== undefined) {
      label.prepend(
        make('span', {
          width: '12px',
          height: '3px',
          borderRadius: '999px',
          background: lineColors[field.color],
        }),
      );
    }
    const input = make('input', {
      width: '44px',
      background: 'transparent',
      color: color.text,
      textAlign: 'center',
      ...body,
    });
    input.inputMode = step < 1 ? 'decimal' : 'numeric';
    input.value = String(options[key]);
    input.setAttribute('aria-label', field.label);
    const commit = (value: number) => {
      const next = Number.isFinite(value)
        ? Math.min(max, Math.max(min, Math.round(value / step) * step))
        : (options[key] as number);
      input.value = String(next);
      if (next !== options[key]) set(key, next);
    };
    input.addEventListener('change', () => commit(Number(input.value)));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') input.blur();
    });
    const makeStep = (name: string, icon: IconName, change: number) => {
      const button = make(
        'button',
        {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '32px',
          height: '32px',
          borderRadius: '8px',
          background: color.onSheet,
        },
        makeIcon(icon, 16, color.text),
      );
      button.setAttribute('aria-label', `${name} ${field.label}`);
      button.addEventListener('click', () =>
        commit((options[key] as number) + change),
      );
      return button;
    };
    const stepper = make(
      'div',
      {
        display: 'flex',
        alignItems: 'center',
        transition: 'opacity 160ms ease',
      },
      makeStep('Decrease', 'remove', -step),
      input,
      makeStep('Increase', 'add', step),
    );
    row.append(stepper);
    if (toggle) {
      const dim = () => {
        const isOn = Boolean(options[toggle]);
        stepper.style.opacity = isOn ? '1' : '0.4';
        stepper.inert = !isOn;
      };
      dim();
      row.append(
        makeToggle(`Show ${field.label}`, Boolean(options[toggle]), (on) => {
          set(toggle, on);
          dim();
        }),
      );
    }
    return row;
  };

  const openDetail = (id: IndicatorId, fromList = false) => {
    const indicator = indicatorOf(id);
    cameFromList = fromList;
    detailSheet.setAttribute('aria-label', indicator.name);
    const shown = make(
      'div',
      {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: '52px',
        marginBottom: '4px',
        borderBottom: `1px solid ${color.border}`,
        fontSize: '16px',
        lineHeight: '24px',
      },
      'Show on chart',
      makeToggle('Show on chart', state[id].on, (on) => setOn(id, on)),
    );
    shown.dataset.show = '';
    const reset = make(
      'button',
      {
        display: 'block',
        margin: '12px auto 0',
        padding: '8px 12px',
        color: color.primary,
        fontSize: '14px',
        fontWeight: '500',
        lineHeight: '20px',
      },
      'Reset to default',
    );
    reset.addEventListener('click', () => {
      onReset(id);
      openDetail(id, fromList);
    });
    detailSheet.replaceChildren(
      makeHeader(indicator.name, fromList ? openList : undefined),
      shown,
      ...indicator.fields.map((field) => makeField(indicator, field)),
      reset,
    );
    show(detailSheet);
    onOpenSettings(id, detailSheet.offsetHeight);
  };

  // Row above the chart
  const chips = make('div', {
    display: 'flex',
    flex: '1',
    alignItems: 'center',
    gap: '14px',
    minWidth: '0',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    maskImage: 'linear-gradient(to right, #000 calc(100% - 16px), transparent)',
    paddingRight: '16px',
  });
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Indicators');
  const modes = make('div', {
    display: 'flex',
    flexShrink: '0',
    gap: '2px',
    padding: '2px',
    borderRadius: '999px',
    background: color.section,
  });
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Chart type');
  const row = make(
    'div',
    {
      display: 'none',
      alignItems: 'center',
      gap: '4px',
      height: '36px',
      padding: '0 16px',
      fontFamily: 'Geist, sans-serif',
    },
    chips,
    modes,
  );
  row.id = INDICATOR_ROW_ID;

  const renderRow = (chartMode: 'line' | 'candles', isLive: boolean) => {
    const scrolled = chips.scrollLeft;
    chips.replaceChildren(
      ...INDICATORS.flatMap(({ id, short, name }, index) => {
        // LIVE has no indicators, so none of them look on there.
        const isOn = state[id].on && !isLive;
        const label = make(
          'button',
          {
            height: '36px',
            color: isOn ? color.text : color.textAlt,
            fontSize: '14px',
            fontWeight: isOn ? '600' : '500',
            lineHeight: '20px',
          },
          short,
        );
        label.setAttribute('aria-pressed', String(isOn));
        label.setAttribute('aria-label', name);
        label.addEventListener('click', () =>
          setOn(id, isLive ? true : !state[id].on),
        );
        const chip = make(
          'span',
          { display: 'inline-flex', flexShrink: '0', alignItems: 'center' },
          label,
        );
        if (isOn) {
          const arrow = makeIcon('chevron_right', 18, color.textAlt, 12);
          arrow.style.transform = 'rotate(90deg)';
          const settings = make(
            'button',
            {
              display: 'inline-flex',
              alignItems: 'center',
              height: '36px',
              padding: '0 2px',
              marginRight: '-6px',
            },
            arrow,
          );
          settings.setAttribute('aria-label', `${name} settings`);
          settings.addEventListener('click', () => openDetail(id));
          chip.append(settings);
        }
        const isFirstPane =
          INDICATORS[index].placement === 'pane' &&
          INDICATORS[index - 1]?.placement === 'price';
        return isFirstPane
          ? [
              make('span', {
                flex: '0 0 1px',
                height: '14px',
                background: color.border,
              }),
              chip,
            ]
          : [chip];
      }),
    );
    chips.scrollLeft = scrolled;

    modes.replaceChildren(
      ...(
        [
          ['line', 'show_chart', 'Line chart'],
          ['candles', 'candlestick_chart', 'Candlestick chart'],
        ] as const
      ).map(([mode, icon, label]) => {
        const isActive = mode === chartMode;
        const button = make(
          'button',
          {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '36px',
            height: '28px',
            borderRadius: '999px',
            background: isActive ? color.onSheet : 'transparent',
          },
          makeIcon(icon, 18, isActive ? color.text : color.textAlt, 16),
        );
        button.setAttribute('aria-label', label);
        button.setAttribute('aria-pressed', String(isActive));
        button.addEventListener('click', () => {
          if (!isActive) onChartMode(mode);
        });
        return button;
      }),
    );
  };

  return {
    row,
    renderRow,
    openList,
    destroy() {
      frameDocument.defaultView?.clearTimeout(hideTimer);
      frameDocument.removeEventListener('keydown', closeOnEscape);
      overlay.remove();
      row.remove();
    },
  };
}
