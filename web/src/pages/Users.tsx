import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice } from '../components/shell';
import { useToast } from '../components/Toast';
import { Confirm } from '../components/Modal';
import { IconUsers, IconPlus, IconTrash, IconRefresh } from '../components/Icons';

interface User {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'editor' | 'viewer';
  is_active: number;
  last_login_at: string | null;
  created_at: string;
}

const ROLE_HELP: Record<string, string> = {
  admin: 'Everything, including Meta connection, settings and users.',
  editor: 'Create posters, campaigns and posts; publish.',
  viewer: 'Read-only access to designs, drafts and reports.',
};

export default function Users() {
  usePageTitle('Users & roles');
  const { brand, user } = useSession();
  const toast = useToast();
  const [users, setUsers] = useState<User[] | null>(null);
  const [temp, setTemp] = useState<{ email: string; password: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState<User | null>(null);

  const load = () => api.get<{ users: User[] }>('/api/auth/users').then((r) => setUsers(r.users)).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, []);

  const update = async (id: number, patch: Record<string, unknown>) => {
    try {
      await api.patch(`/api/auth/users/${id}`, patch);
      await load();
      toast('User updated', 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    }
  };

  const resetPassword = async (target: User) => {
    try {
      const res = await api.post<{ temporaryPassword: string }>(`/api/auth/users/${target.id}/reset-password`);
      setTemp({ email: target.email, password: res.temporaryPassword });
      setConfirmReset(null);
    } catch (e: any) {
      toast(e.message, 'err');
    }
  };

  return (
    <>
      <TopBar brand={brand} back="/" title="Users & roles" subtitle="Access control" />
      <main className="page stack">
        <Notice>
          <IconUsers />
          <span>New accounts must change their password at first sign-in. Passwords are stored as scrypt hashes and never logged.</span>
        </Notice>

        <NewUserForm onCreated={(t) => { load(); if (t) setTemp(t); }} />

        {!users ? <Loading rows={4} /> : (
          <div className="card tight" style={{ padding: 0 }}>
            <div className="list">
              {users.map((u) => (
                <div key={u.id} className="stack sm" style={{ padding: '12px 14px', borderBottom: '1px solid var(--line-soft)' }}>
                  <div className="row between">
                    <div>
                      <strong style={{ fontSize: '0.9rem' }}>{u.name}{u.id === user?.id ? ' (you)' : ''}</strong>
                      <div className="meta-line"><span>{u.email}</span>{u.last_login_at ? <span>last in {u.last_login_at.slice(0, 10)}</span> : <span>never signed in</span>}</div>
                    </div>
                    <span className={`badge ${u.is_active ? 'ok' : 'warn'}`}>{u.is_active ? u.role : 'disabled'}</span>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <select value={u.role} onChange={(e) => update(u.id, { role: e.target.value })} disabled={u.id === user?.id} style={{ flex: 1 }}>
                      <option value="admin">admin</option>
                      <option value="editor">editor</option>
                      <option value="viewer">viewer</option>
                    </select>
                    <button className="btn sm" onClick={() => update(u.id, { isActive: !u.is_active })} disabled={u.id === user?.id}>
                      {u.is_active ? 'Disable' : 'Enable'}
                    </button>
                    <button className="icon-btn" aria-label="Reset password" onClick={() => setConfirmReset(u)}><IconRefresh size={16} /></button>
                  </div>
                  <p className="hint" style={{ margin: 0 }}>{ROLE_HELP[u.role]}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {temp ? (
        <div className="overlay" onClick={() => setTemp(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Temporary password</h2>
            <p style={{ fontSize: '0.88rem' }}>Share this once with <strong>{temp.email}</strong>. It cannot be shown again and must be changed at first sign-in.</p>
            <div className="card" style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '1.05rem', letterSpacing: '0.06em' }}>{temp.password}</div>
            <button className="btn primary block" style={{ marginTop: 14 }} onClick={() => { navigator.clipboard?.writeText(temp.password); toast('Copied', 'ok'); }}>Copy password</button>
            <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => setTemp(null)}>Done</button>
          </div>
        </div>
      ) : null}

      <Confirm
        open={Boolean(confirmReset)}
        title="Reset this password?"
        message={`A new temporary password will be generated for ${confirmReset?.email}. Their current session stays valid until it expires.`}
        confirmLabel="Generate new password"
        onConfirm={() => confirmReset && resetPassword(confirmReset)}
        onCancel={() => setConfirmReset(null)}
      />
    </>
  );
}

function NewUserForm({ onCreated }: { onCreated: (temp: { email: string; password: string } | null) => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ temporaryPassword?: string }>('/api/auth/users', { name, email, role });
      onCreated(res.temporaryPassword ? { email, password: res.temporaryPassword } : null);
      setName(''); setEmail(''); setOpen(false);
      toast('User created', 'ok');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return <button className="btn primary block" onClick={() => setOpen(true)}><IconPlus size={16} /> Add a user</button>;
  }

  return (
    <form className="card stack sm" onSubmit={submit}>
      <strong style={{ fontSize: '0.92rem' }}>New user</strong>
      <div className="field"><label htmlFor="uname">Name</label><input id="uname" required value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="field"><label htmlFor="uemail">Email</label><input id="uemail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div className="field">
        <label htmlFor="urole">Role</label>
        <select id="urole" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="editor">editor</option>
          <option value="viewer">viewer</option>
          <option value="admin">admin</option>
        </select>
        <span className="hint">{ROLE_HELP[role]}</span>
      </div>
      {error ? <Notice kind="err">{error}</Notice> : null}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn ghost grow" onClick={() => setOpen(false)}>Cancel</button>
        <button type="submit" className="btn primary grow" disabled={busy}>{busy ? 'Creating…' : 'Create user'}</button>
      </div>
    </form>
  );
}
