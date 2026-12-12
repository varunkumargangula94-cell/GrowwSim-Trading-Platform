export type AssetCategory = 'stock' | 'bond' | 'crypto';

export type ChartStyle = 'candlestick' | 'line' | 'bar';

export type AppTab = 'trade' | 'multi-asset' | 'portfolio' | 'strategies' | 'analytics';

export type TimeframeOption = '15m' | '1H' | '4H' | '1D';

export interface CandlePoint {
  time: number; // Unix timestamp in seconds (required by lightweight-charts)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface AssetDefinition {
  symbol: string;
  name: string;
  category: AssetCategory;
  basePrice: number;
  volatility: number; // Per-candle volatility factor
  drift: number;
  color: string;
  description: string;
}

export interface AssetMarketState {
  asset: AssetDefinition;
  candles: CandlePoint[];
  currentPrice: number;
  previousClose: number;
  change: number;
  changePercent: number;
}

export type PatternType =
  | 'Hammer'
  | 'Inverted Hammer'
  | 'Doji'
  | 'Bullish Engulfing'
  | 'Bearish Engulfing'
  | 'Morning Star'
  | 'Evening Star';

export type PatternBias = 'bullish' | 'bearish' | 'neutral';

export interface DetectedPattern {
  id: string;
  symbol: string;
  time: number;
  type: PatternType;
  bias: PatternBias;
  price: number;
  explanation: string;
}

export type TradeSide = 'BUY' | 'SELL';

export type OrderSource = 'MANUAL' | 'STRATEGY';

export interface Holding {
  symbol: string;
  quantity: number;
  avgCostBasis: number;
  totalInvested: number;
}

export interface TradeRecord {
  id: string;
  timestamp: number;
  symbol: string;
  side: TradeSide;
  quantity: number;
  price: number;
  fee: number;
  totalAmount: number;
  realizedPnl: number;
  source: OrderSource;
  note?: string;
}

export interface PortfolioState {
  cashBalance: number;
  initialCash: number;
  holdings: Record<string, Holding>;
  tradeHistory: TradeRecord[];
  totalRealizedPnl: number;
  totalFeesPaid: number;
}

export type IndicatorType = 'SMA' | 'EMA' | 'BB' | 'RSI';

export interface IndicatorConfig {
  id: string;
  type: IndicatorType;
  period: number;
  stdDev?: number;
  color: string;
  enabled: boolean;
}

export type RuleConditionType =
  | 'PRICE_ABOVE_SMA'
  | 'PRICE_BELOW_SMA'
  | 'RSI_BELOW'
  | 'RSI_ABOVE'
  | 'PRICE_ABOVE_UPPER_BB'
  | 'PRICE_BELOW_LOWER_BB';

export interface TradingStrategyRule {
  id: string;
  name: string;
  symbol: string;
  action: TradeSide;
  condition: RuleConditionType;
  threshold: number;
  quantity: number;
  enabled: boolean;
  lastTriggeredTime?: number;
}

export interface MultiAssetSeriesConfig {
  symbol: string;
  visible: boolean;
  chartType: ChartStyle;
}

export interface UserPreferences {
  activeTab: AppTab;
  primarySymbol: string;
  chartStyle: ChartStyle;
  selectedTimeframe: TimeframeOption;
  compareAssets: MultiAssetSeriesConfig[];
  enabledPatterns: PatternType[];
  analyticsMetrics: {
    showMA: boolean;
    showVolatility: boolean;
    showRSI: boolean;
  };
}

export interface UserWorkspaceData {
  uid: string;
  email: string;
  displayName: string;
  watchlist: string[];
  portfolio: PortfolioState;
  indicators: IndicatorConfig[];
  strategies: TradingStrategyRule[];
  preferences: UserPreferences;
  updatedAt: number;
}
