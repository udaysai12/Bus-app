import React, { useState } from 'react';
import { apiClient } from '../api/client';

interface Props {
  onSuccess: () => void;
}

export const LoginPage: React.FC<Props> = ({ onSuccess }) => {
  const [identifier, setIdentifier] = useState('admin@lsdtravels.com');
  const [password, setPassword] = useState('Admin@12345');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login', { identifier, password });
      const { user, tokens } = res.data.data;
      if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
        setError('Administrator privileges are required to access this console.');
        return;
      }
      localStorage.setItem('lsd_admin_token', tokens.accessToken);
      onSuccess();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Sign in failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <form className="card" style={{ width: '100%', maxWidth: 400 }} onSubmit={handleSubmit}>
        <div className="brand-badge">LSD TRAVELS ADMIN</div>
        <h2 style={{ fontFamily: 'Manrope, sans-serif', marginTop: 0 }}>Operations Sign In</h2>
        {error && (
          <p style={{ color: '#D84040', fontSize: 13, fontWeight: 600 }}>{error}</p>
        )}
        <label style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>Admin Email</label>
        <input
          className="input"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
        />
        <label style={{ display: 'block', margin: '14px 0 6px', fontSize: 13 }}>Password</label>
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button
          className="btn-primary"
          style={{ width: '100%', marginTop: 18 }}
          type="submit"
          disabled={loading}
        >
          {loading ? 'Signing in...' : 'Sign In to Console'}
        </button>
      </form>
    </div>
  );
};
