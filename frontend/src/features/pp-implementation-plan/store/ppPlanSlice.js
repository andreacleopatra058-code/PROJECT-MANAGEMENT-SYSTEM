import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  fetchPpPlanById,
  fetchPpPlansForUser,
  savePpActivity,
  savePpPlanDraft,
  submitPpPlanForReview,
} from '../api/ppPlanApi';

export const loadPpPlans = createAsyncThunk(
  'ppPlan/load',
  async (email, { rejectWithValue }) => {
    try {
      return await fetchPpPlansForUser(email);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Plans.');
    }
  }
);

export const loadPpPlanDetail = createAsyncThunk(
  'ppPlan/loadDetail',
  async (id, { rejectWithValue }) => {
    try {
      return await fetchPpPlanById(id);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Plan.');
    }
  }
);

export const upsertPpActivity = createAsyncThunk(
  'ppPlan/saveActivity',
  async ({ planId, activity }, { rejectWithValue }) => {
    try {
      return await savePpActivity(planId, activity);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Save Activity.');
    }
  }
);

export const savePpPlanAsDraft = createAsyncThunk(
  'ppPlan/saveDraft',
  async ({ planId, activities, documents, remarks, deletedActivityIds }, { rejectWithValue }) => {
    try {
      return await savePpPlanDraft(planId, { activities, documents, remarks, deletedActivityIds });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Save Plan.');
    }
  }
);

export const submitPpPlan = createAsyncThunk(
  'ppPlan/submit',
  async ({ planId, activities, documents, remarks, deletedActivityIds }, { rejectWithValue }) => {
    try {
      return await submitPpPlanForReview(planId, { activities, documents, remarks, deletedActivityIds });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Submit Plan.');
    }
  }
);

function applyPlanUpdate(state, plan) {
  if (!plan) return;
  const planKey = String(plan.id ?? plan.projectId);
  state.items = state.items.map((item) =>
    String(item.id ?? item.projectId) === planKey ? plan : item
  );
  if (String(state.selectedPlan?.id ?? state.selectedPlan?.projectId) === planKey) {
    state.selectedPlan = plan;
  }
}

const ppPlanSlice = createSlice({
  name: 'ppPlan',
  initialState: {
    items: [],
    selectedPlan: null,
    status: 'idle',
    error: null,
    mutationStatus: 'idle',
  },
  reducers: {
    clearSelectedPpPlan(state) {
      state.selectedPlan = null;
    },
    setSelectedPpPlan(state, action) {
      state.selectedPlan = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadPpPlans.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadPpPlans.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadPpPlans.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadPpPlanDetail.fulfilled, (state, action) => {
        state.selectedPlan = action.payload;
      })
      .addCase(upsertPpActivity.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(upsertPpActivity.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        applyPlanUpdate(state, action.payload);
      })
      .addCase(savePpPlanAsDraft.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(savePpPlanAsDraft.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        applyPlanUpdate(state, action.payload);
      })
      .addCase(savePpPlanAsDraft.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(submitPpPlan.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitPpPlan.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        applyPlanUpdate(state, action.payload);
      })
      .addCase(submitPpPlan.rejected, (state) => {
        state.mutationStatus = 'failed';
      });
  },
});

export const { clearSelectedPpPlan, setSelectedPpPlan } = ppPlanSlice.actions;
export const selectPpPlans = (state) => state.ppPlan.items;
export const selectPpPlansStatus = (state) => state.ppPlan.status;
export const selectPpPlansError = (state) => state.ppPlan.error;
export const selectSelectedPpPlan = (state) => state.ppPlan.selectedPlan;
export const selectPpPlanMutationStatus = (state) => state.ppPlan.mutationStatus;

export default ppPlanSlice.reducer;
