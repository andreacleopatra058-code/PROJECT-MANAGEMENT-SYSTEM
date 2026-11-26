import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { DashboardSkeleton } from './DashboardSkeleton';
import { StatCard } from './StatCard';
import {
  loadRecommendations,
  selectRecommendations,
  selectRecommendationsStatus,
} from '../../provide-recommendation/store/recommendationSlice';
import { Clock, CheckCircle } from 'lucide-react';

export function PcDashboard() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const items = useAppSelector(selectRecommendations);
  const status = useAppSelector(selectRecommendationsStatus);

  useEffect(() => {
    dispatch(loadRecommendations());
  }, [dispatch]);

  const isLoading = status === 'loading' || status === 'idle';

  const awaitingCount = useMemo(
    () => items.filter((item) => item.recommendationStatus === 'Awaiting Recommendation').length,
    [items]
  );

  const recommendedCount = useMemo(
    () => items.filter((item) => item.recommendationStatus === 'Recommended').length,
    [items]
  );

  if (isLoading) {
    return (
      <DashboardSkeleton
        count={2}
        gridClassName="grid-cols-1 md:grid-cols-2"
        className="max-w-3xl"
      />
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
      <StatCard
        label="Awaiting Recommendation"
        value={awaitingCount}
        onClick={() => navigate('/provide-recommendation?status=Awaiting Recommendation')}
        icon={Clock}
      />
      <StatCard
        label="Recommendations Given"
        value={recommendedCount}
        onClick={() => navigate('/provide-recommendation?status=Recommended')}
        icon={CheckCircle}
      />
    </div>
  );
}

export default PcDashboard;
