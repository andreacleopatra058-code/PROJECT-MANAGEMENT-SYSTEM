import { Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import LoginForm from '../components/LoginForm';
import { useAuth } from '../hooks/useAuth';
import { readStoredRole, resolveReturnPath } from '../../../lib/navigationMemory';

export function LoginPage() {
  const { isAuthenticated, initialized, user } = useAuth();
  const location = useLocation();

  if (initialized && isAuthenticated) {
    const from = typeof location.state?.from === 'string' ? location.state.from : '';
    return (
      <Navigate
        to={from || resolveReturnPath(readStoredRole() || user?.roles?.[0])}
        replace
      />
    );
  }

  return (
    <AuthLayout>
      <LoginForm />
    </AuthLayout>
  );
}

export default LoginPage;
