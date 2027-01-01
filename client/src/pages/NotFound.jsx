import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container">
      <div className="page-head" style={{ textAlign: 'center', margin: '40px auto 60px', maxWidth: 560 }}>
        <h1>404 — This page was not found</h1>
        <p style={{ margin: '0 auto 22px' }}>
          The page you are looking for does not exist. The shield still protects your scanner.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-primary">
            Back to homepage
          </Link>
          <Link to="/scan" className="btn btn-ghost">
            Scan a message
          </Link>
        </div>
      </div>
    </div>
  );
}
