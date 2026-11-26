import { useEffect } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { PrImplementationPlanTable } from '../components/PrImplementationPlanTable';
import {
  loadImplementationPlans,
  selectImplementationPlans,
  selectImplementationPlansError,
  selectImplementationPlansStatus,
} from '../store/implementationPlanSlice';

export function PrImplementationPlanPage() {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const items = useAppSelector(selectImplementationPlans);
  const status = useAppSelector(selectImplementationPlansStatus);
  const error = useAppSelector(selectImplementationPlansError);

  const defaultStatus = searchParams.get('status') ?? 'all';

  useEffect(() => {
    dispatch(loadImplementationPlans());
  }, [dispatch]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          tabs={['Pending Review', 'Returned', 'Approved']}
          columns={['SNo', 'Project', 'Category', 'Project Type', 'Planner', 'Action']}
        />
      ) : (
        <PrImplementationPlanTable items={items} defaultStatus={defaultStatus} />
      )}
    </div>
  );
}

export default PrImplementationPlanPage;
