import { Badge } from '../common/ui'

export const inventoryDefinition = { title: 'Inventory', description: 'Monitor available stock and record stock movements.', singular: 'inventory',
    fields: [['kind', 'Adjustment type', 'kind'], ['quantity', 'Quantity', 'number'], ['minimum', 'Minimum stock (optional)', 'number'], ['reason', 'Reason', 'textarea']],
    columns: [['Product', 'name'], ['SKU', 'sku'], ['In stock', 'quantity'], ['Minimum stock', 'minimum'], ['Status', (row) => <Badge value={row.quantity <= row.minimum ? 'Low stock' : 'In stock'} />]] }
