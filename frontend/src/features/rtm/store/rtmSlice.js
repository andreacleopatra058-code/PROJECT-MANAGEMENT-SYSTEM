import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  approveRtmActivity,
  approveRtmForProject,
  createRtmRequirement,
  RtmRequirementPendingError,
  deleteRtmRequirement,
  fetchRtmItemById,
  fetchRtmItems,
  fetchRtmItemsByPlanner,
  fetchRtmItemsByProject,
  fetchRtmProjects,
  fetchRtmProjectsForReviewer,
  fetchRtmUpdateProjects,
  fetchUatFinalizationQueue,
  finalizeUatTest,
  recordRequirementTest,
  returnRtmActivity,
  returnRtmToPlanner,
  reviewRtmItem,
  saveRtmReviewDraft,
  submitRtmForReview,
  updateRtmProgress,
  updateRtmRequirement,
} from '../api/rtmApi';

export const loadRtmProjects = createAsyncThunk(
  'rtm/loadProjects',
  async (arg, { rejectWithValue }) => {
    try {
      const plannerId = typeof arg === 'object' && arg !== null ? arg.plannerId : arg;
      return await fetchRtmProjects(plannerId ?? null);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load RTM Projects.');
    }
  }
);

export const loadRtmProjectsForReviewer = createAsyncThunk(
  'rtm/loadProjectsForReviewer',
  async (reviewerId, { rejectWithValue }) => {
    try {
      return await fetchRtmProjectsForReviewer(reviewerId ?? null);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load RTM Projects.');
    }
  }
);

export const loadRtmUpdateProjects = createAsyncThunk(
  'rtm/loadUpdateProjects',
  async (arg, { rejectWithValue }) => {
    try {
      const plannerId = typeof arg === 'object' && arg !== null ? arg.plannerId : arg;
      return await fetchRtmUpdateProjects(plannerId ?? null);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load RTM Update Projects.');
    }
  }
);

export const loadRtmProjectRequirements = createAsyncThunk(
  'rtm/loadProjectRequirements',
  async (projectId, { rejectWithValue }) => {
    try {
      return await fetchRtmItemsByProject(projectId);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Project Requirements.');
    }
  }
);

export const loadRtmItems = createAsyncThunk(
  'rtm/load',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchRtmItems();
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load RTM Items.');
    }
  }
);

export const loadRtmItemsForPlanner = createAsyncThunk(
  'rtm/loadForPlanner',
  async (plannerId, { rejectWithValue }) => {
    try {
      return await fetchRtmItemsByPlanner(plannerId);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load RTM Items.');
    }
  }
);

export const loadRtmItemDetail = createAsyncThunk(
  'rtm/loadDetail',
  async (payload, { rejectWithValue, getState }) => {
    try {
      const id = typeof payload === 'object' ? payload.id : payload;
      const projectId = typeof payload === 'object' ? payload.projectId : null;

      const cached = getState().rtm.items.find((item) => {
        if (String(item.id) !== String(id)) return false;
        if (projectId != null && String(item.projectId) !== String(projectId)) return false;
        return true;
      });

      if (cached) {
        return cached;
      }

      const fetched = await fetchRtmItemById(id, projectId);
      if (!fetched) {
        throw new Error('Requirement not found.');
      }
      return fetched;
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load Requirement.');
    }
  }
);

export const addRtmRequirement = createAsyncThunk(
  'rtm/add',
  async (data, { rejectWithValue }) => {
    try {
      return await createRtmRequirement(data);
    } catch (error) {
      if (error instanceof RtmRequirementPendingError) {
        return rejectWithValue({
          code: 'RTM_REQUIREMENT_PENDING',
          message: error.message,
        });
      }
      return rejectWithValue({
        code: 'ERROR',
        message: error.message || 'Failed To Add Requirement.',
      });
    }
  }
);

export const editRtmRequirement = createAsyncThunk(
  'rtm/edit',
  async ({ id, data, projectId }, { rejectWithValue }) => {
    try {
      return await updateRtmRequirement(id, {
        ...data,
        projectId: projectId ?? data.projectId,
      });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Update Requirement.');
    }
  }
);

export const removeRtmRequirement = createAsyncThunk(
  'rtm/delete',
  async (payload, { rejectWithValue }) => {
    try {
      const id = typeof payload === 'object' ? payload.id : payload;
      const projectId = typeof payload === 'object' ? payload.projectId : null;
      const remarks = typeof payload === 'object' ? payload.remarks : '';
      await deleteRtmRequirement(id, projectId, remarks);
      return id;
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Delete Requirement.');
    }
  }
);

export const submitRtmReviewBatch = createAsyncThunk(
  'rtm/submitForReview',
  async (payload, { rejectWithValue }) => {
    try {
      return await submitRtmForReview(payload);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Submit RTM For Review.');
    }
  }
);

export const submitRtmReview = createAsyncThunk(
  'rtm/review',
  async ({ id, decision, comments, projectId, reviewerId, reviewerName }, { rejectWithValue }) => {
    try {
      return await reviewRtmItem(
        id,
        { decision, comments, reviewerId, reviewerName },
        projectId
      );
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Submit RTM Review.');
    }
  }
);

export const returnRtmBatch = createAsyncThunk(
  'rtm/returnToPlanner',
  async ({ projectId, comments }, { rejectWithValue }) => {
    try {
      return await returnRtmToPlanner(projectId, comments);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Return RTM.');
    }
  }
);

export const approveRtmBatch = createAsyncThunk(
  'rtm/approve',
  async ({ projectId }, { rejectWithValue }) => {
    try {
      return await approveRtmForProject(projectId);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Approve RTM.');
    }
  }
);

export const approveRtmActivityReview = createAsyncThunk(
  'rtm/approveActivity',
  async ({ projectId, activityId, remarks = '', reviewerName }, { rejectWithValue }) => {
    try {
      return await approveRtmActivity({ projectId, activityId, remarks, reviewerName });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Approve RTM.');
    }
  }
);

export const returnRtmActivityReview = createAsyncThunk(
  'rtm/returnActivity',
  async ({ projectId, activityId, comments, reviewerName }, { rejectWithValue }) => {
    try {
      return await returnRtmActivity({ projectId, activityId, comments, reviewerName });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Return RTM.');
    }
  }
);

export const saveRtmReviewDraftBatch = createAsyncThunk(
  'rtm/saveReviewDraft',
  async ({ projectId, activityId, reviewerName }, { rejectWithValue }) => {
    try {
      return await saveRtmReviewDraft({ projectId, activityId, reviewerName });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Save RTM Review Draft.');
    }
  }
);

export const saveRtmProgress = createAsyncThunk(
  'rtm/saveProgress',
  async ({ id, updates, authorName, projectId }, { rejectWithValue }) => {
    try {
      return await updateRtmProgress(id, { ...updates, authorName, projectId });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Save Requirement Progress.');
    }
  }
);

export const recordRtmTest = createAsyncThunk(
  'rtm/recordTest',
  async ({ requirementId, projectId, type, result, remarks, testedAt, evidence }, { rejectWithValue }) => {
    try {
      return await recordRequirementTest(requirementId, {
        projectId,
        type,
        result,
        remarks,
        testedAt,
        evidence,
      });
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Record Test Result.');
    }
  }
);

export const loadUatFinalizationQueue = createAsyncThunk(
  'rtm/loadUatQueue',
  async (reviewerId, { rejectWithValue }) => {
    try {
      return await fetchUatFinalizationQueue(reviewerId ?? null);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Load UAT Finalization Queue.');
    }
  }
);

export const finalizeRtmUatTest = createAsyncThunk(
  'rtm/finalizeUat',
  async ({ requirementId, testId, projectId, remarks }, { rejectWithValue }) => {
    try {
      return await finalizeUatTest(requirementId, testId, projectId, remarks);
    } catch (error) {
      return rejectWithValue(error.message || 'Failed To Finalize UAT.');
    }
  }
);

function upsertItem(items, updated) {
  if (!updated) return items;
  if (updated.id == null) return [...items, updated];

  const updatedId = String(updated.id);
  const exists = items.some((item) => String(item.id) === updatedId);
  if (exists) {
    return items.map((item) => (String(item.id) === updatedId ? updated : item));
  }
  return [...items, updated];
}

function upsertItems(items, updatedList) {
  return updatedList.reduce((acc, updated) => upsertItem(acc, updated), items);
}

function mergeProjectRequirements(existingItems, projectItems, projectId) {
  const projectKey = String(projectId);
  const otherItems = existingItems.filter(
    (item) => String(item.projectId) !== projectKey
  );
  const mergedById = new Map();

  for (const item of existingItems) {
    if (String(item.projectId) !== projectKey || item.id == null) continue;
    mergedById.set(String(item.id), item);
  }

  for (const item of projectItems) {
    if (item.id == null) continue;
    mergedById.set(String(item.id), item);
  }

  return [...otherItems, ...mergedById.values()];
}

const rtmSlice = createSlice({
  name: 'rtm',
  initialState: {
    projects: [],
    items: [],
    selectedItem: null,
    selectedProjectId: null,
    status: 'idle',
    error: null,
    mutationStatus: 'idle',
    uatQueue: [],
    uatQueueStatus: 'idle',
  },
  reducers: {
    clearSelectedRtmItem(state) {
      state.selectedItem = null;
    },
    setSelectedRtmProject(state, action) {
      state.selectedProjectId = action.payload;
    },
    clearSelectedRtmProject(state) {
      state.selectedProjectId = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadRtmProjects.pending, (state, action) => {
        const silent = Boolean(action.meta.arg?.silent);
        if (!silent) {
          state.status = 'loading';
          state.error = null;
        }
      })
      .addCase(loadRtmProjects.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.projects = action.payload;
      })
      .addCase(loadRtmProjects.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadRtmProjectsForReviewer.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadRtmProjectsForReviewer.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.projects = action.payload;
      })
      .addCase(loadRtmProjectsForReviewer.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadRtmUpdateProjects.pending, (state, action) => {
        const silent = Boolean(action.meta.arg?.silent);
        if (!silent) {
          state.status = 'loading';
          state.error = null;
        }
      })
      .addCase(loadRtmUpdateProjects.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.projects = action.payload;
      })
      .addCase(loadRtmUpdateProjects.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadRtmProjectRequirements.fulfilled, (state, action) => {
        state.items = mergeProjectRequirements(
          state.items,
          action.payload,
          action.meta.arg
        );
      })
      .addCase(loadRtmItems.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadRtmItems.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadRtmItems.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadRtmItemsForPlanner.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadRtmItemsForPlanner.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(loadRtmItemsForPlanner.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(loadRtmItemDetail.fulfilled, (state, action) => {
        state.selectedItem = action.payload;
      })
      .addCase(addRtmRequirement.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(addRtmRequirement.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        if (action.payload?.pendingApproval) {
          return;
        }
        state.items = upsertItem(state.items, action.payload);
      })
      .addCase(editRtmRequirement.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = upsertItem(state.items, action.payload);
        state.selectedItem = action.payload;
      })
      .addCase(removeRtmRequirement.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = state.items.filter(
          (item) => String(item.id) !== String(action.payload)
        );
      })
      .addCase(submitRtmReviewBatch.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = upsertItems(state.items, action.payload);
      })
      .addCase(submitRtmReview.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(submitRtmReview.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        if (!action.payload) return;
        state.items = upsertItem(state.items, action.payload);
        state.selectedItem = action.payload;
      })
      .addCase(returnRtmBatch.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = mergeProjectRequirements(
          state.items,
          action.payload,
          state.selectedProjectId
        );
      })
      .addCase(approveRtmBatch.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = mergeProjectRequirements(
          state.items,
          action.payload,
          state.selectedProjectId
        );
      })
      .addCase(approveRtmActivityReview.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = mergeProjectRequirements(
          state.items,
          action.payload,
          action.meta.arg.projectId
        );
      })
      .addCase(returnRtmActivityReview.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = mergeProjectRequirements(
          state.items,
          action.payload,
          action.meta.arg.projectId
        );
      })
      .addCase(saveRtmReviewDraftBatch.fulfilled, (state) => {
        state.mutationStatus = 'succeeded';
      })
      .addCase(saveRtmProgress.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(saveRtmProgress.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = upsertItem(state.items, action.payload);
        state.selectedItem = action.payload;
      })
      .addCase(recordRtmTest.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(recordRtmTest.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = upsertItem(state.items, action.payload);
        state.selectedItem = action.payload;
      })
      .addCase(recordRtmTest.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(finalizeRtmUatTest.pending, (state) => {
        state.mutationStatus = 'loading';
      })
      .addCase(finalizeRtmUatTest.fulfilled, (state, action) => {
        state.mutationStatus = 'succeeded';
        state.items = upsertItem(state.items, action.payload);
        state.selectedItem = action.payload;
      })
      .addCase(finalizeRtmUatTest.rejected, (state) => {
        state.mutationStatus = 'failed';
      })
      .addCase(loadUatFinalizationQueue.pending, (state) => {
        state.uatQueueStatus = 'loading';
        state.error = null;
      })
      .addCase(loadUatFinalizationQueue.fulfilled, (state, action) => {
        state.uatQueueStatus = 'succeeded';
        state.uatQueue = action.payload;
      })
      .addCase(loadUatFinalizationQueue.rejected, (state, action) => {
        state.uatQueueStatus = 'failed';
        state.error = action.payload;
      })
      .addMatcher(
        (action) =>
          action.type.startsWith('rtm/') &&
          action.type.endsWith('/rejected') &&
          (action.type.includes('add') ||
            action.type.includes('edit') ||
            action.type.includes('delete') ||
            action.type.includes('submitForReview') ||
            action.type.includes('review') ||
            action.type.includes('returnToPlanner') ||
            action.type.includes('/approve') ||
            action.type.includes('approveActivity') ||
            action.type.includes('returnActivity') ||
            action.type.includes('saveReviewDraft') ||
            action.type.includes('saveProgress')),
        (state) => {
          state.mutationStatus = 'failed';
        }
      )
      .addMatcher(
        (action) =>
          action.type.startsWith('rtm/') &&
          (action.type.includes('add') ||
            action.type.includes('edit') ||
            action.type.includes('delete') ||
            action.type.includes('submitForReview') ||
            action.type.includes('returnToPlanner') ||
            action.type.includes('/approve') ||
            action.type.includes('approveActivity') ||
            action.type.includes('returnActivity') ||
            action.type.includes('saveReviewDraft')) &&
          action.type.endsWith('/pending'),
        (state) => {
          state.mutationStatus = 'loading';
        }
      );
  },
});

export const { clearSelectedRtmItem, setSelectedRtmProject, clearSelectedRtmProject } =
  rtmSlice.actions;
export const selectRtmProjects = (state) => state.rtm.projects;
export const selectRtmItems = (state) => state.rtm.items;
export const selectRtmStatus = (state) => state.rtm.status;
export const selectRtmError = (state) => state.rtm.error;
export const selectSelectedRtmItem = (state) => state.rtm.selectedItem;
export const selectSelectedRtmProjectId = (state) => state.rtm.selectedProjectId;
export const selectRtmMutationStatus = (state) => state.rtm.mutationStatus;
export const selectUatFinalizationQueue = (state) => state.rtm.uatQueue;
export const selectUatFinalizationQueueStatus = (state) => state.rtm.uatQueueStatus;

export default rtmSlice.reducer;
