import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, Festival, Service, fmtDate } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Empty } from '../components/shell';
import { FORMAT_OPTIONS } from '../lib/designs';
import { IconStar, IconFlame, IconCalendar, IconChevron, IconSparkle } from '../components/Icons';

type Mode = 'service' | 'festival' | 'special';

export default function Create() {
  usePageTitle('Create a poster');
  const { brand } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<Mode>((params.get('mode') as Mode) || 'service');
  const [format, setFormat] = useState(params.get('format') || 'ig_portrait');
  const [services, setServices] = useState<Service[] | null>(null);
  const [festivals, setFestivals] = useState<Festival[] | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    api.get<{ services: Service[] }>('/api/catalog/services').then((r) => setServices(r.services)).catch(() => setServices([]));
    api.get<{ festivals: Festival[] }>('/api/catalog/festivals').then((r) => setFestivals(r.festivals)).catch(() => setFestivals([]));
  }, []);

  const list = useMemo(() => {
    if (mode === 'service') {
      return (services || [])
        .filter((s) => !query || `${s.name} ${s.summary || ''}`.toLowerCase().includes(query.toLowerCase()))
        .map((s) => ({
          key: `service-${s.id}`,
          id: s.id,
          type: 'service' as const,
          title: s.name,
          sub: `${s.eyebrow || s.category} · ${s.price_label || 'Free'}`,
        }));
    }
    const filtered = (festivals || []).filter((f) => {
      const isSpecial = f.kind === 'international' || f.kind === 'observance';
      if (mode === 'festival' && isSpecial) return false;
      if (mode === 'special' && !isSpecial) return false;
      return !query || f.name.toLowerCase().includes(query.toLowerCase());
    });
    return filtered
      .map((f) => ({
        key: `festival-${f.id}`,
        id: f.id,
        type: (f.kind === 'international' || f.kind === 'observance' ? 'special' : 'festival') as 'festival' | 'special',
        title: f.name,
        sub: [f.calendar_date ? fmtDate(f.calendar_date) : f.date_rule || `${f.month}/—`, f.region || ''].filter(Boolean).join(' · '),
        sortKey: f.calendar_date || `${new Date().getFullYear()}-${String(f.month).padStart(2, '0')}-${String(f.day || 0).padStart(2, '0')}`,
      }))
      .sort((a, b) => String(a.sortKey).localeCompare(String(b.sortKey)));
  }, [mode, services, festivals, query]);

  const go = (type: string, id: number) => navigate(`/gallery/${type}/${id}?format=${format}`);

  return (
    <>
      <TopBar brand={brand} title="Create" subtitle="Choose the occasion, then a design" />
      <main className="page stack">
        <div className="tabs">
          <button className={mode === 'service' ? 'active' : ''} onClick={() => setMode('service')}>
            <IconStar size={15} /> Services
          </button>
          <button className={mode === 'festival' ? 'active' : ''} onClick={() => setMode('festival')}>
            <IconFlame size={15} /> Festivals
          </button>
          <button className={mode === 'special' ? 'active' : ''} onClick={() => setMode('special')}>
            <IconCalendar size={15} /> Special days
          </button>
        </div>

        <div className="field">
          <label htmlFor="q">Search</label>
          <input
            id="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === 'service' ? 'Search services…' : 'Search festivals and days…'}
            inputMode="search"
          />
        </div>

        <div className="field">
          <label>Poster format</label>
          <div className="chip-row">
            {FORMAT_OPTIONS.map((f) => (
              <button key={f.key} className={`chip ${format === f.key ? 'active' : ''}`} onClick={() => setFormat(f.key)}>
                {f.label} <span style={{ opacity: 0.6, fontWeight: 600 }}>{f.dims}</span>
              </button>
            ))}
          </div>
        </div>

        {!services || !festivals ? <Loading rows={5} /> : list.length === 0 ? (
          <Empty icon={<IconSparkle />} title="Nothing matches that search">Try a shorter word, or add a custom occasion from the Festivals page.</Empty>
        ) : (
          <div className="card tight" style={{ padding: 0 }}>
            <div className="list">
              {list.map((item) => (
                <button key={item.key} className="list-item" onClick={() => go(item.type, item.id)} style={{ padding: '12px 14px' }}>
                  <div className="main">
                    <strong>{item.title}</strong>
                    <span>{item.sub}</span>
                  </div>
                  <IconChevron className="chev" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="notice">
          <IconSparkle />
          <span>
            Every occasion opens <strong>50 art-directed design concepts</strong> — ten families of five. Pick one to open the editor with AI
            captions and hashtags ready.
          </span>
        </div>
      </main>
    </>
  );
}
