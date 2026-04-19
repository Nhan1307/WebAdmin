import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const fallbackData = [
  { x: 5000, sales: 20, profit: 22 },
  { x: 10000, sales: 34, profit: 72 },
  { x: 15000, sales: 30, profit: 44 },
  { x: 20000, sales: 28, profit: 38 },
  { x: 25000, sales: 58, profit: 49 },
  { x: 30000, sales: 24, profit: 53 },
  { x: 35000, sales: 92, profit: 24 },
  { x: 40000, sales: 42, profit: 62 },
  { x: 45000, sales: 69, profit: 33 },
  { x: 50000, sales: 26, profit: 31 },
  { x: 55000, sales: 62, profit: 70 },
  { x: 60000, sales: 18, profit: 95 },
]

const formatX = (v) => `${Math.round(Number(v) / 1000)}k`
const formatMetric = (v) => Number(v || 0).toFixed(1)

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null

  const sales = payload.find((p) => p.dataKey === 'sales')?.value ?? 0
  const profit = payload.find((p) => p.dataKey === 'profit')?.value ?? 0

  return (
    <div
      style={{
        border: '1px solid #e5e9f3',
        borderRadius: 12,
        background: 'rgba(255,255,255,0.97)',
        padding: '9px 11px',
        boxShadow: '0 8px 20px rgba(42, 58, 98, 0.12)',
        minWidth: 190,
      }}
    >
      <p style={{ margin: 0, fontSize: 11, color: '#7b879f', fontWeight: 700 }}>Mốc trục X: {formatX(label)}</p>
      <p style={{ margin: '6px 0 0', fontSize: 13, color: '#f28f70', fontWeight: 700 }}>Doanh thu: {formatMetric(sales)}</p>
      <p style={{ margin: '2px 0 0', fontSize: 13, color: '#a16dd7', fontWeight: 700 }}>Lợi nhuận: {formatMetric(profit)}</p>
      <p style={{ margin: '2px 0 0', fontSize: 12, color: '#475569', fontWeight: 600 }}>Chênh lệch: {formatMetric(Number(sales) - Number(profit))}</p>
    </div>
  )
}

export default function SystemRevenueAreaChart({
  data = fallbackData,
  monthLabel = 'October',
  monthOptions = [],
  selectedMonth = '10',
  onMonthChange,
}) {
  const hasMonthOptions = Array.isArray(monthOptions) && monthOptions.length > 0
  const chartData = useMemo(() => (Array.isArray(data) && data.length ? data : fallbackData), [data])

  const salesStats = useMemo(() => {
    if (!chartData.length) return null
    const first = chartData[0]
    const last = chartData[chartData.length - 1]
    const maxPoint = chartData.reduce((best, cur) => (cur.sales > best.sales ? cur : best), chartData[0])
    const minPoint = chartData.reduce((best, cur) => (cur.sales < best.sales ? cur : best), chartData[0])
    const avg = chartData.reduce((sum, cur) => sum + Number(cur.sales || 0), 0) / chartData.length
    const delta = Number(last.sales || 0) - Number(first.sales || 0)
    const deltaPct = Number(first.sales || 0) > 0 ? (delta / Number(first.sales || 0)) * 100 : 0

    return { first, last, maxPoint, minPoint, avg, delta, deltaPct }
  }, [chartData])

  return (
    <section
      style={{
        background: '#fff',
        border: '1px solid #ebeff7',
        borderRadius: 16,
        padding: 20,
        boxShadow: '0 8px 22px rgba(31, 49, 86, 0.06)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 30, color: '#1f2738', lineHeight: 1.1 }}>Revenue</h2>
          <p style={{ margin: '6px 0 0', fontSize: 12, color: '#7f8aa3' }}>
            Biểu đồ chồng vùng thể hiện xu hướng Doanh thu và Lợi nhuận theo tháng đã chọn.
          </p>
        </div>

        {hasMonthOptions ? (
          <select
            value={selectedMonth}
            onChange={(e) => onMonthChange?.(e.target.value)}
            style={{
              border: '1px solid #e4e9f3',
              borderRadius: 6,
              background: '#fff',
              color: '#6b7280',
              fontSize: 11,
              fontWeight: 600,
              padding: '6px 10px',
            }}
          >
            {monthOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        ) : (
          <button
            type="button"
            style={{
              border: '1px solid #e4e9f3',
              borderRadius: 6,
              background: '#fff',
              color: '#94a0b5',
              fontSize: 11,
              fontWeight: 600,
              padding: '6px 10px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {monthLabel}
            <span style={{ fontSize: 9 }}>▾</span>
          </button>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <div style={{ border: '1px solid #e7ecf6', borderRadius: 10, padding: '8px 10px', background: '#f9fbff' }}>
          <p style={{ margin: 0, fontSize: 11, color: '#7b879f' }}>Doanh thu TB</p>
          <p style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 700, color: '#1f2738' }}>{formatMetric(salesStats?.avg)}</p>
        </div>
        <div style={{ border: '1px solid #e7ecf6', borderRadius: 10, padding: '8px 10px', background: '#f9fbff' }}>
          <p style={{ margin: 0, fontSize: 11, color: '#7b879f' }}>Đỉnh doanh thu</p>
          <p style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 700, color: '#1f2738' }}>
            {formatMetric(salesStats?.maxPoint?.sales)} tại {formatX(salesStats?.maxPoint?.x || 0)}
          </p>
        </div>
        <div style={{ border: '1px solid #e7ecf6', borderRadius: 10, padding: '8px 10px', background: '#f9fbff' }}>
          <p style={{ margin: 0, fontSize: 11, color: '#7b879f' }}>Xu hướng cuối kỳ</p>
          <p style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 700, color: (salesStats?.delta || 0) >= 0 ? '#059669' : '#dc2626' }}>
            {(salesStats?.delta || 0) >= 0 ? '+' : ''}{formatMetric(salesStats?.delta)} ({(salesStats?.deltaPct || 0).toFixed(1)}%)
          </p>
        </div>
      </div>

      <div style={{ width: '100%', height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 6, left: -12, bottom: 4 }}>
            <defs>
              <linearGradient id="salesFillSoft" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f28f70" stopOpacity={0.38} />
                <stop offset="70%" stopColor="#f28f70" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#f28f70" stopOpacity={0.04} />
              </linearGradient>
              <linearGradient id="profitFillSoft" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#c38de8" stopOpacity={0.36} />
                <stop offset="70%" stopColor="#c38de8" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#c38de8" stopOpacity={0.04} />
              </linearGradient>
            </defs>

            <CartesianGrid stroke="#edf1f8" vertical={false} />

            <XAxis
              dataKey="x"
              type="number"
              domain={[5000, 60000]}
              ticks={[5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000]}
              tickFormatter={formatX}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#b0b8c8', fontSize: 11 }}
            />

            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#b0b8c8', fontSize: 11 }}
              width={32}
            />

            <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#d9e3f2', strokeWidth: 1 }} />

            <Area
              type="monotone"
              dataKey="profit"
              stroke="rgba(195, 141, 232, 0.25)"
              strokeWidth={1}
              fill="url(#profitFillSoft)"
              dot={false}
              activeDot={{ r: 4, fill: '#c38de8', stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive
              animationDuration={1000}
              animationEasing="ease-out"
            />

            <Area
              type="monotone"
              dataKey="sales"
              stroke="rgba(242, 143, 112, 0.25)"
              strokeWidth={1}
              fill="url(#salesFillSoft)"
              dot={false}
              activeDot={{ r: 4, fill: '#f28f70', stroke: '#fff', strokeWidth: 2 }}
              isAnimationActive
              animationDuration={900}
              animationEasing="ease-out"
            />

            {salesStats?.maxPoint ? (
              <ReferenceDot
                x={salesStats.maxPoint.x}
                y={salesStats.maxPoint.sales}
                r={5}
                fill="#f28f70"
                stroke="#fff"
                strokeWidth={2}
                label={{ value: 'Đỉnh', position: 'top', fill: '#f28f70', fontSize: 11, fontWeight: 700 }}
              />
            ) : null}

            {salesStats?.minPoint ? (
              <ReferenceDot
                x={salesStats.minPoint.x}
                y={salesStats.minPoint.sales}
                r={5}
                fill="#fb7185"
                stroke="#fff"
                strokeWidth={2}
                label={{ value: 'Đáy', position: 'top', fill: '#fb7185', fontSize: 11, fontWeight: 700 }}
              />
            ) : null}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 28, marginTop: 8, color: '#53617f', fontSize: 13, fontWeight: 600 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <i style={{ width: 9, height: 9, borderRadius: '999px', background: '#f28f70', display: 'inline-block' }} />
          Doanh thu (Sales)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <i style={{ width: 9, height: 9, borderRadius: '999px', background: '#c38de8', display: 'inline-block' }} />
          Lợi nhuận (Profit)
        </span>
      </div>
    </section>
  )
}
