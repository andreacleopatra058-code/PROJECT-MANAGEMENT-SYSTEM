import { useEffect } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { RegistrationTable } from '../components/RegistrationTable';
import {
  loadRegistrations,
  selectRegistrations,
  selectRegistrationsError,
  selectRegistrationsStatus,
} from '../store/registrationSlice';

export function RegistrationPage() {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const items = useAppSelector(selectRegistrations);
  const status = useAppSelector(selectRegistrationsStatus);
  const error = useAppSelector(selectRegistrationsError);

  const defaultStatus = searchParams.get('status') ?? 'all';

  useEffect(() => {
    dispatch(loadRegistrations());
  }, [dispatch]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          showActionButton
          pagination="inside"
          columns={[
            'SNo',
            'Project Name',
            'Category',
            'Project Type',
            'Activity',
            'Assigned Planner',
            'Status',
            'Date Registered',
            'Actions',
          ]}
        />
      ) : (
        <RegistrationTable items={items} defaultStatus={defaultStatus} />
      )}
    </div>
  );
}

export default RegistrationPage;
