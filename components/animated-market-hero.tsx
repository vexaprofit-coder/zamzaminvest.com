"use client"

import { motion } from "framer-motion"

type MarketTicker = {
  symbol: string
  price: string
  move: string
  positive: boolean
}

const candleSeries = [
  { x: 28, open: 134, close: 108, high: 146, low: 96, positive: false },
  { x: 62, open: 110, close: 138, high: 150, low: 104, positive: true },
  { x: 96, open: 136, close: 126, high: 148, low: 118, positive: false },
  { x: 130, open: 126, close: 154, high: 166, low: 120, positive: true },
  { x: 164, open: 154, close: 148, high: 168, low: 142, positive: false },
  { x: 198, open: 148, close: 176, high: 186, low: 144, positive: true },
  { x: 232, open: 174, close: 168, high: 184, low: 158, positive: false },
  { x: 266, open: 168, close: 194, high: 206, low: 164, positive: true },
  { x: 300, open: 194, close: 186, high: 210, low: 180, positive: false },
  { x: 334, open: 186, close: 218, high: 228, low: 182, positive: true },
  { x: 368, open: 216, close: 208, high: 230, low: 202, positive: false },
  { x: 402, open: 208, close: 236, high: 248, low: 200, positive: true },
]

const linePath = "M24 204 C62 192 80 164 112 150 C150 132 170 144 204 118 C236 94 268 114 300 88 C336 58 374 80 408 46"

export function AnimatedMarketHero({ tickers }: { tickers: MarketTicker[] }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, delay: 0.1 }}
      className="relative"
    >
      <div className="overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,_rgba(10,16,30,0.96)_0%,_rgba(2,6,23,1)_100%)] p-4 shadow-[0_28px_90px_-40px_rgba(56,189,248,0.35)] sm:p-5">
        <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-slate-400">Live Market Board</p>
            <p className="mt-2 text-lg font-semibold text-white sm:text-xl">Watch the chart before you choose the market</p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.22em] text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Live Data View
          </div>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,_rgba(15,23,42,0.82)_0%,_rgba(3,7,18,0.95)_100%)] p-3 sm:p-4">
            <div className="relative overflow-hidden rounded-[24px] border border-white/10 bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.12),_transparent_38%),linear-gradient(180deg,_rgba(15,23,42,0.96)_0%,_rgba(2,6,23,1)_100%)] p-3 sm:p-4">
              <div className="chart-scanline pointer-events-none absolute inset-x-0 top-0 h-10 opacity-60" />
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.09)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.09)_1px,transparent_1px)] bg-[size:22px_22px]" />
              <div className="relative flex items-center justify-between pb-3 text-[11px] uppercase tracking-[0.22em] text-slate-400">
                <span>Trade View</span>
                <span>1D Growth Channel</span>
              </div>
              <svg viewBox="0 0 432 256" className="relative h-[220px] w-full sm:h-[260px]">
                <defs>
                  <linearGradient id="hero-line" x1="0%" x2="100%" y1="0%" y2="0%">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="50%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                  <linearGradient id="hero-area" x1="0%" x2="0%" y1="0%" y2="100%">
                    <stop offset="0%" stopColor="rgba(34,211,238,0.35)" />
                    <stop offset="100%" stopColor="rgba(34,197,94,0.02)" />
                  </linearGradient>
                </defs>

                <path d={`${linePath} L408 248 L24 248 Z`} fill="url(#hero-area)" opacity="0.9" />

                {candleSeries.map((candle, index) => {
                  const bodyTop = Math.min(candle.open, candle.close)
                  const bodyHeight = Math.max(10, Math.abs(candle.close - candle.open))
                  return (
                    <motion.g
                      key={candle.x}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: [0, -2, 0] }}
                      transition={{
                        opacity: { delay: index * 0.04, duration: 0.3 },
                        y: { repeat: Number.POSITIVE_INFINITY, duration: 3.2, delay: index * 0.08 },
                      }}
                    >
                      <line
                        x1={candle.x}
                        x2={candle.x}
                        y1={candle.high}
                        y2={candle.low}
                        stroke={candle.positive ? "#34d399" : "#fb7185"}
                        strokeOpacity="0.9"
                        strokeWidth="2"
                      />
                      <rect
                        x={candle.x - 7}
                        y={bodyTop}
                        width="14"
                        height={bodyHeight}
                        rx="3"
                        fill={candle.positive ? "#10b981" : "#f43f5e"}
                      />
                    </motion.g>
                  )
                })}

                <motion.path
                  d={linePath}
                  fill="none"
                  stroke="url(#hero-line)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  className="chart-trace"
                />

                <motion.circle
                  cx="408"
                  cy="46"
                  r="7"
                  fill="#34d399"
                  animate={{ r: [7, 10, 7], opacity: [0.7, 1, 0.7] }}
                  transition={{ repeat: Number.POSITIVE_INFINITY, duration: 1.8 }}
                />
              </svg>
            </div>
          </div>

          <div className="grid gap-3">
            {tickers.map((item, index) => (
              <motion.div
                key={item.symbol}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 + index * 0.08 }}
                className="rounded-[24px] border border-white/10 bg-white/5 p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-white">{item.symbol}</p>
                  <span className={`text-xs font-medium ${item.positive ? "text-emerald-300" : "text-rose-300"}`}>
                    {item.move}
                  </span>
                </div>
                <p className="mt-3 text-2xl font-semibold text-white">{item.price}</p>
                <div className="mt-4 flex h-12 items-end gap-1">
                  {[24, 36, 18, 44, 26, 50, 30, 42, 28, 54].map((bar, barIndex) => (
                    <motion.span
                      key={`${item.symbol}-${barIndex}`}
                      className={`block w-full rounded-t-sm ${item.positive ? "bg-emerald-400/80" : "bg-rose-400/80"}`}
                      style={{ height: `${bar}%` }}
                      animate={{ opacity: [0.45, 1, 0.55] }}
                      transition={{ repeat: Number.POSITIVE_INFINITY, duration: 1.5, delay: barIndex * 0.05 }}
                    />
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            "Preview the market tone before funding a plan.",
            "Compare products with separate market guides.",
            "Check duration, daily profit, and capital return in one flow.",
          ].map((text) => (
            <div key={text} className="rounded-2xl border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm leading-6 text-slate-200">
              {text}
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  )
}
