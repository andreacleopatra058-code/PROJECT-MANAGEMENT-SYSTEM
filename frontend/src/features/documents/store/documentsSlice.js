import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchDocumentsForUser } from '../api/documentsApi';

export const loadDocuments = createAsyncThunk(
  'documents/load',
  async (userId, { rejectWithValue }) => {
    try {
      return await fetchDocumentsForUser(userId);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Documents.');
    }
  }
);

const documentsSlice = createSlice({
  name: 'documents',
  initialState: {
    items: [],
    status: 'idle',
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadDocuments.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadDocuments.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadDocuments.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      });
  },
});

export const selectDocuments = (state) => state.documents.items;
export const selectDocumentsStatus = (state) => state.documents.status;
export const selectDocumentsError = (state) => state.documents.error;

export default documentsSlice.reducer;
