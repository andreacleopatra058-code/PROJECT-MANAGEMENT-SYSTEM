import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  assignUserRole,
  createUser,
  deactivateUser,
  fetchUsers,
  permanentlyDeleteUser,
  reactivateUser,
  revokeUserRole,
} from '../api/usersApi';

export const loadUsers = createAsyncThunk(
  'users/load',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchUsers();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Users.');
    }
  }
);

export const submitUser = createAsyncThunk(
  'users/submit',
  async (payload, { rejectWithValue }) => {
    try {
      return await createUser(payload);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Create User.');
    }
  }
);

export const assignRole = createAsyncThunk(
  'users/assignRole',
  async ({ userId, roleId, projectCategory }, { rejectWithValue }) => {
    try {
      await assignUserRole(userId, roleId, projectCategory);
      return { userId, roleId, projectCategory };
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Assign Role.');
    }
  }
);

export const revokeRole = createAsyncThunk(
  'users/revokeRole',
  async ({ userId, roleId }, { rejectWithValue }) => {
    try {
      await revokeUserRole(userId, roleId);
      return { userId, roleId };
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Revoke Role.');
    }
  }
);

export const deactivateUserAccount = createAsyncThunk(
  'users/deactivate',
  async (userId, { rejectWithValue }) => {
    try {
      await deactivateUser(userId);
      return { userId };
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Deactivate User.');
    }
  }
);

export const reactivateUserAccount = createAsyncThunk(
  'users/reactivate',
  async (userId, { rejectWithValue }) => {
    try {
      await reactivateUser(userId);
      return { userId };
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Reactivate User.');
    }
  }
);

export const deleteUserAccount = createAsyncThunk(
  'users/delete',
  async (userId, { rejectWithValue }) => {
    try {
      await permanentlyDeleteUser(userId);
      return { userId };
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Permanently Delete User.');
    }
  }
);

const usersSlice = createSlice({
  name: 'users',
  initialState: {
    items: [],
    status: 'idle',
    error: null,
    mutationStatus: 'idle',
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadUsers.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadUsers.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadUsers.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(submitUser.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitUser.fulfilled, (state) => {
        state.mutationStatus = 'succeeded';
      })
      .addCase(submitUser.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(assignRole.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(assignRole.fulfilled, (state) => {
        state.mutationStatus = 'succeeded';
      })
      .addCase(assignRole.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(revokeRole.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(revokeRole.fulfilled, (state) => {
        state.mutationStatus = 'succeeded';
      })
      .addCase(revokeRole.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(deactivateUserAccount.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(deactivateUserAccount.fulfilled, (state) => {
        state.mutationStatus = 'succeeded';
      })
      .addCase(deactivateUserAccount.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(reactivateUserAccount.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(reactivateUserAccount.fulfilled, (state) => {
        state.mutationStatus = 'succeeded';
      })
      .addCase(reactivateUserAccount.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(deleteUserAccount.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(deleteUserAccount.fulfilled, (state) => {
        state.mutationStatus = 'succeeded';
      })
      .addCase(deleteUserAccount.rejected, (state) => {
        state.mutationStatus = 'failed';
      });
  },
});

export const selectUsers = (state) => state.users.items;
export const selectUsersStatus = (state) => state.users.status;
export const selectUsersError = (state) => state.users.error;
export const selectUsersMutationStatus = (state) => state.users.mutationStatus;

export default usersSlice.reducer;
