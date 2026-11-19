import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice, Section } from '../components/shell';
import { useToast } from '../components/Toast';
import { IconShield, IconInfo, IconGear, IconRefresh, IconUsers, IconEye } from '../components/Icons';

export default function AdminSettings() {
  usePageTitle('Admin settings');
  const { brand, user } = useSession();
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [group, setGroup] = useState('AI');

  const load = () => api.get<any>('/api/settings').then((r) => setData(r)).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, []);

  const setValue = (key: string, value: any) => setDraft({ ...draft, [key]: value });

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/api/settings', { settings: draft });
      setDraft({});
      await load();
      toast('Settings saved', 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const dirty = Object.keys(draft).length > 0;
  const groups = data ? [...new Set<any>(data.settings.map((s: any) => s.group))] : [];

  return (
    <>
      <TopBar brand={brand} back="/" title="Admin settings" subtitle="AI providers, Meta app, safety" />
      <main className="page stack">
        {!data ? <Loading rows={5} /> : (
          <>
            <div className="card stack sm">
              <strong style={{ fontSize: '0.92rem' }}>Environment</strong>
              <div className="meta-line">
                <span className="badge">{data.environment.dbClient}</span>
                <span className="badge">{data.environment.nodeEnv}</span>
                <span className={`badge ${data.environment.metaConfigured ? 'ok' : 'warn'}`}>
                  Meta {data.environment.metaConfigured ? 'configured' : 'not configured'}
                </span>
                <span className="badge">Graph {data.environment.graphVersion}</span>
              </div>
              {!data.environment.publicBaseUrl ? (
                <Notice kind="warn">PUBLIC_BASE_URL is not set — image publishing to Instagram and Facebook needs a public https URL.</Notice>
              ) : null}
            </div>

            <div className="chip-row">
              {groups.map((g) => <button key={g} className={`chip ${group === g ? 'active' : ''}`} onClick={() => setGroup(g)}>{g}</button>)}
            </div>

            <Section title={`${group} configuration`}>
              <div className="card stack sm">
                {data.settings.filter((s: any) => s.group === group).map((s: any) => (
                  <div className="field" key={s.key}>
                    <label htmlFor={s.key}>
                      {s.label}
                      {s.secret ? <span className="badge" style={{ marginLeft: 6 }}>secret</span> : null}
                    </label>
                    {s.type === 'select' ? (
                      <select id={s.key} value={draft[s.key] ?? s.value ?? ''} onChange={(e) => setValue(s.key, e.target.value)}>
                        {s.options.map((o: string) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : s.type === 'boolean' ? (
                      <label className="switch">
                        <input
                          id={s.key}
                          type="checkbox"
                          checked={draft[s.key] !== undefined ? Boolean(draft[s.key]) : s.value === 'true' || s.value === '1'}
                          onChange={(e) => setValue(s.key, e.target.checked ? 'true' : 'false')}
                        />
                        <span>{draft[s.key] !== undefined ? String(draft[s.key]) : String(s.value)}</span>
                      </label>
                    ) : (
                      <input
                        id={s.key}
                        type={s.type === 'password' ? 'password' : 'text'}
                        autoComplete="off"
                        placeholder={s.secret && s.isSet ? 'Stored — leave blank to keep' : ''}
                        value={draft[s.key] ?? (s.type === 'password' ? '' : s.value ?? '')}
                        onChange={(e) => setValue(s.key, e.target.value)}
                      />
                    )}
                    {s.secret && s.isSet && !draft[s.key] ? <span className="hint">Current value {s.value}</span> : null}
                  </div>
                ))}
              </div>
            </Section>

            <button className="btn primary block" onClick={save} disabled={!dirty || saving}>
              {saving ? 'Saving…' : dirty ? `Save ${Object.keys(draft).length} change(s)` : 'No changes'}
            </button>

            <Section title="Advisories">
              <div className="card stack sm">
                {data.advisory.map((a: string) => (
                  <p key={a} style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-2)' }}><IconInfo size={14} /> {a}</p>
                ))}
              </div>
            </Section>

            <Section title="Other admin tools">
              <div className="card tight" style={{ padding: 0 }}>
                <div className="list">
                  <a className="list-item" href="/users"><IconUsers /> <div className="main"><strong>Users & roles</strong><span>Invite editors, reset passwords</span></div></a>
                  <a className="list-item" href="/meta"><IconShield /> <div className="main"><strong>Meta connection</strong><span>OAuth, accounts, permissions</span></div></a>
                  <a className="list-item" href="/published"><IconEye /> <div className="main"><strong>Publishing history</strong><span>Results and platform errors</span></div></a>
                </div>
              </div>
            </Section>

            <Notice>
              <IconGear />
              <span>
                Provider keys are encrypted with AES-256-GCM before storage and are never returned to the browser in clear text. The studio works
                fully without them using its built-in copywriter.
              </span>
            </Notice>
          </>
        )}
      </main>
    </>
  );
}
