# CardVault

Sports card collection and flipping tracker. Vite + React + Tailwind CSS v4 + Recharts. There's no backend: data lives in `localStorage` and starts from a demo database.

```bash
npm install
npm run dev
```

- **Dashboard**: portfolio value over time against cost basis, P&L stats, monthly flip profit, allocation by sport, top movers and recent sales.
- **Dashboard → Profit & Loss**: switch at the top of the Dashboard. Uses only sold cards, with profit as sold price minus buy price (no estimates or fees). Shows net profit, a running-total chart, net profit by month, a statement (revenue, cost, net, ROI, margin), best and worst flips, and a searchable sales ledger. Time ranges: 30D, 90D, YTD, 1Y and All.
- **Collection**: search, filter by sport, status and grade, sort, and switch between grid and table views. Filters are saved in the URL.
- **Card detail**: P&L, ROI, holding period and fee-adjusted "flip math". Actions: list, mark sold, send to grading, record grades, update value, edit and delete.
- **Add / Edit card**: form with a live preview, validation and photo upload (photos are resized before they're stored).

Tests: `npm test` runs the unit tests once (Vitest); `npm run test:watch` reruns them as you edit. They cover money and date formatting, the portfolio stats and the Profit & Loss math (`src/lib/*.test.js`), and run in a US time zone so local-date bugs are caught.

Demo data comes from `src/data/seed.json` (204 cards). To regenerate it, run `npm run seed`. To return to the demo data, use **Reset demo data** in the sidebar.
