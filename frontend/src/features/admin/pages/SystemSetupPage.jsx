import { useEffect, useState } from 'react';
import { Alert, Button, Segmented, Tabs } from 'antd';
import { Plus } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { DataTable } from '../../../components/ui/DataTable';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { AnnualPlanModal } from '../components/AnnualPlanModal';
import { ActivityCatalogueModal } from '../components/ActivityCatalogueModal';
import {
  loadAdminAnnualPlans,
  loadAdminCatalogueActivities,
  selectAdminAnnualPlans,
  selectAdminAnnualPlansError,
  selectAdminAnnualPlansStatus,
  selectAdminCatalogueActivities,
  selectAdminCatalogueError,
  selectAdminCatalogueStatus,
  selectAdminMutationStatus,
  submitAdminAnnualPlan,
  submitAdminCatalogueActivity,
} from '../store/adminSlice';

import { ADMIN_CATEGORY_OPTIONS } from '../utils/adminMappers';
import { notifyError, notifySuccess } from '../../../lib/alerts';

export function SystemSetupPage() {
  const dispatch = useAppDispatch();
  const annualPlans = useAppSelector(selectAdminAnnualPlans);
  const annualPlansStatus = useAppSelector(selectAdminAnnualPlansStatus);
  const annualPlansError = useAppSelector(selectAdminAnnualPlansError);
  const catalogueActivities = useAppSelector(selectAdminCatalogueActivities);
  const catalogueStatus = useAppSelector(selectAdminCatalogueStatus);
  const catalogueError = useAppSelector(selectAdminCatalogueError);
  const mutationStatus = useAppSelector(selectAdminMutationStatus);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('System');

  useEffect(() => {
    dispatch(loadAdminAnnualPlans());
  }, [dispatch]);

  useEffect(() => {
    dispatch(loadAdminCatalogueActivities(selectedCategory));
  }, [dispatch, selectedCategory]);

  const handleCreatePlan = async (payload) => {
    try {
      await dispatch(submitAdminAnnualPlan(payload)).unwrap();
      await dispatch(loadAdminAnnualPlans()).unwrap();
      notifySuccess('DICT annual plan created.');
      setPlanModalOpen(false);
    } catch (err) {
      notifyError(err || 'Failed to create annual plan.');
    }
  };

  const handleCreateActivity = async (payload) => {
    try {
      await dispatch(submitAdminCatalogueActivity(payload)).unwrap();
      await dispatch(loadAdminCatalogueActivities(payload.category)).unwrap();
      notifySuccess('Category activity created.');
      setActivityModalOpen(false);
    } catch (err) {
      notifyError(err || 'Failed to create activity.');
    }
  };

  const planColumns = [
    { title: 'Reference', dataIndex: 'reference', key: 'reference' },
    {
      title: 'Title',
      dataIndex: 'label',
      key: 'label',
      render: (value) =>
        value ? (
          <span className="inline-block max-w-xs truncate" title={value}>
            {value}
          </span>
        ) : (
          '—'
        ),
    },
    { title: 'Financial Year', dataIndex: 'financialYear', key: 'financialYear', width: 160 },
  ];

  const activityColumns = [
    {
      title: 'Activity',
      dataIndex: 'label',
      key: 'label',
      render: (value) =>
        value ? (
          <span className="inline-block max-w-md truncate" title={value}>
            {value}
          </span>
        ) : (
          '—'
        ),
    },
  ];

  const annualPlanTab = (
    <div className="space-y-4">
      {annualPlansError && <Alert type="error" message={annualPlansError} showIcon />}
      {annualPlansStatus === 'loading' ? (
        <PageTableSkeleton
          showActionButton
          pagination="inside"
          columns={['SNo', 'Reference', 'Title', 'Financial Year']}
        />
      ) : (
        <DataTable
          columns={planColumns}
          data={annualPlans}
          rowKey="reference"
          searchKeys={['reference', 'label', 'financialYear']}
          searchPlaceholder="Search plans..."
          action={
            <Button
              type="primary"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setPlanModalOpen(true)}
            >
              Add Annual Plan
            </Button>
          }
        />
      )}
    </div>
  );

  const activityTab = (
    <div className="space-y-4">
      {catalogueError && <Alert type="error" message={catalogueError} showIcon />}
      <div className="flex flex-wrap items-center gap-4">
        <Segmented
          value={selectedCategory}
          onChange={setSelectedCategory}
          options={ADMIN_CATEGORY_OPTIONS.map(({ label, value }) => ({ label, value }))}
        />
      </div>
      {catalogueStatus === 'loading' ? (
        <PageTableSkeleton
          showActionButton
          pagination="inside"
          columns={['SNo', 'Activity']}
        />
      ) : (
        <DataTable
          columns={activityColumns}
          data={catalogueActivities}
          rowKey={(record, index) => record.id ?? record.label ?? index}
          searchKeys={['label', 'name']}
          searchPlaceholder="Search activities..."
          action={
            <Button
              type="primary"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setActivityModalOpen(true)}
            >
              Add Activity
            </Button>
          }
        />
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <Tabs
        items={[
          { key: 'plans', label: 'DICT Annual Plans', children: annualPlanTab },
          { key: 'activities', label: 'Activity Catalogue', children: activityTab },
        ]}
      />

      <AnnualPlanModal
        open={planModalOpen}
        onCancel={() => setPlanModalOpen(false)}
        onSubmit={handleCreatePlan}
        loading={mutationStatus === 'loading'}
      />

      <ActivityCatalogueModal
        open={activityModalOpen}
        onCancel={() => setActivityModalOpen(false)}
        onSubmit={handleCreateActivity}
        loading={mutationStatus === 'loading'}
        defaultCategory={selectedCategory}
      />
    </div>
  );
}

export default SystemSetupPage;
