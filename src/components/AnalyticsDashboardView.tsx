import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Gauge, SlidersHorizontal } from 'lucide-react';
import { MARKET_ASSETS } from '../data/assets';
import { AssetMarketState, TimeframeOption } from '../types/trading';
import {
  calculateEMA,
  calculateRSI,
  calculateSMA,
  calculateVolatilitySeries,
} from '../utils/indicators';
import { formatINR, formatSignedPercent } from '../utils/marketEngine';

interface AnalyticsDashboardViewProps {
  market: Record<string, AssetMarketState>;
  selectedSymbol: string;
  timeframe: TimeframeOption;
  metricsConfig: {
    showMA: boolean;
    showVolatility: boolean;
    showRSI: boolean;
  };
  onSelectSymbol: (symbol: string) => void;
  onChangeTimeframe: (tf: TimeframeOption) => void;
  onToggleMetric: (key: 'showMA' | 'showVolatility' | 'showRSI') => void;
}

const RANGE_POINTS: Record<TimeframeOption, number> = {
  '15m': 35,
  '1H': 70,
  '4H': 110,
  '1D': 160,
};

export function AnalyticsDashboardView({
  market,
  selectedSymbol,
  timeframe,
  metricsConfig,
  onSelectSymbol,
  onChangeTimeframe,
  onToggleMetric,
}: AnalyticsDashboardViewProps) {
  const [maShort, setMaShort] = useState(12);
  const [maLong, setMaLong] = useState(26);
  const [rsiPeriod, setRsiPeriod] = useState(14);

  const assetMarket = market[selectedSymbol] ?? Object.values(market)[0];
  const candles = useMemo(
    () => assetMarket.candles.slice(-RANGE_POINTS[timeframe]),
    [assetMarket.candles, timeframe]
  );

  const chartDataset = useMemo(() => {
    const sma = calculateSMA(assetMarket.candles, maLong);
    const ema = calculateEMA(assetMarket.candles, maShort);
    const rsi = calculateRSI(assetMarket.candles, rsiPeriod);
    const vol = calculateVolatilitySeries(assetMarket.candles, 14);

    const smaMap = new Map(sma.map((p) => [p.time, p.value]));
    const emaMap = new Map(ema.map((p) => [p.time, p.value]));
    const rsiMap = new Map(rsi.map((p) => [p.time, p.value]));
    const volMap = new Map(vol.map((p) => [p.time, p.value]));

    return candles.map((c) => ({
      label: new Date(c.time * 1000).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      close: c.close,
      sma: smaMap.get(c.time) ?? null,
      ema: emaMap.get(c.time) ?? null,
      rsi: rsiMap.get(c.time) ?? null,
      volatility: volMap.get(c.time) ?? null,
    }));
  }, [assetMarket.candles, candles, maShort, maLong, rsiPeriod]);

  const latestRow = chartDataset[chartDataset.length - 1];
  const latestRsi = latestRow?.rsi ?? 50;
  const latestVol = latestRow?.volatility ?? 0;

  const rsiStatus =
    latestRsi >= 70
      ? { label: 'Overbought', color: 'text-rose-400' }
      : latestRsi <= 30
      ? { label: 'Oversold', color: 'text-emerald-400' }
      : { label: 'Neutral Momentum', color: 'text-sky-300' };

  // Cross-asset comparison table data
  const crossAssetMetrics = useMemo(() => {
    return Object.values(market).map((m) => {
      const slice = m.candles.slice(-RANGE_POINTS[timeframe]);
      const rsiArr = calculateRSI(m.candles, 14);
      const volArr = calculateVolatilitySeries(m.candles, 14);
      const smaArr = calculateSMA(m.candles, 20);

      const rsiVal = rsiArr[rsiArr.length - 1]?.value ?? 50;
      const volVal = volArr[volArr.length - 1]?.value ?? 0;
      const smaVal = smaArr[smaArr.length - 1]?.value ?? m.currentPrice;
      const ret =
        slice.length > 1
          ? ((slice[slice.length - 1].close - slice[0].close) / slice[0].close) *
            100
          : 0;

      return {
        symbol: m.asset.symbol,
        category: m.asset.category,
        price: m.currentPrice,
        sma20: smaVal,
        rsi: rsiVal,
        volatility: volVal,
        windowReturn: ret,
        trend: m.currentPrice >= smaVal ? 'Bullish' : 'Bearish',
      };
    });
  }, [market, timeframe]);

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-400" />
            Advanced Data Analytics Dashboard
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time Moving Averages, Annualized Price Volatility, and RSI analytics with customizable time ranges and metric toggles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={assetMarket.asset.symbol}
            onChange={(e) => onSelectSymbol(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-emerald-500"
          >
            {MARKET_ASSETS.map((a) => (
              <option key={a.symbol} value={a.symbol}>
                {a.symbol} — {a.name}
              </option>
            ))}
          </select>

          <div className="flex rounded-lg bg-slate-950 border border-slate-800 p-0.5">
            {(['15m', '1H', '4H', '1D'] as TimeframeOption[]).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => onChangeTimeframe(tf)}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  timeframe === tf
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Customizable Metric Toggles & Parameter Controls */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400 font-medium flex items-center gap-1.5 mr-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
            Visible Panels:
          </span>

          {(
            [
              { key: 'showMA', label: 'Moving Averages (EMA/SMA)' },
              { key: 'showVolatility', label: 'Price Volatility (%)' },
              { key: 'showRSI', label: 'Relative Strength Index (RSI)' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onToggleMetric(item.key)}
              className={`px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                metricsConfig[item.key]
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-medium'
                  : 'bg-slate-950 border-slate-800 text-slate-500'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <label className="flex items-center gap-1.5">
            EMA:
            <input
              type="number"
              min="3"
              max="50"
              value={maShort}
              onChange={(e) => setMaShort(Math.max(3, Number(e.target.value) || 12))}
              className="w-14 px-2 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-white"
            />
          </label>
          <label className="flex items-center gap-1.5">
            SMA:
            <input
              type="number"
              min="5"
              max="100"
              value={maLong}
              onChange={(e) => setMaLong(Math.max(5, Number(e.target.value) || 26))}
              className="w-14 px-2 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-white"
            />
          </label>
          <label className="flex items-center gap-1.5">
            RSI:
            <input
              type="number"
              min="5"
              max="30"
              value={rsiPeriod}
              onChange={(e) =>
                setRsiPeriod(Math.max(5, Number(e.target.value) || 14))
              }
              className="w-14 px-2 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-white"
            />
          </label>
        </div>
      </div>

      {/* Live Metric Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">
            {assetMarket.asset.symbol} Live Price
          </div>
          <div className="text-xl font-mono font-bold text-white mt-1">
            {formatINR(assetMarket.currentPrice)}
          </div>
          <div
            className={`text-xs font-mono mt-1 ${
              assetMarket.change >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatSignedPercent(assetMarket.changePercent)} last tick
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">
            EMA({maShort}) vs SMA({maLong})
          </div>
          <div className="text-xl font-mono font-bold text-sky-400 mt-1">
            {latestRow?.ema ? formatINR(latestRow.ema) : '—'}
          </div>
          <div className="text-xs font-mono text-amber-300 mt-1">
            SMA: {latestRow?.sma ? formatINR(latestRow.sma) : '—'}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-amber-400" />
            Annualized Volatility (14)
          </div>
          <div className="text-xl font-mono font-bold text-white mt-1">
            {latestVol.toFixed(2)}%
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {latestVol > 30 ? 'High Risk Regime' : latestVol > 15 ? 'Moderate Risk' : 'Low Volatility'}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">RSI ({rsiPeriod})</div>
          <div className="text-xl font-mono font-bold text-white mt-1">
            {latestRsi.toFixed(2)}
          </div>
          <div className={`text-xs font-medium mt-1 ${rsiStatus.color}`}>
            {rsiStatus.label}
          </div>
        </div>
      </div>

      {/* Dynamic Analytics Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        {metricsConfig.showMA && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 lg:col-span-2">
            <h3 className="text-sm font-semibold text-white mb-3">
              Price &amp; Moving Averages ({assetMarket.asset.symbol})
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartDataset}>
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="close"
                    name="Close"
                    stroke="#f8fafc"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="ema"
                    name={`EMA(${maShort})`}
                    stroke="#38bdf8"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="sma"
                    name={`SMA(${maLong})`}
                    stroke="#f59e0b"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {metricsConfig.showVolatility && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-white mb-3">
              Rolling Price Volatility (%)
            </h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartDataset}>
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="volatility"
                    name="Volatility %"
                    stroke="#f59e0b"
                    fill="#f59e0b"
                    fillOpacity={0.18}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {metricsConfig.showRSI && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-white mb-3">
              Relative Strength Index (RSI {rsiPeriod})
            </h3>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartDataset}>
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine y={70} stroke="#f43f5e" strokeDasharray="3 3" />
                  <ReferenceLine y={30} stroke="#10b981" strokeDasharray="3 3" />
                  <Line
                    type="monotone"
                    dataKey="rsi"
                    name="RSI"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Cross-Asset Analytical Matrix */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-3">
          Cross-Asset Technical Matrix ({timeframe} window)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Asset</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Live Price</th>
                <th className="py-2 px-3">SMA(20)</th>
                <th className="py-2 px-3">RSI(14)</th>
                <th className="py-2 px-3">Volatility</th>
                <th className="py-2 px-3">Window Return</th>
                <th className="py-2 pl-3 text-right">Trend Bias</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {crossAssetMetrics.map((row) => (
                <tr
                  key={row.symbol}
                  onClick={() => onSelectSymbol(row.symbol)}
                  className="hover:bg-slate-800/40 cursor-pointer"
                >
                  <td className="py-2.5 pr-3 font-semibold text-white">
                    {row.symbol}
                  </td>
                  <td className="py-2.5 px-3 uppercase text-slate-400">
                    {row.category}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-white">
                    {formatINR(row.price)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-300">
                    {formatINR(row.sma20)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-200">
                    {row.rsi.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-amber-300">
                    {row.volatility.toFixed(2)}%
                  </td>
                  <td
                    className={`py-2.5 px-3 font-mono ${
                      row.windowReturn >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatSignedPercent(row.windowReturn)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        row.trend === 'Bullish'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {row.trend}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
