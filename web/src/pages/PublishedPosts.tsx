import React, { useEffect, useState } from 'react';
import { api, Post, fmtDateTime } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Empty, Notice } from '../components/shell';
import { useToast } from '../components/Toast';
import { IconCheck, IconFacebook, IconInstagram, IconLink, IconWarning, IconRefresh } from '../components/Icons';

export default function PublishedPosts() {
  usePageTitle('Published posts');
  const { brand, user } = useSession();
  const toast = useToast();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [filter, setFilter] = useState('published,partial,failed');

  const load = () => api.get<{ posts: Post[] }>(`/api/posts?status=${filter}`).then((r) => setPosts(r.posts)).catch((e) => toast(e.message, 'err'));
  useEffect(() => { load(); }, [filter]);

  const retry = async (post: Post) => {
    if (!window.confirm('Retry publishing this post to the platforms that failed?')) return;
    try {
      const res = await api.post<any>(`/api/posts/${post.id}/publish`, { confirm: true });
      toast(res.status === 'failed' ? 'Still failing — see the error below' : 'Published', res.status === 'failed' ? 'err' : 'ok');
      await load();
    } catch (e: any) {
      toast(e.message, 'err');
    }
  };

  const refreshMetrics = async () => {
    try {
      const res = await api.post<any>('/api/analytics/refresh');
      toast(`Refreshed ${res.refreshed} post(s)`, 'ok');
    } catch (e: any) {
      toast(e.message, 'err');
    }
  };

  return (
    <>
      <TopBar brand={brand} back="/" title="Published posts" subtitle="History, results and errors" />
      <main className="page stack">
        <div className="chip-row">
          {[
            ['published,partial,failed', 'All results'],
            ['published', 'Published'],
            ['partial', 'Partial'],
            ['failed', 'Failed'],
          ].map(([value, label]) => (
            <button key={value} className={`chip ${filter === value ? 'active' : ''}`} onClick={() => setFilter(value)}>{label}</button>
          ))}
        </div>
        {user?.role === 'admin' ? (
          <button className="btn sm" onClick={refreshMetrics}><IconRefresh size={14} /> Refresh platform metrics</button>
        ) : null}

        {!posts ? <Loading rows={4} /> : posts.length === 0 ? (
          <Empty icon={<IconCheck />} title="No published posts yet">
            Publish from the poster editor. Every result — including failures with the platform's own error message — appears here.
          </Empty>
        ) : (
          <div className="stack sm">
            {posts.map((p) => {
              const failed = p.targets?.filter((t) => t.status === 'failed') || [];
              return (
                <div key={p.id} className="card tight stack sm">
                  <div className="row" style={{ gap: 12 }}>
                    {p.poster?.preview_path ? <img src={p.poster.preview_path} alt="" style={{ width: 56, height: 70, objectFit: 'cover', borderRadius: 8 }} /> : null}
                    <div className="grow">
                      <strong style={{ fontSize: '0.9rem', display: 'block' }}>{p.title || 'Post'}</strong>
                      <span className="meta-line">
                        <span className={`badge ${p.status === 'published' ? 'ok' : p.status === 'partial' ? 'warn' : 'err'}`}>{p.status}</span>
                        {p.published_at ? <span>{fmtDateTime(p.published_at)}</span> : null}
                      </span>
                    </div>
                  </div>

                  <div className="stack sm">
                    {(p.targets || []).map((t) => (
                      <div key={t.id} className="row between" style={{ fontSize: '0.84rem', gap: 8 }}>
                        <span className="row" style={{ gap: 6 }}>
                          {t.platform === 'facebook' ? <IconFacebook size={15} /> : <IconInstagram size={15} />}
                          {t.remote_url ? (
                            <a href={t.remote_url} target="_blank" rel="noreferrer">View post ↗</a>
                          ) : (
                            <span style={{ color: 'var(--text-3)' }}>{t.platform}</span>
                          )}
                        </span>
                        <span className={`badge ${t.status === 'published' ? 'ok' : t.status === 'failed' ? 'err' : 'warn'}`}>{t.status}</span>
                      </div>
                    ))}
                  </div>

                  {p.last_error ? (
                    <Notice kind="err">
                      <IconWarning />
                      <span style={{ fontSize: '0.8rem' }}>{p.last_error}</span>
                    </Notice>
                  ) : null}

                  {failed.length ? (
                    <button className="btn sm" onClick={() => retry(p)}><IconRefresh size={14} /> Retry failed platform</button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
