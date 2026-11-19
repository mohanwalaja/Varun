import React, { useState } from 'react';
import { api, ApiError } from '../lib/api';
import { IconShield } from '../components/Icons';

export default function Login({ brand, onSignedIn }: { brand: { brand_name: string; logo_path: string | null } | null; onSignedIn: (user: any) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ user: any }>('/api/auth/login', { email: email.trim(), password });
      onSignedIn(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          {brand?.logo_path ? (
            <img src={brand.logo_path} alt="ASTRO SIVAM" style={{ height: 62, width: 'auto', maxWidth: 200, objectFit: 'contain' }} />
          ) : (
            <div className="mark">AS</div>
          )}
          <div>
            <h1>{brand?.brand_name || 'ASTRO SIVAM'}</h1>
            <p>Marketing Studio · Administrator sign in</p>
          </div>
        </div>

        <form className="card stack" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@astrosivam.com"
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          {error ? <div className="notice err" role="alert">{error}</div> : null}
          <button className="btn primary block" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <div className="row" style={{ gap: 8, color: 'var(--text-3)', fontSize: '0.76rem' }}>
            <IconShield size={15} />
            <span>Session cookies are http-only. Credentials are checked server-side with scrypt hashing.</span>
          </div>
        </form>

        <p style={{ textAlign: 'center', marginTop: 16, fontSize: '0.74rem', color: 'var(--text-3)' }}>
          The initial administrator password is printed once at first boot
          (<code>data/studio-admin-credentials.txt</code>) or supplied with <code>ADMIN_PASSWORD</code>.
        </p>
      </div>
    </div>
  );
}
