import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, fmtDate, fmtDateTime } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Empty, Notice } from '../components/shell';
import { useToast } from '../components/Toast';
import { Confirm } from '../components/Modal';
import { IconSend, IconPlus, IconTrash, IconSparkle, IconCheck, IconWarning } from '../components/Icons';

export default function CampaignDetail() {
  const { id = '' } = useParams();
  const { brand, user } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [campaign, setCampaign] = useState<any>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<any[] | null>(null);
  usePageTitle(campaign?.name || 'Campaign');

  const load = () => api.get<{ campaign: any }>(`/api/campaigns/${id}`).then((r) => setCampaign(r.campaign)).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, [id]);

  const publishAll = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ results: any[] }>(`/api/publishing/campaigns/${id}/publish`, { confirm: true }).catch(async (e) => {
        // publishing endpoints are mounted at /api
        if (e.status === 404) return api.post<{ results: any[] }>(`/api/campaigns/${id}/publish`, { confirm: true });
        throw e;
      });
      setResults(res.results);
      await load();
      toast('Campaign publishing finished', 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <>
      <TopBar brand={brand} back="/campaigns" title={campaign?.name || 'Campaign'} subtitle={campaign?.status} />
      <main className="page stack">
        {!campaign ? <Loading rows={4} /> : (
          <>
            <div className="card stack sm">
              <div className="row between">
                <span className={`badge ${campaign.status === 'published' ? 'ok' : ''}`}>{campaign.status}</span>
                <small>{campaign.items.length} posters · {campaign.posts.length} posts</small>
              </div>
              {campaign.objective ? <p style={{ margin: 0 }}>{campaign.objective}</p> : null}
              <p className="meta-line">
                {campaign.start_date ? <span>{fmtDate(campaign.start_date)}</span> : null}
                {campaign.end_date ? <span>→ {fmtDate(campaign.end_date)}</span> : null}
              </p>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn grow" onClick={() => navigate('/create')}><IconPlus size={15} /> Add a poster</button>
                {user?.role === 'admin' ? (
                  <button className="btn primary grow" onClick={() => setConfirming(true)} disabled={busy || campaign.items.length === 0}>
                    <IconSend size={15} /> Publish campaign
                  </button>
                ) : null}
              </div>
            </div>

            {results ? (
              <div className="card stack sm">
                <strong style={{ fontSize: '0.9rem' }}>Last publish run</strong>
                {results.map((r, i) => (
                  <div key={i} className="row between" style={{ fontSize: '0.84rem' }}>
                    <span>Item {r.itemId}</span>
                    <span className={`badge ${r.status === 'published' ? 'ok' : r.status === 'failed' ? 'err' : 'warn'}`}>
                      {r.status}{r.error ? `: ${r.error}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            <section className="stack sm">
              <h2 style={{ fontSize: '1rem' }}>Posters in this campaign</h2>
              {campaign.items.length === 0 ? (
                <Empty icon={<IconSparkle />} title="No posters attached yet">
                  Create a poster, then attach it from the editor or the campaign screen.
                </Empty>
              ) : (
                <div className="gallery-grid">
                  {campaign.items.map((item: any) => (
                    <div key={item.id} className="poster-tile" style={{ cursor: 'pointer' }} onClick={() => item.poster_id && navigate(`/editor/${item.poster_id}`)}>
                      {item.preview_path ? (
                        <img src={item.preview_path} alt={item.occasion_name || 'Poster'} style={{ width: '100%', display: 'block' }} />
                      ) : (
                        <div className="skeleton" style={{ aspectRatio: '4 / 5' }} />
                      )}
                      <span className="cap">
                        <span className="n">{item.occasion_name || 'Poster'}</span>
                        <span className="f">{item.status}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="stack sm">
              <h2 style={{ fontSize: '1rem' }}>Posts</h2>
              {campaign.posts.length === 0 ? <p className="hint">No posts created for this campaign yet.</p> : (
                <div className="card tight" style={{ padding: 0 }}>
                  <div className="list">
                    {campaign.posts.map((p: any) => (
                      <div key={p.id} className="list-item" style={{ cursor: 'default' }}>
                        <div className="main">
                          <strong>{p.title || `Post ${p.id}`}</strong>
                          <span>{p.scheduled_at ? fmtDateTime(p.scheduled_at) : p.platforms.join(' + ')}</span>
                        </div>
                        <span className={`badge ${p.status === 'published' ? 'ok' : p.status === 'failed' ? 'err' : 'warn'}`}>{p.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <Confirm
        open={confirming}
        title="Publish the whole campaign?"
        message={
          <>
            <p>Each poster in this campaign will be published to <strong>Facebook and Instagram</strong> using the connected accounts.</p>
            <p>This publishes live content. Review the captions in each post first if you have not already.</p>
          </>
        }
        confirmLabel="Yes, publish now"
        busy={busy}
        onConfirm={publishAll}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
