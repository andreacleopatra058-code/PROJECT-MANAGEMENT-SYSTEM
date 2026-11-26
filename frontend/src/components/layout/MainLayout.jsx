import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useUI } from '../../context/UIContext';
import { isPathAllowedForRole } from '../../constants/navigation';
import { persistLastLocation } from '../../lib/navigationMemory';
import HeaderBar from './HeaderBar';
import Sidebar from './Sidebar';
import PageBreadcrumb from '../ui/PageBreadcrumb';

export const MainLayout = () => {
  const { activeRole, sidebarCollapsed } = useUI();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    persistLastLocation(location.pathname, location.search);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!activeRole) return;

    if (!isPathAllowedForRole(location.pathname, activeRole)) {
      navigate('/dashboard', { replace: true });
    }
  }, [activeRole, location.pathname, navigate]);

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <HeaderBar />
      <div className="flex min-w-0 flex-1 pt-[90px]">
        <Sidebar />
        <main
          className={`min-w-0 flex-1 overflow-x-hidden px-6 pb-6 pt-0 md:pr-4 transition-all duration-300 ease-in-out ${
            sidebarCollapsed ? 'md:px-8' : 'md:pl-60'
          }`}
        >
          <PageBreadcrumb />
          <Outlet key={activeRole} />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
