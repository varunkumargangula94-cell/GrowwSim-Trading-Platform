import { MARKET_ASSETS } from '../data/assets';
import { AssetDefinition, AssetMarketState, CandlePoint } from '../types/trading';

const INITIAL_CANDLE_COUNT = 160;
const CANDLE_INTERVAL_SECONDS = 3600; // 1H synthetic bars

/**
 * Generates a Box-Muller standard normal sample for realistic price returns.
 */
function gaussianRandom(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function roundPrice(price: number, basePrice: number): number {
  const decimals = basePrice < 200 ? 2 : 2;
  return Number(Math.max(0.01, price).toFixed(decimals));
}

function buildNextCandle(
  prevClose: number,
  time: number,
  asset: AssetDefinition
): CandlePoint {
  const open = prevClose;
  const shock = gaussianRandom() * asset.volatility;
  const close = roundPrice(open * Math.exp(asset.drift + shock), asset.basePrice);

  // Add realistic upper/lower shadows; occasionally form clean hammer/doji shapes
  const bodySize = Math.abs(close - open);
  const baseRange = Math.max(bodySize, open * asset.volatility * 0.45);
  const upperWick = baseRange * (0.2 + Math.random() * 1.15);
  const lowerWick = baseRange * (0.2 + Math.random() * 1.15);

  const high = roundPrice(Math.max(open, close) + upperWick, asset.basePrice);
  const low = roundPrice(
    Math.max(0.01, Math.min(open, close) - lowerWick),
    asset.basePrice
  );

  const volume = Math.round(
    (1200 + Math.random() * 4800) * (1 + Math.abs(shock) * 18)
  );

  return { time, open, high, low, close, volume };
}

/**
 * Seeds historical OHLC candle series for every asset in the market universe.
 */
export function createInitialMarketState(): Record<string, AssetMarketState> {
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedNow = nowSec - (nowSec % CANDLE_INTERVAL_SECONDS);
  const startSec = alignedNow - INITIAL_CANDLE_COUNT * CANDLE_INTERVAL_SECONDS;

  const state: Record<string, AssetMarketState> = {};

  for (const asset of MARKET_ASSETS) {
    const candles: CandlePoint[] = [];
    let prevClose = asset.basePrice;

    for (let i = 0; i < INITIAL_CANDLE_COUNT; i++) {
      const time = startSec + i * CANDLE_INTERVAL_SECONDS;
      const candle = buildNextCandle(prevClose, time, asset);
      candles.push(candle);
      prevClose = candle.close;
    }

    const latest = candles[candles.length - 1];
    const previous = candles[candles.length - 2] ?? latest;
    const change = latest.close - previous.close;
    const changePercent = previous.close > 0 ? (change / previous.close) * 100 : 0;

    state[asset.symbol] = {
      asset,
      candles,
      currentPrice: latest.close,
      previousClose: previous.close,
      change: Number(change.toFixed(2)),
      changePercent: Number(changePercent.toFixed(2)),
    };
  }

  return state;
}

/**
 * Advances every asset by one simulated market candle in real time,
 * capping history length to keep chart rendering crisp.
 */
export function stepMarketState(
  prevState: Record<string, AssetMarketState>,
  maxCandles = 260
): Record<string, AssetMarketState> {
  const nextState: Record<string, AssetMarketState> = {};

  for (const [symbol, series] of Object.entries(prevState)) {
    const candles = series.candles;
    const lastCandle = candles[candles.length - 1];
    const nextTime = lastCandle.time + CANDLE_INTERVAL_SECONDS;
    const nextCandle = buildNextCandle(lastCandle.close, nextTime, series.asset);

    const updatedCandles =
      candles.length >= maxCandles
        ? [...candles.slice(candles.length - maxCandles + 1), nextCandle]
        : [...candles, nextCandle];

    const previousClose = lastCandle.close;
    const change = nextCandle.close - previousClose;
    const changePercent = previousClose > 0 ? (change / previousClose) * 100 : 0;

    nextState[symbol] = {
      asset: series.asset,
      candles: updatedCandles,
      currentPrice: nextCandle.close,
      previousClose,
      change: Number(change.toFixed(2)),
      changePercent: Number(changePercent.toFixed(2)),
    };
  }

  return nextState;
}

export function formatINR(value: number): string {
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function formatSignedPercent(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}
