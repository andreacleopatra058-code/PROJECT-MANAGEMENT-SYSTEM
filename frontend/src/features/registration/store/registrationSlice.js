import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  createRegistration,
  fetchRegistrationById,
  fetchRegistrations,
  updateRegistration,
} from '../api/registrationApi';

export const loadRegistrations = createAsyncThunk(
  'registration/load',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchRegistrations();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Registrations.');
    }
  }
);

export const loadRegistrationById = createAsyncThunk(
  'registration/loadOne',
  async (projectId, { rejectWithValue }) => {
    try {
      return await fetchRegistrationById(projectId);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Registration.');
    }
  }
);

export const submitRegistration = createAsyncThunk(
  'registration/submit',
  async (payload, { rejectWithValue }) => {
    try {
      return await createRegistration(payload);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Submit Registration.');
    }
  }
);

export const patchRegistration = createAsyncThunk(
  'registration/patch',
  async ({ id, updates }, { rejectWithValue }) => {
    try {
      return await updateRegistration(id, updates);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Update Registration.');
    }
  }
);

const registrationSlice = createSlice({
  name: 'registration',
  initialState: {
    items: [],
    status: 'idle',
    error: null,
    mutationStatus: 'idle',
  },
  reducers: {
    updateRegistrationItem(state, action) {
      const { id, ...updates } = action.payload;
      state.items = state.items.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      );
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadRegistrations.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadRegistrations.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadRegistrations.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(submitRegistration.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitRegistration.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        const existingIndex = state.items.findIndex((item) => item.id === action.payload.id);
        if (existingIndex >= 0) {
          state.items[existingIndex] = action.payload;
        } else {
          state.items = [action.payload, ...state.items];
        }
      })
      .addCase(submitRegistration.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(patchRegistration.fulfilled, (state, action) => {
        if (!action.payload) return;
        state.mutationStatus = 'succeeded';
        state.items = state.items.map((item) =>
          item.id === action.payload.id ? action.payload : item
        );
      })
      .addCase(patchRegistration.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(patchRegistration.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(loadRegistrationById.fulfilled, (state, action) => {
        const existingIndex = state.items.findIndex((item) => item.id === action.payload.id);
        if (existingIndex >= 0) {
          state.items[existingIndex] = action.payload;
        } else {
          state.items = [action.payload, ...state.items];
        }
      });
  },
});

export const { updateRegistrationItem } = registrationSlice.actions;
export const selectRegistrations = (state) => state.registration.items;
export const selectRegistrationsStatus = (state) => state.registration.status;
export const selectRegistrationsError = (state) => state.registration.error;
export const selectRegistrationMutationStatus = (state) => state.registration.mutationStatus;

export default registrationSlice.reducer;
