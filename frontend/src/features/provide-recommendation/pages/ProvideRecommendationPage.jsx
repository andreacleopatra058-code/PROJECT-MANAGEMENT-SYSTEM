import { useEffect } from 'react';
import { Alert } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { PageTableSkeleton } from '../../../components/ui/PageTableSkeleton';
import { RecommendationTable } from '../components/RecommendationTable';
import {
  loadRecommendations,
  selectRecommendations,
  selectRecommendationsError,
  selectRecommendationsStatus,
} from '../store/recommendationSlice';

export function ProvideRecommendationPage() {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const items = useAppSelector(selectRecommendations);
  const status = useAppSelector(selectRecommendationsStatus);
  const error = useAppSelector(selectRecommendationsError);

  const defaultStatus = searchParams.get('status') ?? 'all';

  useEffect(() => {
    dispatch(loadRecommendations());
  }, [dispatch]);

  return (
    <div className="space-y-6">
      {error && <Alert type="error" message={error} showIcon />}

      {status === 'loading' ? (
        <PageTableSkeleton
          tabs={['Awaiting Recommendation', 'Recommended']}
          columns={[
            'SNo',
            'Project',
            'Category',
            'Project Type',
            'Implementation Plan Status',
            'Last Updated',
            'Action',
          ]}
        />
      ) : (
        <RecommendationTable items={items} defaultStatus={defaultStatus} />
      )}
    </div>
  );
}

export default ProvideRecommendationPage;
