import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice, BrandMark } from '../components/shell';
import { useToast } from '../components/Toast';
import { FONT_FAMILIES } from '@shared/fonts.js';
import { IconUpload, IconWarning, IconCheck, IconRefresh } from '../components/Icons';

interface Brand {
  id: number;
  brand_name: string;
  tagline: string | null;
  website: string;
  logo_path: string | null;
  logo_alt_path: string | null;
  logo_source_url: string | null;
  logo_sha256: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  accent_color: string | null;
  ink_color: string | null;
  paper_color: string | null;
  heading_font: string | null;
  body_font: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  registration_info: string | null;
  updated_at: string | null;
}

const FIELDS: { key: keyof Brand; label: string; type?: string; hint?: string; group: string }[] = [
  { key: 'brand_name', label: 'Brand name', group: 'Identity' },
  { key: 'tagline', label: 'Tagline', group: 'Identity' },
  { key: 'website', label: 'Website', type: 'url', group: 'Identity' },
  { key: 'email', label: 'Public email', type: 'email', group: 'Contact' },
  { key: 'phone', label: 'Phone', group: 'Contact' },
  { key: 'address', label: 'Address', group: 'Contact' },
  { key: 'registration_info', label: 'Registration / Udyam', group: 'Contact' },
  { key: 'facebook_url', label: 'Facebook page URL', type: 'url', group: 'Social' },
  { key: 'instagram_url', label: 'Instagram profile URL', type: 'url', group: 'Social' },
];

export default function BrandSettings() {
  usePageTitle('Brand profile');
  const { user, refreshBrand } = useSession();
  const toast = useToast();
  const navigate = useNavigate();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [draft, setDraft] = useState<Partial<Brand>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = () => api.get<{ brand: Brand }>('/api/catalog/brand').then((r) => {
    setBrand(r.brand);
    setDraft(r.brand || {});
  }).catch((e) => toast(e.message, 'err'));

  useEffect(() => { load(); }, []);

  const save = async () => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      for (const f of FIELDS) payload[f.key as string] = draft[f.key] ?? null;
      for (const k of ['primary_color', 'secondary_color', 'accent_color', 'ink_color', 'paper_color', 'heading_font', 'body_font']) {
        payload[k] = (draft as any)[k] ?? null;
      }
      const res = await api.patch<{ brand: Brand }>('/api/catalog/brand', payload);
      setBrand(res.brand);
      setDraft(res.brand);
      await refreshBrand();
      toast('Brand profile saved', 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (file: File) => {
    if (file.size > 8 * 1024 * 1024) {
      toast('Logo must be under 8 MB', 'err');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read that file'));
        reader.readAsDataURL(file);
      });
      const res = await api.post<{ logoPath: string; sha256: string; bytes: number; dimensions: { width: number; height: number } | null }>('/api/catalog/brand/logo', { dataUrl, filename: file.name });
      await load();
      await refreshBrand();
      toast(`Logo stored unchanged (${res.dimensions ? `${res.dimensions.width}×${res.dimensions.height}` : `${Math.round(res.bytes / 1024)} kB`})`, 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const groups = [...new Set(FIELDS.map((f) => f.group))];
  const isAdmin = user?.role === 'admin';

  return (
    <>
      <TopBar brand={brand} back="/" title="Brand profile" subtitle="Used in every poster and caption" />
      <main className="page stack">
        {!brand ? <Loading rows={5} /> : (
          <>
            <div className="card stack sm">
              <div className="row between">
                <strong style={{ fontSize: '0.95rem' }}>Official logo</strong>
                {brand.logo_path ? <span className="badge ok"><IconCheck size={12} /> Stored</span> : <span className="badge warn">Not set</span>}
              </div>
              <div className="logo-drop">
                {brand.logo_path ? (
                  <img src={brand.logo_path} alt={`${brand.brand_name} logo`} />
                ) : (
                  <>
                    <BrandMark brand={brand as any} compact />
                    <p className="hint" style={{ margin: '10px 0 0', textAlign: 'center' }}>
                      No official logo file yet. Upload the exact original — the studio never redraws or distorts it.
                    </p>
                  </>
                )}
              </div>
              {isAdmin ? (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    style={{ display: 'none' }}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); }}
                  />
                  <button className="btn primary block" onClick={() => fileRef.current?.click()} disabled={uploading}>
                    <IconUpload size={16} /> {uploading ? 'Uploading…' : brand.logo_path ? 'Replace logo' : 'Upload logo'}
                  </button>
                </>
              ) : <Notice kind="warn">Only an administrator can change the logo.</Notice>}
              <p className="hint" style={{ margin: 0 }}>
                Use a transparent PNG (or SVG) with generous padding. The file is stored byte-for-byte with its SHA-256 recorded so every poster
                references the same original. Recommended height ≥ 400 px.
              </p>
              {brand.logo_sha256 ? <p className="meta-line" style={{ margin: 0 }}>SHA-256 {brand.logo_sha256.slice(0, 24)}… · source {brand.logo_source_url || 'unknown'}</p> : null}
            </div>

            <div className="card stack sm">
              <strong style={{ fontSize: '0.95rem' }}>Brand palette</strong>
              <div className="grid two">
                {([
                  ['primary_color', 'Primary'],
                  ['secondary_color', 'Secondary'],
                  ['accent_color', 'Accent'],
                  ['ink_color', 'Ink'],
                  ['paper_color', 'Paper'],
                ] as [keyof Brand, string][]).map(([key, label]) => (
                  <div className="field" key={key as string}>
                    <label htmlFor={key as string}>{label}</label>
                    <div className="row" style={{ gap: 6 }}>
                      <input
                        id={key as string}
                        type="color"
                        value={String(draft[key] || '#000000')}
                        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                        style={{ width: 46, padding: 3 }}
                        disabled={!isAdmin}
                      />
                      <input value={String(draft[key] || '')} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} disabled={!isAdmin} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid two">
                <div className="field">
                  <label htmlFor="heading_font">Heading font</label>
                  <select id="heading_font" value={String(draft.heading_font || '')} onChange={(e) => setDraft({ ...draft, heading_font: e.target.value })} disabled={!isAdmin}>
                    <option value="">—</option>
                    {Object.entries(FONT_FAMILIES as Record<string, { name: string }>).map(([key, f]) => <option key={key} value={key}>{f.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="body_font">Body font</label>
                  <select id="body_font" value={String(draft.body_font || '')} onChange={(e) => setDraft({ ...draft, body_font: e.target.value })} disabled={!isAdmin}>
                    <option value="">—</option>
                    {Object.entries(FONT_FAMILIES as Record<string, { name: string }>).map(([key, f]) => <option key={key} value={key}>{f.name}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {groups.map((group) => (
              <div className="card stack sm" key={group}>
                <strong style={{ fontSize: '0.95rem' }}>{group}</strong>
                {FIELDS.filter((f) => f.group === group).map((f) => (
                  <div className="field" key={f.key as string}>
                    <label htmlFor={f.key as string}>{f.label}</label>
                    {f.key === 'address' ? (
                      <textarea id={f.key as string} rows={3} value={String(draft[f.key] || '')} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} disabled={!isAdmin} />
                    ) : (
                      <input
                        id={f.key as string}
                        type={f.type || 'text'}
                        value={String(draft[f.key] || '')}
                        onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                        disabled={!isAdmin}
                      />
                    )}
                  </div>
                ))}
              </div>
            ))}

            {isAdmin ? (
              <button className="btn primary block" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save brand profile'}</button>
            ) : null}

            <Notice>
              <IconWarning />
              <span>
                astrosivam.com is the source of truth. Refreshing the website import overwrites these fields with the live values — edit only to
                correct a mis-extraction.
              </span>
            </Notice>
            <button className="btn block" onClick={() => navigate('/services')}><IconRefresh size={15} /> Go to website import</button>
          </>
        )}
      </main>
    </>
  );
}
