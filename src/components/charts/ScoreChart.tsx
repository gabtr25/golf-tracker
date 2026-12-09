import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { ScorePoint } from '../../lib/stats'
import { formatVsPar } from '../../lib/scoring'
import { formatDate, formatDateShort, formatDateShortYear, formatDecimal } from '../../lib/format'
import { vsParClass } from '../scorecardLayout'
import { CHART } from './theme'
import { t } from '../../i18n/fr'

function ScoreTooltip({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as ScorePoint
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-3 text-[0.95rem] shadow-lg">
      <div className="font-semibold">{formatDate(p.date)}</div>
      <div className="mb-2 text-ink-2">{p.courseName}</div>
      <div className="flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: CHART.primary }} />
        {t.stats.tooltipScore} : <strong className="font-display">{p.score}</strong>
        <span className={`font-display font-bold ${vsParClass(p.vsPar)}`}>({formatVsPar(p.vsPar)})</span>
      </div>
      <div className="mt-1 flex items-center gap-2 text-ink-2">
        <span className="inline-block h-0.5 w-3 border-t-2 border-dashed" style={{ borderColor: CHART.rollingInk }} />
        {t.stats.tooltipRolling} : {formatDecimal(p.rolling)}
      </div>
    </div>
  )
}

/** Courbe des scores de 18 trous + moyenne mobile sur 5 parties. */
export default function ScoreChart({ data }: { data: ScorePoint[] }) {
  const scores = data.flatMap((d) => [d.score, d.rolling])
  const lo = Math.floor((Math.min(...scores) - 1) / 5) * 5
  const hi = Math.ceil((Math.max(...scores) + 1) / 5) * 5
  const ticks = Array.from({ length: (hi - lo) / 5 + 1 }, (_, i) => lo + i * 5)
  const showDots = data.length <= 60
  const multiYear = data.length > 0 && data[0].date.slice(0, 4) !== data[data.length - 1].date.slice(0, 4)

  return (
    <div>
      {/* Légende (toujours visible : l'identité ne repose pas sur la couleur seule) */}
      <ul className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-[0.95rem] text-ink-2">
        <li className="flex items-center gap-2">
          <svg width="26" height="10" aria-hidden="true">
            <line x1="1" y1="5" x2="25" y2="5" stroke={CHART.primary} strokeWidth="2" />
            <circle cx="13" cy="5" r="4" fill={CHART.primary} stroke="#fff" strokeWidth="2" />
          </svg>
          {t.stats.seriesScore}
        </li>
        <li className="flex items-center gap-2">
          <svg width="26" height="10" aria-hidden="true">
            <line x1="1" y1="5" x2="25" y2="5" stroke={CHART.rolling} strokeWidth="3" strokeDasharray="5 3" />
          </svg>
          {t.stats.seriesRolling}
        </li>
      </ul>
      <div className="h-72 w-full md:h-80" style={{ fontFamily: CHART.font }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => (multiYear ? formatDateShortYear(d) : formatDateShort(d))}
              tick={{ fill: CHART.ink2, fontSize: 13 }}
              tickLine={false}
              axisLine={{ stroke: CHART.grid }}
              minTickGap={28}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[lo, hi]}
              ticks={ticks}
              allowDecimals={false}
              tick={{ fill: CHART.ink2, fontSize: 13 }}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              content={(props) => <ScoreTooltip {...(props as TooltipContentProps<number, string>)} />}
              cursor={{ stroke: CHART.ink2, strokeWidth: 1, strokeDasharray: '3 3' }}
            />
            <Line
              type="monotone"
              dataKey="rolling"
              name={t.stats.seriesRolling}
              stroke={CHART.rolling}
              strokeWidth={3}
              strokeDasharray="6 4"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
            <Line
              type="linear"
              dataKey="score"
              name={t.stats.seriesScore}
              stroke={CHART.primary}
              strokeWidth={2}
              dot={showDots ? { r: 4, fill: CHART.primary, stroke: '#fff', strokeWidth: 2 } : false}
              activeDot={{ r: 6, fill: CHART.primary, stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
