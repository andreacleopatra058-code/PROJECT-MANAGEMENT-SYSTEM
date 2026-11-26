import { useSearchParams } from 'react-router-dom';

export function usePersistentTab({
  param = 'tab',
  validValues = [],
  fallback,
  fallbackFromParams,
} = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get(param);
  const fromParams = fallbackFromParams?.(searchParams);
  const activeTab = validValues.includes(requested)
    ? requested
    : validValues.includes(fromParams)
      ? fromParams
      : fallback;

  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    if (tab) {
      next.set(param, tab);
    } else {
      next.delete(param);
    }
    setSearchParams(next, { replace: true });
  };

  return [activeTab, setActiveTab];
}
