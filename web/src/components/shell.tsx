import React from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  IconHome, IconSparkle, IconLayers, IconCalendar, IconGear, IconArrowLeft, IconChevron,
} from './Icons';

export interface Brand {
  brand_name: string;
  tagline?: string | null;
  website?: string;
  logo_path: string | null;
  primary_color?: string | null;
}

export function BrandMark({ brand, compact = false }: { brand: Brand | null; compact?: boolean }) {
  if (brand?.logo_path) {
    return <img src={brand.logo_path} alt={`${brand.brand_name || 'ASTRO SIVAM'} logo`} />;
  }
  return <span className="brandmark" aria-hidden="true">AS</span>;
}

export function TopBar({
  brand, title, subtitle, back, right,
}: { brand: Brand | null; title?: string; subtitle?: string; back?: string | true; right?: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <header className="topbar">
      {back ? (
        <button className="icon-btn" aria-label="Go back" onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}>
          <IconArrowLeft />
        </button>
      ) : (
        <Link to="/" className="brand" aria-label="ASTRO SIVAM Marketing Studio home">
          <BrandMark brand={brand} />
        </Link>
      )}
      <div className="grow titles">
        <strong>{title || brand?.brand_name || 'ASTRO SIVAM'}</strong>
        {subtitle ? <span>{subtitle}</span> : <span>Marketing Studio</span>}
      </div>
      {right}
    </header>
  );
}

const TABS = [
  { to: '/', label: 'Home', icon: IconHome, end: true },
  { to: '/create', label: 'Create', icon: IconSparkle },
  { to: '/designs', label: 'Library', icon: IconLayers },
  { to: '/calendar', label: 'Calendar', icon: IconCalendar },
  { to: '/settings', label: 'Settings', icon: IconGear },
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Main navigation">
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
          <Icon />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="row between" style={{ alignItems: 'flex-start', marginBottom: 4 }}>
      <div>
        <h1>{title}</h1>
        {subtitle ? <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Section({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="stack sm">
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <div>
          <h2 style={{ fontSize: '1.02rem' }}>{title}</h2>
          {subtitle ? <small>{subtitle}</small> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ icon, title, children, action }: { icon?: React.ReactNode; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty">
      {icon ? <div className="ico">{icon}</div> : null}
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

export function ListLink({ to, onClick, thumb, title, sub, trailing }: { to?: string; onClick?: () => void; thumb?: React.ReactNode; title: string; sub?: string; trailing?: React.ReactNode }) {
  const body = (
    <>
      {thumb}
      <div className="main">
        <strong>{title}</strong>
        {sub ? <span>{sub}</span> : null}
      </div>
      {trailing ?? <IconChevron className="chev" />}
    </>
  );
  if (to) return <Link className="list-item" to={to}>{body}</Link>;
  return <button type="button" className="list-item" onClick={onClick}>{body}</button>;
}

export function Notice({ kind = 'info', children }: { kind?: 'info' | 'warn' | 'err' | 'ok'; children: React.ReactNode }) {
  return <div className={`notice ${kind}`}>{children}</div>;
}

export function Loading({ label = 'Loading…', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="stack" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: i === 0 ? 90 : 60 }} />
      ))}
    </div>
  );
}

export function usePageTitle(title: string) {
  const location = useLocation();
  React.useEffect(() => {
    document.title = `${title} · ASTRO SIVAM Marketing Studio`;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return () => {};
  }, [title, location.pathname]);
}
