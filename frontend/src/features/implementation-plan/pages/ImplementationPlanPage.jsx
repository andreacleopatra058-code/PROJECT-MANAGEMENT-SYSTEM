import { useUI } from '../../../context/UIContext';
import PpImplementationPlanPage from '../../pp-implementation-plan/pages/PpImplementationPlanPage';
import PrImplementationPlanPage from './PrImplementationPlanPage';

export function ImplementationPlanPage() {
  const { activeRole } = useUI();

  if (activeRole === 'pp') {
    return <PpImplementationPlanPage />;
  }

  return <PrImplementationPlanPage />;
}

export default ImplementationPlanPage;
