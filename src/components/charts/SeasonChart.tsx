import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { SeasonRow } from '../../lib/stats'
import { formatDecimal, formatVsParDecimal } from '../../lib/format'
import { CHART } from './theme'
import { t } from '../../i18n/fr'

type Row = SeasonRow & { avg: number }

function SeasonTooltip({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const r = payload[0].payload as Row
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-3 text-[0.95rem] shadow-lg">
      <div className="font-display text-lg font-bold">{r.year}</div>
      <div>
        {t.stats.kpiAvg18} : <strong>{formatDecimal(r.avg18)}</strong> ({formatVsParDecimal(r.avgVsPar)})
      </div>
      {r.best18 !== null && <div className="text-ink-2">{t.stats.seasonBest(r.best18)}</div>}
      <div className="text-ink-2">{t.stats.seasonRounds(r.rounds)}</div>
    </div>
  )
}

/** Moyenne 18 trous par saison (barres depuis zéro; les valeurs sont écrites au-dessus). */
export default function SeasonChart({ data }: { data: SeasonRow[] }) {
  const rows: Row[] = data.filter((d) => d.avg18 !== null).map((d) => ({ ...d, avg: d.avg18! }))
  return (
    <div className="h-64 w-full" style={{ fontFamily: CHART.font }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 28, right: 12, bottom: 0, left: -12 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis
            dataKey="year"
            tick={{ fill: CHART.ink, fontSize: 14, fontWeight: 600 }}
            tickLine={false}
            axisLine={{ stroke: CHART.grid }}
          />
          <YAxis
            domain={[0, 'auto']}
            allowDecimals={false}
            tick={{ fill: CHART.ink2, fontSize: 13 }}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip
            content={(props) => <SeasonTooltip {...(props as TooltipContentProps<number, string>)} />}
            cursor={{ fill: '#E3EEE6', opacity: 0.6 }}
          />
          <Bar dataKey="avg" fill={CHART.primary} radius={[4, 4, 0, 0]} maxBarSize={72} isAnimationActive={false}>
            <LabelList
              dataKey="avg"
              position="top"
              formatter={(v: unknown) => formatDecimal(typeof v === 'number' ? v : null)}
              style={{ fill: CHART.ink, fontSize: 14, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
