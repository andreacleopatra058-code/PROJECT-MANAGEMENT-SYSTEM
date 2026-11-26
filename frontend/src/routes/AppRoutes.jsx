import { Navigate, Route, Routes } from 'react-router-dom';
import AuthInitializer from '../features/authentication/components/AuthInitializer';
import LoginPage from '../features/authentication/pages/LoginPage';
import DashboardPage from '../features/dashboard/pages/DashboardPage';
import ProjectsPage from '../features/projects/pages/ProjectsPage';
import ReportsPage from '../features/reports/pages/ReportsPage';
import UsersPage from '../features/users/pages/UsersPage';
import RolesPage from '../features/roles/pages/RolesPage';
import RegistrationPage from '../features/registration/pages/RegistrationPage';
import PrImplementationPlanPage from '../features/implementation-plan/pages/PrImplementationPlanPage';
import PpImplementationPlanPage from '../features/pp-implementation-plan/pages/PpImplementationPlanPage';
import UpdateProjectProgressPage from '../features/execution/pages/UpdateProjectProgressPage';
import DocumentsPage from '../features/documents/pages/DocumentsPage';
import RtmPage from '../features/rtm/pages/RtmPage';
import PrepareRtmPage from '../features/rtm/pages/PrepareRtmPage';
import UpdateRequirementsPage from '../features/rtm/pages/UpdateRequirementsPage';
import FinalizeUatPage from '../features/rtm/pages/FinalizeUatPage';
import ClosurePage from '../features/closure/pages/ClosurePage';
import ProvideRecommendationPage from '../features/provide-recommendation/pages/ProvideRecommendationPage';
import SystemSetupPage from '../features/admin/pages/SystemSetupPage';
import AuditLogsPage from '../features/admin/pages/AuditLogsPage';
import MainLayout from '../components/layout/MainLayout';
import ProtectedRoute from '../components/layout/ProtectedRoute';

export function AppRoutes() {
  return (
    <AuthInitializer>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="initiate-registration" element={<RegistrationPage />} />
          <Route path="review-implementation-plan" element={<PrImplementationPlanPage />} />
          <Route path="prepare-implementation-plan" element={<PpImplementationPlanPage />} />
          <Route path="update-project-progress" element={<UpdateProjectProgressPage />} />
          <Route path="update-execution" element={<Navigate to="/update-project-progress" replace />} />
          <Route path="manage-documents" element={<DocumentsPage />} />
          <Route path="prepare-rtm" element={<PrepareRtmPage />} />
          <Route path="update-requirements" element={<UpdateRequirementsPage />} />
          <Route path="finalize-uat" element={<FinalizeUatPage />} />
          <Route path="approve-rtm-items" element={<RtmPage />} />
          <Route path="close-project" element={<ClosurePage />} />
          <Route path="provide-recommendation" element={<ProvideRecommendationPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="system-setup" element={<SystemSetupPage />} />
          <Route path="audit-logs" element={<AuditLogsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </AuthInitializer>
  );
}

export default AppRoutes;
