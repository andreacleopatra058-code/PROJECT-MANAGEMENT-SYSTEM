import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  loginUser,
  logoutUser,
  selectAuth,
  selectAuthInitialized,
  selectAuthLoading,
  selectAuthUser,
  selectIsAuthenticated,
} from '../store/authSlice';

export function useAuth() {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuth);
  const user = useAppSelector(selectAuthUser);
  const loading = useAppSelector(selectAuthLoading);
  const initialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  const login = useCallback(
    (credentials) => dispatch(loginUser(credentials)).unwrap(),
    [dispatch]
  );

  const logout = useCallback(
    () => dispatch(logoutUser()).unwrap(),
    [dispatch]
  );

  return {
    user,
    token: auth.token,
    loading,
    initialized,
    isAuthenticated,
    error: auth.error,
    login,
    logout,
  };
}

export default useAuth;
