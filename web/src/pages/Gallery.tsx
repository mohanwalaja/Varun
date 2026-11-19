import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, Scene } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice } from '../components/shell';
import { PosterGallery, Concept, formatLabel } from '../components/PosterGallery';
import { fetchGallery, FORMAT_OPTIONS } from '../lib/designs';
import { useToast } from '../components/Toast';
import { PosterCanvas } from '../components/PosterCanvas';
import { IconSparkle, IconArrowLeft, IconCheck } from '../components/Icons';

export default function Gallery() {
  const { type = 'service', id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const format = params.get('format') || 'ig_portrait';
  const { brand } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchGallery>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Concept | null>(null);
  const [saving, setSaving] = useState(false);
  usePageTitle(data?.occasion.name || 'Design gallery');

  useEffect(() => {
    let alive = true;
    setData(null);
    setSelected(null);
    setError(null);
    fetchGallery(type, Number(id), format)
      .then((res) => alive && setData(res))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [type, id, format]);

  const openEditor = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await api.post<{ poster: { id: number } }>('/api/studio/posters', {
        title: `${selected.scene.occasion.name} — ${selected.design.name}`,
        occasionType: selected.scene.occasion.type,
        occasionId: selected.scene.occasion.id,
        occasionName: selected.scene.occasion.name,
        styleSlug: selected.design.slug,
        styleName: selected.design.name,
        format: selected.scene.format,
        scene: { ...selected.scene, styleNo: data!.concepts.indexOf(selected) + 1 },
      });
      navigate(`/editor/${res.poster.id}`);
    } catch (e: any) {
      toast(e.message || 'Could not save the poster', 'err');
    } finally {
      setSaving(false);
    }
  };

  const concepts = data?.concepts || [];
  const selectedIndex = useMemo(() => (selected ? concepts.indexOf(selected) + 1 : 0), [selected, concepts]);

  return (
    <>
      <TopBar
        brand={brand}
        back="/create"
        title={data?.occasion.name || 'Design gallery'}
        subtitle={data ? `${concepts.length} concepts · ${formatLabel(format)}` : 'Loading designs'}
      />
      <main className="page stack">
        <div className="chip-row">
          {FORMAT_OPTIONS.map((f) => (
            <button
              key={f.key}
              className={`chip ${format === f.key ? 'active' : ''}`}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set('format', f.key);
                setParams(next, { replace: true });
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {error ? <Notice kind="err">{error}</Notice> : null}
        {!data ? <Loading rows={6} /> : (
          <>
            {data.occasion.summary ? (
              <div className="card tight">
                <p style={{ margin: 0, fontSize: '0.86rem' }}>{data.occasion.summary}</p>
                <p className="meta-line" style={{ marginTop: 8 }}>
                  {data.occasion.priceLabel ? <span className="badge gold">{data.occasion.priceLabel}</span> : null}
                  {data.occasion.serviceUrl ? <a href={data.occasion.serviceUrl} target="_blank" rel="noreferrer">Official page ↗</a> : null}
                  <span>{data.occasion.hashtags.slice(0, 3).join(' ')}</span>
                </p>
              </div>
            ) : null}

            {selected ? (
              <div className="card stack sm" style={{ position: 'sticky', top: 62, zIndex: 20, background: 'var(--ink-2)' }}>
                <div className="row between">
                  <div className="grow">
                    <strong style={{ fontSize: '0.92rem' }}>{selected.design.name}</strong>
                    <div className="meta-line">Concept {selectedIndex} · {selected.design.description}</div>
                  </div>
                  <button className="icon-btn" aria-label="Clear selection" onClick={() => setSelected(null)}>
                    <IconArrowLeft />
                  </button>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn primary grow" onClick={openEditor} disabled={saving}>
                    {saving ? 'Opening…' : <><IconSparkle size={17} /> Use this design</>}
                  </button>
                </div>
              </div>
            ) : null}

            <PosterGallery concepts={concepts} selectedSlug={selected?.design.slug} onSelect={setSelected} format={format} />

            {selected ? (
              <div className="card stack sm">
                <div className="stage" style={{ padding: 12 }}>
                  <PosterCanvas scene={selected.scene} maxWidth={520} pixelRatioCap={2} />
                </div>
                <button className="btn primary block" onClick={openEditor} disabled={saving}>
                  {saving ? 'Opening editor…' : <><IconCheck size={17} /> Open in editor</>}
                </button>
              </div>
            ) : null}
          </>
        )}
      </main>
    </>
  );
}
