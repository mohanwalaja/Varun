import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Design } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle } from '../components/shell';
import { FAMILY_LABELS } from '../lib/designs';
import { PosterCanvas } from '../components/PosterCanvas';
import { Scene } from '../lib/api';
import { buildSceneFor } from '../lib/designs';
import { useToast } from '../components/Toast';
import { IconLayers, IconSparkle } from '../components/Icons';

/**
 * The design system browser. A sample service is used to preview each concept
 * so the family differences are visible before choosing an occasion.
 */
export default function DesignLibrary() {
  usePageTitle('50-style design library');
  const { brand } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [designs, setDesigns] = useState<Design[] | null>(null);
  const [family, setFamily] = useState<string>('luxury-editorial');
  const [sampleService, setSampleService] = useState<{ id: number; name: string } | null>(null);
  const [scenes, setScenes] = useState<Record<string, Scene>>({});

  useEffect(() => {
    api.get<{ designs: Design[] }>('/api/catalog/designs').then((r) => setDesigns(r.designs)).catch((e) => toast(e.message, 'err'));
    api.get<{ services: any[] }>('/api/catalog/services').then((r) => {
      const s = r.services.find((x) => x.slug === 'birth-jathagam') || r.services[0];
      if (s) setSampleService({ id: s.id, name: s.name });
    });
  }, [toast]);

  const families = useMemo(() => {
    const seen: string[] = [];
    for (const d of designs || []) if (!seen.includes(d.family)) seen.push(d.family);
    return seen;
  }, [designs]);

  const list = useMemo(() => (designs || []).filter((d) => d.family === family), [designs, family]);

  useEffect(() => {
    if (!sampleService) return;
    let alive = true;
    (async () => {
      for (const d of list) {
        if (scenes[d.slug]) continue;
        try {
          const scene = await buildSceneFor('service', sampleService.id, d.slug, 'ig_portrait');
          if (!alive) return;
          setScenes((prev) => ({ ...prev, [d.slug]: scene }));
        } catch {
          /* skip a concept that fails to build */
        }
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleService, family, list.length]);

  return (
    <>
      <TopBar brand={brand} back="/" title="Design library" subtitle={`${designs?.length ?? 0} concepts · 10 families`} />
      <main className="page stack">
        <div className="notice">
          <IconLayers />
          <span>
            Ten art-directed families, five concepts each. Every concept changes layout, typography pairing, palette, background construction,
            illustration and decoration — not just colour.
          </span>
        </div>

        <div className="chip-row">
          {families.map((f) => (
            <button key={f} className={`chip ${family === f ? 'active' : ''}`} onClick={() => setFamily(f)}>
              {FAMILY_LABELS[f] || f}
            </button>
          ))}
        </div>

        {!designs ? <Loading rows={4} /> : (
          <>
            <div className="row between">
              <h2 style={{ fontSize: '1rem' }}>{FAMILY_LABELS[family]}</h2>
              <small>{list.length} concepts</small>
            </div>
            <div className="gallery-grid">
              {list.map((d) => (
                <div key={d.slug} className="poster-tile" style={{ cursor: 'default' }}>
                  <span className="num">{String(d.conceptNo).padStart(2, '0')}</span>
                  {scenes[d.slug] ? (
                    <PosterCanvas scene={scenes[d.slug]} maxWidth={340} pixelRatioCap={1.4} />
                  ) : (
                    <div className="skeleton" style={{ aspectRatio: '4 / 5' }} />
                  )}
                  <span className="cap">
                    <span className="n">{d.name}</span>
                    <span className="f">{d.spec.type.display} / {d.spec.type.body}</span>
                  </span>
                </div>
              ))}
            </div>
            <div className="card stack sm">
              <strong style={{ fontSize: '0.9rem' }}>Apply a family to an occasion</strong>
              <p className="hint" style={{ margin: 0 }}>Choose the service, festival or special day and every concept in that family becomes available for it.</p>
              <button className="btn primary block" onClick={() => navigate('/create')}>
                <IconSparkle size={16} /> Choose an occasion
              </button>
            </div>
          </>
        )}
      </main>
    </>
  );
}
