import { useCallback, useEffect } from 'react';
import { Alert } from 'antd';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { resolvePlannerId } from '../../shared/data/projects';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { UpdateRtmProjectsTable } from '../components/UpdateRtmProjectsTable';
import {
  loadRtmUpdateProjects,
  selectRtmError,
  selectRtmProjects,
  selectRtmStatus,
} from '../store/rtmSlice';

export function UpdateRequirementsPage() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const projects = useAppSelector(selectRtmProjects);
  const status = useAppSelector(selectRtmStatus);
  const error = useAppSelector(selectRtmError);

  const refreshProjects = useCallback(
    (silent = false) => {
      const plannerId = resolvePlannerId(user);
      if (plannerId) {
        dispatch(loadRtmUpdateProjects({ plannerId, silent }));
      }
    },
    [dispatch, user]
  );

  const silentRefreshProjects = useCallback(() => refreshProjects(true), [refreshProjects]);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          columns={['SNo', 'Project', 'Category', 'Activity', 'Progress', 'Last Updated', 'Action']}
        />
      ) : (
        <UpdateRtmProjectsTable
          projects={projects}
          onRefresh={silentRefreshProjects}
        />
      )}
    </div>
  );
}

export default UpdateRequirementsPage;
