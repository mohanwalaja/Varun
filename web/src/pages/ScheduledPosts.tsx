import React, { useEffect, useState } from 'react';
import { api, Post, fmtDateTime, relTime } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Empty, Notice } from '../components/shell';
import { useToast } from '../components/Toast';
import { Confirm } from '../components/Modal';
import { IconClock, IconSend, IconTrash, IconWarning } from '../components/Icons';

export default function ScheduledPosts() {
  usePageTitle('Scheduled posts');
  const { brand, user } = useSession();
  const toast = useToast();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [action, setAction] = useState<{ post: Post; kind: 'publish' | 'cancel' } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get<{ posts: Post[] }>('/api/posts?status=scheduled,draft').then((r) => setPosts(r.posts)).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, []);

  const run = async () => {
    if (!action) return;
    setBusy(true);
    try {
      if (action.kind === 'publish') {
        const res = await api.post<any>(`/api/posts/${action.post.id}/publish`, { confirm: true });
        if (res.status === 'published' || res.status === 'partial') toast('Published', 'ok');
        else toast(res.results?.find((r: any) => r.status === 'failed')?.error || 'Publishing failed', 'err');
      } else {
        await api.post(`/api/posts/${action.post.id}/cancel`);
        toast('Post cancelled', 'ok');
      }
      await load();
    } catch (e: any) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
      setAction(null);
    }
  };

  const remove = async (post: Post) => {
    if (!window.confirm('Delete this draft/scheduled post?')) return;
    try {
      await api.del(`/api/posts/${post.id}`);
      await load();
      toast('Deleted', 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    }
  };

  const runScheduler = async () => {
    try {
      const res = await api.post<any>('/api/scheduler/run');
      toast(`Scheduler processed ${res.processed} post(s)`, 'ok');
      await load();
    } catch (e: any) {
      toast(e.message, 'err');
    }
  };

  const overdue = (posts || []).filter((p) => p.status === 'scheduled' && p.scheduled_at && new Date(`${p.scheduled_at.replace(' ', 'T')}Z`).getTime() < Date.now());

  return (
    <>
      <TopBar brand={brand} back="/" title="Scheduled posts" subtitle="Queue and drafts" />
      <main className="page stack">
        {overdue.length ? (
          <Notice kind="warn">
            <IconWarning />
            <span>
              {overdue.length} scheduled post{overdue.length > 1 ? 's are' : ' is'} past their time and still queued. The scheduler runs every minute
              while the server is up — you can also publish now or run the scheduler manually.
            </span>
          </Notice>
        ) : null}

        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm grow" onClick={load}>Refresh</button>
          {user?.role === 'admin' ? <button className="btn sm grow" onClick={runScheduler}>Run scheduler</button> : null}
        </div>

        {!posts ? <Loading rows={4} /> : posts.length === 0 ? (
          <Empty icon={<IconClock />} title="Nothing queued">
            Schedule a post from the poster editor, or publish immediately from the Publish tab.
          </Empty>
        ) : (
          <div className="stack sm">
            {posts.map((p) => (
              <div key={p.id} className="card tight stack sm">
                <div className="row" style={{ gap: 12 }}>
                  {p.poster?.preview_path ? (
                    <img src={p.poster.preview_path} alt="" style={{ width: 56, height: 70, objectFit: 'cover', borderRadius: 8 }} />
                  ) : (
                    <div className="skeleton" style={{ width: 56, height: 70 }} />
                  )}
                  <div className="grow">
                    <strong style={{ fontSize: '0.9rem', display: 'block' }}>{p.title || 'Post'}</strong>
                    <span className="meta-line">
                      <span className={`badge ${p.status === 'scheduled' ? 'info' : ''}`}>{p.status}</span>
                      <span>{p.platforms.join(' + ')}</span>
                    </span>
                    <span className="meta-line">
                      {p.scheduled_at ? <><IconClock size={13} /> {fmtDateTime(p.scheduled_at)} · {relTime(p.scheduled_at)}</> : 'Not scheduled'}
                    </span>
                  </div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn sm grow" onClick={() => setAction({ post: p, kind: 'publish' })}><IconSend size={14} /> Publish now</button>
                  <button className="btn sm ghost" onClick={() => api.post(`/api/posts/${p.id}/cancel`).then(load).catch((e) => toast(e.message, 'err'))}>Cancel</button>
                  <button className="icon-btn" aria-label="Delete" onClick={() => remove(p)}><IconTrash size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Confirm
        open={Boolean(action)}
        title={action?.kind === 'publish' ? 'Publish this post now?' : 'Cancel this post?'}
        message={
          action?.kind === 'publish'
            ? <>It will be published immediately to <strong>{action?.post.platforms.join(' + ')}</strong>. This cannot be undone from the studio.</>
            : 'The post will be removed from the queue. You can create it again later.'
        }
        confirmLabel={action?.kind === 'publish' ? 'Publish now' : 'Cancel post'}
        danger={action?.kind === 'cancel'}
        busy={busy}
        onConfirm={run}
        onCancel={() => setAction(null)}
      />
    </>
  );
}
