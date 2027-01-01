import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import RiskBadge from '../components/RiskBadge.jsx';

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'HIGH', label: 'High' },
  { key: 'MEDIUM', label: 'Medium' },
  { key: 'LOW', label: 'Low' }
];

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export default function History() {
  const { user, loading: authLoading, setUsage } = useAuth();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [risk, setRisk] = useState('');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (risk) params.set('risk', risk);
      if (query.trim()) params.set('q', query.trim());
      const data = await api(`/api/analyses?${params.toString()}`);
      setItems(data.items || []);
      setTotal(data.total || 0);
      if (data.usage) setUsage(data.usage);
    } catch (err) {
      setError(err.message || 'Could not load your history.');
    } finally {
      setLoading(false);
    }
  }, [risk, query, setUsage]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    const timer = setTimeout(load, query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [authLoading, user, load, query]);

  async function handleDelete(id) {
    if (!window.confirm('Delete this analysis from your history? This cannot be undone.')) return;
    setDeleting(id);
    try {
      const data = await api(`/api/analyses/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      if (expanded === id) setExpanded(null);
      if (data.usage) setUsage(data.usage);
    } catch (err) {
      setError(err.message || 'Could not delete this analysis.');
    } finally {
      setDeleting(null);
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="container">
        <div className="page-head">
          <h1>Analysis history</h1>
          <p>Your past scam checks are stored privately in your account.</p>
        </div>
        <div className="empty-state">
          <h3>Sign in to see your history</h3>
          <p>Create a free account to save every analysis and review your risk exposure later.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 16, flexWrap: 'wrap' }}>
            <Link to="/login" className="btn btn-primary">
              Sign in
            </Link>
            <Link to="/register" className="btn btn-ghost">
              Create free account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-head">
        <h1>Analysis history</h1>
        <p>
          Every message you analysed while signed in, newest first. {total} saved{' '}
          {total === 1 ? 'analysis' : 'analyses'} in total.
        </p>
      </div>

      <div className="toolbar">
        <div className="filter-group" role="group" aria-label="Filter by risk level">
          {FILTERS.map((filter) => (
            <button
              key={filter.key || 'all'}
              type="button"
              className={`filter-btn${risk === filter.key ? ' active' : ''}`}
              onClick={() => setRisk(filter.key)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="input search-input"
          placeholder="Search message text, summary…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search history"
        />
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="empty-state">
          <h3>Loading your history…</h3>
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h3>{total === 0 ? 'No analyses yet' : 'No results match your filter'}</h3>
          <p>
            {total === 0
              ? 'Scan a suspicious SMS, email or link and it will appear here automatically.'
              : 'Try a different risk level or clear the search.'}
          </p>
          <div style={{ marginTop: 16 }}>
            <Link to="/scan" className="btn btn-primary">
              Scan a message
            </Link>
          </div>
        </div>
      ) : (
        <div>
          {items.map((item) => (
            <article className="history-item" key={item.id}>
              <div className="top">
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <RiskBadge level={item.riskLevel} />
                  <span className="engine-tag">{String(item.contentType || '').toUpperCase()}</span>
                  <span className="meta" style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>
                    {formatDate(item.createdAt)} · score {item.riskScore}/100
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setExpanded(expanded === item.id ? null : item.id)}
                    aria-expanded={expanded === item.id}
                  >
                    {expanded === item.id ? 'Hide details' : 'View details'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(item.id)}
                    disabled={deleting === item.id}
                  >
                    {deleting === item.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>

              <p className="preview">{item.preview}</p>

              {expanded === item.id && (
                <div className="history-detail">
                  <h4>Summary</h4>
                  <p>{item.summary}</p>
                  {item.reasons?.length > 0 && (
                    <>
                      <h4>Why it might be a scam</h4>
                      <ul>
                        {item.reasons.map((reason, index) => (
                          <li key={index}>{reason}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {item.recommendations?.length > 0 && (
                    <>
                      <h4>Safety recommendations</h4>
                      <ul>
                        {item.recommendations.map((tip, index) => (
                          <li key={index}>{tip}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {item.redFlags?.length > 0 && (
                    <>
                      <h4>Signals detected</h4>
                      <div className="flag-chips">
                        {item.redFlags.map((flag, index) => (
                          <span className="flag-chip" key={index}>
                            {flag}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </article>
          ))}
          <p style={{ color: 'var(--muted)', fontSize: '0.82rem', marginTop: 8 }}>
            Showing {items.length} of {total} saved analyses. Results are risk guidance only — SCAM SHIELD AI never
            guarantees 100% scam detection accuracy.
          </p>
        </div>
      )}
    </div>
  );
}
