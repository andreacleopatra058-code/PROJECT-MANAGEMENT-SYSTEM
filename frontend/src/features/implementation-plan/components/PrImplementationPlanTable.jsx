import { useMemo, useState } from 'react';
import { Button } from 'antd';
import { StatusTabsDataTable } from '../../../components/ui/StatusTabsDataTable';
import { usePersistentTab } from '../../../hooks/usePersistentTab';
import {
  RTM_PROJECT_CATEGORY_OPTIONS,
  RTM_PROJECT_TYPE_OPTIONS,
} from '../../rtm/constants/filters';
import { ReviewPlanModal } from './ReviewPlanModal';

/** Map URL / legacy filter values onto review tabs (no Draft on reviewer side). */
function resolveInitialTab(defaultStatus) {
  if (!defaultStatus || defaultStatus === 'all') return 'pending';
  if (defaultStatus === 'Submitted' || defaultStatus === 'Pending Review') return 'pending';
  if (defaultStatus === 'Returned') return 'returned';
  if (defaultStatus === 'Approved') return 'approved';
  return 'pending';
}

function matchesPlanTab(status, tabKey) {
  if (tabKey === 'pending') return status === 'Submitted' || status === 'Pending Review';
  if (tabKey === 'returned') return status === 'Returned';
  if (tabKey === 'approved') return status === 'Approved';
  return false;
}

function getPlanAction(tabKey) {
  if (tabKey === 'approved') {
    return { label: 'View', mode: 'view' };
  }
  // Pending Review → Review; Returned → View (view until planner resubmits into Pending)
  return {
    label: tabKey === 'pending' ? 'Review' : 'View',
    mode: tabKey === 'pending' ? 'review' : 'view',
  };
}

export function PrImplementationPlanTable({ items, defaultStatus = 'all', preFilter = null }) {
  const [activeTab, setActiveTab] = usePersistentTab({
    validValues: ['pending', 'returned', 'approved'],
    fallback: 'pending',
    fallbackFromParams: () => resolveInitialTab(defaultStatus),
  });
  const [modalState, setModalState] = useState(null);

  const baseData = useMemo(() => {
    const source = preFilter ? items.filter(preFilter) : items;
    return source.filter((item) => ['Pending Review', 'Submitted', 'Returned', 'Approved'].includes(item.status));
  }, [items, preFilter]);

  const tabCounts = useMemo(
    () => ({
      pending: baseData.filter((item) => item.status === 'Submitted' || item.status === 'Pending Review').length,
      returned: baseData.filter((item) => item.status === 'Returned').length,
      approved: baseData.filter((item) => item.status === 'Approved').length,
    }),
    [baseData]
  );

  const tableData = useMemo(
    () => baseData.filter((item) => matchesPlanTab(item.status, activeTab)),
    [baseData, activeTab]
  );

  const tabs = [
    { key: 'pending', label: 'Pending Review', count: tabCounts.pending, badgeColor: 'amber' },
    { key: 'returned', label: 'Returned', count: tabCounts.returned, badgeColor: 'red' },
    { key: 'approved', label: 'Approved', count: tabCounts.approved, badgeColor: 'green' },
  ];

  const columns = [
    { title: 'Project', dataIndex: 'projectName', key: 'projectName' },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category) => <span className="status-badge status-blue">{category}</span>,
    },
    {
      title: 'Project Type',
      dataIndex: 'projectType',
      key: 'projectType',
      render: (value) => (
        <span className="status-badge status-neutral">{value || '—'}</span>
      ),
    },
    { title: 'Planner', dataIndex: 'submittedBy', key: 'planner' },
    {
      title: 'Action',
      key: 'actions',
      render: (_, record) => {
        const action = getPlanAction(activeTab);
        return (
          <Button
            type="primary"
            onClick={() =>
              setModalState({
                initialPlan: record,
                mode: action.mode,
              })
            }
          >
            {action.label}
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <StatusTabsDataTable
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        columns={columns}
        data={tableData}
        rowKey="id"
        searchKeys={['projectName', 'submittedBy', 'category', 'projectType']}
        searchPlaceholder="Search..."
        itemLabel="plans"
        filters={[
          { key: 'category', options: RTM_PROJECT_CATEGORY_OPTIONS, columnKey: 'category' },
          { key: 'projectType', options: RTM_PROJECT_TYPE_OPTIONS, columnKey: 'projectType' },
        ]}
      />

      <ReviewPlanModal
        open={Boolean(modalState)}
        plans={items}
        initialPlan={modalState?.initialPlan ?? null}
        mode={modalState?.mode ?? 'review'}
        onClose={() => setModalState(null)}
      />
    </>
  );
}

export default PrImplementationPlanTable;
