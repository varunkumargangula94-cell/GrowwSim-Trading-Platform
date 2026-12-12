import { CandlePoint, DetectedPattern, PatternType } from '../types/trading';

const PATTERN_EXPLANATIONS: Record<PatternType, string> = {
  Hammer:
    'Small upper body with a long lower wick (≥2x body). Indicates strong buying support after a decline and potential bullish reversal.',
  'Inverted Hammer':
    'Small lower body with a long upper wick. Suggests buyers tested higher prices and may signal an upcoming bullish shift.',
  Doji:
    'Open and close prices are nearly identical. Signals market indecision and a possible trend pause or reversal.',
  'Bullish Engulfing':
    'A large green candle completely engulfs the prior red candle body, reflecting decisive buyer momentum.',
  'Bearish Engulfing':
    'A large red candle completely engulfs the prior green candle body, reflecting strong selling pressure.',
  'Morning Star':
    'Three-candle bullish reversal: strong red candle, small indecision star, then strong green recovery candle.',
  'Evening Star':
    'Three-candle bearish reversal: strong green candle, small indecision star, then sharp red selloff candle.',
};

function candleMetrics(c: CandlePoint) {
  const body = Math.abs(c.close - c.open);
  const range = Math.max(c.high - c.low, 0.0001);
  const upperWick = c.high - Math.max(c.open, c.close);
  const lowerWick = Math.min(c.open, c.close) - c.low;
  const isBullish = c.close > c.open;
  const isBearish = c.close < c.open;
  return { body, range, upperWick, lowerWick, isBullish, isBearish };
}

/**
 * Scans OHLC candle history and returns detected candlestick patterns
 * filtered by the user's enabled pattern list.
 */
export function detectCandlestickPatterns(
  symbol: string,
  candles: CandlePoint[],
  enabledTypes: PatternType[]
): DetectedPattern[] {
  const enabledSet = new Set(enabledTypes);
  const patterns: DetectedPattern[] = [];

  for (let i = 0; i < candles.length; i++) {
    const curr = candles[i];
    const m = candleMetrics(curr);
    const prev = i > 0 ? candles[i - 1] : null;
    const prev2 = i > 1 ? candles[i - 2] : null;

    const push = (
      type: PatternType,
      bias: DetectedPattern['bias'],
      price: number
    ) => {
      if (!enabledSet.has(type)) return;
      patterns.push({
        id: `${symbol}-${curr.time}-${type}`,
        symbol,
        time: curr.time,
        type,
        bias,
        price,
        explanation: PATTERN_EXPLANATIONS[type],
      });
    };

    // 1. Doji: very thin body relative to total range
    if (m.body <= m.range * 0.12) {
      push('Doji', 'neutral', curr.high);
      continue;
    }

    // 2. Hammer & Inverted Hammer (single-candle reversal shapes)
    if (m.lowerWick >= m.body * 2 && m.upperWick <= m.body * 0.5) {
      push('Hammer', 'bullish', curr.low);
    } else if (m.upperWick >= m.body * 2 && m.lowerWick <= m.body * 0.5) {
      push('Inverted Hammer', 'bullish', curr.high);
    }

    // 3. Two-candle Engulfing patterns
    if (prev) {
      const pm = candleMetrics(prev);
      if (
        pm.isBearish &&
        m.isBullish &&
        curr.open <= prev.close &&
        curr.close >= prev.open &&
        m.body > pm.body * 1.05
      ) {
        push('Bullish Engulfing', 'bullish', curr.low);
      } else if (
        pm.isBullish &&
        m.isBearish &&
        curr.open >= prev.close &&
        curr.close <= prev.open &&
        m.body > pm.body * 1.05
      ) {
        push('Bearish Engulfing', 'bearish', curr.high);
      }
    }

    // 4. Three-candle Morning Star & Evening Star
    if (prev && prev2) {
      const m1 = candleMetrics(prev2);
      const m2 = candleMetrics(prev);

      const isSmallStar = m2.body <= m1.body * 0.4;
      const midpoint1 = (prev2.open + prev2.close) / 2;

      if (m1.isBearish && isSmallStar && m.isBullish && curr.close > midpoint1) {
        push('Morning Star', 'bullish', curr.low);
      } else if (
        m1.isBullish &&
        isSmallStar &&
        m.isBearish &&
        curr.close < midpoint1
      ) {
        push('Evening Star', 'bearish', curr.high);
      }
    }
  }

  return patterns;
}
