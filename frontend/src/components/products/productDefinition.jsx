import { activeField } from '../common/RecordEditor'
import { money } from '../../utils/format'

export const productDefinition = { title: 'Products', description: 'Manage your product catalog and selling prices.', singular: 'product',
    fields: [['name', 'Product name'], ['sku', 'SKU'], ['category', 'Category'], ['price', 'Selling price (INR)', 'money'], ['description', 'Description', 'textarea'], activeField],
    columns: [['Product', 'name'], ['SKU', 'sku'], ['Category', 'category'], ['Selling price', (row) => money(row.price)], ['Available', 'quantity']] }
