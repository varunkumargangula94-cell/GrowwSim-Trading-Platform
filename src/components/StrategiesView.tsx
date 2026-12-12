import { FormEvent, useState } from 'react';
import {
  Activity,
  Bot,
  Play,
  Plus,
  Pause,
  Trash2,
  Zap,
} from 'lucide-react';
import { MARKET_ASSETS } from '../data/assets';
import {
  AssetMarketState,
  IndicatorConfig,
  IndicatorType,
  RuleConditionType,
  TradeSide,
  TradingStrategyRule,
} from '../types/trading';
import { formatINR } from '../utils/marketEngine';
import {
  CONDITION_LABELS,
  simulateHistoricalStrategyReturn,
} from '../utils/strategyEngine';

interface StrategiesViewProps {
  market: Record<string, AssetMarketState>;
  indicators: IndicatorConfig[];
  strategies: TradingStrategyRule[];
  onAddIndicator: (ind: IndicatorConfig) => void;
  onToggleIndicator: (id: string) => void;
  onDeleteIndicator: (id: string) => void;
  onAddStrategy: (rule: TradingStrategyRule) => void;
  onToggleStrategy: (id: string) => void;
  onDeleteStrategy: (id: string) => void;
}

const PRESET_COLORS = ['#38bdf8', '#f59e0b', '#a855f7', '#ec4899', '#22c55e'];

export function StrategiesView({
  market,
  indicators,
  strategies,
  onAddIndicator,
  onToggleIndicator,
  onDeleteIndicator,
  onAddStrategy,
  onToggleStrategy,
  onDeleteStrategy,
}: StrategiesViewProps) {
  // Custom Indicator form state
  const [indType, setIndType] = useState<IndicatorType>('SMA');
  const [indPeriod, setIndPeriod] = useState('14');
  const [indStdDev, setIndStdDev] = useState('2');
  const [indColor, setIndColor] = useState(PRESET_COLORS[0]);

  // Strategy Rule Builder form state
  const [ruleName, setRuleName] = useState('');
  const [ruleSymbol, setRuleSymbol] = useState('RELIANCE');
  const [ruleAction, setRuleAction] = useState<TradeSide>('BUY');
  const [ruleCondition, setRuleCondition] =
    useState<RuleConditionType>('PRICE_ABOVE_SMA');
  const [ruleThreshold, setRuleThreshold] = useState('50');
  const [ruleQty, setRuleQty] = useState('2');

  const handleCreateIndicator = (e: FormEvent) => {
    e.preventDefault();
    const period = Math.max(2, Math.min(120, Number(indPeriod) || 14));
    const stdDev = Math.max(1, Math.min(4, Number(indStdDev) || 2));

    onAddIndicator({
      id: `ind-${Date.now()}`,
      type: indType,
      period,
      ...(indType === 'BB' ? { stdDev } : {}),
      color: indColor,
      enabled: true,
    });
  };

  const handleCreateStrategy = (e: FormEvent) => {
    e.preventDefault();
    const threshold = Number(ruleThreshold) || 50;
    const quantity = Math.max(0.1, Number(ruleQty) || 1);
    const autoName =
      ruleName.trim() || `${ruleAction} ${ruleSymbol} (${ruleCondition})`;

    onAddStrategy({
      id: `strat-${Date.now()}`,
      name: autoName,
      symbol: ruleSymbol,
      action: ruleAction,
      condition: ruleCondition,
      threshold,
      quantity,
      enabled: true,
    });
    setRuleName('');
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Custom Trading Indicators Manager */}
      <div className="grid lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleCreateIndicator}
          className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-400" />
              Create Custom Trading Indicator
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize Moving Averages, Bollinger Bands, or RSI and sync them to your chart.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Indicator Type</label>
              <select
                value={indType}
                onChange={(e) => setIndType(e.target.value as IndicatorType)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="SMA">Simple Moving Avg (SMA)</option>
                <option value="EMA">Exponential Moving Avg (EMA)</option>
                <option value="BB">Bollinger Bands (BB)</option>
                <option value="RSI">Relative Strength Index (RSI)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Period</label>
              <input
                type="number"
                min="2"
                max="120"
                value={indPeriod}
                onChange={(e) => setIndPeriod(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {indType === 'BB' && (
              <div>
                <label className="block text-slate-400 mb-1">Std Dev</label>
                <input
                  type="number"
                  min="1"
                  max="4"
                  step="0.5"
                  value={indStdDev}
                  onChange={(e) => setIndStdDev(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div>
              <label className="block text-slate-400 mb-1">Line Color</label>
              <div className="flex items-center gap-2 py-1.5">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setIndColor(color)}
                    className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                      indColor === color
                        ? 'border-white scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Indicator to Workspace
          </button>
        </form>

        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">
            Configured Technical Indicators ({indicators.length})
          </h3>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {indicators.map((ind) => (
              <div
                key={ind.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: ind.color }}
                  />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {ind.type} ({ind.period})
                      {ind.stdDev ? ` · ${ind.stdDev}σ` : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {ind.enabled ? 'Visible on charts' : 'Hidden'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleIndicator(ind.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                      ind.enabled
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {ind.enabled ? 'Active' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteIndicator(ind.id)}
                    className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 2: Automated Strategy Rule Builder & Real-Time Execution */}
      <div className="grid lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleCreateStrategy}
          className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-emerald-400" />
              Strategy Rule Builder (Auto-Simulated)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Define trading rules that execute automatically on live ticks and update your portfolio P&amp;L.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Strategy Name</label>
              <input
                type="text"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="e.g., Buy when price crosses 50-MA"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Target Asset</label>
                <select
                  value={ruleSymbol}
                  onChange={(e) => setRuleSymbol(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                >
                  {MARKET_ASSETS.map((a) => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Order Action</label>
                <select
                  value={ruleAction}
                  onChange={(e) => setRuleAction(e.target.value as TradeSide)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="BUY">BUY</option>
                  <option value="SELL">SELL</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Trigger Condition</label>
              <select
                value={ruleCondition}
                onChange={(e) => {
                  const next = e.target.value as RuleConditionType;
                  setRuleCondition(next);
                  if (next === 'RSI_ABOVE') setRuleThreshold('70');
                  else if (next === 'RSI_BELOW') setRuleThreshold('30');
                  else if (next.includes('SMA')) setRuleThreshold('50');
                }}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              >
                {(Object.keys(CONDITION_LABELS) as RuleConditionType[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {CONDITION_LABELS[key]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">
                  {ruleCondition.includes('SMA')
                    ? 'SMA Period'
                    : ruleCondition.includes('RSI')
                    ? 'RSI Threshold'
                    : 'BB Period (20 default)'}
                </label>
                <input
                  type="number"
                  value={ruleThreshold}
                  onChange={(e) => setRuleThreshold(e.target.value)}
                  disabled={ruleCondition.includes('BB')}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono text-white disabled:opacity-50 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">
                  Order Quantity
                </label>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={ruleQty}
                  onChange={(e) => setRuleQty(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            Save &amp; Activate Strategy
          </button>
        </form>

        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Active &amp; Saved Strategies ({strategies.length})
            </h3>
            <span className="text-[11px] text-slate-400">
              Active rules auto-trade on live simulated ticks
            </span>
          </div>

          {strategies.length === 0 ? (
            <p className="text-xs text-slate-500 py-6">
              No strategies configured yet.
            </p>
          ) : (
            <div className="space-y-3">
              {strategies.map((rule) => {
                const candles = market[rule.symbol]?.candles ?? [];
                const backtest = simulateHistoricalStrategyReturn(rule, candles);

                return (
                  <div
                    key={rule.id}
                    className={`p-4 rounded-xl border transition ${
                      rule.enabled
                        ? 'bg-emerald-500/5 border-emerald-500/40'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-white">
                            {rule.name}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                              rule.action === 'BUY'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {rule.action} {rule.quantity} {rule.symbol}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Rule: {CONDITION_LABELS[rule.condition]} (
                          <span className="font-mono text-slate-200">
                            {rule.threshold}
                          </span>
                          )
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleStrategy(rule.id)}
                          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                            rule.enabled
                              ? 'bg-emerald-500 text-slate-950 font-semibold'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {rule.enabled ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              Running
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              Run Live
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStrategy(rule.id)}
                          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap gap-4 text-xs">
                      <span className="text-slate-400">
                        Backtest Signals:{' '}
                        <strong className="font-mono text-white">
                          {backtest.signalCount}
                        </strong>
                      </span>
                      <span className="text-slate-400">
                        Simulated Historical Impact:{' '}
                        <strong
                          className={`font-mono ${
                            backtest.simulatedPnl >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatINR(backtest.simulatedPnl)}
                        </strong>
                      </span>
                      {rule.lastTriggeredTime && (
                        <span className="text-sky-300">
                          Last Executed:{' '}
                          {new Date(rule.lastTriggeredTime).toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
