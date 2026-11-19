import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Festival, fmtDate, fmtDateTime } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Empty } from '../components/shell';
import { IconCalendar, IconLayers, IconClock, IconChevron } from '../components/Icons';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Calendar() {
  usePageTitle('Festival calendar');
  const { brand } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [festivals, setFestivals] = useState<Festival[] | null>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    api.get<{ festivals: Festival[] }>(`/api/catalog/festivals?year=${year}`).then((r) => setFestivals(r.festivals)).catch((e) => toast(e.message, 'err'));
    api.get<{ posts: any[] }>('/api/posts?status=scheduled,published').then((r) => setPosts(r.posts)).catch(() => {});
  }, [year, toast]);

  /** date string → events on that day */
  const byDate = useMemo(() => {
    const map = new Map<string, { kind: 'indian' | 'tamil' | 'special' | 'custom' | 'post'; label: string; id?: number; type?: string; verified?: boolean; postId?: number }[]>();
    const push = (date: string, entry: any) => {
      if (!map.has(date)) map.set(date, []);
      map.get(date)!.push(entry);
    };
    for (const f of festivals || []) {
      const relevant = f.dates.filter((d) => d.year === year);
      const seen = new Set<string>();
      for (const d of relevant) {
        const date = String(d.calendar_date).slice(0, 10);
        if (seen.has(date)) continue;
        seen.add(date);
        push(date, {
          kind: f.kind === 'international' || f.kind === 'observance' ? 'special' : (f.kind as any),
          label: f.name,
          id: f.id,
          type: f.kind === 'international' || f.kind === 'observance' ? 'special' : 'festival',
          verified: Boolean(d.is_verified || f.is_verified),
        });
      }
      if (!relevant.length && f.calendar_date && String(f.calendar_date).startsWith(String(year))) {
        const date = String(f.calendar_date).slice(0, 10);
        push(date, {
          kind: f.kind === 'international' || f.kind === 'observance' ? 'special' : (f.kind as any),
          label: f.name,
          id: f.id,
          type: f.kind === 'international' || f.kind === 'observance' ? 'special' : 'festival',
          verified: f.is_verified,
        });
      }
    }
    for (const p of posts) {
      const when = p.scheduled_at || p.published_at;
      if (!when) continue;
      const date = String(when).slice(0, 10);
      push(date, { kind: 'post', label: `${p.status === 'published' ? 'Published' : 'Scheduled'}: ${p.title || 'Post'}`, postId: p.id });
    }
    return map;
  }, [festivals, posts, year]);

  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const startPad = first.getDay();
    const total = new Date(year, month + 1, 0).getDate();
    const out: (null | { day: number; date: string; events: any[] })[] = [];
    for (let i = 0; i < startPad; i += 1) out.push(null);
    for (let d = 1; d <= total; d += 1) {
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      out.push({ day: d, date, events: byDate.get(date) || [] });
    }
    return out;
  }, [year, month, byDate]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const monthFestivals = [...byDate.entries()]
    .filter(([date]) => date.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`))
    .sort((a, b) => a[0].localeCompare(b[0]));

  const selectedEvents = selected ? byDate.get(selected) || [] : [];

  return (
    <>
      <TopBar brand={brand} back="/" title="Festival calendar" subtitle={`${year}`} />
      <main className="page stack">
        <div className="row between">
          <button className="btn sm" onClick={() => { if (month === 0) { setMonth(11); setYear(year - 1); } else setMonth(month - 1); }}>←</button>
          <div style={{ textAlign: 'center' }}>
            <strong style={{ fontSize: '1rem' }}>{MONTH_NAMES[month]} {year}</strong>
          </div>
          <button className="btn sm" onClick={() => { if (month === 11) { setMonth(0); setYear(year + 1); } else setMonth(month + 1); }}>→</button>
        </div>

        <div className="chip-row">
          {MONTH_NAMES.map((m, i) => (
            <button key={m} className={`chip ${month === i ? 'active' : ''}`} onClick={() => setMonth(i)}>{m.slice(0, 3)}</button>
          ))}
        </div>

        <div className="card tight">
          <div className="cal-grid" style={{ marginBottom: 4 }}>
            {DAY_NAMES.map((d) => <div key={d} className="cal-head">{d}</div>)}
          </div>
          <div className="cal-grid">
            {cells.map((cell, i) => {
              if (!cell) return <div key={`e${i}`} className="cal-cell empty" />;
              const hasPost = cell.events.some((e) => e.kind === 'post');
              const kinds = [...new Set(cell.events.filter((e) => e.kind !== 'post').map((e) => e.kind))];
              return (
                <button
                  key={cell.date}
                  className={`cal-cell ${cell.date === todayIso ? 'today' : ''} ${selected === cell.date ? 'selected' : ''}`}
                  onClick={() => setSelected(cell.date)}
                  aria-label={`${cell.day} ${MONTH_NAMES[month]} — ${cell.events.length} events`}
                >
                  <span>{cell.day}</span>
                  <span className="marks">
                    {kinds.map((k) => <i key={k} className={k === 'tamil' ? 'tam' : k === 'special' ? 'int' : 'svc'} />)}
                    {hasPost ? <i className="post" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="meta-line" style={{ marginTop: 10, gap: 12 }}>
            <span><i className="dot" style={{ background: 'var(--gold)', display: 'inline-block' }} /> Indian</span>
            <span><i className="dot" style={{ background: 'var(--rose)', display: 'inline-block' }} /> Tamil</span>
            <span><i className="dot" style={{ background: 'var(--blue)', display: 'inline-block' }} /> International</span>
            <span><i className="dot" style={{ background: 'var(--ok)', display: 'inline-block' }} /> Posts</span>
          </p>
        </div>

        {!festivals ? <Loading rows={3} /> : (
          <section className="stack sm">
            <h2 style={{ fontSize: '1rem' }}>This month</h2>
            {monthFestivals.length === 0 ? (
              <Empty icon={<IconCalendar />} title="Nothing recorded for this month yet">
                Festivals without a verified date carry a panchangam rule instead — open them from the Festivals list to verify a date.
              </Empty>
            ) : (
              <div className="card tight" style={{ padding: 0 }}>
                <div className="list">
                  {monthFestivals.flatMap(([date, events]) =>
                    events.map((e, i) => (
                      <button
                        key={`${date}-${i}`}
                        className="list-item"
                        style={{ padding: '10px 14px' }}
                        onClick={() => {
                          if (e.kind === 'post') navigate('/scheduled');
                          else navigate(`/festivals/${e.id}`);
                        }}
                      >
                        <div className="main">
                          <strong>{e.label}</strong>
                          <span>{fmtDate(date)}{e.kind !== 'post' && !e.verified ? ' · date unverified' : ''}</span>
                        </div>
                        <IconChevron className="chev" />
                      </button>
                    )),
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <Modal open={Boolean(selected)} title={selected ? fmtDate(selected, { weekday: 'long' }) : ''} onClose={() => setSelected(null)}>
        {selectedEvents.length === 0 ? (
          <p style={{ fontSize: '0.9rem' }}>Nothing recorded on this date. You can still create a poster for any occasion.</p>
        ) : (
          <div className="stack sm">
            {selectedEvents.map((e, i) => (
              <div key={i} className="card tight">
                <div className="row between">
                  <strong style={{ fontSize: '0.9rem' }}>{e.label}</strong>
                  <span className={`badge ${e.kind === 'post' ? 'ok' : e.kind === 'special' ? 'info' : 'gold'}`}>
                    {e.kind === 'post' ? 'Marketing' : e.kind}
                  </span>
                </div>
                {e.kind !== 'post' ? (
                  <div className="row" style={{ gap: 8, marginTop: 10 }}>
                    <button className="btn sm grow" onClick={() => navigate(`/gallery/${e.type}/${e.id}`)}>
                      <IconLayers size={14} /> 50 designs
                    </button>
                    <button className="btn sm ghost" onClick={() => navigate(`/festivals/${e.id}`)}>Details</button>
                  </div>
                ) : (
                  <button className="btn sm" style={{ marginTop: 10 }} onClick={() => navigate('/scheduled')}><IconClock size={14} /> View post</button>
                )}
                {e.kind !== 'post' && !e.verified ? (
                  <p className="hint" style={{ margin: '8px 0 0' }}>This date is unverified — confirm it on the occasion page before scheduling a campaign.</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
        <button className="btn block" style={{ marginTop: 14 }} onClick={() => navigate('/create')}>Create a poster for this week</button>
      </Modal>
    </>
  );
}
