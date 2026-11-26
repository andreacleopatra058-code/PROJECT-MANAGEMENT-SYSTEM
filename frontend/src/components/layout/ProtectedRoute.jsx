import { Navigate, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuth } from '../../features/authentication/hooks/useAuth';
import { persistLastLocation } from '../../lib/navigationMemory';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, initialized } = useAuth();
  const location = useLocation();

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <Spin size="large" />
      </div>
    );
  }

  if (!isAuthenticated) {
    persistLastLocation(location.pathname, location.search);
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return children;
}

export default ProtectedRoute;
