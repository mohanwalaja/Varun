import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Festival, Service, fmtDate } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Empty } from '../components/shell';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { IconSend, IconPlus, IconChevron } from '../components/Icons';

export default function Campaigns() {
  usePageTitle('Campaigns');
  const { brand } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [campaigns, setCampaigns] = useState<any[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const [festivals, setFestivals] = useState<Festival[]>([]);

  const load = () => api.get<{ campaigns: any[] }>('/api/campaigns').then((r) => setCampaigns(r.campaigns)).catch((e) => toast(e.message, 'err'));

  useEffect(() => {
    load();
    api.get<{ services: Service[] }>('/api/catalog/services').then((r) => setServices(r.services));
    api.get<{ festivals: Festival[] }>('/api/catalog/festivals').then((r) => setFestivals(r.festivals));
  }, []);

  return (
    <>
      <TopBar
        brand={brand}
        back="/"
        title="Campaigns"
        subtitle="Group posters, captions and schedules"
        right={<button className="icon-btn" aria-label="New campaign" onClick={() => setCreating(true)}><IconPlus /></button>}
      />
      <main className="page stack">
        <button className="btn primary block" onClick={() => setCreating(true)}><IconPlus size={16} /> Create a campaign</button>

        {!campaigns ? <Loading rows={4} /> : campaigns.length === 0 ? (
          <Empty icon={<IconSend />} title="No campaigns yet">
            A campaign groups several posters — for example a Diwali week — so you can review and publish them together.
          </Empty>
        ) : (
          <div className="stack sm">
            {campaigns.map((c) => (
              <button key={c.id} className="card tight" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => navigate(`/campaigns/${c.id}`)}>
                <div className="row between">
                  <strong style={{ fontSize: '0.95rem' }}>{c.name}</strong>
                  <span className={`badge ${c.status === 'published' ? 'ok' : c.status === 'scheduled' ? 'info' : ''}`}>{c.status}</span>
                </div>
                <p className="meta-line" style={{ margin: '6px 0 0' }}>
                  <span>{c.items.length} posters</span>
                  <span>{c.posts.filter((p: any) => p.status === 'published').length} published</span>
                  {c.start_date ? <span>{fmtDate(c.start_date)}</span> : null}
                </p>
                {c.objective ? <p style={{ margin: '6px 0 0', fontSize: '0.84rem' }}>{c.objective}</p> : null}
              </button>
            ))}
          </div>
        )}
      </main>

      <Modal open={creating} title="New campaign" onClose={() => setCreating(false)}>
        <CampaignForm
          services={services}
          festivals={festivals}
          onCancel={() => setCreating(false)}
          onCreated={(id) => navigate(`/campaigns/${id}`)}
        />
      </Modal>
    </>
  );
}

function CampaignForm({ services, festivals, onCancel, onCreated }: { services: Service[]; festivals: Festival[]; onCancel: () => void; onCreated: (id: number) => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [objective, setObjective] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [serviceIds, setServiceIds] = useState<number[]>([]);
  const [festivalIds, setFestivalIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post<{ id: number }>('/api/campaigns', { name, objective, startDate: startDate || null, endDate: endDate || null, serviceIds, festivalIds });
      toast('Campaign created', 'ok');
      onCreated(res.id);
    } catch (err: any) {
      toast(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={submit}>
      <div className="field">
        <label htmlFor="cname">Campaign name *</label>
        <input id="cname" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Diwali week 2026" />
      </div>
      <div className="field">
        <label>Objective</label>
        <input value={objective} onChange={(e) => setObjective(e.target.value)} placeholder="Drive Birth Jathagam orders" />
      </div>
      <div className="grid two">
        <div className="field">
          <label>Start</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div className="field">
          <label>End</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label>Services in this campaign</label>
        <div className="chip-row" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
          {services.map((s) => (
            <button type="button" key={s.id} className={`chip ${serviceIds.includes(s.id) ? 'active' : ''}`} onClick={() => setServiceIds(serviceIds.includes(s.id) ? serviceIds.filter((x) => x !== s.id) : [...serviceIds, s.id])}>
              {s.name}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Festivals in this campaign</label>
        <div className="chip-row" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
          {festivals.slice(0, 40).map((f) => (
            <button type="button" key={f.id} className={`chip ${festivalIds.includes(f.id) ? 'active' : ''}`} onClick={() => setFestivalIds(festivalIds.includes(f.id) ? festivalIds.filter((x) => x !== f.id) : [...festivalIds, f.id])}>
              {f.name}
            </button>
          ))}
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn ghost grow" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn primary grow" disabled={busy}>{busy ? 'Saving…' : 'Create campaign'}</button>
      </div>
    </form>
  );
}
