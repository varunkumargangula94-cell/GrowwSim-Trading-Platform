import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  History,
  PieChart as PieChartIcon,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { MARKET_ASSETS } from '../data/assets';
import {
  AssetMarketState,
  PortfolioState,
  TradeSide,
} from '../types/trading';
import { formatINR, formatSignedPercent } from '../utils/marketEngine';
import {
  computePortfolioSummary,
  estimateTradeFee,
} from '../utils/portfolioEngine';

interface PortfolioViewProps {
  portfolio: PortfolioState;
  market: Record<string, AssetMarketState>;
  onPlaceTrade: (
    symbol: string,
    side: TradeSide,
    quantity: number
  ) => { ok: boolean; error?: string };
  onResetPortfolio: () => void;
  onSelectAssetForTrade: (symbol: string) => void;
}

export function PortfolioView({
  portfolio,
  market,
  onPlaceTrade,
  onResetPortfolio,
  onSelectAssetForTrade,
}: PortfolioViewProps) {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [side, setSide] = useState<TradeSide>('BUY');
  const [quantity, setQuantity] = useState('5');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const summary = useMemo(
    () => computePortfolioSummary(portfolio, market),
    [portfolio, market]
  );

  const selectedPrice = market[symbol]?.currentPrice ?? 0;
  const qtyNum = Number(quantity);
  const gross =
    Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum * selectedPrice : 0;
  const fee = estimateTradeFee(gross);

  const handleSubmit = () => {
    const res = onPlaceTrade(symbol, side, Number(quantity));
    if (res.ok) {
      setFeedback({
        type: 'success',
        text: `${side} ${quantity} ${symbol} @ ${formatINR(selectedPrice)} recorded.`,
      });
    } else {
      setFeedback({
        type: 'error',
        text: res.error ?? 'Order failed.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Portfolio KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
            <Briefcase className="w-3.5 h-3.5 text-emerald-400" />
            Total Portfolio Value
          </div>
          <div className="text-xl font-mono font-bold text-white">
            {formatINR(summary.totalPortfolioValue)}
          </div>
          <div
            className={`text-xs font-mono mt-1 ${
              summary.totalReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatSignedPercent(summary.totalReturnPct)} overall
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5 mb-1">
            <Wallet className="w-3.5 h-3.5 text-sky-400" />
            Available Virtual Cash
          </div>
          <div className="text-xl font-mono font-bold text-white">
            {formatINR(portfolio.cashBalance)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Start: {formatINR(portfolio.initialCash)}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 mb-1">Unrealized P&amp;L</div>
          <div
            className={`text-xl font-mono font-bold flex items-center gap-1 ${
              summary.totalUnrealizedPnl >= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {summary.totalUnrealizedPnl >= 0 ? (
              <ArrowUpRight className="w-4 h-4" />
            ) : (
              <ArrowDownRight className="w-4 h-4" />
            )}
            {formatINR(summary.totalUnrealizedPnl)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Cost Basis: {formatINR(summary.totalInvestedCost)}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 mb-1">Realized Returns</div>
          <div
            className={`text-xl font-mono font-bold ${
              portfolio.totalRealizedPnl >= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {formatINR(portfolio.totalRealizedPnl)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Trades: {portfolio.tradeHistory.length}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-400 mb-1">Transaction Fees</div>
            <div className="text-xl font-mono font-bold text-amber-300">
              {formatINR(portfolio.totalFeesPaid)}
            </div>
          </div>
          <button
            type="button"
            onClick={onResetPortfolio}
            className="mt-2 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ₹10L Sim
          </button>
        </div>
      </div>

      {/* Trade Ticket + Asset Allocation Donut */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">
            Simulated Trade Execution
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Asset</label>
              <select
                value={symbol}
                onChange={(e) => {
                  setSymbol(e.target.value);
                  setFeedback(null);
                }}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              >
                {MARKET_ASSETS.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol} — {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Quantity</label>
              <input
                type="number"
                min="0.01"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setSide('BUY')}
              className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                side === 'BUY'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              BUY
            </button>
            <button
              type="button"
              onClick={() => setSide('SELL')}
              className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                side === 'SELL'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              SELL
            </button>
          </div>

          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs space-y-1.5">
            <div className="flex justify-between text-slate-400">
              <span>Live Execution Price</span>
              <span className="font-mono text-white">
                {formatINR(selectedPrice)}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Gross Value</span>
              <span className="font-mono text-slate-200">{formatINR(gross)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Transaction Fee (0.10%)</span>
              <span className="font-mono text-amber-300">{formatINR(fee)}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-800 font-semibold text-white">
              <span>{side === 'BUY' ? 'Total Cost' : 'Net Proceeds'}</span>
              <span className="font-mono">
                {formatINR(
                  side === 'BUY' ? gross + fee : Math.max(0, gross - fee)
                )}
              </span>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-2.5 rounded-lg text-xs border ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            className={`w-full py-2.5 rounded-lg font-semibold text-sm transition cursor-pointer ${
              side === 'BUY'
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-rose-500 hover:bg-rose-400 text-white'
            }`}
          >
            Execute {side} Trade
          </button>
        </div>

        {/* Asset Allocation Breakdown */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
            <PieChartIcon className="w-4 h-4 text-emerald-400" />
            Portfolio Asset Allocation Breakdown
          </h3>

          <div className="grid sm:grid-cols-2 gap-4 items-center flex-1">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.allocationSlices}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {summary.allocationSlices.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => formatINR(Number(val ?? 0))}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f1f5f9',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {summary.allocationSlices.map((slice) => {
                const pct =
                  summary.totalPortfolioValue > 0
                    ? (slice.value / summary.totalPortfolioValue) * 100
                    : 0;
                return (
                  <div
                    key={slice.name}
                    className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-950 border border-slate-800"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="font-medium text-white">
                        {slice.name}
                      </span>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-slate-200">{formatINR(slice.value)}</div>
                      <div className="text-[11px] text-slate-400">
                        {pct.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Holdings Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-3">
          Current Holdings ({summary.holdingRows.length})
        </h3>
        {summary.holdingRows.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            No open holdings yet. Execute a simulated BUY trade above or enable an
            automated strategy rule.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 pr-3">Asset</th>
                  <th className="py-2.5 px-3">Qty</th>
                  <th className="py-2.5 px-3">Avg Cost Basis</th>
                  <th className="py-2.5 px-3">Live Price</th>
                  <th className="py-2.5 px-3">Market Value</th>
                  <th className="py-2.5 px-3">Unrealized P&amp;L</th>
                  <th className="py-2.5 pl-3 text-right">Chart</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {summary.holdingRows.map((row) => (
                  <tr key={row.symbol} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-white">{row.symbol}</div>
                      <div className="text-[11px] text-slate-400">{row.name}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-200">
                      {row.quantity}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300">
                      {formatINR(row.avgCostBasis)}
                    </td>
                    <td className="py-3 px-3 font-mono text-white">
                      {formatINR(row.currentPrice)}
                    </td>
                    <td className="py-3 px-3 font-mono text-white">
                      {formatINR(row.marketValue)}
                    </td>
                    <td
                      className={`py-3 px-3 font-mono font-semibold ${
                        row.unrealizedPnl >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {formatINR(row.unrealizedPnl)} (
                      {formatSignedPercent(row.unrealizedPnlPct)})
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectAssetForTrade(row.symbol)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Trade History Log */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
          <History className="w-4 h-4 text-sky-400" />
          Trade Execution History ({portfolio.tradeHistory.length})
        </h3>

        {portfolio.tradeHistory.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">
            No trades recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800 sticky top-0 bg-slate-900">
                <tr>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 px-3">Asset</th>
                  <th className="py-2 px-3">Side</th>
                  <th className="py-2 px-3">Source</th>
                  <th className="py-2 px-3">Qty</th>
                  <th className="py-2 px-3">Price</th>
                  <th className="py-2 px-3">Fee</th>
                  <th className="py-2 pl-3 text-right">Realized P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {portfolio.tradeHistory.map((tr) => (
                  <tr key={tr.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">
                      {new Date(tr.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-white">
                      {tr.symbol}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          tr.side === 'BUY'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {tr.side}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] ${
                          tr.source === 'STRATEGY'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                        title={tr.note}
                      >
                        {tr.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-200">
                      {tr.quantity}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-200">
                      {formatINR(tr.price)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-amber-300">
                      {formatINR(tr.fee)}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right font-mono ${
                        tr.realizedPnl > 0
                          ? 'text-emerald-400'
                          : tr.realizedPnl < 0
                          ? 'text-rose-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {tr.side === 'SELL' ? formatINR(tr.realizedPnl) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
