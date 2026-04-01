export const SUPPORTED_TOKENS = [
  { symbol: 'SOL', name: 'Solana', decimals: 9, route: 'direct', icon: '◎' },
  { symbol: 'USDC', name: 'USD Coin', decimals: 6, route: 'direct', icon: '$' },
  { symbol: 'USDT', name: 'Tether USD', decimals: 6, route: 'direct', icon: '₮' },
  { symbol: 'JitoSOL', name: 'Jito Staked SOL', decimals: 9, route: 'direct', icon: '⚡' },
  { symbol: 'JupSOL', name: 'Jupiter Staked SOL', decimals: 9, route: 'direct', icon: '♃' },
  { symbol: 'JUP', name: 'Jupiter', decimals: 6, route: 'direct', icon: '♃' },
  { symbol: 'JLP', name: 'Jupiter Perps LP', decimals: 6, route: 'direct', icon: '📊' },
  { symbol: 'cbBTC', name: 'Coinbase Wrapped BTC', decimals: 8, route: 'direct', icon: '₿' },
  { symbol: 'mSOL', name: 'Marinade Staked SOL', decimals: 9, route: 'direct', icon: '🌊' },
  { symbol: 'bSOL', name: 'BlazeStake Staked SOL', decimals: 9, route: 'direct', icon: '🔥' },
  { symbol: 'INF', name: 'Infinity by Sanctum', decimals: 9, route: 'sanctum_lst', icon: '∞' },
  { symbol: 'laineSOL', name: 'Laine Staked SOL', decimals: 9, route: 'sanctum_lst', icon: 'ℓ' },
] as const;

export const formatAmount = (amount: number, decimals = 2): string => {
  if (amount >= 1_000_000_000_000) return `${(amount / 1_000_000_000_000).toFixed(decimals)}T`;
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(decimals)}B`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(decimals)}M`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(decimals)}K`;
  return amount.toFixed(decimals);
};

export const formatUsd = (amount: number): string => {
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1)}K`;
  if (amount > 0) return `$${amount.toFixed(0)}`;
  return '';
};

export const formatPct = (pct: number): string => {
  return `${pct.toFixed(pct < 0.01 ? 4 : 2)}%`;
};

export const formatFee = (bps: number): string => {
  return `${(bps / 100).toFixed(2)}%`;
};
