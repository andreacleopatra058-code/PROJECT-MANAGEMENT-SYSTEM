import { useCallback, useEffect } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { resolvePlannerId } from '../../shared/data/projects';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { PrepareRtmProjectsTable } from '../components/PrepareRtmProjectsTable';
import { RTM_STATUS_OPTIONS } from '../constants/filters';
import {
  loadRtmProjects,
  selectRtmError,
  selectRtmProjects,
  selectRtmStatus,
} from '../store/rtmSlice';

const VALID_RTM_STATUS_FILTERS = new Set(
  RTM_STATUS_OPTIONS.map((option) => option.value)
);

export function PrepareRtmPage() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const projects = useAppSelector(selectRtmProjects);
  const status = useAppSelector(selectRtmStatus);
  const error = useAppSelector(selectRtmError);

  const requestedStatus = searchParams.get('rtmStatus') ?? 'all';
  const defaultRtmStatus = VALID_RTM_STATUS_FILTERS.has(requestedStatus)
    ? requestedStatus
    : 'all';

  const refreshProjects = useCallback(() => {
    const plannerId = resolvePlannerId(user);
    if (plannerId) {
      dispatch(loadRtmProjects(plannerId));
    }
  }, [dispatch, user]);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          showActionButton
          columns={['SNo', 'Project', 'Category', 'Activity', 'RTM Status', 'Last Updated', 'Action']}
        />
      ) : (
        <PrepareRtmProjectsTable
          projects={projects}
          defaultRtmStatus={defaultRtmStatus}
          onRefresh={refreshProjects}
        />
      )}
    </div>
  );
}

export default PrepareRtmPage;
