import { useCallback, useEffect } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { resolveReviewerId } from '../../shared/data/projects';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { ApproveRtmProjectsTable } from '../components/ApproveRtmProjectsTable';
import {
  loadRtmProjectsForReviewer,
  selectRtmError,
  selectRtmProjects,
  selectRtmStatus,
} from '../store/rtmSlice';

export function RtmPage() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const projects = useAppSelector(selectRtmProjects);
  const status = useAppSelector(selectRtmStatus);
  const error = useAppSelector(selectRtmError);

  const defaultRtmStatus = searchParams.get('rtmStatus') ?? 'all';

  const refreshProjects = useCallback(() => {
    const reviewerId = resolveReviewerId(user);
    dispatch(loadRtmProjectsForReviewer(reviewerId));
  }, [dispatch, user]);

  useEffect(() => {
    refreshProjects();
  }, [refreshProjects]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          tabs={['Pending Review', 'Returned', 'Approved']}
          columns={['SNo', 'Project', 'Category', 'Activity', 'Planner', 'Action']}
        />
      ) : (
        <ApproveRtmProjectsTable
          projects={projects}
          defaultRtmStatus={defaultRtmStatus}
          onRefresh={refreshProjects}
        />
      )}
    </div>
  );
}

export default RtmPage;
