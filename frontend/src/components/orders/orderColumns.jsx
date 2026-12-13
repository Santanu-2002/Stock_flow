import { Link } from 'react-router-dom'
import { Badge } from '../common/ui'
import { date, money } from '../../utils/format'

export const orderColumns = [
  ['Order', (row) => <Link className="table-link" to={`/orders/${row.id}`}>{row.number}</Link>],
  ['Customer', 'customer'], ['Date', (row) => date(row.created_at)], ['Total', (row) => money(row.total)],
  ['Status', (row) => <Badge value={row.status} />],
]
