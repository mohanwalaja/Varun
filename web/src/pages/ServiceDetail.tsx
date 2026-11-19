import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, Service } from '../lib/api';
import { useSession } from '../App';
import { TopBar, Loading, usePageTitle, Notice } from '../components/shell';
import { FORMAT_OPTIONS } from '../lib/designs';
import { IconStar, IconSparkle, IconLayers, IconLink, IconHashtag } from '../components/Icons';

export default function ServiceDetail() {
  const { slug = '' } = useParams();
  const { brand } = useSession();
  const navigate = useNavigate();
  const [service, setService] = useState<Service | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [format, setFormat] = useState('ig_portrait');
  usePageTitle(service?.name || 'Service');

  useEffect(() => {
    api.get<{ service: Service }>(`/api/catalog/services/${slug}`)
      .then((r) => setService(r.service))
      .catch((e) => setError(e.message));
  }, [slug]);

  return (
    <>
      <TopBar brand={brand} back="/services" title={service?.name || 'Service'} subtitle={service?.eyebrow || undefined} />
      <main className="page stack">
        {error ? <Notice kind="err">{error}</Notice> : null}
        {!service ? <Loading rows={4} /> : (
          <>
            <div className="card stack sm">
              <div className="row between">
                <span className="badge gold">{service.price_label || 'Free'}</span>
                {service.promo ? <span className="badge ok">{service.promo}</span> : null}
              </div>
              <p style={{ margin: 0 }}>{service.summary}</p>
              {service.description && service.description !== service.summary ? <p style={{ margin: 0, fontSize: '0.88rem' }}>{service.description}</p> : null}
              <a className="btn sm" href={service.service_url} target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start' }}>
                <IconLink size={15} /> Official page
              </a>
            </div>

            {service.features.length ? (
              <div className="card stack sm">
                <strong style={{ fontSize: '0.92rem' }}>What is included</strong>
                <ul className="help-list">{service.features.map((f) => <li key={f}>{f}</li>)}</ul>
              </div>
            ) : null}

            {service.plans?.length ? (
              <div className="card stack sm">
                <strong style={{ fontSize: '0.92rem' }}>Plans</strong>
                {service.plans.map((p) => (
                  <div key={p.name} className="row between" style={{ borderBottom: '1px solid var(--line-soft)', paddingBottom: 8 }}>
                    <div>
                      <strong style={{ fontSize: '0.88rem' }}>{p.name}</strong>
                      {p.notes ? <div className="meta-line">{p.notes}</div> : null}
                    </div>
                    <span className="badge">{p.price_usd ? `US$ ${p.price_usd}` : p.pages || '—'}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {service.benefits?.length ? (
              <div className="card stack sm">
                <strong style={{ fontSize: '0.92rem' }}>Why customers choose it</strong>
                <ul className="help-list">{service.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
              </div>
            ) : null}

            {service.marketing_angles?.length ? (
              <div className="card stack sm">
                <strong style={{ fontSize: '0.92rem' }}>Advertising concepts</strong>
                <div className="grid" style={{ gap: 8 }}>
                  {service.marketing_angles.map((m) => (
                    <div key={m} className="layer"><IconSparkle size={15} /> {m}</div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="card stack sm">
              <strong style={{ fontSize: '0.92rem' }}><IconHashtag size={15} /> Recommended hashtags</strong>
              <div className="chip-row" style={{ flexWrap: 'wrap', overflowX: 'visible' }}>
                {service.hashtags.map((h) => <span key={h} className="chip">{h}</span>)}
              </div>
            </div>

            <div className="card stack sm">
              <strong style={{ fontSize: '0.92rem' }}>Create a poster</strong>
              <div className="chip-row">
                {FORMAT_OPTIONS.map((f) => (
                  <button key={f.key} className={`chip ${format === f.key ? 'active' : ''}`} onClick={() => setFormat(f.key)}>{f.label}</button>
                ))}
              </div>
              <button className="btn primary block" onClick={() => navigate(`/gallery/service/${service.id}?format=${format}`)}>
                <IconLayers size={17} /> Show 50 design concepts
              </button>
              <button className="btn block" onClick={() => navigate(`/captions?type=service&id=${service.id}`)}>
                <IconStar size={16} /> Generate captions only
              </button>
            </div>
          </>
        )}
      </main>
    </>
  );
}
