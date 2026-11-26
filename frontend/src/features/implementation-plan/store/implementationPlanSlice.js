import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  fetchImplementationPlanById,
  fetchImplementationPlans,
  reviewImplementationPlan,
} from '../api/implementationPlanApi';

export const loadImplementationPlans = createAsyncThunk(
  'implementationPlan/load',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchImplementationPlans();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Implementation Plans.');
    }
  }
);

export const loadImplementationPlanDetail = createAsyncThunk(
  'implementationPlan/loadDetail',
  async (id, { rejectWithValue }) => {
    try {
      return await fetchImplementationPlanById(id);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Plan Details.');
    }
  }
);

export const submitPlanReview = createAsyncThunk(
  'implementationPlan/review',
  async ({ id, decision, comments }, { rejectWithValue }) => {
    try {
      return await reviewImplementationPlan(id, { decision, comments });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Submit Review.');
    }
  }
);

const implementationPlanSlice = createSlice({
  name: 'implementationPlan',
  initialState: {
    items: [],
    selectedPlan: null,
    status: 'idle',
    detailStatus: 'idle',
    error: null,
    mutationStatus: 'idle',
  },
  reducers: {
    clearSelectedPlan(state) {
      state.selectedPlan = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadImplementationPlans.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadImplementationPlans.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadImplementationPlans.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadImplementationPlanDetail.pending, (state) => {
        state.detailStatus = 'loading';
      })
      .addCase(loadImplementationPlanDetail.fulfilled, (state, action) => {
        state.detailStatus = 'succeeded';
        state.selectedPlan = action.payload;
      })
      .addCase(submitPlanReview.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitPlanReview.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        if (!action.payload) return;
        state.items = state.items.map((item) =>
          item.id === action.payload.id ? action.payload : item
        );
        state.selectedPlan = action.payload;
      })
      .addCase(submitPlanReview.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.error = action.payload;
      });
  },
});

export const { clearSelectedPlan } = implementationPlanSlice.actions;
export const selectImplementationPlans = (state) => state.implementationPlan.items;
export const selectImplementationPlansStatus = (state) => state.implementationPlan.status;
export const selectImplementationPlansError = (state) => state.implementationPlan.error;
export const selectSelectedImplementationPlan = (state) => state.implementationPlan.selectedPlan;
export const selectPlanMutationStatus = (state) => state.implementationPlan.mutationStatus;

export default implementationPlanSlice.reducer;
