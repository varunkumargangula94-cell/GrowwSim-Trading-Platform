# Internship Project Report

**Intern Name:** Varunkumar Gangula  
**Role:** Front-end Web Development Intern  
**Organization:** ElevanceSkills Technology Private Limited  
**Internship Duration:** 12-12-2026 to 12-02-2027  
**Project Title:** GrowwSim — Integrated Multi-Asset Trading, Portfolio Simulation & Analytics Web Application

---

## 1. Introduction

GrowwSim is an integrated, educational front-end web application designed to simulate modern retail investment and technical trading platforms. Built using React, TypeScript, Tailwind CSS, Firebase, TradingView Lightweight Charts, and Recharts, the platform brings together user authentication, real-time simulated market feeds, multi-asset comparative charting, automated candlestick pattern recognition, custom strategy execution, portfolio simulation, and quantitative analytics inside a single cohesive interface.

---

## 2. Background

Modern trading platforms expose investors to multiple asset classes—equities, fixed-income bonds, and cryptocurrencies—alongside technical charting and portfolio risk tools. Beginners often struggle to learn technical analysis, indicator tuning, and position sizing without risking real capital. GrowwSim addresses this gap by providing a zero-risk, real-time simulated trading environment powered by stochastic OHLC price generation and persistent cloud synchronization.

---

## 3. Learning Objectives

- Architect a scalable, modular single-page application in **React + TypeScript** with clean state separation across multiple analytical modules.
- Implement secure user authentication and real-time NoSQL cloud persistence using **Firebase Authentication** and **Cloud Firestore**.
- Master financial data visualization APIs (**TradingView `lightweight-charts` v5** and **Recharts**) for candlestick, bar, line, and allocation charts.
- Translate quantitative financial concepts—**SMA, EMA, Bollinger Bands, RSI, annualized log-return volatility, cost basis, and realized/unrealized P&L**—into pure, deterministic TypeScript algorithms.
- Implement real-time algorithmic **candlestick pattern recognition** and automated rule-based trade simulation.

---

## 4. Activities and Tasks

All six assigned internship tasks were designed and integrated into one unified web application:

1. **Task 1 — User Authentication & Cloud Data Persistence (`src/contexts/AuthContext.tsx`, `src/services/workspaceSync.ts`, `firestore.rules`):**  
   Integrated Firebase Email/Password and Google Sign-In authentication alongside Cloud Firestore document synchronization (`users/{uid}`) using `onSnapshot` and `setDoc` so user watchlists, holdings, trade history, indicators, strategies, and UI preferences persist seamlessly across sessions and devices.
2. **Task 2 — Multi-Asset Real-Time Chart (`src/components/MultiAssetChartView.tsx`):**  
   Built a multi-asset comparative chart supporting Stocks (`RELIANCE`, `TCS`, `HDFCBANK`, `INFY`), Bonds (`GOI-10Y`, `CORP-AAA`), and Crypto (`BTC`, `ETH`). Users can overlay assets, toggle individual asset visibility, switch chart types (`Line`, `Candlestick`, `Bar`) per asset, and switch between normalized `% Return Overlay` and `Raw Price Overlay`.
3. **Task 3 — Advanced Portfolio Simulation System (`src/components/PortfolioView.tsx`, `src/utils/portfolioEngine.ts`):**  
   Implemented virtual ₹10,00,000 trading with instant BUY/SELL execution, `0.10%` simulated transaction fee accounting, weighted-average cost basis tracking, live unrealized P&L, realized returns, trade history log, and an interactive Recharts Donut asset allocation chart.
4. **Task 4 — Candlestick Pattern Recognition (`src/components/TradingTerminalView.tsx`, `src/utils/patterns.ts`):**  
   Developed an OHLC pattern analyzer detecting **Hammer, Inverted Hammer, Doji, Bullish Engulfing, Bearish Engulfing, Morning Star, and Evening Star** patterns in real time, placing color-coded markers on the chart with crosshair tooltips and pattern filter controls.
5. **Task 5 — Custom Trading Indicators & Strategy Simulator (`src/components/StrategiesView.tsx`, `src/utils/strategyEngine.ts`):**  
   Built a custom indicator manager (`SMA`, `EMA`, `Bollinger Bands`, `RSI`) and an automated Strategy Rule Builder (e.g., Price vs SMA crossovers, RSI thresholds, Bollinger breakouts) that displays chart signals, estimates historical backtest returns, and auto-executes simulated portfolio trades on live ticks.
6. **Task 6 — Advanced Data Analytics Dashboard (`src/components/AnalyticsDashboardView.tsx`, `src/utils/indicators.ts`):**  
   Created a customizable analytics dashboard displaying live Moving Averages, Rolling Annualized Price Volatility (%), and RSI charts with adjustable parameters, timeframe selectors (`15m`, `1H`, `4H`, `1D`), metric toggles, and a cross-asset technical comparison matrix.

---

## 5. Skills and Competencies

- **Front-end Engineering:** React 19, TypeScript (strict mode), Vite, Tailwind CSS v4, responsive dashboard design.
- **Cloud & Backend Integration:** Firebase Authentication, Cloud Firestore real-time listeners (`onSnapshot`), Firestore Security Rules.
- **Data Visualization:** TradingView `lightweight-charts` v5 (`CandlestickSeries`, `LineSeries`, `BarSeries`, `createSeriesMarkers`), Recharts (`PieChart`, `LineChart`, `AreaChart`).
- **Financial & Quantitative Logic:** Geometric Brownian Motion simulation (`Box-Muller`), technical indicators (`SMA`, `EMA`, `BB`, `RSI`), candlestick morphology, and portfolio P&L accounting.

---

## 6. Feedback and Evidence

- **Application Architecture:** Verified TypeScript compilation (`tsc -b`) and Vite production bundling (`vite build`) with zero errors.
- **Code Organization:** Clean separation between domain types (`src/types/trading.ts`), simulation engines (`src/utils/`), Firebase cloud services (`src/services/`), and feature UI components (`src/components/`).
- **Evidence Deliverables:** Complete working React + TypeScript source code, `firestore.rules`, `.env.example`, `README.md`, and live browser-verified UI flows across all six modules.

---

## 7. Challenges and Solutions

- **Challenge 1 — Comparing Heterogeneous Asset Prices on One Chart:** Comparing a ₹102 Treasury Bond with a ₹78,500 simulated Bitcoin on one Y-axis compresses lower-priced assets into flat lines.  
  *Solution:* Implemented a normalized `% Return Overlay` mode alongside a `Raw Price Overlay` multi-scale mode in `MultiAssetChartView.tsx`, preserving fair visual correlation while still allowing raw price inspection.
- **Challenge 2 — Real-Time Cloud Sync Echoes & Latency:** Rapid local updates (such as toggling indicators or executing strategy trades) could cause stale Firestore snapshot echoes to overwrite newer local UI state.  
  *Solution:* Added timestamp-based write tracking (`lastLocalWriteRef`) in `src/App.tsx` and defensive normalization (`normalizeWorkspace`) in `src/services/workspaceSync.ts`.
- **Challenge 3 — TradingView Lightweight Charts v5 Migration:** v5 replaced `addCandlestickSeries` and `series.setMarkers` with `addSeries(CandlestickSeries, ...)` and `createSeriesMarkers(...)`.  
  *Solution:* Verified v5 TypeScript definitions directly and implemented clean lifecycle management (detaching marker plugins and disposing chart observers on unmount) to avoid memory leaks.

---

## 8. Outcomes and Impact

- Delivered a unified, production-ready front-end financial simulation suite where all six internship tasks operate seamlessly on shared live data and persistent user state.
- Enabled learners to practice multi-asset evaluation, candlestick pattern interpretation, rule-based trading, and risk/volatility analysis without financial risk.

---

## 9. Conclusion

The GrowwSim project successfully fulfills all technical and functional objectives of the ElevanceSkills Front-end Web Development Internship. By integrating Firebase cloud persistence, real-time market simulation, interactive financial charting, automated pattern detection, strategy execution, and customizable analytics into one cohesive platform, the project demonstrates end-to-end proficiency in modern front-end web engineering.
