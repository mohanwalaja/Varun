import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, Festival, Service } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Empty } from '../components/shell';
import { useToast } from '../components/Toast';
import { IconQuote, IconCopy, IconWand, IconHashtag, IconRefresh } from '../components/Icons';

interface CaptionResult {
  id: number;
  headline: string;
  short: string;
  instagram: string;
  facebook: string;
  long: string;
  hashtags: string[];
  provider: string;
  occasion: { name: string; url: string | null };
}

export default function CaptionsPage() {
  usePageTitle('Caption & hashtag generator');
  const { brand } = useSession();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [services, setServices] = useState<Service[] | null>(null);
  const [festivals, setFestivals] = useState<Festival[] | null>(null);
  const [type, setType] = useState(params.get('type') || 'service');
  const [id, setId] = useState(Number(params.get('id') || 0));
  const [result, setResult] = useState<CaptionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    api.get<{ services: Service[] }>('/api/catalog/services').then((r) => setServices(r.services));
    api.get<{ festivals: Festival[] }>('/api/catalog/festivals').then((r) => setFestivals(r.festivals));
    api.get<{ captions: any[] }>('/api/studio/captions?limit=12').then((r) => setHistory(r.captions)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id && type === 'service' && services?.length) setId(services[0].id);
    if (!id && type !== 'service' && festivals?.length) setId(festivals[0].id);
  }, [services, festivals, type, id]);

  const options = type === 'service'
    ? (services || []).map((s) => ({ id: s.id, name: s.name }))
    : (festivals || [])
        .filter((f) => (type === 'special' ? f.kind === 'international' || f.kind === 'observance' : f.kind !== 'international' && f.kind !== 'observance'))
        .map((f) => ({ id: f.id, name: f.name }));

  const generate = async (seed = 1) => {
    if (!id) return;
    setBusy(true);
    try {
      const res = await api.post<CaptionResult>('/api/studio/ai/captions', { occasionType: type, occasionId: id, seed });
      setResult(res);
      setParams({ type, id: String(id) });
      api.get<{ captions: any[] }>('/api/studio/captions?limit=12').then((r) => setHistory(r.captions)).catch(() => {});
      toast(`Captions ready · ${res.provider}`, 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const copy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    toast(`${label} copied`, 'ok');
  };

  return (
    <>
      <TopBar brand={brand} back="/" title="Captions & hashtags" subtitle="English copy, grounded in the real service facts" />
      <main className="page stack">
        <div className="card stack sm">
          <div className="chip-row">
            {[['service', 'Service'], ['festival', 'Festival'], ['special', 'Special day']].map(([k, label]) => (
              <button key={k} className={`chip ${type === k ? 'active' : ''}`} onClick={() => { setType(k); setId(0); setResult(null); }}>{label}</button>
            ))}
          </div>
          {!services || !festivals ? <Loading rows={2} /> : (
            <div className="field">
              <label htmlFor="occasion">{type === 'service' ? 'Service' : 'Occasion'}</label>
              <select id="occasion" value={id} onChange={(e) => { setId(Number(e.target.value)); setResult(null); }}>
                {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
          )}
          <button className="btn primary block" onClick={() => generate(Math.floor(Math.random() * 97) + 1)} disabled={busy || !id}>
            <IconWand size={16} /> {busy ? 'Writing…' : 'Generate caption & hashtags'}
          </button>
        </div>

        {result ? (
          <div className="card stack sm">
            <div className="row between">
              <span className="badge ok">{result.provider}</span>
              <button className="btn sm ghost" onClick={() => generate(Math.floor(Math.random() * 97) + 1)}><IconRefresh size={14} /> Another</button>
            </div>
            <div className="field">
              <label>Opening headline</label>
              <div className="row">
                <input readOnly value={result.headline} />
                <button className="icon-btn" aria-label="Copy headline" onClick={() => copy(result.headline, 'Headline')}><IconCopy /></button>
              </div>
            </div>
            <div className="field">
              <label>Short caption</label>
              <textarea readOnly rows={3} value={result.short} />
              <button className="btn sm" onClick={() => copy(result.short, 'Short caption')}><IconCopy size={14} /> Copy</button>
            </div>
            <div className="field">
              <label>Instagram</label>
              <textarea readOnly rows={8} value={result.instagram} />
              <button className="btn sm" onClick={() => copy(`${result.instagram}\n\n${result.hashtags.join(' ')}`, 'Instagram caption')}><IconCopy size={14} /> Copy with hashtags</button>
            </div>
            <div className="field">
              <label>Facebook</label>
              <textarea readOnly rows={7} value={result.facebook} />
              <button className="btn sm" onClick={() => copy(result.facebook, 'Facebook caption')}><IconCopy size={14} /> Copy</button>
            </div>
            <div className="field">
              <label><IconHashtag size={14} /> Hashtags</label>
              <div className="chip-row" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
                {result.hashtags.map((h) => <span key={h} className="chip">{h}</span>)}
              </div>
              <button className="btn sm" onClick={() => copy(result.hashtags.join(' '), 'Hashtags')}><IconCopy size={14} /> Copy hashtags</button>
            </div>
            <button className="btn block" onClick={() => navigate(`/gallery/${type}/${id}`)}>Use with a poster →</button>
          </div>
        ) : (
          <Empty icon={<IconQuote />} title="No caption generated yet">
            Pick an occasion and generate. The writer uses only the imported facts — features, published price labels and the official link.
          </Empty>
        )}

        {history.length ? (
          <section className="stack sm">
            <h2 style={{ fontSize: '1rem' }}>Recent captions</h2>
            <div className="card tight" style={{ padding: 0 }}>
              <div className="list">
                {history.map((h) => (
                  <button key={h.id} className="list-item" style={{ padding: '10px 14px' }} onClick={() => copy(`${h.instagram || h.facebook}\n\n${(h.hashtags || []).join(' ')}`, 'Caption')}>
                    <div className="main">
                      <strong>{h.occasion_name || h.headline || 'Caption'}</strong>
                      <span>{String(h.instagram || h.facebook || '').slice(0, 90)}…</span>
                    </div>
                    <span className="badge">{h.provider}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </>
  );
}
