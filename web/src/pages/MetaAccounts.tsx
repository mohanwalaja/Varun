import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice, Empty } from '../components/shell';
import { useToast } from '../components/Toast';
import { Confirm } from '../components/Modal';
import { IconFacebook, IconInstagram, IconShield, IconWarning, IconRefresh, IconTrash, IconLink } from '../components/Icons';

interface Status {
  config: {
    configured: boolean;
    appId: string | null;
    graphVersion: string;
    redirectUri: string;
    scopes: string[];
    missing: string[];
    requirements: string[];
  };
  accounts: { id: number; platform: string; name: string; username: string | null; accountId: string; connected: boolean; lastError: string | null }[];
}

export default function MetaAccounts() {
  usePageTitle('Meta accounts');
  const { brand, user } = useSession();
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get<Status>('/api/meta/status').then(setStatus).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, []);

  const connect = async () => {
    setBusy(true);
    try {
      const res = await api.get<{ authUrl: string }>('/api/meta/connect');
      window.location.href = res.authUrl;
    } catch (e: any) {
      toast(e.message, 'err');
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar brand={brand} back="/" title="Meta accounts" subtitle="Official Graph API connection" />
      <main className="page stack">
        {!status ? <Loading rows={4} /> : (
          <>
            {!status.config.configured ? (
              <Notice kind="warn">
                <IconWarning />
                <span>
                  Meta publishing is not configured. Add <code>META_APP_ID</code> and <code>META_APP_SECRET</code> in Admin Settings → Meta (or the
                  server environment) to enable the official connect flow. Nothing is simulated — the studio will not fake a publish result.
                </span>
              </Notice>
            ) : null}

            <div className="card stack sm">
              <strong style={{ fontSize: '0.95rem' }}>Connect your accounts</strong>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>
                Authorise once with Facebook Login for Business. The studio stores an encrypted Page token on the server and never exposes it to the
                browser.
              </p>
              <button className="btn primary block" onClick={connect} disabled={busy || !status.config.configured}>
                <IconFacebook size={17} /> {status.config.configured ? 'Connect Meta account' : 'Configure Meta app first'}
              </button>
              <div className="meta-line">
                <span>Graph {status.config.graphVersion}</span>
                <span>Redirect: {status.config.redirectUri}</span>
              </div>
            </div>

            <section className="stack sm">
              <h2 style={{ fontSize: '1rem' }}>Connected accounts</h2>
              {status.accounts.length === 0 ? (
                <Empty icon={<IconLink />} title="No accounts connected">
                  Connect a Facebook Page with a linked Instagram Professional account to enable one-tap publishing.
                </Empty>
              ) : (
                <div className="card tight" style={{ padding: 0 }}>
                  <div className="list">
                    {status.accounts.map((a) => (
                      <div key={a.id} className="list-item" style={{ cursor: 'default', padding: '12px 14px' }}>
                        <span className="thumb" style={{ display: 'grid', placeItems: 'center', background: 'var(--ink-4)' }}>
                          {a.platform === 'facebook' ? <IconFacebook /> : <IconInstagram />}
                        </span>
                        <div className="main">
                          <strong>{a.name}</strong>
                          <span>{a.platform === 'instagram' ? `@${a.username || a.accountId}` : `Page ${a.accountId}`}</span>
                        </div>
                        <button className="icon-btn" aria-label="Disconnect" onClick={() => setRemoving(a.id)}><IconTrash size={16} /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <div className="card stack sm">
              <strong style={{ fontSize: '0.9rem' }}><IconShield size={15} /> Requirements & permissions</strong>
              <ul className="help-list">
                {status.config.requirements.map((r) => <li key={r}>{r}</li>)}
              </ul>
              <div className="chip-row" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
                {status.config.scopes.map((s) => <span key={s} className="chip">{s}</span>)}
              </div>
            </div>

            {status.config.missing.length ? (
              <Notice kind="err">Missing configuration: {status.config.missing.join(', ')}</Notice>
            ) : null}
          </>
        )}
      </main>

      <Confirm
        open={removing !== null}
        title="Disconnect this account?"
        message="Publishing will stop for this platform until you connect it again. Published posts keep their history."
        confirmLabel="Disconnect"
        danger
        onConfirm={async () => {
          try {
            await api.del(`/api/meta/accounts/${removing}`);
            toast('Account disconnected', 'ok');
            await load();
          } catch (e: any) {
            toast(e.message, 'err');
          } finally {
            setRemoving(null);
          }
        }}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
