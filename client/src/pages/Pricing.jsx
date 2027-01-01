import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api.js';
import { useAuth } from '../auth.jsx';

const FREE_FEATURES = [
  '15 AI scam analyses every month',
  'LOW / MEDIUM / HIGH risk level with score',
  'Plain-English explanation of scam signals',
  'Safety recommendations for every result',
  'Private analysis history and dashboard',
  'Works on Android, iPhone, tablet and desktop'
];

const PREMIUM_FEATURES = [
  'Unlimited AI scam analyses',
  'Everything in the Free plan',
  'Priority AI analysis queue',
  'Early access to new detection features',
  'Email support for account and billing questions',
  'Built for families and small teams'
];

const FAQS = [
  {
    q: 'Is the Free plan really free?',
    a: 'Yes. The Free plan includes 15 AI analyses per month at no cost and does not require a credit card.'
  },
  {
    q: 'How do I activate Premium?',
    a: 'Create an account and request Premium from the Pricing page or your dashboard. Online card payment is not connected on this deployment yet, so your request is saved and our team contacts you by email to arrange activation.'
  },
  {
    q: 'Can SCAM SHIELD AI guarantee that a message is safe?',
    a: 'No. We never guarantee 100% scam detection accuracy. Every result is risk guidance based on AI analysis and known scam patterns — scammers invent new tactics constantly, so always verify important requests through official channels.'
  },
  {
    q: 'What do you do with the messages I paste?',
    a: 'Messages are analysed to produce your risk report and saved to your private history only if you are signed in. Your history is visible only to your account, and you can delete any entry at any time.'
  },
  {
    q: 'Which languages and countries are supported?',
    a: 'The interface is in English and works worldwide. The detector recognises scam patterns used in many countries, including phishing, payment fraud, prize scams and advance-fee fraud.'
  }
];

export default function Pricing() {
  const { user, usage, refresh } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function goToFree() {
    navigate(user ? '/scan' : '/register');
  }

  async function requestPremium() {
    if (!user) {
      navigate('/register');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api('/api/billing/upgrade-request', {
        method: 'POST',
        body: { plan: 'premium', note: '' }
      });
      setMessage(res.message || 'Your Premium request was saved.');
      await refresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/login');
        return;
      }
      setError(err.message || 'Could not save your Premium request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const isPremium = user?.plan === 'premium';

  return (
    <div className="container">
      <div className="page-head" style={{ textAlign: 'center', margin: '0 auto 34px', maxWidth: 720 }}>
        <h1>Simple pricing for real protection</h1>
        <p style={{ margin: '0 auto' }}>
          Start free, upgrade when you need unlimited checks. Every plan explains the risk — and never promises
          perfect detection.
        </p>
      </div>

      {message && (
        <div className="alert alert-success" role="status" style={{ maxWidth: 900, margin: '0 auto 22px' }}>
          {message}
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert" style={{ maxWidth: 900, margin: '0 auto 22px' }}>
          {error}
        </div>
      )}

      <div className="pricing-grid">
        <article className="price-card">
          <h3>Free</h3>
          <div className="price">
            $0 <span>/ month</span>
          </div>
          <p className="price-note">For anyone who wants to check suspicious messages.</p>
          <ul className="plan-features">
            {FREE_FEATURES.map((feature) => (
              <li key={feature}>
                <span className="check-icon" aria-hidden="true">
                  ✓
                </span>
                {feature}
              </li>
            ))}
          </ul>
          <div className="cta">
            <button type="button" className="btn btn-ghost btn-block btn-lg" onClick={goToFree}>
              {user ? 'Use Free plan' : 'Get started free'}
            </button>
          </div>
        </article>

        <article className="price-card featured">
          <span className="badge">Most popular</span>
          <h3>Premium</h3>
          <div className="price">
            $9 <span>/ month</span>
          </div>
          <p className="price-note">Unlimited AI analyses for people who want full protection.</p>
          <ul className="plan-features">
            {PREMIUM_FEATURES.map((feature) => (
              <li key={feature}>
                <span className="check-icon" aria-hidden="true">
                  ✓
                </span>
                {feature}
              </li>
            ))}
          </ul>
          <div className="cta">
            {isPremium ? (
              <div className="alert alert-success" style={{ margin: 0 }}>
                Premium is active on your account. Enjoy unlimited analyses!
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-block btn-lg"
                onClick={requestPremium}
                disabled={busy}
              >
                {busy ? 'Saving request…' : user ? 'Request Premium upgrade' : 'Create account to upgrade'}
              </button>
            )}
            {!isPremium && (
              <p style={{ color: 'var(--muted)', fontSize: '0.78rem', marginTop: 10, textAlign: 'center' }}>
                Online card payment is not connected on this deployment yet. We save your request and contact you
                by email — no charge is made here.
              </p>
            )}
          </div>
        </article>
      </div>

      {user && usage && (
        <p style={{ textAlign: 'center', color: 'var(--muted)', fontSize: '0.86rem', marginTop: 22 }}>
          You are on the <strong style={{ color: 'var(--white)' }}>{usage.plan}</strong> plan
          {usage.unlimited ? ' with unlimited analyses.' : ` (${usage.used}/${usage.limit} analyses used this month).`}
        </p>
      )}

      <div className="faq-list">
        <h2 style={{ textAlign: 'center', marginBottom: 6 }}>Frequently asked questions</h2>
        {FAQS.map((faq) => (
          <details className="faq-item" key={faq.q}>
            <summary>{faq.q}</summary>
            <p>{faq.a}</p>
          </details>
        ))}
      </div>

      <div className="disclaimer-box" style={{ marginTop: 26 }}>
        <strong>About accuracy:</strong> SCAM SHIELD AI highlights scam signals and gives safety recommendations.
        It is a helpful assistant, not a guarantee — we never promise 100% scam detection accuracy. Always verify
        requests for money, passwords or codes through official channels. Questions?{' '}
        <Link to="/scan">Try the scanner</Link>.
      </div>
    </div>
  );
}
