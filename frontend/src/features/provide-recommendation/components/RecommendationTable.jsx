import { useMemo, useState } from 'react';
import { Button } from 'antd';
import { StatusTabsDataTable } from '../../../components/ui/StatusTabsDataTable';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { usePersistentTab } from '../../../hooks/usePersistentTab';
import { formatDate } from '../../../utils/dates';
import {
  RTM_PROJECT_CATEGORY_OPTIONS,
  RTM_PROJECT_TYPE_OPTIONS,
} from '../../rtm/constants/filters';
import { ProvideRecommendationModal } from './ProvideRecommendationModal';

function resolveInitialTab(defaultStatus) {
  if (defaultStatus === 'Recommended') return 'recommended';
  return 'awaiting';
}

function matchesRecommendationTab(status, tabKey) {
  if (tabKey === 'awaiting') return status === 'Awaiting Recommendation';
  if (tabKey === 'recommended') return status === 'Recommended';
  return false;
}

function getRecommendationAction(status) {
  if (status === 'Recommended') {
    return { label: 'View', mode: 'view' };
  }
  return { label: 'Recommend', mode: 'recommend' };
}

export function RecommendationTable({ items, defaultStatus = 'all', preFilter = null }) {
  const [activeTab, setActiveTab] = usePersistentTab({
    validValues: ['awaiting', 'recommended'],
    fallback: 'awaiting',
    fallbackFromParams: () => resolveInitialTab(defaultStatus),
  });
  const [modalState, setModalState] = useState(null);

  const baseData = useMemo(() => {
    const source = preFilter ? items.filter(preFilter) : items;
    return source.filter((item) =>
      ['Awaiting Recommendation', 'Recommended'].includes(item.recommendationStatus)
    );
  }, [items, preFilter]);

  const tabCounts = useMemo(
    () => ({
      awaiting: baseData.filter((item) => item.recommendationStatus === 'Awaiting Recommendation')
        .length,
      recommended: baseData.filter((item) => item.recommendationStatus === 'Recommended').length,
    }),
    [baseData]
  );

  const tableData = useMemo(
    () => baseData.filter((item) => matchesRecommendationTab(item.recommendationStatus, activeTab)),
    [baseData, activeTab]
  );

  const tabs = [
    {
      key: 'awaiting',
      label: 'Awaiting Recommendation',
      count: tabCounts.awaiting,
      badgeColor: 'amber',
    },
    {
      key: 'recommended',
      label: 'Recommended',
      count: tabCounts.recommended,
      badgeColor: 'green',
    },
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
      render: (value) => <span className="status-badge status-neutral">{value || '—'}</span>,
    },
    {
      title: 'Implementation Plan Status',
      dataIndex: 'planStatus',
      key: 'planStatus',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      title: 'Last Updated',
      dataIndex: 'lastUpdated',
      key: 'lastUpdated',
      render: (value) => formatDate(value),
    },
    {
      title: 'Action',
      key: 'actions',
      render: (_, record) => {
        const action = getRecommendationAction(record.recommendationStatus);
        return (
          <Button
            type="primary"
            onClick={() => setModalState({ projectId: record.id, mode: action.mode })}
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
        searchKeys={['projectName', 'category', 'projectType']}
        searchPlaceholder="Search..."
        itemLabel="projects"
        filters={[
          { key: 'category', options: RTM_PROJECT_CATEGORY_OPTIONS, columnKey: 'category' },
          { key: 'projectType', options: RTM_PROJECT_TYPE_OPTIONS, columnKey: 'projectType' },
        ]}
      />

      <ProvideRecommendationModal
        open={Boolean(modalState)}
        projectId={modalState?.projectId ?? null}
        readOnly={modalState?.mode === 'view'}
        onClose={() => setModalState(null)}
      />
    </>
  );
}

export default RecommendationTable;
