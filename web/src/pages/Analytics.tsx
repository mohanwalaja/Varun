import React, { useEffect, useState } from 'react';
import { api, fmtDate } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice } from '../components/shell';
import { useToast } from '../components/Toast';
import { IconChart, IconInfo, IconFacebook, IconInstagram } from '../components/Icons';

export default function Analytics() {
  usePageTitle('Analytics');
  const { brand, user } = useSession();
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get<any>('/api/analytics').then(setData).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, []);

  const refresh = async () => {
    setBusy(true);
    try {
      const res = await api.post<any>('/api/analytics/refresh');
      await load();
      toast(`Refreshed insights for ${res.refreshed} post(s)`, 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar brand={brand} back="/" title="Analytics" subtitle="Only data the platforms return" />
      <main className="page stack">
        {!data ? <Loading rows={4} /> : (
          <>
            <div className="grid three">
              <Stat value={data.posts.published} label="Published" />
              <Stat value={data.posts.scheduled} label="Scheduled" />
              <Stat value={data.posts.failed} label="Failed" />
            </div>

            <Notice>
              <IconInfo />
              <span>{data.insightsNote}</span>
            </Notice>

            {user?.role === 'admin' ? (
              <button className="btn sm" onClick={refresh} disabled={busy}><IconChart size={14} /> {busy ? 'Refreshing…' : 'Refresh insights from Meta'}</button>
            ) : null}

            <PlatformCard
              title="Instagram"
              icon={<IconInstagram />}
              data={data.platformMetrics.instagram}
              counts={data.targets.byPlatform.instagram}
            />
            <PlatformCard
              title="Facebook"
              icon={<IconFacebook />}
              data={data.platformMetrics.facebook}
              counts={data.targets.byPlatform.facebook}
            />

            <section className="stack sm">
              <h2 style={{ fontSize: '1rem' }}>Campaign performance</h2>
              {data.campaigns.length === 0 ? <p className="hint">No campaigns yet.</p> : (
                <div className="card tight" style={{ padding: 0 }}>
                  <div className="list">
                    {data.campaigns.map((c: any) => (
                      <div key={c.id} className="list-item" style={{ cursor: 'default', padding: '10px 14px' }}>
                        <div className="main">
                          <strong>{c.name}</strong>
                          <span>{c.items} posters · {c.posts} posts</span>
                        </div>
                        <span className="badge ok">{c.published} published</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="stack sm">
              <h2 style={{ fontSize: '1rem' }}>Publishing timeline</h2>
              {data.timeline.length === 0 ? <p className="hint">Nothing published yet.</p> : (
                <div className="card tight">
                  {data.timeline.map((t: any) => {
                    const max = Math.max(...data.timeline.map((x: any) => Number(x.posts)), 1);
                    return (
                      <div key={t.day} className="row" style={{ gap: 10, marginBottom: 6 }}>
                        <span style={{ fontSize: '0.72rem', width: 74, color: 'var(--text-3)' }}>{fmtDate(t.day, { year: undefined })}</span>
                        <div className="progress grow"><span style={{ width: `${(Number(t.posts) / max) * 100}%` }} /></div>
                        <span style={{ fontSize: '0.72rem', width: 20, textAlign: 'right' }}>{t.posts}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="stack sm">
              <h2 style={{ fontSize: '1rem' }}>Recent activity</h2>
              <div className="card tight" style={{ padding: 0 }}>
                <div className="list">
                  {data.recentTargets.map((t: any, i: number) => (
                    <div key={i} className="list-item" style={{ cursor: 'default', padding: '10px 14px' }}>
                      <div className="main">
                        <strong>{t.title || t.platform}</strong>
                        <span>{t.published_at ? fmtDate(t.published_at) : t.error_message || t.status}</span>
                      </div>
                      <span className={`badge ${t.status === 'published' ? 'ok' : 'err'}`}>{t.platform}</span>
                    </div>
                  ))}
                  {data.recentTargets.length === 0 ? <div style={{ padding: 14 }} className="hint">No publishing attempts yet.</div> : null}
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return <div className="stat"><span className="value">{value}</span><span className="label">{label}</span></div>;
}

function PlatformCard({ title, icon, data, counts }: { title: string; icon: React.ReactNode; data: Record<string, number | null>; counts?: { published: number; failed: number } }) {
  const entries = Object.entries(data);
  return (
    <div className="card stack sm">
      <div className="row between">
        <strong className="row" style={{ gap: 8, fontSize: '0.95rem' }}>{icon} {title}</strong>
        {counts ? <span className="meta-line">{counts.published} published · {counts.failed} failed</span> : null}
      </div>
      <div className="grid two">
        {entries.map(([metric, value]) => (
          <div key={metric} className="stat">
            <span className="value" style={{ fontSize: '1.25rem' }}>{value === null ? '—' : Number(value).toLocaleString()}</span>
            <span className="label">{metric}</span>
          </div>
        ))}
      </div>
      {entries.every(([, v]) => v === null) ? (
        <p className="hint" style={{ margin: 0 }}>The platform has not returned these metrics yet for published posts.</p>
      ) : null}
    </div>
  );
}
