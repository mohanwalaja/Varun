import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, Post, Scene } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice } from '../components/shell';
import { useToast } from '../components/Toast';
import { renderToDataUrl, renderToCanvas } from '../lib/render';
import { FORMAT_OPTIONS } from '../lib/designs';
import { FONT_FAMILIES } from '@shared/fonts.js';
import {
  IconUndo, IconRedo, IconRefresh, IconDownload, IconUpload, IconType, IconPalette, IconImage,
  IconSend, IconCopy, IconCheck, IconWand, IconPlus, IconTrash, IconEye,
} from '../components/Icons';

interface CaptionResult {
  id: number;
  headline: string;
  short: string;
  instagram: string;
  facebook: string;
  long: string;
  hashtags: string[];
  provider: string;
  warning?: string;
  occasion: { name: string; url: string | null };
}

type Tab = 'design' | 'text' | 'style' | 'image' | 'caption' | 'publish';

interface HistoryEntry { scene: Scene; label: string }

export default function Editor() {
  const { posterId = '' } = useParams();
  const { brand } = useSession();
  const navigate = useNavigate();
  const toast = useToast();

  const [poster, setPoster] = useState<any>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);
  const [tab, setTab] = useState<Tab>('design');
  const [busy, setBusy] = useState<string | null>(null);
  const [caption, setCaption] = useState<CaptionResult | null>(null);
  const [sample, setSample] = useState<'ig' | 'fb' | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [previewSize, setPreviewSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const canvasHost = useRef<HTMLDivElement | null>(null);
  const [selectedElement, setSelectedElement] = useState<number | null>(null);
  const [captionEdits, setCaptionEdits] = useState({ facebook: '', instagram: '' });
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [link, setLink] = useState('');
  const [platforms, setPlatforms] = useState<string[]>(['facebook', 'instagram']);
  const [scheduleAt, setScheduleAt] = useState('');
  const [accounts, setAccounts] = useState<any[]>([]);

  usePageTitle(poster?.title || 'Poster editor');

  useEffect(() => {
    api.get<{ poster: any }>(`/api/studio/posters/${posterId}`)
      .then((r) => {
        setPoster(r.poster);
        setHashtags(r.poster.scene.hashtags || []);
        setLink(r.poster.scene.occasion?.url || '');
      })
      .catch((e) => toast(e.message, 'err'));
    api.get<{ accounts: any[] }>('/api/meta/status').then((r) => setAccounts(r.accounts)).catch(() => {});
  }, [posterId, toast]);

  const scene: Scene | null = poster?.scene || null;

  // ── Rendering the live preview ────────────────────────────────────────────
  useEffect(() => {
    if (!scene || !canvasHost.current) return;
    let cancelled = false;
    (async () => {
      try {
        const hostW = canvasHost.current?.clientWidth || 400;
        const scale = Math.min(1, 760 / scene.width);
        const canvas = await renderToCanvas(scene, { width: scale * scene.width, height: scale * scene.height, scale: Math.min(2, window.devicePixelRatio || 1) });
        if (cancelled || !canvasHost.current) return;
        canvas.style.width = '100%';
        canvas.style.height = 'auto';
        canvas.style.borderRadius = '6px';
        canvas.style.display = 'block';
        canvasHost.current.innerHTML = '';
        canvasHost.current.appendChild(canvas);
        setPreviewSize({ w: canvas.width, h: canvas.height });
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        setPreviewSrc(dataUrl);
      } catch (err: any) {
        if (!cancelled) toast(err.message || 'Preview failed', 'err');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [JSON.stringify(scene), toast]);

  const commit = useCallback(
    (mutator: (draft: Scene) => void, label: string) => {
      if (!scene) return;
      const draft: Scene = JSON.parse(JSON.stringify(scene));
      mutator(draft);
      setHistory((h) => [...h.slice(-24), { scene: JSON.parse(JSON.stringify(scene)), label }]);
      setRedoStack([]);
      setPoster((p: any) => ({ ...p, scene: draft }));
    },
    [scene],
  );

  const undo = () => {
    if (!history.length || !scene) return;
    const last = history[history.length - 1];
    setRedoStack((r) => [...r, { scene: JSON.parse(JSON.stringify(scene)), label: last.label }]);
    setHistory((h) => h.slice(0, -1));
    setPoster((p: any) => ({ ...p, scene: last.scene }));
  };

  const redo = () => {
    if (!redoStack.length || !scene) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, { scene: JSON.parse(JSON.stringify(scene)), label: next.label }]);
    setRedoStack((r) => r.slice(0, -1));
    setPoster((p: any) => ({ ...p, scene: next.scene }));
  };

  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');

  const save = useCallback(async (extra: { exportPath?: string; previewPath?: string } = {}) => {
    if (!scene) return null;
    setSaveState('saving');
    try {
      const res = await api.patch<{ poster: any }>(`/api/studio/posters/${posterId}`, {
        scene,
        title: poster.title,
        ...extra,
      });
      setSaveState('saved');
      window.setTimeout(() => setSaveState('idle'), 2000);
      setPoster((p: any) => ({ ...p, ...res.poster }));
      return res.poster;
    } catch (e: any) {
      toast(e.message, 'err');
      setSaveState('idle');
      return null;
    }
  }, [scene, posterId, poster?.title, toast]);

  /** Save + upload the full-resolution PNG so publishing has a real file. */
  const renderAndSave = useCallback(async (): Promise<string | null> => {
    if (!scene) return null;
    setBusy('Rendering at full resolution…');
    try {
      const preview = await renderToDataUrl(scene, { width: scene.width, height: scene.height, scale: 1 });
      const up = await api.post<{ path: string }>('/api/studio/uploads', { dataUrl: preview, kind: 'export', posterId });
      await save({ exportPath: up.path, previewPath: up.path });
      toast('Poster saved at full resolution', 'ok');
      return up.path;
    } catch (e: any) {
      toast(e.message || 'Could not render the poster', 'err');
      return null;
    } finally {
      setBusy(null);
    }
  }, [scene, posterId, save, toast]);

  const changeFormat = (key: string) => {
    const fmt = { ig_portrait: [1080, 1350], ig_square: [1080, 1080], fb_landscape: [1200, 630], ig_story: [1080, 1920] }[key];
    if (!fmt) return;
    commit((d) => {
      d.format = key;
      d.width = fmt[0];
      d.height = fmt[1];
    }, 'Format change');
  };

  const generateCaption = async (seed = Date.now() % 97) => {
    if (!scene) return;
    setBusy('Writing captions…');
    try {
      const res = await api.post<CaptionResult>('/api/studio/ai/captions', {
        occasionType: scene.occasion.type,
        occasionId: scene.occasion.id,
        seed,
        link,
        styleSlug: scene.styleSlug,
      });
      setCaption(res);
      setCaptionEdits({ facebook: res.facebook, instagram: res.instagram });
      setHashtags(res.hashtags);
      if (res.warning) toast(`Used the built-in writer: ${res.warning}`, 'info');
      else toast(`Captions ready (${res.provider})`, 'ok');
      setTab('caption');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const publishNow = async () => {
    if (!scene) return;
    if (!platforms.length) return toast('Choose Facebook, Instagram or both', 'err');
    if (!captionEdits.instagram && !captionEdits.facebook) return toast('Add a caption first', 'err');
    const ok = window.confirm(
      `Publish this poster now to ${platforms.join(' + ')}?\n\nThis posts to the live accounts immediately.`,
    );
    if (!ok) return;
    setBusy('Publishing…');
    try {
      const path = poster.export_path || (await renderAndSave());
      if (!path) throw new Error('Could not prepare the poster image');
      const created = await api.post<{ post: Post }>('/api/posts', {
        posterId: poster.id,
        title: poster.title,
        captionFacebook: captionEdits.facebook,
        captionInstagram: captionEdits.instagram,
        hashtags,
        link,
        platforms,
        postingMode: 'publish',
      });
      const result = await api.post<any>(`/api/posts/${created.post.id}/publish`, { confirm: true, platforms });
      if (result.status === 'published' || result.status === 'partial') {
        toast(`Published to ${result.results.filter((r: any) => r.status === 'published').map((r: any) => r.platform).join(' + ')}`, 'ok');
        navigate('/published');
      } else {
        const failure = result.results.find((r: any) => r.status === 'failed');
        toast(`Publishing failed: ${failure?.error || 'see Published posts for details'}`, 'err');
        navigate('/published');
      }
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const schedule = async () => {
    if (!scene) return;
    if (!scheduleAt) return toast('Pick the date and time', 'err');
    const when = new Date(scheduleAt);
    if (when.getTime() < Date.now()) return toast('Choose a future time', 'err');
    setBusy('Scheduling…');
    try {
      const path = poster.export_path || (await renderAndSave());
      if (!path) throw new Error('Could not prepare the poster image');
      await api.post('/api/posts', {
        posterId: poster.id,
        title: poster.title,
        captionFacebook: captionEdits.facebook,
        captionInstagram: captionEdits.instagram,
        hashtags,
        link,
        platforms: platforms.length ? platforms : ['facebook', 'instagram'],
        postingMode: 'schedule',
        scheduledAt: when.toISOString().slice(0, 19).replace('T', ' '),
      });
      toast('Scheduled — it publishes automatically at the chosen time', 'ok');
      navigate('/scheduled');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const download = async (scale = 1) => {
    if (!scene) return;
    setBusy('Preparing download…');
    try {
      const url = await renderToDataUrl(scene, { width: scene.width, height: scene.height, scale });
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slugify(poster?.title || 'astro-sivam-poster')}-${scene.width * scale}x${scene.height * scale}.png`;
      a.click();
      toast('Downloaded', 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const addText = () => {
    commit((d) => {
      d.elements = [...(d.elements || []), { id: `t${Date.now()}`, type: 'text', text: 'New text', x: 12, y: 46, width: 70, height: 10, size: 34, color: d.spec.palette.ink, weight: 600, align: 'left', font: d.spec.type.body, visible: true }];
    }, 'Add text');
  };

  const regenerateArtwork = async () => {
    if (!scene) return;
    setBusy('Requesting AI artwork…');
    try {
      const res = await api.post<{ path: string; provider: string }>('/api/studio/ai/background', {
        occasionType: scene.occasion.type,
        occasionId: scene.occasion.id,
        family: scene.family,
        conceptName: scene.styleName,
        format: scene.format,
      });
      commit((d) => {
        d.artwork = { ...d.artwork, imagePath: res.path, provider: res.provider, blend: 'photo' };
      }, 'AI background');
      toast(`AI background added (${res.provider})`, 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(null);
    }
  };

  const uploadBackground = async (file: File) => {
    const dataUrl = await fileToDataUrl(file);
    setBusy('Uploading image…');
    try {
      const up = await api.post<{ path: string }>('/api/studio/uploads', { dataUrl, kind: 'background' });
      commit((d) => {
        d.artwork = { ...d.artwork, imagePath: up.path, blend: 'photo' };
      }, 'Background image');
      toast('Background image applied', 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(null);
    }
  };

  if (!poster || !scene) {
    return (
      <>
        <TopBar brand={brand} back title="Poster editor" />
        <main className="page"><Loading rows={4} label="Loading poster" /></main>
      </>
    );
  }

  const fonts = Object.entries(FONT_FAMILIES);
  const palette = { ...scene.spec.palette, ...(scene.paletteOverride || {}) };

  return (
    <>
      <TopBar
        brand={brand}
        back="/create"
        title={poster.title || 'Poster'}
        subtitle={`${scene.styleName} · ${scene.width}×${scene.height}`}
        right={
          <button className="btn sm" onClick={() => save()} disabled={saveState === 'saving'}>
            {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? <><IconCheck size={15} /> Saved</> : 'Save'}
          </button>
        }
      />
      <main className="page stack">
        <div className="row" style={{ gap: 6 }}>
          <button className="icon-btn" onClick={undo} disabled={!history.length} aria-label="Undo"><IconUndo /></button>
          <button className="icon-btn" onClick={redo} disabled={!redoStack.length} aria-label="Redo"><IconRedo /></button>
          <button className="btn sm grow" onClick={() => renderAndSave()} disabled={Boolean(busy)}>
            <IconRefresh size={15} /> Regenerate
          </button>
          <button className="btn sm" onClick={() => download(1)} disabled={Boolean(busy)}><IconDownload size={15} /> PNG</button>
        </div>

        {busy ? (
          <div className="notice">
            <span className="dot" style={{ marginTop: 6 }} />
            <span>{busy}</span>
          </div>
        ) : null}

        <div className="stage" ref={canvasHost} aria-label="Poster preview" />

        <div className="tool-tabs">
          {[
            ['design', 'Format'],
            ['text', 'Text'],
            ['style', 'Colour & type'],
            ['image', 'Image'],
            ['caption', 'Caption'],
            ['publish', 'Publish'],
          ].map(([key, label]) => (
            <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key as Tab)}>{label}</button>
          ))}
        </div>

        {tab === 'design' ? (
          <div className="card stack sm">
            <div className="field">
              <label>Poster format</label>
              <div className="chip-row">
                {FORMAT_OPTIONS.map((f) => (
                  <button key={f.key} className={`chip ${scene.format === f.key ? 'active' : ''}`} onClick={() => changeFormat(f.key)}>
                    {f.label} <span style={{ opacity: 0.6 }}>{f.dims}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Design concept</label>
              <p className="hint" style={{ margin: 0 }}>
                {scene.styleName} — {scene.spec.type.display} / {scene.spec.type.body}. To try another of the 50 concepts, open the gallery
                for this occasion.
              </p>
              <button className="btn block" onClick={() => navigate(`/gallery/${scene.occasion.type}/${scene.occasion.id}?format=${scene.format}`)}>
                Browse all 50 designs
              </button>
            </div>
            <div className="field">
              <label>Logo placement</label>
              <select value={scene.logo.placement} onChange={(e) => commit((d) => { d.logo.placement = e.target.value; }, 'Logo placement')}>
                {['top-center', 'top-left', 'bottom-center', 'bottom-left', 'badge'].map((p) => (
                  <option key={p} value={p}>{p.replace('-', ' ')}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Logo opacity</label>
              <input type="range" min={0.2} max={1} step={0.05} value={scene.logo.opacity} onChange={(e) => commit((d) => { d.logo.opacity = Number(e.target.value); }, 'Logo opacity')} />
            </div>
            <button className="btn danger block" onClick={async () => {
              if (!window.confirm('Delete this poster?')) return;
              await api.del(`/api/studio/posters/${poster.id}`);
              navigate('/designs');
            }}><IconTrash size={16} /> Delete poster</button>
          </div>
        ) : null}

        {tab === 'text' ? (
          <div className="card stack">
            {[
              ['kicker', 'Kicker', 70],
              ['headline', 'Headline', 120],
              ['subheadline', 'Supporting line', 260],
              ['body', 'Detail line', 200],
              ['cta', 'Call to action', 90],
              ['footNote', 'Price / promo line', 90],
              ['website', 'Website', 60],
            ].map(([key, label, max]) => (
              <div className="field" key={key as string}>
                <label>{label as string}</label>
                <textarea
                  value={(scene as any)[key as string] || ''}
                  maxLength={max as number}
                  rows={key === 'headline' || key === 'subheadline' ? 2 : 1}
                  style={{ minHeight: 46 }}
                  onChange={(e) => commit((d) => { (d as any)[key as string] = e.target.value; }, `Edit ${label}`)}
                />
              </div>
            ))}
            <div className="divider" />
            <div className="row between">
              <strong style={{ fontSize: '0.9rem' }}>Extra layers</strong>
              <button className="btn sm" onClick={addText}><IconPlus size={14} /> Text</button>
            </div>
            {(scene.elements || []).length === 0 ? <small>No extra layers yet.</small> : null}
            {(scene.elements || []).map((el: any, i: number) => (
              <div key={el.id || i} className={`layer ${selectedElement === i ? 'active' : ''}`}>
                <button className="grow" style={{ background: 'none', border: 0, color: 'inherit', textAlign: 'left', font: 'inherit' }} onClick={() => setSelectedElement(i)}>
                  {el.type === 'text' ? el.text : `${el.type} layer`}
                </button>
                <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label="Remove layer" onClick={() => commit((d) => { d.elements = d.elements.filter((_: any, idx: number) => idx !== i); }, 'Remove layer')}>
                  <IconTrash size={15} />
                </button>
              </div>
            ))}
            {selectedElement !== null && scene.elements?.[selectedElement] ? (
              <ElementEditor
                element={scene.elements[selectedElement]}
                onChange={(patch) => commit((d) => { d.elements[selectedElement] = { ...d.elements[selectedElement], ...patch }; }, 'Edit layer')}
              />
            ) : null}
          </div>
        ) : null}

        {tab === 'style' ? (
          <div className="card stack">
            <strong style={{ fontSize: '0.9rem' }}>Palette</strong>
            {(['bg1', 'bg2', 'ink', 'accent', 'soft'] as const).map((key) => (
              <div className="colour-row" key={key}>
                <label htmlFor={`c-${key}`}>{key}</label>
                <input
                  id={`c-${key}`}
                  type="color"
                  value={palette[key]}
                  onChange={(e) => commit((d) => { d.paletteOverride = { ...(d.paletteOverride || {}), [key]: e.target.value }; }, 'Palette')}
                  style={{ width: 60 }}
                />
                <code style={{ fontSize: '0.74rem' }}>{palette[key]}</code>
              </div>
            ))}
            <button className="btn sm" onClick={() => commit((d) => { d.paletteOverride = undefined; }, 'Reset palette')}>Reset to concept palette</button>
            <div className="divider" />
            <strong style={{ fontSize: '0.9rem' }}>Typography</strong>
            <div className="grid two">
              <div className="field">
                <label>Display font</label>
                <select value={scene.spec.type.display} onChange={(e) => commit((d) => { d.spec.type.display = e.target.value; }, 'Display font')}>
                  {fonts.map(([key, f]) => <option key={key} value={key}>{f.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Body font</label>
                <select value={scene.spec.type.body} onChange={(e) => commit((d) => { d.spec.type.body = e.target.value; }, 'Body font')}>
                  {fonts.map(([key, f]) => <option key={key} value={key}>{f.name}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Headline weight · {scene.spec.type.weight}</label>
              <input type="range" min={400} max={900} step={100} value={scene.spec.type.weight} onChange={(e) => commit((d) => { d.spec.type.weight = Number(e.target.value); }, 'Weight')} />
            </div>
            <div className="field">
              <label>Headline size · {scene.spec.type.scale.toFixed(2)}×</label>
              <input type="range" min={0.7} max={1.6} step={0.02} value={scene.spec.type.scale} onChange={(e) => commit((d) => { d.spec.type.scale = Number(e.target.value); }, 'Scale')} />
            </div>
            <div className="field">
              <label>Letter spacing · {scene.spec.type.tracking.toFixed(3)}</label>
              <input type="range" min={-0.05} max={0.25} step={0.005} value={scene.spec.type.tracking} onChange={(e) => commit((d) => { d.spec.type.tracking = Number(e.target.value); }, 'Tracking')} />
            </div>
            <label className="switch">
              <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>Italic display type</span>
              <input type="checkbox" checked={Boolean(scene.spec.type.italic)} onChange={(e) => commit((d) => { d.spec.type.italic = e.target.checked; }, 'Italic')} />
            </label>
            <label className="switch">
              <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>Uppercase headline</span>
              <input type="checkbox" checked={scene.spec.type.case === 'upper'} onChange={(e) => commit((d) => { d.spec.type.case = e.target.checked ? 'upper' : 'none'; }, 'Case')} />
            </label>
          </div>
        ) : null}

        {tab === 'image' ? (
          <div className="card stack sm">
            <strong style={{ fontSize: '0.9rem' }}>Artwork layer</strong>
            <p className="hint" style={{ margin: 0 }}>
              The design renders its own vector artwork. You can add an AI background or your own photograph on top of it.
            </p>
            <button className="btn block" onClick={regenerateArtwork} disabled={Boolean(busy)}><IconWand size={16} /> Generate AI background</button>
            <label className="btn block" style={{ cursor: 'pointer' }}>
              <IconUpload size={16} /> Upload an image
              <input type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadBackground(f); }} />
            </label>
            {scene.artwork.imagePath ? (
              <>
                <div className="field">
                  <label>Image opacity · {Math.round((scene.artwork.opacity ?? 1) * 100)}%</label>
                  <input type="range" min={0.1} max={1} step={0.05} value={scene.artwork.opacity ?? 1} onChange={(e) => commit((d) => { d.artwork.opacity = Number(e.target.value); }, 'Image opacity')} />
                </div>
                <button className="btn danger block" onClick={() => commit((d) => { d.artwork = { ...d.artwork, imagePath: null, provider: null, blend: 'procedural' }; }, 'Remove image')}>
                  <IconTrash size={16} /> Remove image layer
                </button>
              </>
            ) : null}
            <div className="divider" />
            <label className="switch">
              <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>Show vector artwork</span>
              <input type="checkbox" checked={scene.artwork.blend !== 'none'} onChange={(e) => commit((d) => { d.artwork.blend = e.target.checked ? 'procedural' : 'none'; }, 'Artwork toggle')} />
            </label>
          </div>
        ) : null}

        {tab === 'caption' ? (
          <div className="card stack sm">
            <div className="row between">
              <strong style={{ fontSize: '0.9rem' }}>Caption & hashtags</strong>
              <span className={`badge ${caption ? 'ok' : 'warn'}`}>{caption ? caption.provider : 'not generated'}</span>
            </div>
            <button className="btn primary block" onClick={() => generateCaption()} disabled={Boolean(busy)}>
              <IconWand size={16} /> {caption ? 'Generate another version' : 'Generate captions with AI'}
            </button>
            {caption ? (
              <>
                <div className="field">
                  <label>Opening headline</label>
                  <input value={caption.headline} onChange={(e) => setCaption({ ...caption, headline: e.target.value })} />
                </div>
                <div className="field">
                  <label>Instagram caption</label>
                  <textarea value={captionEdits.instagram} rows={8} onChange={(e) => setCaptionEdits({ ...captionEdits, instagram: e.target.value })} />
                  <span className="hint">{captionEdits.instagram.length} characters (limit 2200)</span>
                </div>
                <div className="field">
                  <label>Facebook caption</label>
                  <textarea value={captionEdits.facebook} rows={6} onChange={(e) => setCaptionEdits({ ...captionEdits, facebook: e.target.value })} />
                </div>
                <div className="field">
                  <label>Hashtags · tap to remove</label>
                  <div className="chip-row" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
                    {hashtags.map((tag) => (
                      <button key={tag} className="chip active" onClick={() => setHashtags(hashtags.filter((t) => t !== tag))}>{tag} ✕</button>
                    ))}
                  </div>
                  <div className="row">
                    <input placeholder="#NewHashtag" onKeyDown={(e) => {
                      if (e.key !== 'Enter') return;
                      const value = (e.target as HTMLInputElement).value.trim();
                      if (!value) return;
                      setHashtags([...new Set([...hashtags, value.startsWith('#') ? value : `#${value}`])]);
                      (e.target as HTMLInputElement).value = '';
                    }} />
                    <button className="btn" onClick={() => setHashtags(caption.hashtags)}>Reset</button>
                  </div>
                </div>
                <div className="field">
                  <label>Link used in the caption</label>
                  <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" />
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn sm grow" onClick={() => { navigator.clipboard?.writeText(`${captionEdits.instagram}\n\n${hashtags.join(' ')}`); toast('Instagram caption copied', 'ok'); }}>
                    <IconCopy size={15} /> Copy IG
                  </button>
                  <button className="btn sm grow" onClick={() => { navigator.clipboard?.writeText(`${captionEdits.facebook}\n\n${hashtags.join(' ')}`); toast('Facebook caption copied', 'ok'); }}>
                    <IconCopy size={15} /> Copy FB
                  </button>
                </div>
                <details>
                  <summary style={{ cursor: 'pointer', fontSize: '0.84rem', color: 'var(--text-3)' }}>Long-form version</summary>
                  <textarea readOnly rows={10} value={caption.long} style={{ marginTop: 8 }} />
                </details>
              </>
            ) : (
              <p className="hint">Captions are generated from the imported service or festival facts — never invented prices or promises.</p>
            )}
          </div>
        ) : null}

        {tab === 'publish' ? (
          <div className="card stack sm">
            {accounts.length === 0 ? (
              <Notice kind="warn">
                No Meta accounts are connected yet. <a href="/meta">Connect Facebook & Instagram</a> first — publishing uses the official Meta Graph API only.
              </Notice>
            ) : (
              <p className="meta-line">
                {accounts.map((a) => (
                  <span key={a.id} className="badge ok">{a.platform === 'facebook' ? 'Facebook' : 'Instagram'} · {a.name}</span>
                ))}
              </p>
            )}
            <div className="field">
              <label>Publish to</label>
              <div className="chip-row">
                {['facebook', 'instagram'].map((p) => (
                  <button key={p} className={`chip ${platforms.includes(p) ? 'active' : ''}`} onClick={() => setPlatforms(platforms.includes(p) ? platforms.filter((x) => x !== p) : [...platforms, p])}>
                    {p === 'facebook' ? 'Facebook Page' : 'Instagram'}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Schedule (optional)</label>
              <input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
              <div className="row" style={{ gap: 8, marginTop: 4 }}>
                <button className="btn sm" onClick={schedule} disabled={Boolean(busy)}>Schedule it</button>
                <button className="btn sm ghost" onClick={() => {
                  const d = new Date(Date.now() + 3600_000);
                  const pad = (n: number) => String(n).padStart(2, '0');
                  setScheduleAt(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
                }}>In 1 hour</button>
              </div>
            </div>
            <div className="divider" />
            <div className="notice warn">
              <IconEye />
              <span>Nothing is published until you tap <strong>Publish now</strong> and confirm the account, platforms and caption. Every publish is recorded in Published posts.</span>
            </div>
            {previewSrc ? <img src={previewSrc} alt="Final poster preview" style={{ width: '100%', borderRadius: 10 }} /> : null}
            <button className="btn primary block" onClick={publishNow} disabled={Boolean(busy)} style={{ minHeight: 52 }}>
              <IconSend size={17} /> Publish now
            </button>
            <p className="hint" style={{ margin: 0 }}>
              Requires app-review approval for <code>pages_manage_posts</code> and <code>instagram_content_publish</code>, and a public https
              <code>PUBLIC_BASE_URL</code> so Meta can fetch the image.
            </p>
          </div>
        ) : null}

        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm ghost grow" onClick={() => download(2)} disabled={Boolean(busy)}><IconDownload size={15} /> 2× export</button>
          <button className="btn sm ghost grow" onClick={async () => {
            const dup = await api.post<{ poster: any }>(`/api/studio/posters/${poster.id}/duplicate`).catch((e) => { toast(e.message, 'err'); return null; });
            if (dup) navigate(`/editor/${dup.poster.id}`);
          }}><IconCopy size={15} /> Duplicate</button>
        </div>
      </main>
    </>
  );
}

function ElementEditor({ element, onChange }: { element: any; onChange: (patch: any) => void }) {
  return (
    <div className="stack sm" style={{ borderTop: '1px solid var(--line-soft)', paddingTop: 10 }}>
      {element.type === 'text' ? (
        <>
          <div className="field">
            <label>Text</label>
            <input value={element.text} onChange={(e) => onChange({ text: e.target.value })} />
          </div>
          <div className="field">
            <label>Font size · {element.size}</label>
            <input type="range" min={14} max={110} value={element.size} onChange={(e) => onChange({ size: Number(e.target.value) })} />
          </div>
          <div className="field">
            <label>Colour</label>
            <input type="color" value={element.color} onChange={(e) => onChange({ color: e.target.value })} />
          </div>
        </>
      ) : null}
      <div className="grid two">
        <div className="field">
          <label>Horizontal %</label>
          <input type="range" min={0} max={95} value={element.x} onChange={(e) => onChange({ x: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label>Vertical %</label>
          <input type="range" min={0} max={95} value={element.y} onChange={(e) => onChange({ y: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label>Width %</label>
          <input type="range" min={10} max={100} value={element.width} onChange={(e) => onChange({ width: Number(e.target.value) })} />
        </div>
        <div className="field">
          <label>Opacity</label>
          <input type="range" min={0.1} max={1} step={0.05} value={element.opacity ?? 1} onChange={(e) => onChange({ opacity: Number(e.target.value) })} />
        </div>
      </div>
    </div>
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that file'));
    reader.readAsDataURL(file);
  });
}

function slugify(value: string) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'poster';
}
