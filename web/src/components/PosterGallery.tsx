import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Design, Scene } from '../lib/api';
import { PosterCanvas } from './PosterCanvas';
import { FAMILY_LABELS } from '../lib/designs';

export interface Concept {
  design: Design;
  scene: Scene;
}

/**
 * The 50-design gallery. Concepts are family-grouped, and previews render
 * incrementally (a few at a time) so a mid-range Android phone stays smooth.
 */
export function PosterGallery({
  concepts, selectedSlug, onSelect, format, busy,
}: {
  concepts: Concept[];
  selectedSlug?: string | null;
  onSelect: (concept: Concept) => void;
  format: string;
  busy?: boolean;
}) {
  const [visibleCount, setVisibleCount] = useState(12);
  const sentinel = useRef<HTMLDivElement | null>(null);
  const [familyFilter, setFamilyFilter] = useState<string>('all');

  const families = useMemo(() => {
    const seen: string[] = [];
    for (const c of concepts) if (!seen.includes(c.design.family)) seen.push(c.design.family);
    return seen;
  }, [concepts]);

  const filtered = useMemo(
    () => (familyFilter === 'all' ? concepts : concepts.filter((c) => c.design.family === familyFilter)),
    [concepts, familyFilter],
  );

  useEffect(() => {
    setVisibleCount(Math.min(12, filtered.length));
  }, [filtered.length, familyFilter]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((c) => Math.min(c + 8, filtered.length));
        }
      },
      { rootMargin: '400px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [filtered.length]);

  return (
    <div className="stack sm">
      <div className="chip-row" role="tablist" aria-label="Design families">
        <button className={`chip ${familyFilter === 'all' ? 'active' : ''}`} onClick={() => setFamilyFilter('all')}>
          All 50
        </button>
        {families.map((f) => (
          <button key={f} className={`chip ${familyFilter === f ? 'active' : ''}`} onClick={() => setFamilyFilter(f)}>
            {FAMILY_LABELS[f] || f}
          </button>
        ))}
      </div>
      <p className="meta-line" style={{ margin: '0 0 2px' }}>
        {filtered.length} design concepts · {formatLabel(format)} · each one art-directed separately
      </p>
      <div className="gallery-grid">
        {filtered.slice(0, visibleCount).map((concept, index) => (
          <button
            key={concept.design.slug}
            className={`poster-tile ${selectedSlug === concept.design.slug ? 'selected' : ''}`}
            onClick={() => onSelect(concept)}
            disabled={busy}
            aria-pressed={selectedSlug === concept.design.slug}
          >
            <span className="num">{String(concepts.indexOf(concept) + 1).padStart(2, '0')}</span>
            <PosterCanvas scene={concept.scene} maxWidth={360} pixelRatioCap={1.6} />
            <span className="cap">
              <span className="n">{concept.design.name}</span>
              <span className="f">{FAMILY_LABELS[concept.design.family] || concept.design.family}</span>
            </span>
          </button>
        ))}
      </div>
      {visibleCount < filtered.length ? (
        <div ref={sentinel} className="stack" style={{ padding: '8px 0' }}>
          <div className="progress"><span style={{ width: `${(visibleCount / filtered.length) * 100}%` }} /></div>
          <button className="btn ghost" onClick={() => setVisibleCount((c) => Math.min(c + 12, filtered.length))}>
            Load more designs ({filtered.length - visibleCount} left)
          </button>
        </div>
      ) : (
        <p className="meta-line" style={{ justifyContent: 'center', padding: '10px 0' }}>
          All {filtered.length} concepts shown
        </p>
      )}
    </div>
  );
}

export function formatLabel(key: string) {
  return (
    {
      ig_portrait: 'Instagram 1080×1350',
      ig_square: 'Instagram square 1080×1080',
      fb_landscape: 'Facebook 1200×630',
      ig_story: 'Story 1080×1920',
    }[key] || key
  );
}
