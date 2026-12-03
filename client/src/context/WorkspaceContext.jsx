import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { packageApi } from '../api/endpoints';

const PACKAGE_KEY = 'rodic.package';
const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const [packages, setPackages] = useState([]);
  const [selectedId, setSelectedId] = useState(
    () => localStorage.getItem(PACKAGE_KEY) || '',
  );
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshPackages = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await packageApi.list();
      const list = response.data || [];
      setPackages(list);

      const nextId = list.some((item) => item._id === selectedId)
        ? selectedId
        : list[0]?._id || '';

      if (nextId !== selectedId) {
        setSelectedId(nextId);
        localStorage.setItem(PACKAGE_KEY, nextId);
      }

      if (nextId) {
        const detail = await packageApi.get(nextId);
        setSelectedPackage(detail.data);
      } else {
        setSelectedPackage(null);
      }
    } catch (requestError) {
      setError(requestError.message);
      setSelectedPackage(null);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    refreshPackages();
  }, [refreshPackages]);

  const selectPackage = useCallback((packageId) => {
    localStorage.setItem(PACKAGE_KEY, packageId);
    setSelectedId(packageId);
  }, []);

  const value = useMemo(
    () => ({
      packages,
      selectedId,
      selectedPackage,
      layers: selectedPackage?.layers || [],
      loading,
      error,
      selectPackage,
      refreshPackages,
    }),
    [
      packages,
      selectedId,
      selectedPackage,
      loading,
      error,
      selectPackage,
      refreshPackages,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspace must be used inside WorkspaceProvider.');
  return context;
}
