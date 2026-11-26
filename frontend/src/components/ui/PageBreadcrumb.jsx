import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home, Logs } from 'lucide-react';
import { navigationItems } from '../../constants/navigation';
import { useUI } from '../../context/UIContext';

const APP_SECTION = 'Project Management';

export function PageBreadcrumb({ section = APP_SECTION, sectionPath = '/dashboard' }) {
  const location = useLocation();
  const { sidebarCollapsed, setSidebarCollapsed } = useUI();

  const currentItem = navigationItems.find((item) =>
    location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)
  );
  const currentLabel = currentItem?.breadcrumbLabel ?? currentItem?.label ?? 'Dashboard';

  const toggleSidebar = () => setSidebarCollapsed(!sidebarCollapsed);

  return (
    <div className="page-chrome mb-6 inline-flex w-fit max-w-full items-center gap-2">
      <button
        type="button"
        onClick={toggleSidebar}
        className="page-chrome-toggle flex shrink-0 items-center justify-center rounded-md bg-maroon text-white shadow-sm transition-colors hover:bg-maroon-dark"
        aria-label={sidebarCollapsed ? 'Open sidebar' : 'Close sidebar'}
      >
        <Logs className="h-4 w-4" strokeWidth={2.5} />
      </button>

      <nav
        aria-label="Breadcrumb"
        className="page-chrome-breadcrumb inline-flex min-w-[370px] items-center rounded-lg border border-line bg-white px-5 shadow-sm dark:bg-surface"
      >
        <ol className="m-0 flex min-w-0 list-none items-center gap-2 p-0">
          <li className="flex items-center">
            <Link
              to="/dashboard"
              className="flex items-center text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              aria-label="Home"
            >
              <Home className="h-4 w-4" strokeWidth={2} />
            </Link>
          </li>

          <li className="flex items-center text-gray-300 dark:text-gray-600" aria-hidden>
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </li>

          <li className="flex min-w-0 items-center">
            <Link
              to={sectionPath}
              className="truncate text-sm font-medium text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              {section}
            </Link>
          </li>

          <li className="flex items-center text-gray-300 dark:text-gray-600" aria-hidden>
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </li>

          <li className="min-w-0 truncate text-sm font-medium text-maroon dark:text-maroon-light" aria-current="page">
            {currentLabel}
          </li>
        </ol>
      </nav>
    </div>
  );
}

export default PageBreadcrumb;
