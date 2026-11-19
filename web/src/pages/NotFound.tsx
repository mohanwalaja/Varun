import React from 'react';
import { useNavigate } from 'react-router-dom';
import { TopBar, usePageTitle } from '../components/shell';
import { useSession } from '../App';

export default function NotFound() {
  usePageTitle('Page not found');
  const { brand } = useSession();
  const navigate = useNavigate();
  return (
    <>
      <TopBar brand={brand} back={true} title="Not found" />
      <main className="page">
        <div className="empty">
          <div className="glyph">404</div>
          <h2>That page is not in the studio</h2>
          <p>The link may be old, or the poster or campaign was deleted.</p>
          <button className="btn primary" onClick={() => navigate('/')}>Back to the dashboard</button>
        </div>
      </main>
    </>
  );
}
