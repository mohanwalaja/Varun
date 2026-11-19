import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, fmtDate, relTime } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle } from '../components/shell';
import {
  IconSparkle, IconLayers, IconCalendar, IconFlame, IconStar, IconWand, IconQuote, IconHashtag,
  IconSend, IconClock, IconCheck, IconChart, IconGear, IconShield, IconBook, IconFacebook,
  IconInstagram, IconImage, IconUsers, IconWarning, IconRefresh,
} from '../components/Icons';

interface DashboardData {
  counts: { services: number; festivals: number; designs: number; scheduled: number; published: number; drafts: number; failed: number };
  brand: { brand_name: string; logo_path: string | null; logo_source_url: string | null; website: string } | null;
  upcoming: { id: number; name: string; date: string; kind: string; verified: boolean; region?: string }[];
  recentPosts: { id: number; title: string; status: string; platforms: string[]; scheduled_at: string | null }[];
}

export default function Dashboard() {
  usePageTitle('Dashboard');
  const { user, brand } = useSession();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<DashboardData>('/api/catalog/dashboard')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  const logoMissing = data && !data.brand?.logo_path;

  return (
    <>
      <TopBar
        brand={brand}
        title="Marketing Studio"
        subtitle={user?.role === 'admin' ? 'Administrator' : 'Editor'}
        right={
          <Link to="/admin" className="icon-btn" aria-label="Admin settings">
            <IconGear />
          </Link>
        }
      />
      <main className="page stack lg">
        <div>
          <p className="meta-line" style={{ marginBottom: 6 }}>
            <span>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <span>·</span>
            <span>Astro Sivam social studio</span>
          </p>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', lineHeight: 1.12 }}>
            Create, caption and publish
            <br />
            in one place.
          </h1>
        </div>

        {logoMissing ? (
          <Link to="/brand" className="notice warn" style={{ textDecoration: 'none' }}>
            <IconWarning />
            <span>
              The official logo is not in the studio yet. Run <strong>Refresh from website</strong> in Admin Settings, or upload the
              original file in Brand Settings — posters use a typeset wordmark until then.
            </span>
          </Link>
        ) : null}

        <Link to="/create" className="btn primary block" style={{ minHeight: 54, fontSize: '1rem' }}>
          <IconSparkle /> Create New Poster
        </Link>

        {error ? <div className="notice err">{error}</div> : null}
        {!data ? <Loading rows={4} /> : (
          <>
            <div className="grid three">
              <Stat value={data.counts.published} label="Published" />
              <Stat value={data.counts.scheduled} label="Scheduled" />
              <Stat value={data.counts.drafts} label="Drafts" />
            </div>

            {data.counts.failed > 0 ? (
              <Link to="/published" className="notice err" style={{ textDecoration: 'none' }}>
                <IconWarning />
                <span>{data.counts.failed} post{data.counts.failed > 1 ? 's' : ''} failed to publish — open Published posts to see the platform error and retry.</span>
              </Link>
            ) : null}

            <section className="stack sm">
              <h2 style={{ fontSize: '1.02rem' }}>Studio</h2>
              <div className="grid two">
                <Tile to="/services" icon={<IconStar />} title="ASTRO SIVAM Services" desc={`${data.counts.services} imported services`} />
                <Tile to="/festivals" icon={<IconFlame />} title="Indian Festivals" desc="Tamil & pan-Indian" />
                <Tile to="/festivals" icon={<IconCalendar />} title="Special Days" desc="International occasions" />
                <Tile to="/designs" icon={<IconLayers />} title="50-Style Library" desc={`${data.counts.designs} concepts · 10 families`} />
                <Tile to="/create" icon={<IconWand />} title="AI Poster Generator" desc="Design + artwork" accent />
                <Tile to="/captions" icon={<IconQuote />} title="Caption & Hashtags" desc="AI copy, English only" />
                <Tile to="/campaigns" icon={<IconSend />} title="Campaign Manager" desc="Multi-poster pushes" />
                <Tile to="/calendar" icon={<IconCalendar />} title="Festival Calendar" desc="12-month planner" />
              </div>
            </section>

            <section className="stack sm">
              <h2 style={{ fontSize: '1.02rem' }}>Publishing</h2>
              <div className="grid two">
                <Tile to="/meta" icon={<IconFacebook />} title="Meta Accounts" desc="Facebook & Instagram" />
                <Tile to="/scheduled" icon={<IconClock />} title="Scheduled Posts" desc={`${data.counts.scheduled} queued`} />
                <Tile to="/published" icon={<IconCheck />} title="Published Posts" desc="History & results" />
                <Tile to="/analytics" icon={<IconChart />} title="Analytics" desc="Platform-returned data" />
              </div>
            </section>

            <section className="stack sm">
              <h2 style={{ fontSize: '1.02rem' }}>Brand & administration</h2>
              <div className="grid two">
                <Tile to="/brand" icon={<IconImage />} title="Brand Settings" desc="Logo, colours, contact" />
                <Tile to="/admin" icon={<IconGear />} title="Admin Settings" desc="Website import, AI keys, Meta app" />
                {user?.role === 'admin' ? <Tile to="/users" icon={<IconUsers />} title="Team" desc="Roles & access" /> : null}
                <Tile to="/designs" icon={<IconBook />} title="Design system" desc="Families & rules" />
              </div>
            </section>

            {data.upcoming.length ? (
              <section className="stack sm">
                <div className="row between">
                  <h2 style={{ fontSize: '1.02rem' }}>Coming up</h2>
                  <Link to="/calendar" style={{ fontSize: '0.8rem' }}>Calendar →</Link>
                </div>
                <div className="card tight stack sm">
                  {data.upcoming.map((u) => (
                    <button
                      key={`${u.id}-${u.date}`}
                      className="list-item"
                      style={{ padding: '8px 2px' }}
                      onClick={() => navigate(`/gallery/${u.kind === 'international' || u.kind === 'observance' ? 'special' : 'festival'}/${u.id}`)}
                    >
                      <div className="main">
                        <strong>{u.name}</strong>
                        <span>
                          {fmtDate(u.date)} · {u.kind}
                          {u.region ? ` · ${u.region}` : ''}
                        </span>
                      </div>
                      {u.verified ? <span className="badge ok">Verified</span> : <span className="badge warn">Verify date</span>}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>
    </>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="stat">
      <span className="value">{value}</span>
      <span className="label">{label}</span>
    </div>
  );
}

function Tile({ to, icon, title, desc, accent = false }: { to: string; icon: React.ReactNode; title: string; desc?: string; accent?: boolean }) {
  return (
    <Link to={to} className={`tile ${accent ? 'accent' : ''}`}>
      <span className="ico">{icon}</span>
      <span>
        <span className="t">{title}</span>
        {desc ? <span className="d">{desc}</span> : null}
      </span>
    </Link>
  );
}
