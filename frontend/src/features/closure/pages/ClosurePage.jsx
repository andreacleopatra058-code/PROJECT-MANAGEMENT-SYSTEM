import { useEffect } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { ClosureTable } from '../components/ClosureTable';
import {
  loadClosureProjects,
  selectClosureError,
  selectClosureProjects,
  selectClosureStatus,
} from '../store/closureSlice';

export function ClosurePage() {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const items = useAppSelector(selectClosureProjects);
  const status = useAppSelector(selectClosureStatus);
  const error = useAppSelector(selectClosureError);

  const defaultStatus = searchParams.get('status') ?? 'all';

  useEffect(() => {
    dispatch(loadClosureProjects());
  }, [dispatch]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          pagination="inside"
          columns={[
            'SNo',
            'Project Name',
            'Category',
            'Gate Status',
            'Status',
            'Date Completed',
            'Actions',
          ]}
        />
      ) : (
        <ClosureTable items={items} defaultStatus={defaultStatus} />
      )}
    </div>
  );
}

export default ClosurePage;
