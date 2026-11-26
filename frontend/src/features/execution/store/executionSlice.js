import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  fetchAllProgressProjects,
  fetchProgressForUser,
  fetchProgressProject,
  returnActivityDocument,
  updateActivityProgress,
  uploadActivityDocument,
} from '../api/executionApi';

export const loadProjectProgress = createAsyncThunk(
  'execution/loadProgress',
  async (email, { rejectWithValue }) => {
    try {
      return await fetchProgressForUser(email);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Project Progress.');
    }
  }
);

export const loadAllProjectProgress = createAsyncThunk(
  'execution/loadAllProgress',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchAllProgressProjects();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Project Progress.');
    }
  }
);

export const loadProjectProgressDetail = createAsyncThunk(
  'execution/loadDetail',
  async (projectId, { rejectWithValue }) => {
    try {
      return await fetchProgressProject(projectId);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Project.');
    }
  }
);

export const saveActivityProgress = createAsyncThunk(
  'execution/saveActivityProgress',
  async ({ projectId, activityId, updates, authorName }, { rejectWithValue }) => {
    try {
      return await updateActivityProgress(projectId, activityId, updates, authorName);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Save Progress.');
    }
  }
);

export const uploadDocument = createAsyncThunk(
  'execution/uploadDocument',
  async ({ projectId, activityId, documentId, file, remarks }, { rejectWithValue }) => {
    try {
      return await uploadActivityDocument(projectId, activityId, documentId, file, remarks);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Upload Document.');
    }
  }
);

export const returnDocument = createAsyncThunk(
  'execution/returnDocument',
  async ({ projectId, activityId, documentId, remarks }, { rejectWithValue }) => {
    try {
      return await returnActivityDocument(projectId, activityId, documentId, remarks);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Return Document.');
    }
  }
);

const executionSlice = createSlice({
  name: 'execution',
  initialState: {
    projects: [],
    selectedProject: null,
    status: 'idle',
    detailStatus: 'idle',
    error: null,
    mutationStatus: 'idle',
  },
  reducers: {
    clearSelectedProject(state) {
      state.selectedProject = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadProjectProgress.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadProjectProgress.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.projects = action.payload;
      })
      .addCase(loadProjectProgress.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadAllProjectProgress.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadAllProjectProgress.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.projects = action.payload;
      })
      .addCase(loadAllProjectProgress.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadProjectProgressDetail.pending, (state) => {
        state.detailStatus = 'loading';
      })
      .addCase(loadProjectProgressDetail.fulfilled, (state, action) => {
        state.detailStatus = 'succeeded';
        state.selectedProject = action.payload;
        if (action.payload) {
          state.projects = state.projects.map((project) =>
            project.projectId === action.payload.projectId ? action.payload : project
          );
        }
      })
      .addCase(loadProjectProgressDetail.rejected, (state, action) => {
        state.detailStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(saveActivityProgress.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(saveActivityProgress.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        if (action.payload) {
          state.selectedProject = action.payload;
          state.projects = state.projects.map((project) =>
            project.projectId === action.payload.projectId ? action.payload : project
          );
        }
      })
      .addCase(saveActivityProgress.rejected, (state) => {
        state.mutationStatus = 'idle';
      })
      .addCase(uploadDocument.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(uploadDocument.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        if (action.payload) {
          state.selectedProject = action.payload;
          state.projects = state.projects.map((project) =>
            project.projectId === action.payload.projectId ? action.payload : project
          );
        }
      })
      .addCase(returnDocument.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(returnDocument.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        if (action.payload) {
          state.selectedProject = action.payload;
          state.projects = state.projects.map((project) =>
            project.projectId === action.payload.projectId ? action.payload : project
          );
        }
      });
  },
});

export const { clearSelectedProject } = executionSlice.actions;

export const selectProjectProgressList = (state) => state.execution.projects;
export const selectSelectedProgressProject = (state) => state.execution.selectedProject;
export const selectProjectProgressStatus = (state) => state.execution.status;
export const selectProjectProgressDetailStatus = (state) => state.execution.detailStatus;
export const selectProjectProgressError = (state) => state.execution.error;
export const selectProjectProgressMutationStatus = (state) => state.execution.mutationStatus;

/** @deprecated Use selectProjectProgressList */
export const selectExecutionRequirements = selectProjectProgressList;
/** @deprecated Use selectProjectProgressStatus */
export const selectExecutionStatus = selectProjectProgressStatus;
/** @deprecated Use selectProjectProgressMutationStatus */
export const selectExecutionMutationStatus = selectProjectProgressMutationStatus;
/** @deprecated Use selectProjectProgressError */
export const selectExecutionError = selectProjectProgressError;
/** @deprecated Use loadProjectProgress */
export const loadExecutionRequirements = loadProjectProgress;

export default executionSlice.reducer;
