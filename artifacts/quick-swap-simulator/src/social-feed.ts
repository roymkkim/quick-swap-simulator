import type { IconName } from '@/phosphor-icons';
import { setText } from '@/roll-text';

export const SOCIAL_HEADING_ID = 'layout-social-heading';

interface Post {
  author: string;
  avatar: string;
  avatarColor: string;
  ago: string;
  profit30d: string;
  text: string;
  /** Longer than the three lines that show at first. */
  long?: boolean;
  translation?: string;
  /** The trade behind a thesis. Comments have none. */
  trade?: {
    side: 'Buy' | 'Sell';
    entry: number;
    cost: number;
    holdTime: string;
    /** Set once the trade is closed; open trades follow the live price. */
    exit?: number;
  };
  reaction?: [string, number];
  copies: number;
}

/** Sample posts. The people are made up. */
const POSTS: Post[] = [
  {
    author: 'MellowHeron',
    avatar: '🪶',
    avatarColor: '#BFE3D0',
    ago: '2m ago',
    profit30d: '$1,204.18',
    text: 'Adding here. Buyers keep stepping in and each dip is getting shallower. I’m in from 0.00019 and I’ll trim a third at 0.0006. If it loses 0.00024 then I’m wrong and I’m out. No averaging down on this one.',
    long: true,
    trade: { side: 'Buy', entry: 0.00019, cost: 250, holdTime: '6d 4h' },
    reaction: ['🚀', 23],
    copies: 14,
  },
  {
    author: 'tidepool',
    avatar: '🐚',
    avatarColor: '#FFD3C2',
    ago: '5m ago',
    profit30d: '$38.02',
    text: 'that last candle 👀',
    reaction: ['🔥', 8],
    copies: 0,
  },
  {
    author: 'SlowCooker',
    avatar: '🍲',
    avatarColor: '#FFE29A',
    ago: '18m ago',
    profit30d: '-$86.40',
    text: 'Be careful up here. The top 10 wallets hold almost 29% and the token is less than a month old. Fun money only.',
    reaction: ['💯', 41],
    copies: 0,
  },
  {
    author: 'PixelMoth',
    avatar: '🦋',
    avatarColor: '#CFCBFF',
    ago: '26m ago',
    profit30d: '$212.75',
    text: 'Bought the breakout. Old high is 0.0009 and there isn’t much supply in between.',
    trade: { side: 'Buy', entry: 0.00031, cost: 120, holdTime: '2d 7h' },
    copies: 3,
  },
  {
    author: 'cometa_88',
    avatar: '☄️',
    avatarColor: '#C9E6FF',
    ago: '34m ago',
    profit30d: '$0.00',
    text: 'Llegué tarde pero me gusta la comunidad. ¿Alguien más sigue dentro?',
    translation:
      'I got here late but I like the community. Is anyone else still in?',
    reaction: ['🌕', 5],
    copies: 0,
  },
  {
    author: 'QuietKiln',
    avatar: '🏺',
    avatarColor: '#F3C9DA',
    ago: '1h ago',
    profit30d: '$540.11',
    text: 'Took profit. It can keep running, but I hit my target and I’m happy with that.',
    trade: {
      side: 'Sell',
      entry: 0.000204,
      exit: 0.000291,
      cost: 150,
      holdTime: '9d 1h',
    },
    reaction: ['👏', 12],
    copies: 6,
  },
];

interface FeedOptions {
  frameDocument: Document;
  symbol: string;
  color: Record<
    | 'text'
    | 'textAlt'
    | 'textMuted'
    | 'section'
    | 'border'
    | 'primary'
    | 'success'
    | 'successMuted'
    | 'error'
    | 'errorMuted',
    string
  >;
  formatPrice: (price: number) => string;
  makeTokenIcon: () => HTMLElement | null;
  makeIcon: (name: IconName, size: number, color: string) => HTMLElement;
  onCopyTrade: () => void;
}

/** The latest theses and comments about a token. */
export function makeSocialFeed({
  frameDocument,
  symbol,
  color,
  formatPrice,
  makeTokenIcon,
  makeIcon,
  onCopyTrade,
}: FeedOptions) {
  const updates: ((price: number) => void)[] = [];
  const make = <T extends keyof HTMLElementTagNameMap>(
    tag: T,
    styles: Partial<CSSStyleDeclaration>,
    ...children: (Node | string)[]
  ) => {
    const element = frameDocument.createElement(tag);
    Object.assign(element.style, styles);
    element.append(...children);
    return element;
  };
  const body = { fontSize: '14px', lineHeight: '20px' };
  const caption = { fontSize: '12px', lineHeight: '18px' };

  const makeTradeCard = (trade: NonNullable<Post['trade']>) => {
    const isBuy = trade.side === 'Buy';
    const profit = make('div', { ...body, fontWeight: '500' });
    const percent = make('div', caption);
    const showProfit = (price: number) => {
      const change = (trade.exit ?? price) / trade.entry - 1;
      const isGain = change >= 0;
      setText(
        profit,
        `${isGain ? '' : '-'}$${Math.abs(trade.cost * change).toFixed(2)}`,
      );
      setText(percent, `${isGain ? '+' : ''}${(change * 100).toFixed(2)}%`);
      profit.style.color = isGain ? color.success : color.error;
      percent.style.color = profit.style.color;
    };
    updates.push(showProfit);

    const icon = makeTokenIcon();
    if (icon) {
      Object.assign(icon.style, {
        width: '36px',
        height: '36px',
        flex: '0 0 36px',
      });
    }
    const header = make(
      'div',
      {
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        padding: '12px',
      },
      ...(icon ? [icon] : []),
      make(
        'div',
        { display: 'flex', flex: '1', alignItems: 'center', gap: '6px' },
        make('span', { ...body, fontWeight: '500', color: color.text }, symbol),
        make(
          'span',
          {
            ...caption,
            fontWeight: '500',
            padding: '1px 6px',
            borderRadius: '4px',
            background: isBuy ? color.successMuted : color.errorMuted,
            color: isBuy ? color.success : color.error,
          },
          trade.side,
        ),
      ),
      make('div', { textAlign: 'right' }, profit, percent),
    );

    const rows = [
      ['Entry', formatPrice(trade.entry)],
      ...(trade.exit ? [['Exit', formatPrice(trade.exit)]] : []),
      ['Hold time', trade.holdTime],
      ['Cost', `$${trade.cost.toFixed(2)}`],
    ].map(([label, value]) =>
      make(
        'div',
        { display: 'flex', justifyContent: 'space-between', padding: '3px 0' },
        make(
          'span',
          { ...caption, lineHeight: '20px', color: color.textAlt },
          label,
        ),
        make('span', { ...body, fontWeight: '500', color: color.text }, value),
      ),
    );
    const copyTrade = make(
      'button',
      {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        width: '100%',
        height: '40px',
        marginTop: '9px',
        borderRadius: '999px',
        background: color.section,
        color: color.text,
        ...body,
        fontWeight: '600',
      },
      makeIcon('swap_horiz', 16, color.text),
      'Copy trade',
    );
    copyTrade.type = 'button';
    copyTrade.addEventListener('click', onCopyTrade);

    return make(
      'div',
      {
        marginTop: '12px',
        border: `1px solid ${color.border}`,
        borderRadius: '16px',
      },
      header,
      make(
        'div',
        { borderTop: `1px dashed ${color.border}`, padding: '9px 12px 12px' },
        ...rows,
        copyTrade,
      ),
    );
  };

  const makeTextButton = (label: string, textColor: string) => {
    const button = make(
      'button',
      {
        display: 'block',
        marginTop: '2px',
        ...body,
        fontWeight: '500',
        color: textColor,
      },
      label,
    );
    button.type = 'button';
    return button;
  };

  const makeReactions = (post: Post) => {
    const [emoji, count] = post.reaction ?? ['🚀', 0];
    const pillStyle = {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '32px',
      borderRadius: '999px',
      border: `1px solid ${color.border}`,
    };
    const add = make(
      'button',
      { ...pillStyle, width: '32px' },
      makeIcon('add_reaction', 18, color.textAlt),
    );
    add.type = 'button';
    add.setAttribute('aria-label', `React with ${emoji}`);
    const total = make('span', {});
    const pill = make(
      'button',
      {
        ...pillStyle,
        gap: '6px',
        padding: '0 10px',
        ...caption,
        fontWeight: '500',
      },
      emoji,
      total,
    );
    pill.type = 'button';

    let reacted = false;
    const render = () => {
      const shown = count + (reacted ? 1 : 0);
      total.textContent = String(shown);
      pill.style.display = shown > 0 ? 'inline-flex' : 'none';
      pill.style.background = reacted ? color.section : 'transparent';
      pill.style.color = reacted ? color.text : color.textAlt;
      pill.setAttribute('aria-pressed', String(reacted));
      pill.setAttribute('aria-label', `${emoji} ${shown}`);
    };
    const toggle = () => {
      reacted = !reacted;
      render();
    };
    add.addEventListener('click', toggle);
    pill.addEventListener('click', toggle);
    render();

    return make(
      'div',
      {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        marginTop: '12px',
      },
      add,
      pill,
      make(
        'span',
        {
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          marginLeft: 'auto',
          ...body,
          color: color.textAlt,
        },
        makeIcon('swap_horiz', 16, color.textAlt),
        String(post.copies),
      ),
    );
  };

  const makePost = (post: Post, isFirst: boolean) => {
    const text = make(
      'p',
      { margin: '8px 0 0', whiteSpace: 'pre-line', ...body, color: color.text },
      post.text,
    );
    const content = make(
      'div',
      { flex: '1', minWidth: '0' },
      make(
        'div',
        { display: 'flex', alignItems: 'center', gap: '8px' },
        make(
          'span',
          { ...body, fontWeight: '600', color: color.text },
          post.author,
        ),
        make('span', { ...caption, color: color.textMuted }, post.ago),
        make(
          'span',
          { display: 'inline-flex', marginLeft: 'auto' },
          makeIcon('more_horiz', 20, color.textAlt),
        ),
      ),
      make(
        'div',
        { ...caption, color: color.textAlt },
        `${post.profit30d} P&L (30d)`,
      ),
      text,
    );

    if (post.long) {
      const clamp = {
        display: '-webkit-box',
        webkitBoxOrient: 'vertical',
        webkitLineClamp: '3',
        overflow: 'hidden',
      };
      Object.assign(text.style, clamp);
      const more = makeTextButton('See more', color.primary);
      more.addEventListener('click', () => {
        const isOpen = more.textContent === 'See less';
        if (isOpen) Object.assign(text.style, clamp);
        else Object.assign(text.style, { display: '', overflow: '' });
        more.textContent = isOpen ? 'See more' : 'See less';
      });
      content.append(more);
    }
    const { translation } = post;
    if (translation) {
      const translate = makeTextButton('See translation', color.textAlt);
      translate.addEventListener('click', () => {
        const isTranslated = translate.textContent === 'See original';
        text.textContent = isTranslated ? post.text : translation;
        translate.textContent = isTranslated
          ? 'See translation'
          : 'See original';
      });
      content.append(translate);
    }
    if (post.trade) content.append(makeTradeCard(post.trade));
    content.append(makeReactions(post));

    // As tall as the two lines beside it, from the top of the capitals down.
    const avatar = make(
      'div',
      {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 30px',
        width: '30px',
        height: '30px',
        marginTop: '5px',
        borderRadius: '999px',
        background: post.avatarColor,
        fontSize: '15px',
        lineHeight: '30px',
      },
      post.avatar,
    );
    avatar.setAttribute('aria-hidden', 'true');
    return make(
      'article',
      {
        display: 'flex',
        gap: '12px',
        padding: isFirst ? '0 16px 16px' : '16px',
        borderTop: isFirst ? '' : `1px solid ${color.border}`,
      },
      avatar,
      content,
    );
  };

  const heading = make(
    'div',
    {
      marginBottom: '16px',
      padding: '0 16px',
      color: color.text,
      fontSize: '20px',
      fontWeight: '500',
      lineHeight: '24px',
    },
    'Social',
  );
  heading.id = SOCIAL_HEADING_ID;

  return {
    element: make(
      'div',
      { fontFamily: 'Geist, sans-serif' },
      heading,
      ...POSTS.map((post, index) => makePost(post, index === 0)),
    ),
    update: (price: number) => updates.forEach((update) => update(price)),
  };
}
