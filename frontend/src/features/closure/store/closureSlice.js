import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  approveClosureDocument,
  closeProject,
  fetchClosureProjectById,
  fetchClosureProjects,
  returnClosureDocument,
  uploadClosureDocument,
} from '../api/closureApi';

export const loadClosureProjects = createAsyncThunk(
  'closure/load',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchClosureProjects();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Closure Projects.');
    }
  }
);

export const loadClosureProjectDetail = createAsyncThunk(
  'closure/loadDetail',
  async (id, { rejectWithValue }) => {
    try {
      return await fetchClosureProjectById(id);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Project.');
    }
  }
);

export const submitProjectClosure = createAsyncThunk(
  'closure/close',
  async ({ id, remarks }, { rejectWithValue }) => {
    try {
      return await closeProject(id, { remarks });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Close Project.');
    }
  }
);

export const uploadClosureProjectDocument = createAsyncThunk(
  'closure/uploadDocument',
  async ({ projectId, file, remarks }, { rejectWithValue }) => {
    try {
      return await uploadClosureDocument(projectId, file, remarks);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Upload Closure Document.');
    }
  }
);

export const approveClosureProjectDocument = createAsyncThunk(
  'closure/approveDocument',
  async ({ projectId, documentId, remarks }, { rejectWithValue }) => {
    try {
      return await approveClosureDocument(projectId, documentId, remarks);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Approve Closure Document.');
    }
  }
);

export const returnClosureProjectDocument = createAsyncThunk(
  'closure/returnDocument',
  async ({ projectId, documentId, remarks }, { rejectWithValue }) => {
    try {
      return await returnClosureDocument(projectId, documentId, remarks);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Return Closure Document.');
    }
  }
);

const closureSlice = createSlice({
  name: 'closure',
  initialState: {
    items: [],
    selectedProject: null,
    status: 'idle',
    error: null,
    mutationStatus: 'idle',
  },
  reducers: {
    clearSelectedClosureProject(state) {
      state.selectedProject = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadClosureProjects.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadClosureProjects.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadClosureProjects.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadClosureProjectDetail.fulfilled, (state, action) => {
        state.selectedProject = action.payload;
      })
      .addCase(submitProjectClosure.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitProjectClosure.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        if (!action.payload) return;
        state.items = state.items.map((item) =>
          item.id === action.payload.id ? action.payload : item
        );
        state.selectedProject = action.payload;
      })
      .addCase(uploadClosureProjectDocument.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(uploadClosureProjectDocument.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(approveClosureProjectDocument.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(approveClosureProjectDocument.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(returnClosureProjectDocument.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(returnClosureProjectDocument.rejected, (state, action) => {
        state.mutationStatus = 'failed';
        state.error = action.payload;
      })
      .addMatcher(
        (action) =>
          [
            uploadClosureProjectDocument.fulfilled.type,
            approveClosureProjectDocument.fulfilled.type,
            returnClosureProjectDocument.fulfilled.type,
          ].includes(action.type),
        (state, action) => {
          state.mutationStatus = 'succeeded';
          if (!action.payload) return;
          state.items = state.items.map((item) =>
            item.id === action.payload.id ? action.payload : item
          );
          state.selectedProject = action.payload;
        }
      );
  },
});

export const { clearSelectedClosureProject } = closureSlice.actions;
export const selectClosureProjects = (state) => state.closure.items;
export const selectClosureStatus = (state) => state.closure.status;
export const selectClosureError = (state) => state.closure.error;
export const selectSelectedClosureProject = (state) => state.closure.selectedProject;
export const selectClosureMutationStatus = (state) => state.closure.mutationStatus;

export default closureSlice.reducer;
