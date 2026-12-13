import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty } from '../common/ui'
import { money, number } from '../../utils/format'

const statusColors = { completed: '#234e70', pending: '#d49b42', rejected: '#dc143c' }
const chartMoney = (value) => money(value)
const compact = (value) => new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(value)

export function Chart({ title, subtitle, rows, kind }) {
  const data = rows.map((row) => ({ ...row, value: Number(row.value) }))
  const format = kind === 'status' || kind === 'top' ? number : chartMoney
  return <section className="panel chart-panel"><div className="section-heading"><div><h2>{title}</h2><p>{subtitle}</p></div></div>
    {data.length === 0 ? <Empty text="No data for the selected filters." /> : <><div className="chart" role="img" aria-label={`${title}: ${data.map((row) => `${row.name}, ${format(row.value)}`).join('; ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        {kind === 'status' ? <PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius="52%" outerRadius="78%" paddingAngle={3}>{data.map((row) => <Cell key={row.name} fill={statusColors[row.name]} />)}</Pie><Tooltip formatter={format} /></PieChart>
          : kind === 'sales' ? <AreaChart data={data} margin={{ left: -14, right: 14, top: 12 }}><defs><linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#234e70" stopOpacity={.3} /><stop offset="100%" stopColor="#234e70" stopOpacity={.02} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#e6edf4" /><XAxis dataKey="name" fontSize={11} /><YAxis tickFormatter={compact} fontSize={11} /><Tooltip formatter={format} /><Area dataKey="value" name="Revenue" type="monotone" stroke="#234e70" strokeWidth={2} fill="url(#revenue-fill)" /></AreaChart>
            : <BarChart data={data} layout="vertical" margin={{ right: 20 }}><CartesianGrid horizontal={false} stroke="#e6edf4" /><XAxis type="number" tickFormatter={compact} fontSize={11} /><YAxis type="category" dataKey="name" width={105} fontSize={11} /><Tooltip formatter={format} /><Bar dataKey="value" name={kind === 'top' ? 'Units sold' : 'Revenue'} fill="#234e70" radius={[0, 5, 5, 0]} maxBarSize={28} /></BarChart>}
      </ResponsiveContainer></div>{kind === 'status' && <ul className="legend">{data.map((row) => <li key={row.name}><span className={`legend-dot ${row.name}`} />{row.name} <strong>{number(row.value)}</strong></li>)}</ul>}</>}
  </section>
}
