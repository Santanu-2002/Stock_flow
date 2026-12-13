import { activeField } from '../common/RecordEditor'

export const customerDefinition = { title: 'Customers', description: 'Manage customer profiles and contact details.', singular: 'customer',
    fields: [['name', 'Full name'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['company', 'Company'], ['address', 'Address', 'textarea'], activeField],
    columns: [['Customer', 'name'], ['Company', 'company'], ['Email', 'email'], ['Phone', 'phone']] }
