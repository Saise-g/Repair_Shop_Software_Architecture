import { useEffect } from 'react';
import api from '../services/api';
import ThemeToggle from '../components/ThemeToggle';
import StationControl from '../components/Station';
import { touch, setIdleSeconds } from '../services/session';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../services/api';

export default function LoginPage() {
  const [shop, setShop] = useState<{ name: string; logo: string | null } | null>(null);
  useEffect(() => {
    api.get('/api/settings/public').then((r) => { setIdleSeconds(r.data.idleSeconds); setShop(r.data); }).catch(() => setShop({ name: 'Centro Riparazioni', logo: null }));
  }, []);
  const navigate = useNavigate();
  const [mode, setMode] = useState<'credentials' | 'barcode'>('barcode');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [barcode, setBarcode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authApi.login({ username, password });
      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));
      touch();
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Credenziali non valide');
    } finally {
      setLoading(false);
    }
  };

  const handleBarcodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authApi.loginWithBarcode(barcode);
      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));
      touch();
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Barcode non valido');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-md p-8">
        <div className="text-center mb-8">
          {shop?.logo
            ? <img src={shop.logo} alt={shop.name} className="shop-logo mx-auto mb-3 max-h-24 max-w-full object-contain" />
            : <h1 className="text-3xl font-bold text-gray-900 mb-2 min-h-9">{shop?.name}</h1>}
          <p className="text-gray-600">Accedi al sistema gestionale</p>
        </div>

        {/* Toggle modalità login */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setMode('credentials')}
            className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors ${
              mode === 'credentials'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Username & Password
          </button>
          <button
            onClick={() => setMode('barcode')}
            className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors ${
              mode === 'barcode'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Barcode
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
            {error}
          </div>
        )}

        {mode === 'credentials' ? (
          <form onSubmit={handleCredentialsLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Inserisci username"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Inserisci password"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 px-4 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Accesso in corso...' : 'Accedi'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleBarcodeLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Scansiona Badge
              </label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Scansiona o inserisci barcode"
                autoFocus
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 px-4 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Accesso in corso...' : 'Accedi'}
            </button>
          </form>
        )}
      </div>
      <ThemeToggle className="fixed right-4 top-4 bg-white" />
      <StationControl loginScreen />
    </div>
  );
}
