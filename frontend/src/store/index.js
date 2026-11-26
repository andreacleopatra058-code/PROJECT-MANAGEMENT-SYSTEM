import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/authentication/store/authSlice';
import usersReducer from '../features/users/store/usersSlice';
import rolesReducer from '../features/roles/store/rolesSlice';
import registrationReducer from '../features/registration/store/registrationSlice';
import implementationPlanReducer from '../features/implementation-plan/store/implementationPlanSlice';
import rtmReducer from '../features/rtm/store/rtmSlice';
import closureReducer from '../features/closure/store/closureSlice';
import myProjectsReducer from '../features/my-projects/store/myProjectsSlice';
import ppPlanReducer from '../features/pp-implementation-plan/store/ppPlanSlice';
import executionReducer from '../features/execution/store/executionSlice';
import documentsReducer from '../features/documents/store/documentsSlice';
import recommendationReducer from '../features/provide-recommendation/store/recommendationSlice';
import adminReducer from '../features/admin/store/adminSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
    roles: rolesReducer,
    registration: registrationReducer,
    implementationPlan: implementationPlanReducer,
    rtm: rtmReducer,
    closure: closureReducer,
    myProjects: myProjectsReducer,
    ppPlan: ppPlanReducer,
    execution: executionReducer,
    documents: documentsReducer,
    recommendation: recommendationReducer,
    admin: adminReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export default store;
