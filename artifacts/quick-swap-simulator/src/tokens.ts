import type { BlockId } from '@/layout-config';

export type TokenId = 'eth' | 'moonboy';

export interface Token {
  id: TokenId;
  name: string;
  symbol: string;
  network: string;
  networkIcon: string;
  address: string;
  shortAddress: string;
  price: number;
  /** Decimal places that the price is shown with. */
  decimals: number;
  supply: number;
  volume24h: number;
  /** What today's change is measured from. */
  openToday: number;
  balance: number;
  /** What the sample position was bought at. */
  averageCost: number;
  /** The price moves on its own, and the chart opens on LIVE. */
  live: boolean;
  hiddenBlocks: BlockId[];
}

export const TOKENS: Record<TokenId, Token> = {
  /** Market cap and volume from CoinGecko, December 17, 2026, 15:23 UTC. */
  eth: {
    id: 'eth',
    name: 'Ethereum',
    symbol: 'ETH',
    network: 'Ethereum',
    networkIcon: 'eth-network.png',
    address: '0x12C7e...q135f',
    shortAddress: '0x12C7e...q135f',
    price: 2255.8,
    decimals: 2,
    supply: 179_130_672_547 / 2255.8,
    volume24h: 12_647_430_458,
    openToday: 2255.8 / 1.0131,
    balance: 0.4424,
    averageCost: 2226.63,
    live: false,
    hiddenBlocks: ['social'],
  },
  /**
   * Starting figures from Phantom's token page, December 17, 2026. The price
   * is simulated from there.
   */
  moonboy: {
    id: 'moonboy',
    name: 'MoonBoy',
    symbol: 'MOONBOY',
    network: 'Solana',
    networkIcon: 'solana-network.png',
    address: 'GXjSWDoMQkDEbhon9ALxz8chUUsVKg3x8V3NajjDpump',
    shortAddress: 'GXjSW...Dpump',
    price: 0.00028661,
    decimals: 8,
    supply: 972_110_000,
    volume24h: 24_000,
    openToday: 0.00027534,
    balance: 1_250_000,
    averageCost: 0.00021405,
    live: true,
    hiddenBlocks: ['perps', 'earnings'],
  },
};

/** The app names the phone's frame after the token, before it loads. */
const FRAME_PREFIX = 'token-';
export const frameNameFor = (token: TokenId) => `${FRAME_PREFIX}${token}`;
export const tokenOfFrame = (frameWindow: Window | null | undefined) =>
  TOKENS[frameWindow?.name === frameNameFor('moonboy') ? 'moonboy' : 'eth'];
