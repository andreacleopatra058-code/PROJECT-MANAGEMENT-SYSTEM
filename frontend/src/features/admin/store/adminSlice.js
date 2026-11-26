import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  createAdminAnnualPlan,
  createAdminCatalogueActivity,
  fetchAdminAnnualPlans,
  fetchAdminAuditLogs,
  fetchAdminCatalogueActivities,
} from '../api/adminApi';

export const loadAdminAnnualPlans = createAsyncThunk(
  'admin/loadAnnualPlans',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchAdminAnnualPlans();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load DICT annual plans.');
    }
  }
);

export const submitAdminAnnualPlan = createAsyncThunk(
  'admin/submitAnnualPlan',
  async (payload, { rejectWithValue }) => {
    try {
      return await createAdminAnnualPlan(payload);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to create annual plan.');
    }
  }
);

export const loadAdminCatalogueActivities = createAsyncThunk(
  'admin/loadCatalogueActivities',
  async (category, { rejectWithValue }) => {
    try {
      return await fetchAdminCatalogueActivities(category);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load activities.');
    }
  }
);

export const submitAdminCatalogueActivity = createAsyncThunk(
  'admin/submitCatalogueActivity',
  async (payload, { rejectWithValue }) => {
    try {
      return await createAdminCatalogueActivity(payload);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to create activity.');
    }
  }
);

export const loadAdminAuditLogs = createAsyncThunk(
  'admin/loadAuditLogs',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchAdminAuditLogs();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load audit logs.');
    }
  }
);

const adminSlice = createSlice({
  name: 'admin',
  initialState: {
    annualPlans: [],
    annualPlansStatus: 'idle',
    annualPlansError: null,
    catalogueActivities: [],
    catalogueStatus: 'idle',
    catalogueError: null,
    auditLogs: [],
    auditLogsStatus: 'idle',
    auditLogsError: null,
    mutationStatus: 'idle',
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadAdminAnnualPlans.pending, (state) => {
        state.annualPlansStatus = 'loading';
        state.annualPlansError = null;
      })
      .addCase(loadAdminAnnualPlans.fulfilled, (state, action) => {
        state.annualPlansStatus = 'succeeded';
        state.annualPlans = action.payload;
      })
      .addCase(loadAdminAnnualPlans.rejected, (state, action) => {
        state.annualPlansStatus = 'failed';
        state.annualPlansError = action.payload;
      })
      .addCase(loadAdminCatalogueActivities.pending, (state) => {
        state.catalogueStatus = 'loading';
        state.catalogueError = null;
      })
      .addCase(loadAdminCatalogueActivities.fulfilled, (state, action) => {
        state.catalogueStatus = 'succeeded';
        state.catalogueActivities = action.payload;
      })
      .addCase(loadAdminCatalogueActivities.rejected, (state, action) => {
        state.catalogueStatus = 'failed';
        state.catalogueError = action.payload;
      })
      .addCase(loadAdminAuditLogs.pending, (state) => {
        state.auditLogsStatus = 'loading';
        state.auditLogsError = null;
      })
      .addCase(loadAdminAuditLogs.fulfilled, (state, action) => {
        state.auditLogsStatus = 'succeeded';
        state.auditLogs = action.payload;
      })
      .addCase(loadAdminAuditLogs.rejected, (state, action) => {
        state.auditLogsStatus = 'failed';
        state.auditLogsError = action.payload;
      })
      .addCase(submitAdminAnnualPlan.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitAdminAnnualPlan.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        const exists = state.annualPlans.some(
          (plan) => plan.reference === action.payload.reference
        );
        if (!exists) {
          state.annualPlans = [action.payload, ...state.annualPlans];
        }
      })
      .addCase(submitAdminAnnualPlan.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(submitAdminCatalogueActivity.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitAdminCatalogueActivity.fulfilled, (state) => {
        state.mutationStatus = 'succeeded';
      })
      .addCase(submitAdminCatalogueActivity.rejected, (state) => {
        state.mutationStatus = 'failed';
      });
  },
});

export const selectAdminAnnualPlans = (state) => state.admin.annualPlans;
export const selectAdminAnnualPlansStatus = (state) => state.admin.annualPlansStatus;
export const selectAdminAnnualPlansError = (state) => state.admin.annualPlansError;
export const selectAdminCatalogueActivities = (state) => state.admin.catalogueActivities;
export const selectAdminCatalogueStatus = (state) => state.admin.catalogueStatus;
export const selectAdminCatalogueError = (state) => state.admin.catalogueError;
export const selectAdminAuditLogs = (state) => state.admin.auditLogs;
export const selectAdminAuditLogsStatus = (state) => state.admin.auditLogsStatus;
export const selectAdminAuditLogsError = (state) => state.admin.auditLogsError;
export const selectAdminMutationStatus = (state) => state.admin.mutationStatus;

export default adminSlice.reducer;
