import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchRoles } from '../api/rolesApi';

export const loadRoles = createAsyncThunk(
  'roles/load',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchRoles();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Roles.');
    }
  }
);

const rolesSlice = createSlice({
  name: 'roles',
  initialState: {
    items: [],
    status: 'idle',
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadRoles.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadRoles.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadRoles.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      });
  },
});

export const selectRoles = (state) => state.roles.items;
export const selectRolesStatus = (state) => state.roles.status;
export const selectRolesError = (state) => state.roles.error;

export default rolesSlice.reducer;
