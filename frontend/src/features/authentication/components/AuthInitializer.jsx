import { useEffect } from 'react';
import { useAppDispatch } from '../../../store/hooks';
import { bootstrapAuth } from '../store/authSlice';

export function AuthInitializer({ children }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(bootstrapAuth());
  }, [dispatch]);

  return children;
}

export default AuthInitializer;
