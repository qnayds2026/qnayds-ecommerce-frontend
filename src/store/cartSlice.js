import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { apiRequest } from '../services/api'

// Fetch cart. Pass { force: true } after a change to always get fresh data
export const fetchCart = createAsyncThunk(
  'cart/fetchCart',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiRequest('/cart')
      return res?.data ?? null
    } catch (err) {
      return rejectWithValue(err.message || 'Unable to load cart')
    }
  },
  {
    // Skip duplicate GET requests, except forced refreshes
    condition: (arg, { getState }) => arg?.force || !getState().cart.loading,
  }
)

// Add item and refresh cart
export const addToCart = createAsyncThunk(
  'cart/addToCart',
  async ({ variantId, quantity = 1 }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ variantId, quantity }),
      })

      await dispatch(fetchCart({ force: true }))
    } catch (err) {
      return rejectWithValue(err.message || 'Could not add to cart')
    }
  }
)

// Update cart item
export const updateCartItem = createAsyncThunk(
  'cart/updateCartItem',
  async ({ itemId, quantity }, { rejectWithValue }) => {
    try {
      const res = await apiRequest(`/cart/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      })

      return res.data
    } catch (err) {
      return rejectWithValue(err.message || 'Could not update quantity')
    }
  }
)

// Remove item and refresh cart
export const removeCartItem = createAsyncThunk(
  'cart/removeCartItem',
  async (itemId, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest(`/cart/items/${itemId}`, {
        method: 'DELETE',
      })

      await dispatch(fetchCart({ force: true }))
    } catch (err) {
      return rejectWithValue(err.message || 'Could not remove item')
    }
  }
)

const cartSlice = createSlice({
  name: 'cart',

  initialState: {
    data: null,
    loading: false,
    error: '',
    currentRequestId: null,
  },

  reducers: {
    clearCart(state) {
      state.data = null
      state.error = ''
      state.loading = false
      state.currentRequestId = null
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchCart.pending, (state, action) => {
        state.loading = true
        state.error = ''
        state.currentRequestId = action.meta.requestId
      })

      .addCase(fetchCart.fulfilled, (state, action) => {
        // Ignore outdated responses
        if (state.currentRequestId !== action.meta.requestId) return

        state.loading = false
        state.data = action.payload
        state.currentRequestId = null
      })

      .addCase(fetchCart.rejected, (state, action) => {
        // Ignore outdated responses
        if (state.currentRequestId !== action.meta.requestId) return

        state.loading = false
        state.error = action.payload || 'Unable to load cart'
        state.currentRequestId = null
      })

      .addCase(updateCartItem.fulfilled, (state, action) => {
        state.data = action.payload
        // An older GET still running must not overwrite this newer data
        state.loading = false
        state.currentRequestId = null
      })
  },
})

export const { clearCart } = cartSlice.actions

export default cartSlice.reducer