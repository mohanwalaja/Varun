import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './lib/api';
import { TabBar, Loading } from './components/shell';
import type { Brand as BrandType } from './components/shell';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Create from './pages/Create';
import Services from './pages/Services';
import ServiceDetail from './pages/ServiceDetail';
import Festivals from './pages/Festivals';
import FestivalDetail from './pages/FestivalDetail';
import DesignLibrary from './pages/DesignLibrary';
import Gallery from './pages/Gallery';
import Editor from './pages/Editor';
import CaptionsPage from './pages/Captions';
import CalendarPage from './pages/Calendar';
import Campaigns from './pages/Campaigns';
import CampaignDetail from './pages/CampaignDetail';
import MetaAccounts from './pages/MetaAccounts';
import ScheduledPosts from './pages/ScheduledPosts';
import PublishedPosts from './pages/PublishedPosts';
import Analytics from './pages/Analytics';
import BrandSettings from './pages/BrandSettings';
import AdminSettings from './pages/AdminSettings';
import Users from './pages/Users';
import NotFound from './pages/NotFound';

export interface Session {
  user: { id: number; email: string; name: string; role: string; mustChangePassword: boolean } | null;
  brand: BrandType | null;
  refreshBrand: () => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<Session>({
  user: null,
  brand: null,
  refreshBrand: async () => {},
  logout: async () => {},
});

export const useSession = () => useContext(SessionContext);

export default function App() {
  const [user, setUser] = useState<Session['user']>(null);
  const [brand, setBrand] = useState<BrandType | null>(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  const refreshBrand = useCallback(async () => {
    try {
      const res = await api.get<{ brand: BrandType }>('/api/branding');
      setBrand(res.brand);
    } catch {
      /* branding is cosmetic — never block the app */
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<{ user: Session['user'] }>('/api/auth/me');
        setUser(res.user);
      } catch {
        setUser(null);
      }
      await refreshBrand();
      setLoading(false);
    })();
  }, [refreshBrand]);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<Session>(() => ({ user, brand, refreshBrand, logout }), [user, brand, refreshBrand, logout]);

  if (loading) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <Loading label="Opening the studio" rows={2} />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login brand={brand} onSignedIn={(u) => setUser(u)} />;
  }

  return (
    <SessionContext.Provider value={value}>
      <div className="app-shell">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/create" element={<Create />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:slug" element={<ServiceDetail />} />
          <Route path="/festivals" element={<Festivals />} />
          <Route path="/festivals/:id" element={<FestivalDetail />} />
          <Route path="/designs" element={<DesignLibrary />} />
          <Route path="/gallery/:type/:id" element={<Gallery />} />
          <Route path="/editor/:posterId" element={<Editor />} />
          <Route path="/captions" element={<CaptionsPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/campaigns/:id" element={<CampaignDetail />} />
          <Route path="/meta" element={<MetaAccounts />} />
          <Route path="/scheduled" element={<ScheduledPosts />} />
          <Route path="/published" element={<PublishedPosts />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/brand" element={<BrandSettings />} />
          <Route path="/admin" element={<AdminSettings />} />
          <Route path="/users" element={<Users />} />
          {/* /login is a common bookmark and the target of old links; signed-in
              users are simply taken to the dashboard. */}
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <TabBar />
      </div>
    </SessionContext.Provider>
  );
}
