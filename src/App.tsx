import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import GlobalSearch from './components/GlobalSearch';
import api, { settingsApi } from './services/api';
import Avatar from './components/Avatar';
import IdleLogout from './components/IdleLogout';
import { endSession, isStationPc, remaining } from './services/session';
import ThemeToggle from './components/ThemeToggle';
import StationControl from './components/Station';
import type { User } from './types';

// Ogni pagina si scarica solo quando serve (il login resta leggero)
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ArchivePage = lazy(() => import('./pages/ArchivePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const CheckinPage = lazy(() => import('./pages/CheckinPage'));
const LabPage = lazy(() => import('./pages/LabPage'));
const UsersPage = lazy(() => import('./pages/UsersPage'));
const CustomersPage = lazy(() => import('./pages/CustomersPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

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
  // Riaprendo il browser di una postazione dopo oltre 30 secondi serve un nuovo accesso
  if (isStationPc() && remaining() <= 0) endSession();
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
  const [weak, setWeak] = useState<string[]>([]);
  const user: User = JSON.parse(localStorage.getItem('user') || '{}');
  const isAdmin = rolesOf(user).includes('ADMIN');
  const navClass = (path: string) =>
    `rounded-md px-3 py-2 text-left text-sm font-semibold transition ${
      (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path))
        ? 'bg-cyan-50 text-cyan-700'
        : 'text-gray-700 hover:bg-gray-100'
    }`;

  useEffect(() => {
    if (isAdmin) api.get('/api/auth/weak-accounts').then((r) => setWeak(r.data)).catch(() => {});
  }, [isAdmin, location.pathname === '/utenti']);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 md:flex">
      {/* Menu laterale */}
      <aside className="flex shrink-0 flex-col gap-4 border-b border-gray-200 bg-white p-4 md:sticky md:top-0 md:h-screen md:w-56 md:overflow-y-auto md:border-b-0 md:border-r">
        <button onClick={() => navigate('/')} className="text-left">
          {shop?.logoBase64 || shop?.logoUrl ? (
            <img src={shop.logoBase64 || shop.logoUrl} alt={shop.name || ''} className="shop-logo h-12 w-auto max-w-full object-contain" />
          ) : (
            <h1 className="text-lg font-bold text-gray-900 leading-tight">
              {shop?.name || 'Centro Riparazioni'}
              {shop?.phone && <span className="block text-[11px] font-normal text-slate-500">{shop.phone}</span>}
            </h1>
          )}
        </button>
        <nav className="flex flex-wrap gap-1 md:flex-col">
          <button onClick={() => navigate('/')} className={navClass('/')}>Dashboard</button>
          <button onClick={() => navigate('/checkin')} className={navClass('/checkin')}>Check-in</button>
          <button onClick={() => navigate('/storico')} className={navClass('/storico')}>Storico</button>
          <button onClick={() => navigate('/clienti')} className={navClass('/clienti')}>Clienti</button>
          {isAdmin && (
            <>
              <button onClick={() => navigate('/utenti')} className={navClass('/utenti')}>Account</button>
              <button onClick={() => navigate('/impostazioni')} className={navClass('/impostazioni')}>Impostazioni</button>
            </>
          )}
        </nav>
        <div className="space-y-3 border-t border-gray-200 pt-4 md:mt-auto">
          <div className="flex items-center gap-3">
            <Avatar user={user} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold" />
            <div className="min-w-0 text-sm">
              <div className="truncate font-medium text-gray-900">{user.name} {user.surname}</div>
              <div className="text-gray-500 text-xs">{roleSummary(user)}</div>
            </div>
          </div>
          <button onClick={handleLogout} className="w-full px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors">Esci</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Barra superiore */}
        <header className="flex h-16 items-center gap-4 border-b border-gray-200 bg-white px-6">
          <div className="min-w-0 flex-1"><GlobalSearch /></div>
          <ThemeToggle />
          <StationControl />
          <IdleLogout />
        </header>

        {weak.length > 0 && (
          <div role="alert" className="border-b border-amber-300 bg-amber-50 px-6 py-2 text-sm font-semibold text-amber-900">
            Password di prova ancora in uso per: {weak.join(', ')}. Cambiala o archivia l’account dalla pagina Account.
          </div>
        )}

        {/* Main Content */}
        <main className="px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="p-8 text-center text-gray-500">Caricamento…</div>}>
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
        <Route path="/storico" element={<ProtectedRoute><Layout><ArchivePage /></Layout></ProtectedRoute>} />
        <Route path="/clienti" element={<ProtectedRoute><Layout><CustomersPage /></Layout></ProtectedRoute>} />
        <Route path="/clienti/:id" element={<ProtectedRoute><Layout><CustomersPage /></Layout></ProtectedRoute>} />
        <Route path="/impostazioni" element={<ProtectedRoute><AdminRoute><Layout><SettingsPage /></Layout></AdminRoute></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
