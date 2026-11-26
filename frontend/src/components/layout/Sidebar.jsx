import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Select } from 'antd';
import * as Icons from 'lucide-react';
import { useUI } from '../../context/UIContext';
import { navigationItems } from '../../constants/navigation';
import { formatRoleLabel } from '../../lib/userUtils';

export function Sidebar() {
  const { sidebarCollapsed, setSidebarCollapsed, activeRole, setActiveRole, assignedRoles } = useUI();
  const location = useLocation();
  const navigate = useNavigate();

  const roleOptions = assignedRoles.map((role) => ({
    label: formatRoleLabel(role),
    value: role,
  }));

  const handleRoleChange = (role) => {
    setActiveRole(role);
    navigate('/dashboard', { replace: true });
  };

  const filteredNavItems = navigationItems.filter(
    (item) => activeRole && item.roles.includes(activeRole)
  );

  const renderIcon = (name, className = 'w-5 h-5 shrink-0') => {
    const IconComp = Icons[name];
    return IconComp ? <IconComp className={className} /> : null;
  };

  return (
    <>
      <aside
        className={`fixed top-[90px] left-0 bottom-0 w-58 bg-surface border-r border-line z-40 transition-all duration-300 ease-in-out flex flex-col
          ${sidebarCollapsed ? '-translate-x-full' : 'translate-x-0'}`}
      >
        {assignedRoles.length > 0 && (
          <div className="sidebar-chrome px-3">
            {assignedRoles.length > 1 ? (
              <Select
                value={activeRole}
                onChange={handleRoleChange}
                className="w-full sidebar-role-select"
                options={roleOptions}
                dropdownStyle={{ zIndex: 10000 }}
              />
            ) : (
              <p className="sidebar-role-static m-0">{formatRoleLabel(activeRole)}</p>
            )}
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-2 pb-3 pt-1 space-y-1.5">
          {filteredNavItems.map((item) => {
            const isActive =
              item.path === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.key}
                to={item.path}
                className={`sidebar-nav-item flex items-center gap-3 px-3 py-2.5 font-medium text-sm transition-all duration-150
                  ${
                    isActive
                      ? 'active font-semibold'
                      : 'text-gray-900 dark:text-gray-400 hover:text-maroon dark:hover:text-maroon-light'
                  }`}
              >
                <span className="sidebar-nav-icon">
                  {renderIcon(
                    item.iconName,
                    `w-5 h-5 shrink-0 ${isActive ? 'text-maroon' : 'text-accent dark:text-accent-light'}`
                  )}
                </span>
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      {!sidebarCollapsed && (
        <div
          className="fixed inset-0 top-[90px] bg-black/40 z-30 md:hidden transition-opacity duration-300"
          onClick={() => setSidebarCollapsed(true)}
        />
      )}
    </>
  );
}

export default Sidebar;
