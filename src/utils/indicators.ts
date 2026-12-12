import { CandlePoint } from '../types/trading';

export interface IndicatorPoint {
  time: number;
  value: number;
}

export interface BollingerPoint {
  time: number;
  upper: number;
  middle: number;
  lower: number;
}

export function calculateSMA(
  candles: CandlePoint[],
  period: number
): IndicatorPoint[] {
  if (period <= 0 || candles.length < period) return [];
  const result: IndicatorPoint[] = [];
  let rollingSum = 0;

  for (let i = 0; i < candles.length; i++) {
    rollingSum += candles[i].close;
    if (i >= period) {
      rollingSum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      result.push({
        time: candles[i].time,
        value: Number((rollingSum / period).toFixed(2)),
      });
    }
  }
  return result;
}

export function calculateEMA(
  candles: CandlePoint[],
  period: number
): IndicatorPoint[] {
  if (period <= 0 || candles.length < period) return [];
  const multiplier = 2 / (period + 1);
  const result: IndicatorPoint[] = [];

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += candles[i].close;
  }
  let ema = sum / period;
  result.push({ time: candles[period - 1].time, value: Number(ema.toFixed(2)) });

  for (let i = period; i < candles.length; i++) {
    ema = (candles[i].close - ema) * multiplier + ema;
    result.push({ time: candles[i].time, value: Number(ema.toFixed(2)) });
  }
  return result;
}

export function calculateBollingerBands(
  candles: CandlePoint[],
  period = 20,
  stdDevMultiplier = 2
): BollingerPoint[] {
  if (period <= 1 || candles.length < period) return [];
  const result: BollingerPoint[] = [];

  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const mean = slice.reduce((acc, c) => acc + c.close, 0) / period;
    const variance =
      slice.reduce((acc, c) => acc + Math.pow(c.close - mean, 2), 0) / period;
    const stdDev = Math.sqrt(variance);

    result.push({
      time: candles[i].time,
      upper: Number((mean + stdDevMultiplier * stdDev).toFixed(2)),
      middle: Number(mean.toFixed(2)),
      lower: Number((mean - stdDevMultiplier * stdDev).toFixed(2)),
    });
  }
  return result;
}

export function calculateRSI(
  candles: CandlePoint[],
  period = 14
): IndicatorPoint[] {
  if (period <= 0 || candles.length <= period) return [];
  const result: IndicatorPoint[] = [];

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  const computeRsi = (g: number, l: number) => {
    if (l === 0) return 100;
    const rs = g / l;
    return Number((100 - 100 / (1 + rs)).toFixed(2));
  };

  result.push({
    time: candles[period].time,
    value: computeRsi(avgGain, avgLoss),
  });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    result.push({
      time: candles[i].time,
      value: computeRsi(avgGain, avgLoss),
    });
  }

  return result;
}

/**
 * Computes rolling percentage price volatility (std dev of log returns * 100).
 */
export function calculateVolatilitySeries(
  candles: CandlePoint[],
  window = 14
): IndicatorPoint[] {
  if (window < 2 || candles.length <= window) return [];
  const returns: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1].close;
    const curr = candles[i].close;
    returns.push(prev > 0 ? Math.log(curr / prev) : 0);
  }

  const result: IndicatorPoint[] = [];
  for (let i = window - 1; i < returns.length; i++) {
    const slice = returns.slice(i - window + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance =
      slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / slice.length;
    const volPct = Math.sqrt(variance) * Math.sqrt(252) * 100;
    result.push({
      time: candles[i + 1].time,
      value: Number(volPct.toFixed(2)),
    });
  }
  return result;
}
