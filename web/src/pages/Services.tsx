import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Service, fmtDate } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice, Empty } from '../components/shell';
import { IconStar, IconRefresh, IconChevron, IconWand } from '../components/Icons';

export default function Services() {
  usePageTitle('ASTRO SIVAM services');
  const { brand, user } = useSession();
  const navigate = useNavigate();
  const [services, setServices] = useState<Service[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => api.get<{ services: Service[] }>('/api/catalog/services').then((r) => setServices(r.services)).catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const refresh = async () => {
    setImporting(true);
    setError(null);
    try {
      const res = await api.post<any>('/api/catalog/import/site', { mode: 'auto' });
      setImportResult(res.report);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setImporting(false);
    }
  };

  const grouped = useMemo(() => {
    const map = new Map<string, Service[]>();
    for (const s of services || []) {
      const key = s.category === 'free' ? 'Free tools' : s.category === 'included' ? 'Included with every report' : s.category === 'content' ? 'Guides' : 'Paid reports';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return [...map.entries()];
  }, [services]);

  return (
    <>
      <TopBar brand={brand} back="/" title="Services" subtitle="Imported from astrosivam.com" />
      <main className="page stack">
        <div className="card highlight stack sm">
          <div className="row between">
            <div>
              <strong style={{ fontSize: '0.95rem' }}>Website source of truth</strong>
              <p className="meta-line" style={{ margin: '4px 0 0' }}>{services?.[0]?.source_url || 'https://astrosivam.com'}</p>
            </div>
            {user?.role === 'admin' ? (
              <button className="btn sm" onClick={refresh} disabled={importing}>
                <IconRefresh size={15} /> {importing ? 'Refreshing…' : 'Refresh'}
              </button>
            ) : null}
          </div>
          {importing ? <div className="progress"><span style={{ width: '60%' }} /></div> : null}
          {importResult ? (
            <div className="notice ok">
              <span>
                Import finished — {importResult.services?.found ?? 0} services found, {importResult.services?.updated ?? 0} updated,{' '}
                {importResult.services?.created ?? 0} new. Logo: {importResult.logo?.status || 'unchanged'}.
              </span>
            </div>
          ) : null}
          {error ? <div className="notice err">{error}</div> : null}
          {importResult?.warnings?.length ? (
            <div className="notice warn">
              <span>{importResult.warnings.join(' ')}</span>
            </div>
          ) : null}
        </div>

        {!services ? <Loading rows={5} /> : services.length === 0 ? (
          <Empty icon={<IconStar />} title="No services imported yet">
            Run the website import from Admin Settings, or add a service manually.
          </Empty>
        ) : (
          grouped.map(([group, list]) => (
            <section key={group} className="stack sm">
              <h2 style={{ fontSize: '1rem' }}>{group}</h2>
              <div className="card tight" style={{ padding: 0 }}>
                <div className="list">
                  {list.map((s) => (
                    <button key={s.id} className="list-item" style={{ padding: '12px 14px' }} onClick={() => navigate(`/services/${s.slug}`)}>
                      <div className="main">
                        <strong>{s.name}</strong>
                        <span>{s.price_label || 'Free'} · {s.eyebrow || s.category}</span>
                        {s.imported_at ? <span style={{ fontSize: '0.68rem', color: 'var(--text-3)' }}>Checked {fmtDate(s.imported_at)}</span> : null}
                      </div>
                      <IconChevron className="chev" />
                    </button>
                  ))}
                </div>
              </div>
            </section>
          ))
        )}

        <div className="notice">
          <IconWand />
          <span>Each service carries its real features, price label, official URL and hashtags — the studio never invents marketing claims.</span>
        </div>
      </main>
    </>
  );
}
