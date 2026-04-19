// React Context for financial data from Google Sheets
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { initGoogleAuth, isAuthenticated, onAuthChange, signIn, signOut } from '../services/googleAuth';
import { fetchJournalEntries } from '../services/sheetsApi';
import { transformData } from '../services/dataTransform';

const DataContext = createContext(null);

// Cache duration: 5 minutes
const CACHE_DURATION = 5 * 60 * 1000;

export function DataProvider({ children }) {
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [lastFetch, setLastFetch] = useState(0);
  const [useMock, setUseMock] = useState(false);
  const [gisReady, setGisReady] = useState(false);

  // Initialize GIS on mount
  useEffect(() => {
    initGoogleAuth().then(() => {
      setGisReady(true);
      setAuthed(isAuthenticated());
    });
    const unsub = onAuthChange((isAuthed) => {
      setAuthed(isAuthed);
    });
    return unsub;
  }, []);

  // Auto-fetch when authenticated
  useEffect(() => {
    if (authed && !data && !loading) {
      fetchData();
    }
  }, [authed]);

  const fetchData = useCallback(async (force = false) => {
    // Check cache
    if (!force && data && (Date.now() - lastFetch < CACHE_DURATION)) {
      return;
    }

    if (!isAuthenticated()) {
      setError('請先連結 Google 帳號');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const entries = await fetchJournalEntries();
      if (entries.length === 0) {
        setError('流水帳明細工作表中沒有資料。請確認工作表名稱為「流水帳明細」且包含交易記錄。');
        setData(null);
      } else {
        const usdRate = parseFloat(localStorage.getItem('usd_twd_rate')) || 32;
        const transformed = transformData(entries, { USD: usdRate });
        setData(transformed);
        setLastFetch(Date.now());
      }
    } catch (err) {
      console.error('Fetch error:', err);
      if (err.message === 'NOT_AUTHENTICATED' || err.message === 'TOKEN_EXPIRED') {
        setError('認證已過期，請重新登入');
        setAuthed(false);
      } else {
        setError(`讀取資料失敗：${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  }, [data, lastFetch]);

  const handleSignIn = useCallback(() => signIn(), []);
  const handleSignOut = useCallback(() => {
    signOut();
    setData(null);
    setLastFetch(0);
  }, []);
  const toggleMock = useCallback(() => setUseMock(prev => !prev), []);

  const value = {
    authed,
    gisReady,
    loading,
    error,
    data,
    useMock,
    signIn: handleSignIn,
    signOut: handleSignOut,
    refresh: () => fetchData(true),
    toggleMock,
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
}

export function useFinancialData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useFinancialData must be used within DataProvider');
  return ctx;
}
