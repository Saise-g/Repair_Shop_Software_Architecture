import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import CheckinPage from './pages/CheckinPage';
import LabPage from './pages/LabPage';
import GlobalSearch from './components/GlobalSearch';
import UsersPage from './pages/UsersPage';
import CustomersPage from './pages/CustomersPage';
import SettingsPage from './pages/SettingsPage';
import api, { settingsApi } from './services/api';
import Avatar from './components/Avatar';
import StationControl from './components/Station';
import type { User } from './types';

function rolesOf(user: User): string[] {
  return user.roles ?? (user.role ? [user.role] : []);
}
const ROLE_LABEL: Record<string, string> = { ADMIN: 'Amministratore', RECEPTIONIST: 'Operatore', TECHNICIAN: 'Tecnico' };
function roleSummary(user: User) {
  const r = rolesOf(user);
  return r.length ? r.map((x) => ROLE_LABEL[x] ?? x).join(' + ') : 'Nessun ruolo';
}
function AdminRoute({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  let user: User = {} as User;
  try { user = JSON.parse(localStorage.getItem('user') || '{}'); } catch { user = {} as User; }
  const isAdmin = rolesOf(user).includes('ADMIN');
  useEffect(() => { if (!isAdmin) navigate('/'); }, [isAdmin, navigate]);
  if (!isAdmin) return null;
  return <>{children}</>;
}
function useShopSettings() {
  const [settings, setSettings] = useState<any>(null);
  useEffect(() => {
    const load = () => settingsApi.get().then(setSettings).catch(() => {});
    load();
    window.addEventListener('shop-settings-updated', load);
    return () => window.removeEventListener('shop-settings-updated', load);
  }, []);
  return settings;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');

  useEffect(() => {
    if (!token || !user) {
      navigate('/login');
    }
  }, [token, user, navigate]);

  if (!token || !user) {
    return null;
  }

  return <>{children}</>;
}

function Layout({ children }: { children: React.ReactNode }) {
  const shop = useShopSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    window.addEventListener('user-updated', update);
    return () => window.removeEventListener('user-updated', update);
  }, []);
  // La sessione salvata può essere precedente all'immagine: la rilegge dal server
  useEffect(() => {
    api.get('/api/auth/me').then(({ data }) => { localStorage.setItem('user', JSON.stringify(data)); refresh((n) => n + 1); }).catch(() => {});
  }, []);
  const user: User = JSON.parse(localStorage.getItem('user') || '{}');
  const isAdmin = rolesOf(user).includes('ADMIN');
  const navClass = (path: string) =>
    `relative pb-0.5 text-sm font-semibold transition ${
      location.pathname === path
        ? 'text-cyan-700 after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-full after:rounded-full after:bg-cyan-600'
        : 'text-gray-700 hover:text-gray-900'
    }`;

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 h-16">
            <button onClick={() => navigate('/')} className="flex items-center gap-3 shrink-0">
              {shop?.logoBase64 || shop?.logoUrl ? (
                <img src={shop.logoBase64 || shop.logoUrl} alt={shop.name || ''} className="h-10 w-auto max-w-[160px] object-contain" />
              ) : (
                <h1 className="text-lg font-bold text-gray-900 leading-tight text-left">
                  {shop?.name || 'Centro Riparazioni'}
                  {shop?.phone && <span className="block text-[11px] font-normal text-slate-500">{shop.phone}</span>}
                </h1>
              )}
            </button>
            <div className="flex-1 min-w-0 hidden md:block"><GlobalSearch /></div>
            <nav className="flex items-center gap-4 shrink-0">
              <button onClick={() => navigate('/')} className={navClass('/')}>Dashboard</button>
              <button onClick={() => navigate('/checkin')} className={navClass('/checkin')}>Check-in</button>
              <button onClick={() => navigate('/clienti')} className={navClass('/clienti')}>Clienti</button>
              {isAdmin && (
                <>
                  <button onClick={() => navigate('/utenti')} className={navClass('/utenti')}>Account</button>
                  <button onClick={() => navigate('/impostazioni')} className={navClass('/impostazioni')}>Impostazioni</button>
                </>
              )}
              <StationControl />
              <div className="flex items-center gap-3 pl-4 border-l border-gray-200">
                <Avatar user={user} className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-bold" />
                <div className="text-sm text-right">
                  <div className="font-medium text-gray-900">{user.name} {user.surname}</div>
                  <div className="text-gray-500 text-xs">{roleSummary(user)}</div>
                </div>
                <button onClick={handleLogout} className="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors">Esci</button>
              </div>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout>
                <DashboardPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/checkin"
          element={
            <ProtectedRoute>
              <Layout>
                <CheckinPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/lab/:id"
          element={
            <ProtectedRoute>
              <Layout>
                <LabPage />
              </Layout>
            </ProtectedRoute>
          }
        />
        
        <Route path="/utenti" element={<ProtectedRoute><AdminRoute><Layout><UsersPage /></Layout></AdminRoute></ProtectedRoute>} />
        <Route path="/clienti" element={<ProtectedRoute><Layout><CustomersPage /></Layout></ProtectedRoute>} />
        <Route path="/clienti/:id" element={<ProtectedRoute><Layout><CustomersPage /></Layout></ProtectedRoute>} />
        <Route path="/impostazioni" element={<ProtectedRoute><AdminRoute><Layout><SettingsPage /></Layout></AdminRoute></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
