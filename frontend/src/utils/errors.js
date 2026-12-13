export const message = (error) => error.response?.data?.error?.message || 'The server could not be reached. Please retry.'
