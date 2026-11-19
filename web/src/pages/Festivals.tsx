import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Festival, fmtDate } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Empty } from '../components/shell';
import { useToast } from '../components/Toast';
import { IconFlame, IconCalendar, IconPlus, IconChevron } from '../components/Icons';
import { Modal as Sheet } from '../components/Modal';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

type Kind = 'all' | 'indian' | 'tamil' | 'special' | 'custom';

export default function Festivals() {
  usePageTitle('Festivals & special days');
  const { brand } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [festivals, setFestivals] = useState<Festival[] | null>(null);
  const [kind, setKind] = useState<Kind>('all');
  const [editing, setEditing] = useState(false);

  const load = () => api.get<{ festivals: Festival[] }>('/api/catalog/festivals').then((r) => setFestivals(r.festivals));
  useEffect(() => { load().catch((e) => toast(e.message, 'err')); }, [toast]);

  const filtered = useMemo(() => {
    const list = festivals || [];
    if (kind === 'all') return list;
    if (kind === 'special') return list.filter((f) => f.kind === 'international' || f.kind === 'observance');
    if (kind === 'custom') return list.filter((f) => f.kind === 'custom');
    return list.filter((f) => f.kind === kind);
  }, [festivals, kind]);

  const byMonth = useMemo(() => {
    const map = new Map<number, Festival[]>();
    for (const f of filtered) {
      const month = f.calendar_date ? Number(f.calendar_date.slice(5, 7)) : f.month;
      if (!map.has(month)) map.set(month, []);
      map.get(month)!.push(f);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [filtered]);

  return (
    <>
      <TopBar
        brand={brand}
        back="/"
        title="Festivals & days"
        subtitle={`${festivals?.length ?? 0} occasions`}
        right={<button className="icon-btn" aria-label="Add custom occasion" onClick={() => setEditing(true)}><IconPlus /></button>}
      />
      <main className="page stack">
        <div className="chip-row">
          {([
            ['all', 'All'],
            ['indian', 'Pan-Indian'],
            ['tamil', 'Tamil'],
            ['special', 'International'],
            ['custom', 'Custom'],
          ] as [Kind, string][]).map(([key, label]) => (
            <button key={key} className={`chip ${kind === key ? 'active' : ''}`} onClick={() => setKind(key)}>{label}</button>
          ))}
        </div>

        {!festivals ? <Loading rows={6} /> : filtered.length === 0 ? (
          <Empty icon={<IconCalendar />} title="No occasions in this filter" action={<button className="btn" onClick={() => setEditing(true)}><IconPlus size={15} /> Add one</button>} />
        ) : (
          byMonth.map(([month, list]) => (
            <section key={month} className="stack sm">
              <div className="row between">
                <h2 style={{ fontSize: '1rem' }}>{MONTHS[month - 1]}</h2>
                <small>{list.length}</small>
              </div>
              <div className="card tight" style={{ padding: 0 }}>
                <div className="list">
                  {list.map((f) => {
                    const date = f.calendar_date || f.dates.find((d) => d.year >= new Date().getFullYear())?.calendar_date || null;
                    const type = f.kind === 'international' || f.kind === 'observance' ? 'special' : 'festival';
                    return (
                      <button key={f.id} className="list-item" style={{ padding: '12px 14px' }} onClick={() => navigate(`/festivals/${f.id}`)}>
                        <div className="main">
                          <strong>{f.name}</strong>
                          <span>
                            {date ? fmtDate(date) : f.date_rule || 'Date follows the panchangam'}
                            {f.region ? ` · ${f.region}` : ''}
                          </span>
                        </div>
                        <span className={`badge ${f.is_verified || f.dates.some((d) => d.is_verified) ? 'ok' : 'warn'}`}>
                          {f.is_verified || f.dates.some((d) => d.is_verified) ? 'Verified' : 'Verify'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          ))
        )}
      </main>

      <Sheet open={editing} title="Add a custom occasion" onClose={() => setEditing(false)}>
        <CustomOccasionForm
          onSaved={async () => {
            setEditing(false);
            await load();
            toast('Occasion added', 'ok');
          }}
          onCancel={() => setEditing(false)}
        />
      </Sheet>
    </>
  );
}

function CustomOccasionForm({ onSaved, onCancel }: { onSaved: () => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [day, setDay] = useState(String(new Date().getDate()));
  const [kind, setKind] = useState('custom');
  const [region, setRegion] = useState('');
  const [description, setDescription] = useState('');
  const [themes, setThemes] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [calendarDate, setCalendarDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/api/catalog/festivals', {
        name,
        month: Number(month),
        day: Number(day),
        kind,
        region,
        description,
        calendarDate: calendarDate || null,
        themes: themes.split(',').map((t) => t.trim()).filter(Boolean),
        hashtags: hashtags.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean).map((t) => (t.startsWith('#') ? t : `#${t}`)),
      });
      onSaved();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={submit}>
      <div className="field">
        <label htmlFor="oname">Name *</label>
        <input id="oname" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Company Anniversary" />
      </div>
      <div className="grid two">
        <div className="field">
          <label>Month</label>
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Day</label>
          <input type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label>Exact date (optional, verified)</label>
        <input type="date" value={calendarDate} onChange={(e) => setCalendarDate(e.target.value)} />
      </div>
      <div className="field">
        <label>Type</label>
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="custom">Custom</option>
          <option value="indian">Indian festival</option>
          <option value="tamil">Tamil festival</option>
          <option value="international">International day</option>
        </select>
      </div>
      <div className="field">
        <label>Region</label>
        <input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Tamil Nadu" />
      </div>
      <div className="field">
        <label>Description</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
      </div>
      <div className="field">
        <label>Creative themes (comma separated)</label>
        <input value={themes} onChange={(e) => setThemes(e.target.value)} placeholder="Lamps, flowers, gold" />
      </div>
      <div className="field">
        <label>Hashtags</label>
        <input value={hashtags} onChange={(e) => setHashtags(e.target.value)} placeholder="#AstroSivam, #Festival" />
      </div>
      {error ? <div className="notice err">{error}</div> : null}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn ghost grow" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn primary grow" disabled={busy}>{busy ? 'Saving…' : 'Save occasion'}</button>
      </div>
    </form>
  );
}
