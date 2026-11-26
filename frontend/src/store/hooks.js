import { useDispatch, useSelector } from 'react-redux';

/** @typedef {import('./index').store.dispatch} AppDispatch */
/** @typedef {ReturnType<import('./index').store.getState>} RootState */

export const useAppDispatch = useDispatch;
export const useAppSelector = useSelector;
