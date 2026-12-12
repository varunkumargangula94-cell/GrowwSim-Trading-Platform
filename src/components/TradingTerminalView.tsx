import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarSeries,
  CandlestickSeries,
  ColorType,
  IChartApi,
  ISeriesApi,
  ISeriesMarkersPluginApi,
  LineSeries,
  SeriesMarker,
  SeriesType,
  Time,
  UTCTimestamp,
  createChart,
  createSeriesMarkers,
} from 'lightweight-charts';
import {
  Activity,
  CandlestickChart,
  Filter,
  Info,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { ALL_PATTERN_TYPES } from '../data/assets';
import {
  AssetMarketState,
  ChartStyle,
  DetectedPattern,
  IndicatorConfig,
  PatternType,
  PortfolioState,
  TimeframeOption,
  TradeSide,
  TradingStrategyRule,
} from '../types/trading';
import {
  calculateBollingerBands,
  calculateEMA,
  calculateRSI,
  calculateSMA,
} from '../utils/indicators';
import { formatINR, formatSignedPercent } from '../utils/marketEngine';
import { detectCandlestickPatterns } from '../utils/patterns';
import { estimateTradeFee } from '../utils/portfolioEngine';
import { evaluateStrategySignals } from '../utils/strategyEngine';

interface TradingTerminalViewProps {
  assetMarket: AssetMarketState;
  chartStyle: ChartStyle;
  timeframe: TimeframeOption;
  enabledPatterns: PatternType[];
  indicators: IndicatorConfig[];
  strategies: TradingStrategyRule[];
  portfolio: PortfolioState;
  onChangeChartStyle: (style: ChartStyle) => void;
  onChangeTimeframe: (tf: TimeframeOption) => void;
  onTogglePattern: (pattern: PatternType) => void;
  onToggleIndicator: (id: string) => void;
  onPlaceTrade: (
    symbol: string,
    side: TradeSide,
    quantity: number
  ) => { ok: boolean; error?: string };
}

const TIMEFRAME_LIMIT: Record<TimeframeOption, number> = {
  '15m': 40,
  '1H': 80,
  '4H': 120,
  '1D': 260,
};

export function TradingTerminalView({
  assetMarket,
  chartStyle,
  timeframe,
  enabledPatterns,
  indicators,
  strategies,
  portfolio,
  onChangeChartStyle,
  onChangeTimeframe,
  onTogglePattern,
  onToggleIndicator,
  onPlaceTrade,
}: TradingTerminalViewProps) {
  const priceContainerRef = useRef<HTMLDivElement | null>(null);
  const rsiContainerRef = useRef<HTMLDivElement | null>(null);

  const priceChartRef = useRef<IChartApi | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const overlaySeriesRef = useRef<ISeriesApi<SeriesType>[]>([]);
  const rsiSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);

  const [hoveredInfo, setHoveredInfo] = useState<{
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    pattern?: DetectedPattern;
  } | null>(null);

  const [selectedPattern, setSelectedPattern] =
    useState<DetectedPattern | null>(null);
  const [highlightPatternType, setHighlightPatternType] =
    useState<PatternType | 'ALL'>('ALL');

  // Quick Order Ticket state
  const [orderSide, setOrderSide] = useState<TradeSide>('BUY');
  const [orderQty, setOrderQty] = useState<string>('5');
  const [orderFeedback, setOrderFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const visibleCandles = useMemo(() => {
    const limit = TIMEFRAME_LIMIT[timeframe];
    return assetMarket.candles.slice(-limit);
  }, [assetMarket.candles, timeframe]);

  const visibleStartTime = visibleCandles[0]?.time ?? 0;

  const detectedPatterns = useMemo(
    () =>
      detectCandlestickPatterns(
        assetMarket.asset.symbol,
        assetMarket.candles,
        enabledPatterns
      ).filter((p) => p.time >= visibleStartTime),
    [assetMarket.asset.symbol, assetMarket.candles, enabledPatterns, visibleStartTime]
  );

  const filteredPatterns = useMemo(() => {
    if (highlightPatternType === 'ALL') return detectedPatterns;
    return detectedPatterns.filter((p) => p.type === highlightPatternType);
  }, [detectedPatterns, highlightPatternType]);

  const patternByTime = useMemo(() => {
    const map = new Map<number, DetectedPattern>();
    for (const p of filteredPatterns) {
      map.set(p.time, p);
    }
    return map;
  }, [filteredPatterns]);

  const activeRsiIndicator = useMemo(
    () => indicators.find((i) => i.type === 'RSI' && i.enabled),
    [indicators]
  );

  const activeAssetStrategies = useMemo(
    () =>
      strategies.filter(
        (s) => s.enabled && s.symbol === assetMarket.asset.symbol
      ),
    [strategies, assetMarket.asset.symbol]
  );

  // Initialize main price chart
  useEffect(() => {
    const el = priceContainerRef.current;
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
      rightPriceScale: { borderColor: '#1e293b' },
      timeScale: {
        borderColor: '#1e293b',
        timeVisible: true,
        secondsVisible: false,
      },
      height: 390,
    });

    priceChartRef.current = chart;

    const ro = new ResizeObserver((entries) => {
      if (entries[0]) {
        chart.applyOptions({ width: entries[0].contentRect.width });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      priceChartRef.current = null;
      mainSeriesRef.current = null;
      markersPluginRef.current = null;
      overlaySeriesRef.current = [];
    };
  }, []);

  // Initialize RSI sub-chart when enabled
  useEffect(() => {
    const el = rsiContainerRef.current;
    if (!activeRsiIndicator || !el) {
      if (rsiChartRef.current) {
        rsiChartRef.current.remove();
        rsiChartRef.current = null;
        rsiSeriesRef.current = null;
      }
      return;
    }

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: '#090d16' },
        textColor: '#94a3b8',
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' },
      },
      rightPriceScale: { borderColor: '#1e293b' },
      timeScale: {
        borderColor: '#1e293b',
        timeVisible: true,
        secondsVisible: false,
      },
      height: 120,
    });

    const rsiSeries = chart.addSeries(LineSeries, {
      color: activeRsiIndicator.color,
      lineWidth: 2,
      title: `RSI(${activeRsiIndicator.period})`,
    });

    rsiChartRef.current = chart;
    rsiSeriesRef.current = rsiSeries;

    const ro = new ResizeObserver((entries) => {
      if (entries[0]) {
        chart.applyOptions({ width: entries[0].contentRect.width });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      rsiChartRef.current = null;
      rsiSeriesRef.current = null;
    };
  }, [activeRsiIndicator?.id, Boolean(activeRsiIndicator)]);

  // Update main series, pattern markers, strategy markers & overlays
  useEffect(() => {
    const chart = priceChartRef.current;
    if (!chart) return;

    if (markersPluginRef.current) {
      markersPluginRef.current.detach();
      markersPluginRef.current = null;
    }
    if (mainSeriesRef.current) {
      chart.removeSeries(mainSeriesRef.current);
      mainSeriesRef.current = null;
    }
    for (const s of overlaySeriesRef.current) {
      chart.removeSeries(s);
    }
    overlaySeriesRef.current = [];

    let mainSeries: ISeriesApi<SeriesType>;

    if (chartStyle === 'line') {
      mainSeries = chart.addSeries(LineSeries, {
        color: assetMarket.asset.color,
        lineWidth: 2,
        title: assetMarket.asset.symbol,
      });
      mainSeries.setData(
        visibleCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.close,
        }))
      );
    } else if (chartStyle === 'bar') {
      mainSeries = chart.addSeries(BarSeries, {
        upColor: '#10b981',
        downColor: '#f43f5e',
        title: assetMarket.asset.symbol,
      });
      mainSeries.setData(
        visibleCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
    } else {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#10b981',
        downColor: '#f43f5e',
        borderUpColor: '#10b981',
        borderDownColor: '#f43f5e',
        wickUpColor: '#10b981',
        wickDownColor: '#f43f5e',
        title: assetMarket.asset.symbol,
      });
      mainSeries.setData(
        visibleCandles.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
    }

    mainSeriesRef.current = mainSeries;

    // Task 4 Pattern Markers + Task 5 Strategy Signal Markers
    const patternMarkers: SeriesMarker<Time>[] = filteredPatterns.map((p) => ({
      time: p.time as UTCTimestamp,
      position: p.bias === 'bearish' ? 'aboveBar' : 'belowBar',
      color:
        p.bias === 'bullish'
          ? '#10b981'
          : p.bias === 'bearish'
          ? '#f43f5e'
          : '#f59e0b',
      shape:
        p.bias === 'bullish'
          ? 'arrowUp'
          : p.bias === 'bearish'
          ? 'arrowDown'
          : 'circle',
      text: p.type
        .replace('Bullish ', 'B.')
        .replace('Bearish ', 'S.')
        .replace('Inverted ', 'Inv.'),
    }));

    const strategyMarkers: SeriesMarker<Time>[] = activeAssetStrategies.flatMap(
      (rule) =>
        evaluateStrategySignals(rule, assetMarket.candles)
          .filter((sig) => sig.time >= visibleStartTime)
          .map((sig) => ({
            time: sig.time as UTCTimestamp,
            position: sig.action === 'BUY' ? 'belowBar' : 'aboveBar',
            color: sig.action === 'BUY' ? '#38bdf8' : '#e879f9',
            shape: sig.action === 'BUY' ? 'arrowUp' : 'arrowDown',
            text: `${sig.action} (${rule.name.slice(0, 10)})`,
          }))
    );

    const allMarkers = [...patternMarkers, ...strategyMarkers].sort(
      (a, b) => Number(a.time) - Number(b.time)
    );

    markersPluginRef.current = createSeriesMarkers(mainSeries, allMarkers);

    // Overlay technical indicators (computed on full history, sliced to visible range)
    for (const ind of indicators) {
      if (!ind.enabled || ind.type === 'RSI') continue;

      if (ind.type === 'SMA') {
        const data = calculateSMA(assetMarket.candles, ind.period).filter(
          (d) => d.time >= visibleStartTime
        );
        const line = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 2,
          title: `SMA(${ind.period})`,
        });
        line.setData(
          data.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
        );
        overlaySeriesRef.current.push(line);
      } else if (ind.type === 'EMA') {
        const data = calculateEMA(assetMarket.candles, ind.period).filter(
          (d) => d.time >= visibleStartTime
        );
        const line = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 2,
          lineStyle: 2,
          title: `EMA(${ind.period})`,
        });
        line.setData(
          data.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
        );
        overlaySeriesRef.current.push(line);
      } else if (ind.type === 'BB') {
        const bb = calculateBollingerBands(
          assetMarket.candles,
          ind.period,
          ind.stdDev ?? 2
        ).filter((d) => d.time >= visibleStartTime);
        const upper = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 1,
          lineStyle: 2,
          title: `BB Upper`,
        });
        const lower = chart.addSeries(LineSeries, {
          color: ind.color,
          lineWidth: 1,
          lineStyle: 2,
          title: `BB Lower`,
        });
        upper.setData(
          bb.map((d) => ({ time: d.time as UTCTimestamp, value: d.upper }))
        );
        lower.setData(
          bb.map((d) => ({ time: d.time as UTCTimestamp, value: d.lower }))
        );
        overlaySeriesRef.current.push(upper, lower);
      }
    }

    // Update RSI sub-pane data
    if (activeRsiIndicator && rsiSeriesRef.current) {
      const rsiData = calculateRSI(
        assetMarket.candles,
        activeRsiIndicator.period
      ).filter((d) => d.time >= visibleStartTime);
      rsiSeriesRef.current.setData(
        rsiData.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
    }
  }, [
    assetMarket.asset.symbol,
    assetMarket.asset.color,
    assetMarket.candles,
    chartStyle,
    visibleCandles,
    visibleStartTime,
    filteredPatterns,
    indicators,
    activeAssetStrategies,
    activeRsiIndicator,
  ]);

  // Crosshair hover inspection for OHLC + Pattern Tooltip
  useEffect(() => {
    const chart = priceChartRef.current;
    if (!chart) return;

    const candleMap = new Map(visibleCandles.map((c) => [c.time, c]));

    const handler = (param: { time?: Time }) => {
      if (!param.time) {
        setHoveredInfo(null);
        return;
      }
      const ts = Number(param.time);
      const candle = candleMap.get(ts);
      if (!candle) return;
      setHoveredInfo({
        time: ts,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        pattern: patternByTime.get(ts),
      });
    };

    chart.subscribeCrosshairMove(handler);
    return () => {
      chart.unsubscribeCrosshairMove(handler);
    };
  }, [visibleCandles, patternByTime]);

  const parsedQty = Number(orderQty);
  const grossOrder =
    Number.isFinite(parsedQty) && parsedQty > 0
      ? parsedQty * assetMarket.currentPrice
      : 0;
  const estFee = estimateTradeFee(grossOrder);
  const currentHolding = portfolio.holdings[assetMarket.asset.symbol];

  const submitOrder = () => {
    const result = onPlaceTrade(
      assetMarket.asset.symbol,
      orderSide,
      Number(orderQty)
    );
    if (result.ok) {
      setOrderFeedback({
        type: 'success',
        text: `${orderSide} ${orderQty} ${assetMarket.asset.symbol} executed at ${formatINR(
          assetMarket.currentPrice
        )}.`,
      });
    } else {
      setOrderFeedback({
        type: 'error',
        text: result.error ?? 'Order rejected.',
      });
    }
  };

  const activePatternDetail = hoveredInfo?.pattern ?? selectedPattern;

  return (
    <div className="space-y-4">
      {/* Asset Header + Chart Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-lg font-bold text-white">
              {assetMarket.asset.symbol}
            </span>
            <span className="text-xs text-slate-400">
              {assetMarket.asset.name}
            </span>
            <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
              {assetMarket.asset.category}
            </span>
          </div>
          <div className="flex items-baseline gap-3 mt-1">
            <span className="text-2xl font-mono font-bold text-white">
              {formatINR(assetMarket.currentPrice)}
            </span>
            <span
              className={`text-sm font-mono flex items-center gap-1 ${
                assetMarket.change >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {assetMarket.change >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {formatSignedPercent(assetMarket.changePercent)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Timeframe */}
          <div className="flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-xs">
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

          {/* Chart Style */}
          <div className="flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-xs">
            {(['candlestick', 'line', 'bar'] as ChartStyle[]).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => onChangeChartStyle(style)}
                className={`px-2.5 py-1 rounded-md capitalize transition cursor-pointer ${
                  chartStyle === style
                    ? 'bg-slate-800 text-white font-medium'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {style === 'candlestick' ? 'Candles' : style}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Indicator Quick Toggles */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-400 font-medium flex items-center gap-1.5 mr-1">
          <Activity className="w-3.5 h-3.5 text-sky-400" />
          Indicators:
        </span>
        {indicators.map((ind) => (
          <button
            key={ind.id}
            type="button"
            onClick={() => onToggleIndicator(ind.id)}
            className={`px-2.5 py-1 rounded-full border transition flex items-center gap-1.5 cursor-pointer ${
              ind.enabled
                ? 'border-slate-600 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-300'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: ind.color }}
            />
            {ind.type}({ind.period})
          </button>
        ))}
      </div>

      {/* Main Chart + Order Ticket */}
      <div className="grid xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 space-y-3">
          {/* Chart Container with Live Crosshair OHLC + Pattern Tooltip */}
          <div className="bg-[#090d16] border border-slate-800 rounded-xl p-3 relative">
            {hoveredInfo && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs font-mono">
                <div className="flex flex-wrap gap-3 text-slate-300">
                  <span>
                    O: <strong className="text-white">{hoveredInfo.open}</strong>
                  </span>
                  <span>
                    H: <strong className="text-emerald-400">{hoveredInfo.high}</strong>
                  </span>
                  <span>
                    L: <strong className="text-rose-400">{hoveredInfo.low}</strong>
                  </span>
                  <span>
                    C: <strong className="text-white">{hoveredInfo.close}</strong>
                  </span>
                </div>
                {hoveredInfo.pattern && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-sans font-medium">
                    Pattern: {hoveredInfo.pattern.type}
                  </span>
                )}
              </div>
            )}

            <div ref={priceContainerRef} className="w-full" />

            {activeRsiIndicator && (
              <div className="mt-2 pt-2 border-t border-slate-800/80">
                <div className="text-[11px] text-slate-400 mb-1 px-1">
                  RSI ({activeRsiIndicator.period}) — Overbought &gt; 70 | Oversold &lt; 30
                </div>
                <div ref={rsiContainerRef} className="w-full" />
              </div>
            )}
          </div>

          {/* Task 4: Candlestick Pattern Recognition Filter & Live Inspector */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <CandlestickChart className="w-4 h-4 text-amber-400" />
                Live Candlestick Pattern Recognition ({filteredPatterns.length} detected)
              </h3>
              <div className="flex items-center gap-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={highlightPatternType}
                  onChange={(e) =>
                    setHighlightPatternType(e.target.value as PatternType | 'ALL')
                  }
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">Highlight All Enabled</option>
                  {ALL_PATTERN_TYPES.map((p) => (
                    <option key={p} value={p}>
                      Filter: {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Enable / Disable pattern detectors (persisted) */}
            <div className="flex flex-wrap gap-1.5">
              {ALL_PATTERN_TYPES.map((pattern) => {
                const active = enabledPatterns.includes(pattern);
                return (
                  <button
                    key={pattern}
                    type="button"
                    onClick={() => onTogglePattern(pattern)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {pattern}
                  </button>
                );
              })}
            </div>

            {/* Pattern Explanation Tooltip Card */}
            {activePatternDetail && (
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-start gap-2.5 text-xs">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-semibold text-white">
                      {activePatternDetail.type}
                    </span>
                    <span
                      className={`text-[10px] uppercase px-1.5 py-0.5 rounded font-semibold ${
                        activePatternDetail.bias === 'bullish'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : activePatternDetail.bias === 'bearish'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {activePatternDetail.bias}
                    </span>
                    <span className="text-slate-500 font-mono">
                      @ {formatINR(activePatternDetail.price)} (
                      {new Date(activePatternDetail.time * 1000).toLocaleString()})
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {activePatternDetail.explanation}
                  </p>
                </div>
              </div>
            )}

            {/* Recent detected pattern chips */}
            <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto pt-1">
              {filteredPatterns.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No matching patterns in this timeframe window yet.
                </p>
              ) : (
                [...filteredPatterns]
                  .reverse()
                  .slice(0, 12)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPattern(p)}
                      className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition cursor-pointer ${
                        selectedPattern?.id === p.id
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className={`font-semibold ${
                          p.bias === 'bullish'
                            ? 'text-emerald-400'
                            : p.bias === 'bearish'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {p.type}
                      </span>{' '}
                      <span className="text-slate-400 font-mono">
                        {new Date(p.time * 1000).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Quick Virtual Buy/Sell Order Ticket */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-emerald-400" />
                Order Simulator — {assetMarket.asset.symbol}
              </h3>
              <span className="text-[11px] text-slate-400">Virtual INR</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setOrderSide('BUY');
                  setOrderFeedback(null);
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  orderSide === 'BUY'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                BUY
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderSide('SELL');
                  setOrderFeedback(null);
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  orderSide === 'SELL'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                SELL
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Live Market Price</span>
                <span className="font-mono font-semibold text-white">
                  {formatINR(assetMarket.currentPrice)}
                </span>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Quantity</label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={orderQty}
                  onChange={(e) => setOrderQty(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="flex justify-between text-slate-400">
                  <span>Order Value</span>
                  <span className="font-mono text-slate-200">
                    {formatINR(grossOrder)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Est. Brokerage & Fee (0.10%)</span>
                  <span className="font-mono text-slate-200">
                    {formatINR(estFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-800 font-semibold text-white">
                  <span>
                    {orderSide === 'BUY' ? 'Total Debit' : 'Net Proceeds'}
                  </span>
                  <span className="font-mono">
                    {formatINR(
                      orderSide === 'BUY'
                        ? grossOrder + estFee
                        : Math.max(0, grossOrder - estFee)
                    )}
                  </span>
                </div>
              </div>

              <div className="flex justify-between text-slate-400">
                <span>Available Cash</span>
                <span className="font-mono text-emerald-400">
                  {formatINR(portfolio.cashBalance)}
                </span>
              </div>

              <div className="flex justify-between text-slate-400">
                <span>Current {assetMarket.asset.symbol} Holding</span>
                <span className="font-mono text-slate-200">
                  {currentHolding ? `${currentHolding.quantity} units` : '0 units'}
                </span>
              </div>
            </div>

            {orderFeedback && (
              <div
                className={`p-2.5 rounded-lg text-xs border ${
                  orderFeedback.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {orderFeedback.text}
              </div>
            )}

            <button
              type="button"
              onClick={submitOrder}
              className={`w-full py-2.5 rounded-lg font-semibold text-sm transition cursor-pointer ${
                orderSide === 'BUY'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-rose-500 hover:bg-rose-400 text-white'
              }`}
            >
              Place Simulated {orderSide} Order
            </button>
          </div>

          {/* Active Strategy Rules summary for this asset */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
            <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              Active Strategy Rules on {assetMarket.asset.symbol}
            </h4>
            {activeAssetStrategies.length === 0 ? (
              <p className="text-xs text-slate-500">
                No active strategy rules for {assetMarket.asset.symbol}. Enable or
                create rules in the Strategies tab.
              </p>
            ) : (
              <div className="space-y-1.5">
                {activeAssetStrategies.map((s) => (
                  <div
                    key={s.id}
                    className="text-xs p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between"
                  >
                    <span className="text-slate-200 font-medium">{s.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        s.action === 'BUY'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {s.action} {s.quantity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
