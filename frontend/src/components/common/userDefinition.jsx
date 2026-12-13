import { activeField } from './RecordEditor'
import { Badge } from './ui'

export const userDefinition = { title: 'Users', description: 'Manage accounts and workspace permissions.', singular: 'user',
    fields: [['name', 'Full name'], ['email', 'Email', 'email'], ['role', 'Role', 'role'], ['password', 'Password', 'password'], activeField],
    columns: [['Name', 'name'], ['Email', 'email'], ['Role', (row) => <Badge value={row.role} />]] }
