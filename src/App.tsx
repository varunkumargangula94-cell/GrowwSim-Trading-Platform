import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  Briefcase,
  CandlestickChart,
  Cloud,
  CloudOff,
  Layers,
  LogOut,
  Pause,
  Play,
  SkipForward,
  Star,
  TrendingUp,
} from 'lucide-react';
import { AnalyticsDashboardView } from './components/AnalyticsDashboardView';
import { AuthScreen } from './components/AuthScreen';
import { MultiAssetChartView } from './components/MultiAssetChartView';
import { PortfolioView } from './components/PortfolioView';
import { StrategiesView } from './components/StrategiesView';
import { TradingTerminalView } from './components/TradingTerminalView';
import { useAuth } from './contexts/AuthContext';
import { DEFAULT_PORTFOLIO, MARKET_ASSETS } from './data/assets';
import {
  loadOrCreateWorkspace,
  persistUserWorkspace,
  subscribeToWorkspace,
} from './services/workspaceSync';
import {
  AppTab,
  AssetCategory,
  ChartStyle,
  IndicatorConfig,
  MultiAssetSeriesConfig,
  PatternType,
  TimeframeOption,
  TradeSide,
  TradingStrategyRule,
  UserWorkspaceData,
} from './types/trading';
import {
  createInitialMarketState,
  formatINR,
  formatSignedPercent,
  stepMarketState,
} from './utils/marketEngine';
import {
  computePortfolioSummary,
  executePortfolioTrade,
} from './utils/portfolioEngine';
import { evaluateStrategySignals } from './utils/strategyEngine';

const NAV_TABS: Array<{ id: AppTab; label: string; icon: typeof CandlestickChart }> = [
  { id: 'trade', label: 'Trading & Patterns', icon: CandlestickChart },
  { id: 'multi-asset', label: 'Multi-Asset Chart', icon: Layers },
  { id: 'portfolio', label: 'Portfolio Sim', icon: Briefcase },
  { id: 'strategies', label: 'Indicators & Strategies', icon: Bot },
  { id: 'analytics', label: 'Analytics Dashboard', icon: BarChart3 },
];

export default function App() {
  const { user, loading, logout } = useAuth();
  const [workspace, setWorkspace] = useState<UserWorkspaceData | null>(null);
  const [syncStatus, setSyncStatus] = useState<'loading' | 'synced' | 'saving' | 'error'>(
    'loading'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [market, setMarket] = useState(() => createInitialMarketState());
  const [isLiveRunning, setIsLiveRunning] = useState(true);
  const [watchlistFilter, setWatchlistFilter] = useState<'starred' | AssetCategory>('starred');
  const [strategyAlert, setStrategyAlert] = useState<string | null>(null);

  const lastLocalWriteRef = useRef<number>(0);
  const workspaceRef = useRef<UserWorkspaceData | null>(null);

  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  // Real-time simulated market tick loop
  useEffect(() => {
    if (!isLiveRunning) return;
    const timer = window.setInterval(() => {
      setMarket((prev) => stepMarketState(prev));
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isLiveRunning]);

  // Load & subscribe to Firebase Firestore workspace
  useEffect(() => {
    if (!user) {
      setWorkspace(null);
      return;
    }

    let active = true;
    let unsubscribe = () => {};
    const email = user.email ?? '';
    const displayName = user.displayName ?? email.split('@')[0] ?? 'Trader';

    setSyncStatus('loading');
    setSyncError(null);

    loadOrCreateWorkspace(user.uid, email, displayName)
      .then((initial) => {
        if (!active) return;
        setWorkspace(initial);
        setSyncStatus('synced');

        unsubscribe = subscribeToWorkspace(
          user.uid,
          email,
          displayName,
          (remote) => {
            if (!active) return;
            // Ignore echoes of our own immediate local writes
            if (remote.updatedAt <= lastLocalWriteRef.current) return;
            setWorkspace(remote);
            setSyncStatus('synced');
          },
          (err) => {
            if (!active) return;
            setSyncStatus('error');
            setSyncError(err.message);
          }
        );
      })
      .catch((err) => {
        if (!active) return;
        setSyncStatus('error');
        setSyncError(
          err instanceof Error ? err.message : 'Failed to load Firestore workspace.'
        );
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user]);

  // Helper to update workspace state and persist immediately to Firestore
  const updateWorkspace = useCallback(
    (updater: (prev: UserWorkspaceData) => UserWorkspaceData) => {
      if (!user || !workspaceRef.current) return;
      const now = Date.now();
      lastLocalWriteRef.current = now;
      const next: UserWorkspaceData = {
        ...updater(workspaceRef.current),
        updatedAt: now,
      };
      workspaceRef.current = next;
      setWorkspace(next);

      setSyncStatus('saving');
      persistUserWorkspace(user.uid, next)
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Cloud sync error');
        });
    },
    [user]
  );

  // Task 5: Evaluate active strategy rules whenever market ticks forward
  useEffect(() => {
    const currentWorkspace = workspaceRef.current;
    if (!currentWorkspace || !user) return;
    const activeRules = currentWorkspace.strategies.filter((s) => s.enabled);
    if (activeRules.length === 0) return;

    let nextPortfolio = currentWorkspace.portfolio;
    let portfolioChanged = false;
    let rulesChanged = false;
    const triggeredMessages: string[] = [];

    const nextStrategies = currentWorkspace.strategies.map((rule) => {
      if (!rule.enabled) return rule;
      const series = market[rule.symbol];
      if (!series || series.candles.length === 0) return rule;

      const latestCandleTime = series.candles[series.candles.length - 1].time;
      if (rule.lastTriggeredTime === latestCandleTime) return rule;

      const signals = evaluateStrategySignals(rule, series.candles);
      const latestSignal = signals[signals.length - 1];
      if (!latestSignal || latestSignal.time !== latestCandleTime) return rule;

      const exec = executePortfolioTrade(nextPortfolio, {
        symbol: rule.symbol,
        side: rule.action,
        quantity: rule.quantity,
        price: series.currentPrice,
        source: 'STRATEGY',
        note: latestSignal.reason,
      });

      rulesChanged = true;
      if (exec.ok) {
        nextPortfolio = exec.portfolio;
        portfolioChanged = true;
        triggeredMessages.push(
          `Strategy "${rule.name}" executed ${rule.action} ${rule.quantity} ${rule.symbol} @ ${formatINR(
            series.currentPrice
          )}`
        );
      }

      return { ...rule, lastTriggeredTime: latestCandleTime };
    });

    if (rulesChanged || portfolioChanged) {
      updateWorkspace((prev) => ({
        ...prev,
        portfolio: portfolioChanged ? nextPortfolio : prev.portfolio,
        strategies: nextStrategies,
      }));
      if (triggeredMessages.length > 0) {
        setStrategyAlert(triggeredMessages[0]);
      }
    }
  }, [market, user, updateWorkspace]);

  const portfolioSummary = useMemo(() => {
    if (!workspace) return null;
    return computePortfolioSummary(workspace.portfolio, market);
  }, [workspace, market]);

  const handlePlaceTrade = useCallback(
    (symbol: string, side: TradeSide, quantity: number) => {
      if (!workspace) return { ok: false, error: 'Workspace loading...' };
      const price = market[symbol]?.currentPrice;
      if (!price) return { ok: false, error: 'Market price unavailable.' };

      const result = executePortfolioTrade(workspace.portfolio, {
        symbol,
        side,
        quantity,
        price,
        source: 'MANUAL',
      });

      if (result.ok) {
        updateWorkspace((prev) => ({ ...prev, portfolio: result.portfolio }));
      }
      return { ok: result.ok, error: result.error };
    },
    [workspace, market, updateWorkspace]
  );

  const toggleWatchlist = (symbol: string) => {
    updateWorkspace((prev) => {
      const exists = prev.watchlist.includes(symbol);
      const watchlist = exists
        ? prev.watchlist.filter((s) => s !== symbol)
        : [...prev.watchlist, symbol];
      return { ...prev, watchlist };
    });
  };

  const sidebarAssets = useMemo(() => {
    if (!workspace) return MARKET_ASSETS;
    if (watchlistFilter === 'starred') {
      const starred = MARKET_ASSETS.filter((a) =>
        workspace.watchlist.includes(a.symbol)
      );
      return starred.length > 0 ? starred : MARKET_ASSETS;
    }
    return MARKET_ASSETS.filter((a) => a.category === watchlistFilter);
  }, [workspace, watchlistFilter]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center text-sm">
        Initializing GrowwSim...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-center gap-3 p-4">
        <div className="text-sm text-slate-300">
          Loading your cloud-synced trading workspace...
        </div>
        {syncError && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs max-w-md text-center">
            {syncError}
          </div>
        )}
      </div>
    );
  }

  const primarySymbol = market[workspace.preferences.primarySymbol]
    ? workspace.preferences.primarySymbol
    : 'RELIANCE';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/95 backdrop-blur px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <TrendingUp className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <span className="font-bold text-white tracking-tight block leading-none">
                GrowwSim
              </span>
              <span className="text-[10px] text-emerald-400 font-medium">
                Trading &amp; Analytics
              </span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-1">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = workspace.preferences.activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    updateWorkspace((prev) => ({
                      ...prev,
                      preferences: { ...prev.preferences, activeTab: tab.id },
                    }))
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          {/* Live Simulation Controls */}
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setIsLiveRunning((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                isLiveRunning
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Toggle live simulated price feed"
            >
              {isLiveRunning ? (
                <>
                  <Pause className="w-3 h-3" />
                  Live
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  Paused
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMarket((prev) => stepMarketState(prev))}
              className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
              title="Advance 1 market candle"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {portfolioSummary && (
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-400">Net Worth:</span>
              <span className="font-mono font-semibold text-white">
                {formatINR(portfolioSummary.totalPortfolioValue)}
              </span>
            </div>
          )}

          {/* Firestore Sync Indicator */}
          <span
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full border ${
              syncStatus === 'synced'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : syncStatus === 'error'
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                : 'border-sky-500/30 bg-sky-500/10 text-sky-300'
            }`}
          >
            {syncStatus === 'error' ? (
              <CloudOff className="w-3.5 h-3.5" />
            ) : (
              <Cloud className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {syncStatus === 'synced'
                ? 'Synced'
                : syncStatus === 'saving'
                ? 'Saving...'
                : syncStatus === 'error'
                ? 'Sync Error'
                : 'Loading'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => void logout()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
            title={`Signed in as ${user.email}`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>

        {/* Mobile Tab Strip */}
        <nav className="flex lg:hidden w-full overflow-x-auto gap-1 pt-1 border-t border-slate-800/70">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = workspace.preferences.activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  updateWorkspace((prev) => ({
                    ...prev,
                    preferences: { ...prev.preferences, activeTab: tab.id },
                  }))
                }
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Layout: Watchlist Sidebar + Active Feature Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Watchlist Sidebar */}
        <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/50 p-3 space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Market Watchlist
            </span>
            <span className="text-[11px] text-slate-500">
              {workspace.watchlist.length} starred
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[11px]">
            {(
              [
                { id: 'starred', label: 'Watch' },
                { id: 'stock', label: 'Stocks' },
                { id: 'bond', label: 'Bonds' },
                { id: 'crypto', label: 'Crypto' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setWatchlistFilter(f.id)}
                className={`py-1 rounded transition cursor-pointer ${
                  watchlistFilter === f.id
                    ? 'bg-slate-800 text-white font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-60 lg:max-h-[calc(100vh-11rem)] overflow-y-auto pr-0.5">
            {sidebarAssets.map((asset) => {
              const s = market[asset.symbol];
              if (!s) return null;
              const isSelected = primarySymbol === asset.symbol;
              const isStarred = workspace.watchlist.includes(asset.symbol);
              const isUp = s.change >= 0;

              return (
                <div
                  key={asset.symbol}
                  onClick={() =>
                    updateWorkspace((prev) => ({
                      ...prev,
                      preferences: {
                        ...prev.preferences,
                        primarySymbol: asset.symbol,
                      },
                    }))
                  }
                  className={`p-2.5 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-slate-950/80 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-xs text-white">
                        {asset.symbol}
                      </span>
                      <span className="text-[9px] uppercase px-1 py-0.5 rounded bg-slate-800 text-slate-400">
                        {asset.category}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {asset.name}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right font-mono">
                      <div className="text-xs font-semibold text-white">
                        {formatINR(s.currentPrice)}
                      </div>
                      <div
                        className={`text-[11px] ${
                          isUp ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {formatSignedPercent(s.changePercent)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWatchlist(asset.symbol);
                      }}
                      title={
                        isStarred ? 'Remove from watchlist' : 'Add to watchlist'
                      }
                      className="p-1 rounded hover:bg-slate-800 cursor-pointer"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          isStarred
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Active Workspace Content */}
        <main className="flex-1 p-4 lg:p-6 overflow-y-auto space-y-4">
          {syncError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              Cloud Sync Notice: {syncError}
            </div>
          )}

          {strategyAlert && (
            <div className="p-3 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-200 text-xs flex items-center justify-between gap-2">
              <span>{strategyAlert}</span>
              <button
                type="button"
                onClick={() => setStrategyAlert(null)}
                className="text-sky-300 hover:text-white underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {workspace.preferences.activeTab === 'trade' && (
            <TradingTerminalView
              assetMarket={market[primarySymbol]}
              chartStyle={workspace.preferences.chartStyle}
              timeframe={workspace.preferences.selectedTimeframe}
              enabledPatterns={workspace.preferences.enabledPatterns}
              indicators={workspace.indicators}
              strategies={workspace.strategies}
              portfolio={workspace.portfolio}
              onChangeChartStyle={(chartStyle: ChartStyle) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, chartStyle },
                }))
              }
              onChangeTimeframe={(selectedTimeframe: TimeframeOption) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, selectedTimeframe },
                }))
              }
              onTogglePattern={(pattern: PatternType) =>
                updateWorkspace((prev) => {
                  const exists = prev.preferences.enabledPatterns.includes(pattern);
                  const enabledPatterns = exists
                    ? prev.preferences.enabledPatterns.filter((p) => p !== pattern)
                    : [...prev.preferences.enabledPatterns, pattern];
                  return {
                    ...prev,
                    preferences: { ...prev.preferences, enabledPatterns },
                  };
                })
              }
              onToggleIndicator={(id: string) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  indicators: prev.indicators.map((ind) =>
                    ind.id === id ? { ...ind, enabled: !ind.enabled } : ind
                  ),
                }))
              }
              onPlaceTrade={handlePlaceTrade}
            />
          )}

          {workspace.preferences.activeTab === 'multi-asset' && (
            <MultiAssetChartView
              market={market}
              compareAssets={workspace.preferences.compareAssets}
              onChangeCompareAssets={(compareAssets: MultiAssetSeriesConfig[]) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, compareAssets },
                }))
              }
            />
          )}

          {workspace.preferences.activeTab === 'portfolio' && (
            <PortfolioView
              portfolio={workspace.portfolio}
              market={market}
              onPlaceTrade={handlePlaceTrade}
              onResetPortfolio={() =>
                updateWorkspace((prev) => ({
                  ...prev,
                  portfolio: structuredClone(DEFAULT_PORTFOLIO),
                }))
              }
              onSelectAssetForTrade={(symbol: string) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  preferences: {
                    ...prev.preferences,
                    primarySymbol: symbol,
                    activeTab: 'trade',
                  },
                }))
              }
            />
          )}

          {workspace.preferences.activeTab === 'strategies' && (
            <StrategiesView
              market={market}
              indicators={workspace.indicators}
              strategies={workspace.strategies}
              onAddIndicator={(ind: IndicatorConfig) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  indicators: [...prev.indicators, ind],
                }))
              }
              onToggleIndicator={(id: string) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  indicators: prev.indicators.map((i) =>
                    i.id === id ? { ...i, enabled: !i.enabled } : i
                  ),
                }))
              }
              onDeleteIndicator={(id: string) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  indicators: prev.indicators.filter((i) => i.id !== id),
                }))
              }
              onAddStrategy={(rule: TradingStrategyRule) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  strategies: [rule, ...prev.strategies],
                }))
              }
              onToggleStrategy={(id: string) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  strategies: prev.strategies.map((s) =>
                    s.id === id ? { ...s, enabled: !s.enabled } : s
                  ),
                }))
              }
              onDeleteStrategy={(id: string) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  strategies: prev.strategies.filter((s) => s.id !== id),
                }))
              }
            />
          )}

          {workspace.preferences.activeTab === 'analytics' && (
            <AnalyticsDashboardView
              market={market}
              selectedSymbol={primarySymbol}
              timeframe={workspace.preferences.selectedTimeframe}
              metricsConfig={workspace.preferences.analyticsMetrics}
              onSelectSymbol={(symbol: string) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, primarySymbol: symbol },
                }))
              }
              onChangeTimeframe={(selectedTimeframe: TimeframeOption) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, selectedTimeframe },
                }))
              }
              onToggleMetric={(key) =>
                updateWorkspace((prev) => ({
                  ...prev,
                  preferences: {
                    ...prev.preferences,
                    analyticsMetrics: {
                      ...prev.preferences.analyticsMetrics,
                      [key]: !prev.preferences.analyticsMetrics[key],
                    },
                  },
                }))
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}
