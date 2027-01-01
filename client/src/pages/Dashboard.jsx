import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import RiskBadge from '../components/RiskBadge.jsx';

const CATEGORY_LABELS = {
  phishing: 'Phishing',
  financial_fraud: 'Financial fraud',
  social_engineering: 'Social engineering',
  legitimate: 'Looks legitimate',
  spam: 'Spam',
  unknown: 'Unclassified'
};

function dayLabel(day) {
  try {
    return new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { weekday: 'short' });
  } catch {
    return day.slice(5);
  }
}

export default function Dashboard() {
  const { user, loading: authLoading, refresh } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [upgradeNote, setUpgradeNote] = useState('');
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await api('/api/dashboard');
      setData(payload);
    } catch (err) {
      setError(err.message || 'Could not load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    load();
  }, [authLoading, user, load]);

  async function requestUpgrade() {
    setUpgradeBusy(true);
    setUpgradeMessage('');
    setError('');
    try {
      const res = await api('/api/billing/upgrade-request', {
        method: 'POST',
        body: { plan: 'premium', note: upgradeNote }
      });
      setUpgradeMessage(res.message || 'Your upgrade request was saved.');
      setUpgradeNote('');
      await load();
      await refresh();
    } catch (err) {
      setError(err.message || 'Could not save your upgrade request.');
    } finally {
      setUpgradeBusy(false);
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="container">
        <div className="page-head">
          <h1>Dashboard</h1>
          <p>Track your scam checks, risk exposure and plan usage in one place.</p>
        </div>
        <div className="empty-state">
          <h3>Sign in to open your dashboard</h3>
          <p>Your dashboard is private to your account.</p>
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

  if (loading || authLoading) {
    return (
      <div className="container">
        <div className="page-head">
          <h1>Dashboard</h1>
        </div>
        <div className="empty-state">
          <h3>Loading your dashboard…</h3>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container">
        <div className="page-head">
          <h1>Dashboard</h1>
        </div>
        <div className="alert alert-error" role="alert">
          {error || 'Could not load your dashboard.'}
        </div>
      </div>
    );
  }

  const { stats, usage, upgradeRequest } = data;
  const { byRisk, last7Days, recent, topCategories, total } = stats;
  const maxBar = Math.max(1, ...last7Days.map((day) => day.count));
  const usagePercent = usage.unlimited ? 100 : Math.min(100, Math.round((usage.used / usage.limit) * 100));
  const usageWarn = !usage.unlimited && usagePercent >= 80;
  const highShare = total > 0 ? Math.round((byRisk.HIGH / total) * 100) : 0;

  return (
    <div className="container">
      <div className="page-head">
        <h1>Welcome back{user.name ? `, ${user.name}` : ''}</h1>
        <p>Your personal scam-protection overview. Only you can see this data.</p>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">Total analyses</div>
          <div className="value">{total}</div>
        </div>
        <div className="stat-card">
          <div className="label">High risk</div>
          <div className="value high">{byRisk.HIGH}</div>
        </div>
        <div className="stat-card">
          <div className="label">Medium risk</div>
          <div className="value medium">{byRisk.MEDIUM}</div>
        </div>
        <div className="stat-card">
          <div className="label">Low risk</div>
          <div className="value low">{byRisk.LOW}</div>
        </div>
      </div>

      <div className="dash-grid">
        <div className="panel">
          <h2>Last 7 days activity</h2>
          <div className="bars" role="img" aria-label="Analyses per day over the last seven days">
            {last7Days.map((day) => (
              <div className="bar-col" key={day.day}>
                <span className="bar-count">{day.count}</span>
                <div
                  className="bar"
                  style={{ height: `${Math.max(4, Math.round((day.count / maxBar) * 90))}%` }}
                  title={`${day.day}: ${day.count}`}
                />
                <span className="bar-label">{dayLabel(day.day)}</span>
              </div>
            ))}
          </div>

          <h2 style={{ marginTop: 26 }}>Recent analyses</h2>
          {recent.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
              No analyses yet. <Link to="/scan">Scan your first message</Link> to start building your history.
            </p>
          ) : (
            <div>
              {recent.map((item) => (
                <div className="list-item" key={item.id}>
                  <div style={{ minWidth: 0 }}>
                    <RiskBadge level={item.riskLevel} />
                    <p className="preview">{item.preview}</p>
                    <span className="meta">
                      {new Date(item.createdAt).toLocaleString()} · {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                  </div>
                  <Link to="/history" className="btn btn-ghost btn-sm">
                    Open
                  </Link>
                </div>
              ))}
            </div>
          )}

          {topCategories.length > 0 && (
            <>
              <h2 style={{ marginTop: 26 }}>Most common categories</h2>
              <div className="flag-chips">
                {topCategories.map((cat) => (
                  <span className="flag-chip" key={cat.category}>
                    {CATEGORY_LABELS[cat.category] || cat.category}: {cat.count}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'grid', gap: 20 }}>
          <div className="panel">
            <h2>Your plan</h2>
            <p style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="plan-tag">{usage.plan}</span>
              <span style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>
                {usage.unlimited
                  ? 'Unlimited AI analyses every month'
                  : `${usage.used} of ${usage.limit} analyses used this month`}
              </span>
            </p>
            {!usage.unlimited && (
              <>
                <div className="usage-bar" aria-hidden="true">
                  <div className={`fill${usageWarn ? ' warn' : ''}`} style={{ width: `${usagePercent}%` }} />
                </div>
                <p style={{ color: 'var(--muted)', fontSize: '0.82rem', margin: 0 }}>
                  {Math.max(0, usage.limit - usage.used)} analyses left this month.
                </p>
              </>
            )}

            {usage.plan === 'free' && (
              <div style={{ marginTop: 18 }}>
                {upgradeRequest ? (
                  <div className="alert alert-info" style={{ margin: 0 }}>
                    <strong>Premium request {upgradeRequest.status}.</strong> Online card payment is not connected
                    on this deployment yet, so our team will contact you by email to activate Premium.{' '}
                    <Link to="/pricing" style={{ fontWeight: 700 }}>
                      Pricing details →
                    </Link>
                  </div>
                ) : (
                  <>
                    <label className="field-label" htmlFor="upgrade-note">
                      Want Premium? Leave a short note (optional)
                    </label>
                    <textarea
                      id="upgrade-note"
                      className="input"
                      rows={2}
                      maxLength={500}
                      value={upgradeNote}
                      onChange={(event) => setUpgradeNote(event.target.value)}
                      placeholder="e.g. I want unlimited analyses for my family"
                      style={{ marginBottom: 12 }}
                    />
                    <button type="button" className="btn btn-primary btn-block" onClick={requestUpgrade} disabled={upgradeBusy}>
                      {upgradeBusy ? 'Sending request…' : 'Request Premium upgrade'}
                    </button>
                    <p style={{ color: 'var(--muted)', fontSize: '0.78rem', marginTop: 10 }}>
                      No payment is taken online yet. Your request is saved and our team follows up by email.
                    </p>
                  </>
                )}
              </div>
            )}

            {upgradeMessage && !upgradeRequest && (
              <div className="alert alert-success" style={{ marginTop: 14, marginBottom: 0 }}>
                {upgradeMessage}
              </div>
            )}
          </div>

          <div className="panel">
            <h2>Risk profile</h2>
            <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: 12 }}>
              {total === 0
                ? 'Scan a few messages to see your risk profile.'
                : `${highShare}% of the messages you checked were flagged as HIGH risk.`}
            </p>
            <div className="flag-chips">
              <span className="flag-chip">High: {byRisk.HIGH}</span>
              <span className="flag-chip">Medium: {byRisk.MEDIUM}</span>
              <span className="flag-chip">Low: {byRisk.LOW}</span>
            </div>
            <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/scan" className="btn btn-primary btn-sm">
                Scan a message
              </Link>
              <Link to="/history" className="btn btn-ghost btn-sm">
                View history
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="disclaimer-box">
        <strong>Remember:</strong> a LOW risk result does not prove a message is safe. SCAM SHIELD AI provides
        guidance only and never guarantees 100% scam detection accuracy.
      </div>
    </div>
  );
}
