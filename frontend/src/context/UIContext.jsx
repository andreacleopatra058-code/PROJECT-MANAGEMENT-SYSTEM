import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../features/authentication/hooks/useAuth';
import { persistActiveRole, readStoredRole } from '../lib/navigationMemory';

const UIContext = createContext();

export function UIProvider({ children }) {
  const { user } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [preferredRole, setPreferredRole] = useState(readStoredRole);

  const assignedRoles = useMemo(() => user?.roles ?? [], [user?.roles]);

  const activeRole = assignedRoles.includes(preferredRole)
    ? preferredRole
    : (assignedRoles[0] ?? '');

  useEffect(() => {
    if (assignedRoles.length === 0) return;

    if (!assignedRoles.includes(preferredRole)) {
      setPreferredRole(assignedRoles[0]);
      return;
    }

    persistActiveRole(preferredRole);
  }, [assignedRoles, preferredRole]);

  return (
    <UIContext.Provider
      value={{
        sidebarCollapsed,
        setSidebarCollapsed,
        activeRole,
        setActiveRole: setPreferredRole,
        assignedRoles,
      }}
    >
      {children}
    </UIContext.Provider>
  );
}

export function useUI() {
  const context = useContext(UIContext);
  if (!context) {
    throw new Error('useUI must be used within a UIProvider');
  }
  return context;
}
