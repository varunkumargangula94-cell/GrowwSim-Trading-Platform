import { MARKET_ASSETS } from '../data/assets';
import {
  AssetMarketState,
  OrderSource,
  PortfolioState,
  TradeRecord,
  TradeSide,
} from '../types/trading';

const TRANSACTION_FEE_RATE = 0.001; // 0.10% brokerage + simulated exchange charges

export interface TradeRequest {
  symbol: string;
  side: TradeSide;
  quantity: number;
  price: number;
  source: OrderSource;
  note?: string;
}

export interface TradeExecutionResult {
  ok: boolean;
  error?: string;
  portfolio: PortfolioState;
  trade?: TradeRecord;
}

export function estimateTradeFee(grossAmount: number): number {
  if (grossAmount <= 0) return 0;
  return Number(Math.max(1, grossAmount * TRANSACTION_FEE_RATE).toFixed(2));
}

/**
 * Executes a simulated BUY or SELL trade against virtual cash and holdings,
 * accurately updating average cost basis, transaction fees, and realized P&L.
 */
export function executePortfolioTrade(
  portfolio: PortfolioState,
  req: TradeRequest
): TradeExecutionResult {
  const qty = Number(req.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: 'Quantity must be greater than zero.', portfolio };
  }

  const grossAmount = Number((qty * req.price).toFixed(2));
  const fee = estimateTradeFee(grossAmount);

  if (req.side === 'BUY') {
    const totalCost = Number((grossAmount + fee).toFixed(2));
    if (totalCost > portfolio.cashBalance) {
      return {
        ok: false,
        error: `Insufficient virtual cash. Required ₹${totalCost.toLocaleString('en-IN')}.`,
        portfolio,
      };
    }

    const existing = portfolio.holdings[req.symbol];
    const prevQty = existing?.quantity ?? 0;
    const prevInvested = existing?.totalInvested ?? 0;
    const newQty = Number((prevQty + qty).toFixed(4));
    const newTotalInvested = Number((prevInvested + grossAmount).toFixed(2));
    const newAvgCost = Number((newTotalInvested / newQty).toFixed(2));

    const trade: TradeRecord = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      symbol: req.symbol,
      side: 'BUY',
      quantity: qty,
      price: req.price,
      fee,
      totalAmount: totalCost,
      realizedPnl: 0,
      source: req.source,
      ...(req.note ? { note: req.note } : {}),
    };

    const nextPortfolio: PortfolioState = {
      ...portfolio,
      cashBalance: Number((portfolio.cashBalance - totalCost).toFixed(2)),
      holdings: {
        ...portfolio.holdings,
        [req.symbol]: {
          symbol: req.symbol,
          quantity: newQty,
          avgCostBasis: newAvgCost,
          totalInvested: newTotalInvested,
        },
      },
      tradeHistory: [trade, ...portfolio.tradeHistory].slice(0, 150),
      totalFeesPaid: Number((portfolio.totalFeesPaid + fee).toFixed(2)),
    };

    return { ok: true, portfolio: nextPortfolio, trade };
  }

  // SELL
  const existing = portfolio.holdings[req.symbol];
  if (!existing || existing.quantity < qty) {
    return {
      ok: false,
      error: `Insufficient ${req.symbol} holdings to sell ${qty} units.`,
      portfolio,
    };
  }

  const proceedsAfterFee = Number((grossAmount - fee).toFixed(2));
  const costOfSoldUnits = Number((existing.avgCostBasis * qty).toFixed(2));
  const realizedPnl = Number((grossAmount - costOfSoldUnits - fee).toFixed(2));

  const remainingQty = Number((existing.quantity - qty).toFixed(4));
  const nextHoldings = { ...portfolio.holdings };
  if (remainingQty <= 0.00001) {
    delete nextHoldings[req.symbol];
  } else {
    nextHoldings[req.symbol] = {
      ...existing,
      quantity: remainingQty,
      totalInvested: Number((existing.avgCostBasis * remainingQty).toFixed(2)),
    };
  }

  const trade: TradeRecord = {
    id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    symbol: req.symbol,
    side: 'SELL',
    quantity: qty,
    price: req.price,
    fee,
    totalAmount: proceedsAfterFee,
    realizedPnl,
    source: req.source,
    ...(req.note ? { note: req.note } : {}),
  };

  const nextPortfolio: PortfolioState = {
    ...portfolio,
    cashBalance: Number((portfolio.cashBalance + proceedsAfterFee).toFixed(2)),
    holdings: nextHoldings,
    tradeHistory: [trade, ...portfolio.tradeHistory].slice(0, 150),
    totalRealizedPnl: Number((portfolio.totalRealizedPnl + realizedPnl).toFixed(2)),
    totalFeesPaid: Number((portfolio.totalFeesPaid + fee).toFixed(2)),
  };

  return { ok: true, portfolio: nextPortfolio, trade };
}

export interface HoldingSummaryRow {
  symbol: string;
  name: string;
  category: string;
  color: string;
  quantity: number;
  avgCostBasis: number;
  currentPrice: number;
  marketValue: number;
  costValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
}

export interface PortfolioSummary {
  totalHoldingsValue: number;
  totalPortfolioValue: number;
  totalInvestedCost: number;
  totalUnrealizedPnl: number;
  totalReturnPct: number;
  holdingRows: HoldingSummaryRow[];
  allocationSlices: Array<{ name: string; value: number; color: string }>;
}

export function computePortfolioSummary(
  portfolio: PortfolioState,
  market: Record<string, AssetMarketState>
): PortfolioSummary {
  const holdingRows: HoldingSummaryRow[] = [];
  let totalHoldingsValue = 0;
  let totalInvestedCost = 0;

  for (const holding of Object.values(portfolio.holdings)) {
    const assetMeta = MARKET_ASSETS.find((a) => a.symbol === holding.symbol);
    const live = market[holding.symbol];
    const currentPrice = live?.currentPrice ?? holding.avgCostBasis;
    const marketValue = Number((holding.quantity * currentPrice).toFixed(2));
    const costValue = Number((holding.quantity * holding.avgCostBasis).toFixed(2));
    const unrealizedPnl = Number((marketValue - costValue).toFixed(2));
    const unrealizedPnlPct =
      costValue > 0 ? Number(((unrealizedPnl / costValue) * 100).toFixed(2)) : 0;

    totalHoldingsValue += marketValue;
    totalInvestedCost += costValue;

    holdingRows.push({
      symbol: holding.symbol,
      name: assetMeta?.name ?? holding.symbol,
      category: assetMeta?.category ?? 'stock',
      color: assetMeta?.color ?? '#10b981',
      quantity: holding.quantity,
      avgCostBasis: holding.avgCostBasis,
      currentPrice,
      marketValue,
      costValue,
      unrealizedPnl,
      unrealizedPnlPct,
    });
  }

  const totalPortfolioValue = Number(
    (portfolio.cashBalance + totalHoldingsValue).toFixed(2)
  );
  const totalUnrealizedPnl = Number(
    (totalHoldingsValue - totalInvestedCost).toFixed(2)
  );
  const totalReturnPct =
    portfolio.initialCash > 0
      ? Number(
          (
            ((totalPortfolioValue - portfolio.initialCash) /
              portfolio.initialCash) *
            100
          ).toFixed(2)
        )
      : 0;

  const allocationSlices = [
    ...holdingRows.map((row) => ({
      name: row.symbol,
      value: row.marketValue,
      color: row.color,
    })),
    {
      name: 'Cash',
      value: Number(portfolio.cashBalance.toFixed(2)),
      color: '#475569',
    },
  ].filter((slice) => slice.value > 0);

  return {
    totalHoldingsValue: Number(totalHoldingsValue.toFixed(2)),
    totalPortfolioValue,
    totalInvestedCost: Number(totalInvestedCost.toFixed(2)),
    totalUnrealizedPnl,
    totalReturnPct,
    holdingRows,
    allocationSlices,
  };
}
