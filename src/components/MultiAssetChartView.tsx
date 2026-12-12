import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarSeries,
  CandlestickSeries,
  ColorType,
  IChartApi,
  ISeriesApi,
  LineSeries,
  SeriesType,
  UTCTimestamp,
  createChart,
} from 'lightweight-charts';
import { Eye, EyeOff, Layers, Plus, Trash2 } from 'lucide-react';
import { MARKET_ASSETS } from '../data/assets';
import {
  AssetMarketState,
  CandlePoint,
  ChartStyle,
  MultiAssetSeriesConfig,
} from '../types/trading';
import { formatINR, formatSignedPercent } from '../utils/marketEngine';

function computeReturnCorrelation(a: CandlePoint[], b: CandlePoint[]): number {
  const len = Math.min(a.length, b.length);
  if (len < 5) return 0;
  const sliceA = a.slice(-len);
  const sliceB = b.slice(-len);
  const retA: number[] = [];
  const retB: number[] = [];
  for (let i = 1; i < len; i++) {
    retA.push((sliceA[i].close - sliceA[i - 1].close) / sliceA[i - 1].close);
    retB.push((sliceB[i].close - sliceB[i - 1].close) / sliceB[i - 1].close);
  }
  const meanA = retA.reduce((s, v) => s + v, 0) / retA.length;
  const meanB = retB.reduce((s, v) => s + v, 0) / retB.length;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < retA.length; i++) {
    const da = retA[i] - meanA;
    const db = retB[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const denom = Math.sqrt(denA * denB);
  return denom === 0 ? 0 : Number((num / denom).toFixed(2));
}

interface MultiAssetChartViewProps {
  market: Record<string, AssetMarketState>;
  compareAssets: MultiAssetSeriesConfig[];
  onChangeCompareAssets: (next: MultiAssetSeriesConfig[]) => void;
}

export function MultiAssetChartView({
  market,
  compareAssets,
  onChangeCompareAssets,
}: MultiAssetChartViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesMapRef = useRef<Map<string, ISeriesApi<SeriesType>>>(new Map());

  const [normalizedMode, setNormalizedMode] = useState(true);
  const [addSymbol, setAddSymbol] = useState<string>('ETH');

  const availableToAdd = useMemo(
    () =>
      MARKET_ASSETS.filter(
        (a) => !compareAssets.some((c) => c.symbol === a.symbol)
      ),
    [compareAssets]
  );

  // Create chart instance once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: '#090d16' },
        textColor: '#94a3b8',
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' },
      },
      crosshair: { mode: 0 },
      rightPriceScale: { borderColor: '#1e293b' },
      timeScale: {
        borderColor: '#1e293b',
        timeVisible: true,
        secondsVisible: false,
      },
      height: 440,
    });

    chartRef.current = chart;

    const resizeObserver = new ResizeObserver((entries) => {
      if (entries[0]) {
        chart.applyOptions({ width: entries[0].contentRect.width });
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesMapRef.current.clear();
    };
  }, []);

  // Synchronize series definitions & real-time data whenever config, mode, or market ticks change
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    // Remove previous series cleanly when structure/types/mode change
    for (const series of seriesMapRef.current.values()) {
      chart.removeSeries(series);
    }
    seriesMapRef.current.clear();

    const visibleConfigs = compareAssets.filter((cfg) => cfg.visible);

    visibleConfigs.forEach((cfg, index) => {
      const assetMarket = market[cfg.symbol];
      if (!assetMarket || assetMarket.candles.length === 0) return;

      const { asset, candles } = assetMarket;
      const base = candles[0].close || 1;
      const priceScaleId = normalizedMode
        ? 'right'
        : index === 0
        ? 'right'
        : `scale-${cfg.symbol}`;

      const normalize = (val: number) =>
        normalizedMode ? Number((((val - base) / base) * 100).toFixed(2)) : val;

      let series: ISeriesApi<SeriesType>;

      if (cfg.chartType === 'candlestick') {
        series = chart.addSeries(CandlestickSeries, {
          priceScaleId,
          upColor: asset.color,
          downColor: '#f43f5e',
          borderUpColor: asset.color,
          borderDownColor: '#f43f5e',
          wickUpColor: asset.color,
          wickDownColor: '#f43f5e',
          title: normalizedMode ? `${cfg.symbol} (%)` : cfg.symbol,
        });
        series.setData(
          candles.map((c) => ({
            time: c.time as UTCTimestamp,
            open: normalize(c.open),
            high: normalize(c.high),
            low: normalize(c.low),
            close: normalize(c.close),
          }))
        );
      } else if (cfg.chartType === 'bar') {
        series = chart.addSeries(BarSeries, {
          priceScaleId,
          upColor: asset.color,
          downColor: '#f43f5e',
          title: normalizedMode ? `${cfg.symbol} (%)` : cfg.symbol,
        });
        series.setData(
          candles.map((c) => ({
            time: c.time as UTCTimestamp,
            open: normalize(c.open),
            high: normalize(c.high),
            low: normalize(c.low),
            close: normalize(c.close),
          }))
        );
      } else {
        series = chart.addSeries(LineSeries, {
          priceScaleId,
          color: asset.color,
          lineWidth: 2,
          title: normalizedMode ? `${cfg.symbol} (%)` : cfg.symbol,
        });
        series.setData(
          candles.map((c) => ({
            time: c.time as UTCTimestamp,
            value: normalize(c.close),
          }))
        );
      }

      if (!normalizedMode && priceScaleId !== 'right') {
        chart.priceScale(priceScaleId).applyOptions({
          visible: index === 1,
          borderColor: '#1e293b',
        });
      }

      seriesMapRef.current.set(cfg.symbol, series);
    });

    chart.applyOptions({
      localization: {
        priceFormatter: (p: number) =>
          normalizedMode ? `${p >= 0 ? '+' : ''}${p.toFixed(2)}%` : `₹${p.toFixed(2)}`,
      },
    });
  }, [compareAssets, market, normalizedMode]);

  const toggleVisibility = (symbol: string) => {
    onChangeCompareAssets(
      compareAssets.map((c) =>
        c.symbol === symbol ? { ...c, visible: !c.visible } : c
      )
    );
  };

  const changeChartType = (symbol: string, chartType: ChartStyle) => {
    onChangeCompareAssets(
      compareAssets.map((c) =>
        c.symbol === symbol ? { ...c, chartType } : c
      )
    );
  };

  const removeAsset = (symbol: string) => {
    onChangeCompareAssets(compareAssets.filter((c) => c.symbol !== symbol));
  };

  const handleAddAsset = () => {
    const target = availableToAdd.some((a) => a.symbol === addSymbol)
      ? addSymbol
      : availableToAdd[0]?.symbol;
    if (!target) return;
    onChangeCompareAssets([
      ...compareAssets,
      { symbol: target, visible: true, chartType: 'line' },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-400" />
            Multi-Asset Real-Time Comparison Chart
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Compare Stocks, Bonds, and Cryptocurrencies simultaneously with per-asset chart types and live updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setNormalizedMode(true)}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                normalizedMode
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              % Return Overlay
            </button>
            <button
              type="button"
              onClick={() => setNormalizedMode(false)}
              className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                !normalizedMode
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Raw Price Overlay
            </button>
          </div>

          {availableToAdd.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={
                  availableToAdd.some((a) => a.symbol === addSymbol)
                    ? addSymbol
                    : availableToAdd[0].symbol
                }
                onChange={(e) => setAddSymbol(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                {availableToAdd.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol} ({a.category})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddAsset}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 text-xs font-medium transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Asset
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Per-asset overlay controls */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {compareAssets.map((cfg) => {
          const series = market[cfg.symbol];
          if (!series) return null;
          const candles = series.candles;
          const periodReturn =
            candles.length > 1
              ? ((candles[candles.length - 1].close - candles[0].close) /
                  candles[0].close) *
                100
              : 0;

          return (
            <div
              key={cfg.symbol}
              className={`rounded-xl border p-3 transition ${
                cfg.visible
                  ? 'bg-slate-900 border-slate-700'
                  : 'bg-slate-950/70 border-slate-800/70 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: series.asset.color }}
                  />
                  <span className="font-semibold text-sm text-white truncate">
                    {cfg.symbol}
                  </span>
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {series.asset.category}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleVisibility(cfg.symbol)}
                    title={cfg.visible ? 'Hide asset' : 'Show asset'}
                    className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
                  >
                    {cfg.visible ? (
                      <Eye className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </button>
                  {compareAssets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAsset(cfg.symbol)}
                      title="Remove from comparison"
                      className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-baseline justify-between mb-2.5">
                <span className="font-mono text-sm font-semibold text-white">
                  {formatINR(series.currentPrice)}
                </span>
                <span
                  className={`font-mono text-xs ${
                    periodReturn >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatSignedPercent(periodReturn)} (window)
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[11px]">
                {(['line', 'candlestick', 'bar'] as ChartStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => changeChartType(cfg.symbol, style)}
                    className={`py-1 rounded capitalize transition cursor-pointer ${
                      cfg.chartType === style
                        ? 'bg-slate-800 text-white font-medium'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {style === 'candlestick' ? 'Candle' : style}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main multi-asset chart canvas */}
      <div className="bg-[#090d16] border border-slate-800 rounded-xl p-3">
        <div ref={containerRef} className="w-full" />
      </div>

      {/* Live Pairwise Return Correlation Matrix */}
      {compareAssets.filter((c) => c.visible).length >= 2 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white mb-2">
            Live Return Correlation Matrix
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Pearson correlation of simulated period returns across visible assets (+1.00 moves together, -1.00 inverse).
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Asset</th>
                  {compareAssets
                    .filter((c) => c.visible)
                    .map((col) => (
                      <th key={col.symbol} className="py-2 px-3 font-mono">
                        {col.symbol}
                      </th>
                    ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {compareAssets
                  .filter((c) => c.visible)
                  .map((row) => (
                    <tr key={row.symbol}>
                      <td className="py-2 pr-3 font-semibold text-white">
                        {row.symbol}
                      </td>
                      {compareAssets
                        .filter((c) => c.visible)
                        .map((col) => {
                          const corr =
                            row.symbol === col.symbol
                              ? 1
                              : computeReturnCorrelation(
                                  market[row.symbol]?.candles ?? [],
                                  market[col.symbol]?.candles ?? []
                                );
                          return (
                            <td
                              key={col.symbol}
                              className={`py-2 px-3 font-mono ${
                                row.symbol === col.symbol
                                  ? 'text-slate-500'
                                  : corr >= 0.25
                                  ? 'text-emerald-400'
                                  : corr <= -0.25
                                  ? 'text-rose-400'
                                  : 'text-slate-300'
                              }`}
                            >
                              {corr.toFixed(2)}
                            </td>
                          );
                        })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
