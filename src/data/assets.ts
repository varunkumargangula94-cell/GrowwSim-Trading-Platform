import {
  AssetDefinition,
  IndicatorConfig,
  PatternType,
  PortfolioState,
  TradingStrategyRule,
  UserPreferences,
  UserWorkspaceData,
} from '../types/trading';

/**
 * Curated multi-asset universe covering Stocks, Bonds, and Cryptocurrencies
 * for simulated trading, comparison, and analytics.
 */
export const MARKET_ASSETS: AssetDefinition[] = [
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries',
    category: 'stock',
    basePrice: 2840,
    volatility: 0.012,
    drift: 0.0003,
    color: '#10b981',
    description: 'Large-cap diversified energy, retail, and telecom equity',
  },
  {
    symbol: 'TCS',
    name: 'Tata Consultancy Services',
    category: 'stock',
    basePrice: 4120,
    volatility: 0.01,
    drift: 0.00025,
    color: '#3b82f6',
    description: 'Leading IT services & enterprise consulting stock',
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd',
    category: 'stock',
    basePrice: 1745,
    volatility: 0.011,
    drift: 0.0002,
    color: '#6366f1',
    description: 'Benchmark private-sector banking & financial equity',
  },
  {
    symbol: 'INFY',
    name: 'Infosys Ltd',
    category: 'stock',
    basePrice: 1890,
    volatility: 0.013,
    drift: 0.00025,
    color: '#06b6d4',
    description: 'Global digital transformation & technology equity',
  },
  {
    symbol: 'GOI-10Y',
    name: '10Y Govt Treasury Bond',
    category: 'bond',
    basePrice: 102.5,
    volatility: 0.0025,
    drift: 0.00005,
    color: '#f59e0b',
    description: 'Low-volatility sovereign fixed-income bond benchmark',
  },
  {
    symbol: 'CORP-AAA',
    name: 'AAA Corporate Bond Index',
    category: 'bond',
    basePrice: 108.2,
    volatility: 0.0032,
    drift: 0.00008,
    color: '#eab308',
    description: 'Investment-grade corporate debt instrument index',
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin (Simulated)',
    category: 'crypto',
    basePrice: 78500,
    volatility: 0.024,
    drift: 0.00045,
    color: '#f97316',
    description: 'High-beta decentralized digital store of value',
  },
  {
    symbol: 'ETH',
    name: 'Ethereum (Simulated)',
    category: 'crypto',
    basePrice: 3420,
    volatility: 0.028,
    drift: 0.0004,
    color: '#a855f7',
    description: 'Smart-contract blockchain network token',
  },
];

export const ALL_PATTERN_TYPES: PatternType[] = [
  'Hammer',
  'Inverted Hammer',
  'Doji',
  'Bullish Engulfing',
  'Bearish Engulfing',
  'Morning Star',
  'Evening Star',
];

export const DEFAULT_INDICATORS: IndicatorConfig[] = [
  { id: 'ind-sma-20', type: 'SMA', period: 20, color: '#38bdf8', enabled: true },
  { id: 'ind-sma-50', type: 'SMA', period: 50, color: '#f59e0b', enabled: false },
  { id: 'ind-ema-12', type: 'EMA', period: 12, color: '#a855f7', enabled: false },
  { id: 'ind-bb-20', type: 'BB', period: 20, stdDev: 2, color: '#ec4899', enabled: false },
  { id: 'ind-rsi-14', type: 'RSI', period: 14, color: '#22c55e', enabled: true },
];

export const DEFAULT_STRATEGIES: TradingStrategyRule[] = [
  {
    id: 'strat-sma-cross',
    name: 'Buy Breakout Above 50-MA',
    symbol: 'RELIANCE',
    action: 'BUY',
    condition: 'PRICE_ABOVE_SMA',
    threshold: 50,
    quantity: 2,
    enabled: false,
  },
  {
    id: 'strat-rsi-overbought',
    name: 'Take Profit RSI > 70',
    symbol: 'BTC',
    action: 'SELL',
    condition: 'RSI_ABOVE',
    threshold: 70,
    quantity: 1,
    enabled: false,
  },
];

export const DEFAULT_PORTFOLIO: PortfolioState = {
  cashBalance: 1000000, // ₹10,00,000 simulated starting capital
  initialCash: 1000000,
  holdings: {},
  tradeHistory: [],
  totalRealizedPnl: 0,
  totalFeesPaid: 0,
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  activeTab: 'trade',
  primarySymbol: 'RELIANCE',
  chartStyle: 'candlestick',
  selectedTimeframe: '1H',
  compareAssets: [
    { symbol: 'RELIANCE', visible: true, chartType: 'line' },
    { symbol: 'GOI-10Y', visible: true, chartType: 'line' },
    { symbol: 'BTC', visible: true, chartType: 'line' },
  ],
  enabledPatterns: [...ALL_PATTERN_TYPES],
  analyticsMetrics: {
    showMA: true,
    showVolatility: true,
    showRSI: true,
  },
};

export function createDefaultWorkspace(
  uid: string,
  email: string,
  displayName: string
): UserWorkspaceData {
  return {
    uid,
    email,
    displayName,
    watchlist: ['RELIANCE', 'TCS', 'HDFCBANK', 'GOI-10Y', 'BTC', 'ETH'],
    portfolio: structuredClone(DEFAULT_PORTFOLIO),
    indicators: structuredClone(DEFAULT_INDICATORS),
    strategies: structuredClone(DEFAULT_STRATEGIES),
    preferences: structuredClone(DEFAULT_PREFERENCES),
    updatedAt: Date.now(),
  };
}
