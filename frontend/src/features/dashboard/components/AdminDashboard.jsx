import { useEffect, useMemo, useState } from 'react';
import { Alert } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { DashboardSkeleton } from './DashboardSkeleton';
import { StatCard } from './StatCard';
import { loadUsers, selectUsers, selectUsersError, selectUsersStatus } from '../../users/store/usersSlice';
import { getActiveUserRoles } from '../../users/utils/userRoleUtils';
import { loadRoles, selectRolesStatus } from '../../roles/store/rolesSlice';
import {
  loadAdminAnnualPlans,
  selectAdminAnnualPlans,
  selectAdminAnnualPlansStatus,
} from '../../admin/store/adminSlice';
import { Users, Shield, UserCheck, FileText } from 'lucide-react';
import { FolderKanban } from 'lucide-react';
import { fetchProjectsPage } from '../../shared/api/workflowProjectsApi';

export function AdminDashboard() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const users = useAppSelector(selectUsers);
  const usersStatus = useAppSelector(selectUsersStatus);
  const usersError = useAppSelector(selectUsersError);
  const rolesStatus = useAppSelector(selectRolesStatus);
  const annualPlans = useAppSelector(selectAdminAnnualPlans);
  const annualPlansStatus = useAppSelector(selectAdminAnnualPlansStatus);
  const [projectCount, setProjectCount] = useState(null);
  const [projectsError, setProjectsError] = useState('');

  useEffect(() => {
    dispatch(loadUsers());
    dispatch(loadRoles());
    dispatch(loadAdminAnnualPlans());
    fetchProjectsPage()
      .then((projects) => setProjectCount(projects.length))
      .catch((error) => {
        setProjectCount(0);
        setProjectsError(error.message || 'Failed To Load Projects.');
      });
  }, [dispatch]);

  const activeUsers = users.filter((user) => user.status === '1').length;
  const roleAssignments = useMemo(
    () => users.reduce((sum, user) => sum + getActiveUserRoles(user).length, 0),
    [users]
  );

  const isLoading =
    usersStatus === 'loading' ||
    usersStatus === 'idle' ||
    rolesStatus === 'loading' ||
    rolesStatus === 'idle' ||
    annualPlansStatus === 'loading' ||
    annualPlansStatus === 'idle' ||
    projectCount == null;

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <>
      {usersError && <Alert type="error" message={usersError} showIcon className="mb-6" />}
      {projectsError && <Alert type="error" message={projectsError} showIcon className="mb-6" />}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard label="Projects" value={projectCount} onClick={() => navigate('/projects')} icon={FolderKanban} />
        <StatCard label="Manage Users" value={users.length} onClick={() => navigate('/users')} icon={Users} />
        <StatCard label="Assign Role" value={roleAssignments} onClick={() => navigate('/roles')} icon={Shield} />
        <StatCard label="Active Users" value={activeUsers} onClick={() => navigate('/users')} icon={UserCheck} />
        <StatCard
          label="DICT Annual Plans"
          value={annualPlans.length}
          onClick={() => navigate('/system-setup')}
          icon={FileText}
        />
      </div>
    </>
  );
}

export default AdminDashboard;
