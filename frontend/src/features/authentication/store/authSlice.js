import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import * as authService from '../services/authService';

const storedSession = authService.getStoredSession();

const initialState = {
  user: storedSession?.user ?? null,
  token: storedSession?.token ?? null,
  status: 'idle',
  error: null,
  initialized: !storedSession?.token,
};

export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      return await authService.login(credentials);
    } catch (error) {
      return rejectWithValue(error.message || 'Login Failed.');
    }
  }
);

export const logoutUser = createAsyncThunk(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      await authService.logout();
    } catch (error) {
      return rejectWithValue(error.message || 'Logout Failed.');
    }
  }
);

export const bootstrapAuth = createAsyncThunk(
  'auth/bootstrap',
  async (_, { getState, rejectWithValue }) => {
    const { auth } = getState();

    if (!auth.token) {
      return null;
    }

    try {
      const user = await authService.fetchCurrentUser();
      return { user, token: auth.token };
    } catch (error) {
      authService.clearSession();
      return rejectWithValue(error.message || 'Session Expired.');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuthError(state) {
      state.error = null;
    },
    resetAuthState(state) {
      state.user = null;
      state.token = null;
      state.status = 'idle';
      state.error = null;
      state.initialized = true;
      authService.clearSession();
    },
  },
  extraReducers: (builder) => {
    const setPending = (state) => {
      state.status = 'loading';
      state.error = null;
    };

    const setRejected = (state, action) => {
      state.status = 'failed';
      state.error = action.payload || 'Something Went Wrong.';
    };

    builder
      .addCase(loginUser.pending, setPending)
      .addCase(loginUser.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.error = null;
        state.initialized = true;
      })
      .addCase(loginUser.rejected, setRejected)

      .addCase(logoutUser.pending, setPending)
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.status = 'idle';
        state.error = null;
        state.initialized = true;
      })
      .addCase(logoutUser.rejected, (state, action) => {
        state.user = null;
        state.token = null;
        state.status = 'idle';
        state.error = action.payload;
        state.initialized = true;
      })

      .addCase(bootstrapAuth.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        state.status = 'idle';
        state.initialized = true;

        if (action.payload) {
          state.user = action.payload.user;
          state.token = action.payload.token;
          authService.persistSession(action.payload);
        }
      })
      .addCase(bootstrapAuth.rejected, (state) => {
        state.user = null;
        state.token = null;
        state.status = 'idle';
        state.initialized = true;
      });
  },
});

export const { clearAuthError, resetAuthState } = authSlice.actions;

export const selectAuth = (state) => state.auth;
export const selectAuthUser = (state) => state.auth.user;
export const selectAuthToken = (state) => state.auth.token;
export const selectAuthLoading = (state) => state.auth.status === 'loading';
export const selectAuthInitialized = (state) => state.auth.initialized;
export const selectIsAuthenticated = (state) =>
  Boolean(state.auth.token && state.auth.user);

export default authSlice.reducer;
