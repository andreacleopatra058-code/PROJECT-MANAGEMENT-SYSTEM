import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchViewProjects } from '../api/myProjectsApi';

export const loadMyProjects = createAsyncThunk(
  'myProjects/load',
  async ({ email, userId, role }, { rejectWithValue }) => {
    try {
      return await fetchViewProjects({ email, userId, role });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Projects.');
    }
  }
);

const myProjectsSlice = createSlice({
  name: 'myProjects',
  initialState: {
    items: [],
    status: 'idle',
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadMyProjects.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadMyProjects.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadMyProjects.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      });
  },
});

export const selectMyProjects = (state) => state.myProjects.items;
export const selectMyProjectsStatus = (state) => state.myProjects.status;
export const selectMyProjectsError = (state) => state.myProjects.error;

export default myProjectsSlice.reducer;
