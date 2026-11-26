import { useUI } from '../../../context/UIContext';
import { AdminDashboard } from '../components/AdminDashboard';
import { PcDashboard } from '../components/PcDashboard';
import { PpDashboard } from '../components/PpDashboard';
import { PrDashboard } from '../components/PrDashboard';
import ProjectsPage from '../../projects/pages/ProjectsPage';

export function DashboardPage() {
  const { activeRole } = useUI();

  const renderDashboard = () => {
    if (activeRole === 'pr') return <PrDashboard />;
    if (activeRole === 'pp') return <PpDashboard />;
    if (activeRole === 'pc') return <PcDashboard />;
    if (activeRole === 'aud') return <ProjectsPage />;
    return <AdminDashboard />;
  };

  return (
    <div className="space-y-6">
      {renderDashboard()}
    </div>
  );
}

export default DashboardPage;
