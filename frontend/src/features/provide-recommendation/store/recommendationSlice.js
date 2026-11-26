import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  fetchRecommendationByProjectId,
  fetchRecommendations,
  submitRecommendation as submitRecommendationApi,
  validateExecutionGate,
  transitionProjectToExecution,
} from '../api/recommendationApi';
import { updateRegistrationItem } from '../../registration/store/registrationSlice';

export const loadRecommendations = createAsyncThunk(
  'recommendation/load',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchRecommendations();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Recommendations.');
    }
  }
);

export const loadRecommendationDetail = createAsyncThunk(
  'recommendation/loadDetail',
  async (projectId, { rejectWithValue }) => {
    try {
      return await fetchRecommendationByProjectId(projectId);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Recommendation Details.');
    }
  }
);

export const submitRecommendation = createAsyncThunk(
  'recommendation/submit',
  async ({ projectId, recommendationType, recommendationNotes }, { rejectWithValue, dispatch }) => {
    try {
      const row = await submitRecommendationApi(projectId, { recommendationType, recommendationNotes });

      dispatch(
        updateRegistrationItem({
          id: row.projectId,
          recommendationStatus: 'Recommended',
          recommendationType,
          recommendationNotes: recommendationNotes?.trim() || null,
        })
      );

      return row;
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Submit Recommendation.');
    }
  }
);

export const loadExecutionGate = createAsyncThunk(
  'recommendation/loadExecutionGate',
  async (projectId, { rejectWithValue }) => {
    try {
      return await validateExecutionGate(projectId);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Evaluate Execution Gate.');
    }
  }
);

export const transitionToExecution = createAsyncThunk(
  'recommendation/transitionExecution',
  async ({ projectId, remarks }, { rejectWithValue }) => {
    try {
      await transitionProjectToExecution(projectId, remarks);
      return projectId;
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Transition Project To Execution.');
    }
  }
);

const recommendationSlice = createSlice({
  name: 'recommendation',
  initialState: {
    items: [],
    selectedItem: null,
    executionGate: null,
    executionGateStatus: 'idle',
    status: 'idle',
    detailStatus: 'idle',
    error: null,
    mutationStatus: 'idle',
  },
  reducers: {
    clearSelectedRecommendation(state) {
      state.selectedItem = null;
      state.executionGate = null;
      state.executionGateStatus = 'idle';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadRecommendations.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadRecommendations.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadRecommendations.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadRecommendationDetail.pending, (state) => {
        state.detailStatus = 'loading';
      })
      .addCase(loadRecommendationDetail.fulfilled, (state, action) => {
        state.detailStatus = 'succeeded';
        state.selectedItem = action.payload;
      })
      .addCase(submitRecommendation.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitRecommendation.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        if (!action.payload) return;
        state.items = state.items.map((item) =>
          item.id === action.payload.id ? action.payload : item
        );
        state.selectedItem = action.payload;
      })
      .addCase(submitRecommendation.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(loadExecutionGate.pending, (state) => {
        state.executionGateStatus = 'loading';
      })
      .addCase(loadExecutionGate.fulfilled, (state, action) => {
        state.executionGateStatus = 'succeeded';
        state.executionGate = action.payload;
      })
      .addCase(loadExecutionGate.rejected, (state) => {
        state.executionGateStatus = 'failed';
        state.executionGate = null;
      })
      .addCase(transitionToExecution.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(transitionToExecution.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = state.items.filter((item) => String(item.id) !== String(action.payload));
        state.selectedItem = null;
        state.executionGate = null;
      })
      .addCase(transitionToExecution.rejected, (state) => {
        state.mutationStatus = 'failed';
      });
  },
});

export const { clearSelectedRecommendation } = recommendationSlice.actions;
export const selectRecommendations = (state) => state.recommendation.items;
export const selectRecommendationsStatus = (state) => state.recommendation.status;
export const selectRecommendationsError = (state) => state.recommendation.error;
export const selectSelectedRecommendation = (state) => state.recommendation.selectedItem;
export const selectRecommendationMutationStatus = (state) => state.recommendation.mutationStatus;
export const selectExecutionGate = (state) => state.recommendation.executionGate;
export const selectExecutionGateStatus = (state) => state.recommendation.executionGateStatus;

export default recommendationSlice.reducer;
