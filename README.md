# GrowwSim — Multi-Asset Trading, Portfolio Simulator & Analytics Platform

An integrated Front-end Web Development Internship project built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Firebase (Auth + Cloud Firestore)**, **TradingView Lightweight Charts**, and **Recharts**.

## Integrated Modules

1. **Firebase Authentication & Cloud Persistence (`src/contexts/AuthContext.tsx`, `src/services/workspaceSync.ts`)**
   - Email/Password and Google Sign-In via Firebase Authentication.
   - Real-time Cloud Firestore persistence (`users/{uid}`) for watchlists, virtual portfolio holdings, trade history, indicator configurations, strategy rules, and UI preferences across sessions and devices.
2. **Multi-Asset Real-Time Chart (`src/components/MultiAssetChartView.tsx`)**
   - Compare Stocks (`RELIANCE`, `TCS`, `HDFCBANK`, `INFY`), Bonds (`GOI-10Y`, `CORP-AAA`), and Cryptocurrencies (`BTC`, `ETH`) on the same chart.
   - Toggle individual asset visibility, switch chart styles (`Line`, `Candlestick`, `Bar`) per asset, and toggle between `% Return Overlay` and `Raw Price Overlay` with live simulated updates.
3. **Portfolio Simulation System (`src/components/PortfolioView.tsx`, `src/utils/portfolioEngine.ts`)**
   - Simulated ₹10,00,000 virtual cash balance with realistic `0.10%` transaction fee calculation.
   - Tracks real-time holdings, average cost basis, unrealized P&L, realized returns, full trade history, and interactive asset allocation donut breakdown.
4. **Candlestick Pattern Recognition (`src/components/TradingTerminalView.tsx`, `src/utils/patterns.ts`)**
   - Automatically detects `Hammer`, `Inverted Hammer`, `Doji`, `Bullish Engulfing`, `Bearish Engulfing`, `Morning Star`, and `Evening Star` on live OHLC candles.
   - Displays visual chart markers, crosshair hover tooltips with market implications, and interactive pattern filters.
5. **Custom Indicators & Strategy Simulator (`src/components/StrategiesView.tsx`, `src/utils/strategyEngine.ts`)**
   - Create and customize `SMA`, `EMA`, `Bollinger Bands`, and `RSI` indicators.
   - Define automated trading rules (e.g., Price vs SMA crossovers, RSI thresholds, Bollinger Band breakouts) with backtest signal previews and real-time portfolio execution.
6. **Advanced Data Analytics Dashboard (`src/components/AnalyticsDashboardView.tsx`, `src/utils/indicators.ts`)**
   - Interactive charts and cross-asset technical matrix for Moving Averages, Annualized Price Volatility, and RSI with customizable time ranges and metric toggles.

## Setup & Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials (`VITE_FIREBASE_*`).
3. Deploy `firestore.rules` to your Firebase Firestore project (or use Test Mode during development).
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```
