import { CandlePoint, TradingStrategyRule } from '../types/trading';
import {
  calculateBollingerBands,
  calculateRSI,
  calculateSMA,
} from './indicators';

export interface StrategySignal {
  time: number;
  price: number;
  action: 'BUY' | 'SELL';
  ruleId: string;
  ruleName: string;
  reason: string;
}

export const CONDITION_LABELS: Record<
  TradingStrategyRule['condition'],
  string
> = {
  PRICE_ABOVE_SMA: 'Price crosses above SMA (Period)',
  PRICE_BELOW_SMA: 'Price crosses below SMA (Period)',
  RSI_BELOW: 'RSI drops below threshold',
  RSI_ABOVE: 'RSI rises above threshold',
  PRICE_ABOVE_UPPER_BB: 'Price breaks above Upper Bollinger Band',
  PRICE_BELOW_LOWER_BB: 'Price drops below Lower Bollinger Band',
};

/**
 * Evaluates a strategy rule across candle history to produce chart signals
 * and detect whether the latest candle triggers a live simulated trade.
 */
export function evaluateStrategySignals(
  rule: TradingStrategyRule,
  candles: CandlePoint[]
): StrategySignal[] {
  if (candles.length < 25) return [];
  const signals: StrategySignal[] = [];

  if (
    rule.condition === 'PRICE_ABOVE_SMA' ||
    rule.condition === 'PRICE_BELOW_SMA'
  ) {
    const period = Math.max(5, Math.min(100, Math.round(rule.threshold)));
    const sma = calculateSMA(candles, period);
    const smaMap = new Map(sma.map((p) => [p.time, p.value]));

    for (let i = 1; i < candles.length; i++) {
      const curr = candles[i];
      const prev = candles[i - 1];
      const currSma = smaMap.get(curr.time);
      const prevSma = smaMap.get(prev.time);
      if (currSma === undefined || prevSma === undefined) continue;

      if (
        rule.condition === 'PRICE_ABOVE_SMA' &&
        prev.close <= prevSma &&
        curr.close > currSma
      ) {
        signals.push({
          time: curr.time,
          price: curr.close,
          action: rule.action,
          ruleId: rule.id,
          ruleName: rule.name,
          reason: `Price ₹${curr.close} crossed above SMA(${period}) ₹${currSma}`,
        });
      } else if (
        rule.condition === 'PRICE_BELOW_SMA' &&
        prev.close >= prevSma &&
        curr.close < currSma
      ) {
        signals.push({
          time: curr.time,
          price: curr.close,
          action: rule.action,
          ruleId: rule.id,
          ruleName: rule.name,
          reason: `Price ₹${curr.close} crossed below SMA(${period}) ₹${currSma}`,
        });
      }
    }
    return signals;
  }

  if (rule.condition === 'RSI_ABOVE' || rule.condition === 'RSI_BELOW') {
    const rsi = calculateRSI(candles, 14);
    const rsiMap = new Map(rsi.map((p) => [p.time, p.value]));

    for (let i = 1; i < candles.length; i++) {
      const curr = candles[i];
      const prev = candles[i - 1];
      const currRsi = rsiMap.get(curr.time);
      const prevRsi = rsiMap.get(prev.time);
      if (currRsi === undefined || prevRsi === undefined) continue;

      if (
        rule.condition === 'RSI_ABOVE' &&
        prevRsi <= rule.threshold &&
        currRsi > rule.threshold
      ) {
        signals.push({
          time: curr.time,
          price: curr.close,
          action: rule.action,
          ruleId: rule.id,
          ruleName: rule.name,
          reason: `RSI(14) rose to ${currRsi} (> ${rule.threshold})`,
        });
      } else if (
        rule.condition === 'RSI_BELOW' &&
        prevRsi >= rule.threshold &&
        currRsi < rule.threshold
      ) {
        signals.push({
          time: curr.time,
          price: curr.close,
          action: rule.action,
          ruleId: rule.id,
          ruleName: rule.name,
          reason: `RSI(14) fell to ${currRsi} (< ${rule.threshold})`,
        });
      }
    }
    return signals;
  }

  // Bollinger Bands breakouts
  const bb = calculateBollingerBands(candles, 20, 2);
  const bbMap = new Map(bb.map((p) => [p.time, p]));

  for (let i = 1; i < candles.length; i++) {
    const curr = candles[i];
    const prev = candles[i - 1];
    const currBb = bbMap.get(curr.time);
    const prevBb = bbMap.get(prev.time);
    if (!currBb || !prevBb) continue;

    if (
      rule.condition === 'PRICE_ABOVE_UPPER_BB' &&
      prev.close <= prevBb.upper &&
      curr.close > currBb.upper
    ) {
      signals.push({
        time: curr.time,
        price: curr.close,
        action: rule.action,
        ruleId: rule.id,
        ruleName: rule.name,
        reason: `Price ₹${curr.close} broke above Upper BB ₹${currBb.upper}`,
      });
    } else if (
      rule.condition === 'PRICE_BELOW_LOWER_BB' &&
      prev.close >= prevBb.lower &&
      curr.close < currBb.lower
    ) {
      signals.push({
        time: curr.time,
        price: curr.close,
        action: rule.action,
        ruleId: rule.id,
        ruleName: rule.name,
        reason: `Price ₹${curr.close} broke below Lower BB ₹${currBb.lower}`,
      });
    }
  }

  return signals;
}

/**
 * Estimates historical P&L of a strategy rule if applied over available candle history.
 */
export function simulateHistoricalStrategyReturn(
  rule: TradingStrategyRule,
  candles: CandlePoint[]
): { signalCount: number; simulatedPnl: number } {
  const signals = evaluateStrategySignals(rule, candles);
  if (signals.length === 0 || candles.length === 0) {
    return { signalCount: 0, simulatedPnl: 0 };
  }

  const latestPrice = candles[candles.length - 1].close;
  let netUnits = 0;
  let cashDelta = 0;

  for (const sig of signals) {
    if (sig.action === 'BUY') {
      netUnits += rule.quantity;
      cashDelta -= sig.price * rule.quantity;
    } else if (netUnits >= rule.quantity) {
      netUnits -= rule.quantity;
      cashDelta += sig.price * rule.quantity;
    }
  }

  const simulatedPnl = Number((cashDelta + netUnits * latestPrice).toFixed(2));
  return { signalCount: signals.length, simulatedPnl };
}
