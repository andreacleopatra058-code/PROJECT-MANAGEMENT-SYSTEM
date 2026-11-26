import { useEffect } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { resolvePlannerId } from '../../shared/data/projects';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { PpImplementationPlanTable } from '../components/PpImplementationPlanTable';
import {
  loadPpPlans,
  selectPpPlans,
  selectPpPlansError,
  selectPpPlansStatus,
} from '../store/ppPlanSlice';

export function PpImplementationPlanPage() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const items = useAppSelector(selectPpPlans);
  const status = useAppSelector(selectPpPlansStatus);
  const error = useAppSelector(selectPpPlansError);

  const defaultStatus = searchParams.get('status') ?? 'all';

  useEffect(() => {
    const plannerId = resolvePlannerId(user);
    if (plannerId) {
      dispatch(loadPpPlans(plannerId));
    }
  }, [dispatch, user]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          showActionButton
          columns={[
            'SNo',
            'Project',
            'Category',
            'Project Type',
            'Plan Status',
            'Last Updated',
            'Action',
          ]}
        />
      ) : (
        <PpImplementationPlanTable
          items={items}
          defaultStatus={defaultStatus}
        />
      )}
    </div>
  );
}

export default PpImplementationPlanPage;
