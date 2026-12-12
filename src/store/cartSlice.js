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
    // Skip duplicate or immediately-repeated GET requests unless forced
    condition: (arg, { getState }) => {
      if (arg?.force) return true
      const { loading, data, lastFetchedAt } = getState().cart
      if (loading) return false
      if (data && lastFetchedAt && Date.now() - lastFetchedAt < 3000) return false
      return true
    },
  }
)

// Add item (POST /cart/items already returns the updated cart)
export const addToCart = createAsyncThunk(
  'cart/addToCart',
  async ({ variantId, quantity = 1 }, { rejectWithValue }) => {
    try {
      const res = await apiRequest('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ variantId, quantity }),
      })

      return res?.data ?? null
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

// Remove item (DELETE /cart/items/:id already returns the updated cart)
export const removeCartItem = createAsyncThunk(
  'cart/removeCartItem',
  async (itemId, { rejectWithValue }) => {
    try {
      const res = await apiRequest(`/cart/items/${itemId}`, {
        method: 'DELETE',
      })

      return res?.data ?? null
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
    lastFetchedAt: 0,
  },

  reducers: {
    clearCart(state) {
      state.data = null
      state.error = ''
      state.loading = false
      state.currentRequestId = null
      state.lastFetchedAt = 0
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
        state.lastFetchedAt = Date.now()
      })

      .addCase(fetchCart.rejected, (state, action) => {
        // Ignore outdated responses
        if (state.currentRequestId !== action.meta.requestId) return

        state.loading = false
        state.error = action.payload || 'Unable to load cart'
        state.currentRequestId = null
      })

      .addCase(addToCart.fulfilled, (state, action) => {
        if (action.payload) {
          state.data = action.payload
          state.loading = false
          state.currentRequestId = null
          state.lastFetchedAt = Date.now()
        }
      })

      .addCase(updateCartItem.fulfilled, (state, action) => {
        state.data = action.payload
        // An older GET still running must not overwrite this newer data
        state.loading = false
        state.currentRequestId = null
        state.lastFetchedAt = Date.now()
      })

      .addCase(removeCartItem.fulfilled, (state, action) => {
        if (action.payload) {
          state.data = action.payload
          state.loading = false
          state.currentRequestId = null
          state.lastFetchedAt = Date.now()
        }
      })
  },
})

export const { clearCart } = cartSlice.actions

export default cartSlice.reducer