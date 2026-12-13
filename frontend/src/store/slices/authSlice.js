import { createSlice } from '@reduxjs/toolkit'

export const saved = localStorage.getItem('stockflow-token')
export const auth = createSlice({
  name: 'auth',
  initialState: { token: saved, user: null, checking: Boolean(saved) },
  reducers: {
    authenticated: (_, { payload }) => ({ token: payload.access_token, user: payload.user, checking: false }),
    restored: (state, { payload }) => { state.user = payload; state.checking = false },
    cleared: () => ({ token: null, user: null, checking: false }),
  },
})
