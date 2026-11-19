import React, { useEffect, useRef, useState } from 'react';
import { renderScene, loadAllFonts } from '../lib/render';
import { Scene } from '../lib/api';

/**
 * Renders a scene at display resolution. The canvas backing store is scaled to
 * the element's pixel width (capped) so previews stay sharp on high-DPI phones
 * without paying for a full 1080×1350 render 50 times in the gallery.
 */
export function PosterCanvas({
  scene, maxWidth = 640, pixelRatioCap = 2, onReady, className, interactive = false,
}: {
  scene: Scene;
  maxWidth?: number;
  pixelRatioCap?: number;
  onReady?: (canvas: HTMLCanvasElement) => void;
  className?: string;
  interactive?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [state, setState] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = ref.current;
    if (!canvas) return;
    setState('rendering');
    (async () => {
      try {
        const dpr = Math.min(window.devicePixelRatio || 1, pixelRatioCap);
        const displayWidth = Math.min(maxWidth, canvas.parentElement?.clientWidth || maxWidth);
        const targetW = Math.min(Math.round(displayWidth * dpr), 1200);
        const ratio = scene.height / scene.width;
        canvas.width = targetW;
        canvas.height = Math.round(targetW * ratio);
        canvas.style.width = '100%';
        canvas.style.aspectRatio = `${scene.width} / ${scene.height}`;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D is unavailable in this browser');
        await renderScene(ctx, scene, { width: canvas.width, height: canvas.height });
        if (!cancelled) {
          setState('done');
          onReady?.(canvas);
        }
      } catch (err: any) {
        if (!cancelled) {
          setState('error');
          setError(err?.message || 'Could not render this design');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(scene)]);

  return (
    <div style={{ position: 'relative', width: '100%' }} className={className}>
      <canvas ref={ref} aria-label={`${scene.headline} — ${scene.styleName}`} role="img" style={{ display: 'block', width: '100%' }} />
      {state === 'rendering' ? (
        <div className="skeleton" style={{ position: 'absolute', inset: 0, borderRadius: 8 }} aria-hidden="true" />
      ) : null}
      {state === 'error' ? (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'var(--ink-3)', padding: 12, textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-3)' }}>
          {error}
        </div>
      ) : null}
    </div>
  );
}

/** Warms the font cache once so the first gallery paint is already correct. */
export function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    loadAllFonts().then(() => alive && setReady(true)).catch(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}
