import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, Festival, fmtDate } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice } from '../components/shell';
import { useToast } from '../components/Toast';
import { FORMAT_OPTIONS } from '../lib/designs';
import { IconLayers, IconCheck, IconHashtag, IconQuote } from '../components/Icons';

export default function FestivalDetail() {
  const { id = '' } = useParams();
  const { brand } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [festival, setFestival] = useState<Festival | null>(null);
  const [format, setFormat] = useState('ig_portrait');
  const [verifyDate, setVerifyDate] = useState('');
  const [verifying, setVerifying] = useState(false);
  usePageTitle(festival?.name || 'Occasion');

  const load = () => api.get<{ festival: Festival }>(`/api/catalog/festivals/${id}`).then((r) => {
    setFestival(r.festival);
    const current = r.festival.dates.find((d) => d.year >= new Date().getFullYear()) || r.festival.dates[0];
    setVerifyDate(current?.calendar_date || r.festival.calendar_date || '');
  });

  useEffect(() => { load().catch((e) => toast(e.message, 'err')); }, [id]);

  const verify = async () => {
    if (!verifyDate) return;
    setVerifying(true);
    try {
      await api.post(`/api/catalog/festivals/${id}/dates`, {
        year: Number(verifyDate.slice(0, 4)),
        date: verifyDate,
        region: festival?.region || null,
        isVerified: true,
        source: 'Verified in ASTRO SIVAM Marketing Studio',
      });
      await api.patch(`/api/catalog/festivals/${id}`, { is_verified: 1, calendar_date: verifyDate });
      await load();
      toast('Date verified', 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setVerifying(false);
    }
  };

  const type = festival && (festival.kind === 'international' || festival.kind === 'observance') ? 'special' : 'festival';

  return (
    <>
      <TopBar brand={brand} back="/festivals" title={festival?.name || 'Occasion'} subtitle={festival?.local_name || festival?.region || undefined} />
      <main className="page stack">
        {!festival ? <Loading rows={4} /> : (
          <>
            <div className="card stack sm">
              <div className="row between">
                <span className="badge gold">{festival.kind}</span>
                {festival.is_verified ? <span className="badge ok"><IconCheck size={12} /> Verified</span> : <span className="badge warn">Date needs verification</span>}
              </div>
              <p style={{ margin: 0 }}>{festival.description}</p>
              {festival.date_rule ? <p className="meta-line" style={{ margin: 0 }}>Rule: {festival.date_rule}</p> : null}
              {festival.greetings.length ? <p className="meta-line" style={{ margin: 0 }}>Greeting: {festival.greetings.join(' · ')}</p> : null}
            </div>

            <div className="card stack sm">
              <strong style={{ fontSize: '0.92rem' }}>Dates</strong>
              {festival.dates.length === 0 ? <small>No year dates recorded yet — add one below.</small> : (
                <div className="list">
                  {festival.dates.map((d) => (
                    <div key={d.id} className="list-item" style={{ cursor: 'default' }}>
                      <div className="main">
                        <strong>{d.year} · {fmtDate(d.calendar_date)}</strong>
                        <span>{d.region || festival.region || ''}{d.note ? ` · ${d.note}` : ''}</span>
                      </div>
                      <span className={`badge ${d.is_verified ? 'ok' : 'warn'}`}>{d.is_verified ? 'Verified' : 'Unverified'}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="field">
                <label>Verify or correct the date (administrator)</label>
                <div className="row" style={{ gap: 8 }}>
                  <input type="date" value={verifyDate} onChange={(e) => setVerifyDate(e.target.value)} />
                  <button className="btn" onClick={verify} disabled={verifying || !verifyDate}>{verifying ? 'Saving…' : 'Verify'}</button>
                </div>
                <span className="hint">Lunisolar dates differ by region and by tithi/nakshatra transition — confirm against the ASTRO SIVAM Panchangam before publishing.</span>
              </div>
            </div>

            {festival.themes.length ? (
              <div className="card stack sm">
                <strong style={{ fontSize: '0.92rem' }}>Creative themes</strong>
                <div className="chip-row" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
                  {festival.themes.map((t) => <span key={t} className="chip">{t}</span>)}
                </div>
                {festival.palette.length ? (
                  <div className="swatches" style={{ marginTop: 6 }}>
                    {festival.palette.map((c) => (
                      <span key={c} className="swatch" style={{ background: c }} title={c} />
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="card stack sm">
              <strong style={{ fontSize: '0.92rem' }}><IconHashtag size={15} /> Hashtags</strong>
              <div className="chip-row" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
                {festival.hashtags.map((h) => <span key={h} className="chip">{h}</span>)}
              </div>
            </div>

            <div className="card stack sm">
              <strong style={{ fontSize: '0.92rem' }}>Create a poster</strong>
              <div className="chip-row">
                {FORMAT_OPTIONS.map((f) => (
                  <button key={f.key} className={`chip ${format === f.key ? 'active' : ''}`} onClick={() => setFormat(f.key)}>{f.label}</button>
                ))}
              </div>
              <button className="btn primary block" onClick={() => navigate(`/gallery/${type}/${festival.id}?format=${format}`)}>
                <IconLayers size={17} /> Show 50 design concepts
              </button>
              <button className="btn block" onClick={() => navigate(`/captions?type=${type}&id=${festival.id}`)}>
                <IconQuote size={16} /> Generate captions only
              </button>
            </div>
          </>
        )}
      </main>
    </>
  );
}
