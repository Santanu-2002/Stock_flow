export const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value)
export const number = (value) => new Intl.NumberFormat('en-IN').format(value)
export const date = (value) => value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(value.endsWith('Z') ? value : value + 'Z')) : '—'
