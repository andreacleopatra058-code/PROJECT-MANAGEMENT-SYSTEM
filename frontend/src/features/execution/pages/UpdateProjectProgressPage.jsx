import { useEffect } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { resolvePlannerId } from '../../shared/data/projects';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { UpdateProjectProgressTable } from '../components/UpdateProjectProgressTable';
import {
  loadProjectProgress,
  selectProjectProgressError,
  selectProjectProgressList,
  selectProjectProgressStatus,
} from '../store/executionSlice';

export function UpdateProjectProgressPage() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const projects = useAppSelector(selectProjectProgressList);
  const status = useAppSelector(selectProjectProgressStatus);
  const error = useAppSelector(selectProjectProgressError);

  const defaultProject = searchParams.get('project') ?? 'all';
  const defaultStatus = searchParams.get('status') ?? 'all';

  useEffect(() => {
    const plannerId = resolvePlannerId(user);
    if (plannerId) {
      dispatch(loadProjectProgress(plannerId));
    }
  }, [dispatch, user]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          columns={['SNo', 'Project', 'Category', 'Project Type', 'Status', 'Last Updated', 'Action']}
        />
      ) : (
        <UpdateProjectProgressTable
          projects={projects}
          defaultProject={defaultProject}
          defaultStatus={defaultStatus}
        />
      )}
    </div>
  );
}

export default UpdateProjectProgressPage;
