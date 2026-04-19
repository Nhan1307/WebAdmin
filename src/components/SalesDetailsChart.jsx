import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const MONTH_OPTIONS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const analyticsData = [
  { x: 5000, y: 28.2, value: 12904.12 },
  { x: 8500, y: 42.8, value: 18842.39 },
  { x: 12000, y: 34.6, value: 16400.1 },
  { x: 16000, y: 56.4, value: 24520.81 },
  { x: 20000, y: 48.1, value: 23198.25 },
  { x: 24000, y: 63.3, value: 31210.73 },
  { x: 28000, y: 52.7, value: 29105.54 },
  { x: 32000, y: 71.2, value: 40221.66 },
  { x: 36000, y: 58.6, value: 36590.15 },
  { x: 40000, y: 77.1, value: 48104.21 },
  { x: 44000, y: 66.5, value: 45220.48 },
  { x: 48000, y: 81.4, value: 53420.7 },
  { x: 52000, y: 72.3, value: 50013.32 },
  { x: 56000, y: 88.7, value: 64366.47, peak: true },
  { x: 60000, y: 74.8, value: 54512.3 },
]

const formatCurrency = (num) =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null

  const point = payload[0].payload

  return (
    <div
      style={{
        border: '1px solid #e2e8f0',
        background: 'rgba(255,255,255,0.98)',
        borderRadius: 12,
        padding: '10px 12px',
        boxShadow: '0 8px 20px rgba(30, 41, 59, 0.12)',
        minWidth: 180,
      }}
    >
      <p style={{ margin: 0, fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 }}>Ngày</p>
      <p style={{ margin: '2px 0 6px', fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{point.label || `Ngày ${point.x}`}</p>

      <p style={{ margin: 0, fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 }}>Doanh thu</p>
      <p style={{ margin: '2px 0 0', fontSize: 14, fontWeight: 700, color: '#2563eb' }}>{formatCurrency(point.value)}</p>
    </div>
  )
}

export default function SalesDetailsChart({
  data = [],
  selectedMonth = '01',
  selectedYear = String(new Date().getFullYear()),
  onMonthChange,
  disableFallback = false,
}) {
  const fallbackPeak = useMemo(() => analyticsData.find((item) => item.peak), [])
  const monthLabel = MONTH_OPTIONS[Math.max(0, Number(selectedMonth) - 1)] || 'January'

  const chartData = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) {
      if (disableFallback) return []
      return analyticsData.map((item, idx) => ({
        x: idx + 1,
        y: item.y,
        value: item.value,
        label: `Day ${idx + 1}`,
      }))
    }

    return data.map((item) => {
      const rev = Number(item?.revenue ?? 0)
      return {
        x: Number(item?.day ?? 0),
        y: Number.isFinite(rev) ? rev : 0,
        value: rev,
        label: item?.label || `Day ${item?.day ?? ''}`,
      }
    })
  }, [data])

  const peak = useMemo(() => {
    if (chartData.length === 0) return fallbackPeak
    return chartData.reduce((best, curr) => (curr.value > best.value ? curr : best), chartData[0])
  }, [chartData, fallbackPeak])

  const xTicks = useMemo(() => {
    const maxDay = Math.max(...chartData.map((x) => Number(x.x || 0)), 1)
    const steps = [1, 5, 10, 15, 20, 25, maxDay]
    return [...new Set(steps.filter((v) => v >= 1 && v <= maxDay))]
  }, [chartData])


  const yDomain = useMemo(() => {
    if (!chartData.length) return [0, 100]
    const values = chartData.map((d) => Number(d.y || 0)).filter((v) => Number.isFinite(v))
    if (!values.length) return [0, 100]
    const min = Math.min(...values)
    const max = Math.max(...values)
    if (max <= 0) return [0, 100]

    const padding = (max - min || max * 0.2) * 0.22
    const low = Math.max(0, min - padding)
    const high = max + padding

    return [low, high]
  }, [chartData])

  const yTicks = useMemo(() => {
    const [low, high] = yDomain
    const steps = 5
    const step = (high - low) / steps
    return Array.from({ length: steps + 1 }, (_, i) => Number((low + step * i).toFixed(0)))
  }, [yDomain])

  return (
    <section className="panel dashboard-sales-panel">
      <header className="panel-head dashboard-panel-head" style={{ marginBottom: 8 }}>
        <h2>Sales Details</h2>

        <select
          value={monthLabel}
          onChange={(e) => {
            const idx = MONTH_OPTIONS.indexOf(e.target.value)
            if (idx >= 0 && typeof onMonthChange === 'function') onMonthChange(String(idx + 1).padStart(2, '0'))
          }}
          aria-label="Select month"
          className="month-select"
        >
          {MONTH_OPTIONS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </header>


      <div style={{ width: '100%', height: 320 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 26, right: 12, left: 0, bottom: 26 }}>
            <defs>
              <linearGradient id="salesAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.28} />
                <stop offset="70%" stopColor="#60a5fa" stopOpacity={0.1} />
                <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid stroke="#e2e8f0" vertical={false} strokeDasharray="3 4" />


            <XAxis
              dataKey="x"
              type="number"
              domain={['dataMin', 'dataMax']}
              ticks={xTicks}
              tickFormatter={(v) => `D${v}`}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#94a3b8', fontSize: 12 }}
            />

            <YAxis
              domain={yDomain}
              ticks={yTicks}
              tickFormatter={(v) => formatCurrency(v)}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#94a3b8', fontSize: 12 }}
              width={64}
            />

            <Tooltip cursor={{ stroke: '#bfdbfe', strokeWidth: 1.5 }} content={<CustomTooltip />} />

            <Area
              type="monotoneX"
              dataKey="y"
              stroke="#60a5fa"
              strokeWidth={3}
              strokeLinejoin="round"
              fill="url(#salesAreaFill)"
              dot={false}
              activeDot={{ r: 5, fill: '#60a5fa', stroke: '#ffffff', strokeWidth: 2 }}
              isAnimationActive
              animationDuration={900}
              animationEasing="ease-out"
            >
              <LabelList
                dataKey="value"
                position="top"
                formatter={(v) => formatCurrency(v)}
                style={{ fill: '#475569', fontSize: 10, fontWeight: 600 }}
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {peak ? (
        <p style={{ margin: '8px 0 0', fontSize: 12, color: '#64748b' }}>
          Peak {selectedMonth}/{selectedYear}: <span style={{ fontWeight: 700, color: '#3b82f6' }}>{formatCurrency(peak.value)}</span>
        </p>
      ) : null}
    </section>
  )
}
