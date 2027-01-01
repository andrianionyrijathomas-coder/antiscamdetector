import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api.js';
import { useAuth } from '../auth.jsx';
import AnalysisResult from './AnalysisResult.jsx';

const SAMPLES = [
  {
    label: 'Scam SMS example',
    contentType: 'sms',
    text: "URGENT: Your bank account has been SUSPENDED for unusual activity. Verify your identity within 24 hours at http://secure-bank-verify.xyz/login and confirm your card number and PIN or your account will be closed. Kindly act now!"
  },
  {
    label: 'Phishing email example',
    contentType: 'email',
    text: "From: billing@paypal-secure.gmail.com\nSubject: Final notice — your account is locked\n\nDear customer,\n\nWe detected unusual activity on your PayPal account. Your account will be suspended in 24 hours unless you verify your identity and confirm your password and card details. Click here: https://bit.ly/verify-account-now\n\nDo not tell anyone about this verification.\nKindly revert back immediately.\n\nPayPal Security Team"
  },
  {
    label: 'Lottery / prize example',
    contentType: 'sms',
    text: "Congratulations! You have won a $50,000 lottery prize in our international promo. To claim your reward, send a $200 advance fee via Western Union or gift card and share your national ID and PIN. Do not tell anyone until the transfer is complete."
  },
  {
    label: 'Normal message example',
    contentType: 'sms',
    text: "Hi Maria, this is Daniel from the design team. The meeting moved to 3pm tomorrow in room 4B. Let me know if that works for you. Thanks!"
  }
];

const MAX_CHARS = 6000;

export default function ScanForm({ onResult, compact = false }) {
  const { user, setUsage } = useAuth();
  const [text, setText] = useState('');
  const [contentType, setContentType] = useState('auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [quotaMessage, setQuotaMessage] = useState('');
  const [result, setResult] = useState(null);
  const [saved, setSaved] = useState(false);
  const [disclaimer, setDisclaimer] = useState('');

  function applySample(sample) {
    setText(sample.text);
    setContentType(sample.contentType);
    setError('');
    setQuotaMessage('');
  }

  function reset() {
    setText('');
    setContentType('auto');
    setError('');
    setQuotaMessage('');
    setResult(null);
    setSaved(false);
    setDisclaimer('');
    if (onResult) onResult(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length < 5) {
      setError('Paste the suspicious SMS, email, message or link first (at least a few words).');
      return;
    }
    setLoading(true);
    setError('');
    setQuotaMessage('');
    setResult(null);
    try {
      const data = await api('/api/analyze', {
        method: 'POST',
        body: { text: trimmed, contentType }
      });
      setResult(data.analysis);
      setSaved(Boolean(data.saved));
      setDisclaimer(data.disclaimer || '');
      if (data.usage) setUsage(data.usage);
      if (onResult) onResult(data.analysis);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'quota_exceeded') {
        setQuotaMessage(err.message);
      } else {
        setError(err.message || 'The analysis failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form className={compact ? 'scan-card' : 'card'} onSubmit={handleSubmit} data-testid="scan-form">
        <h2>Check a suspicious message</h2>
        <p className="hint">
          Paste an SMS, email, chat message or website link. Our AI reviews it in seconds and explains the risk
          in plain English.
        </p>

        <div className="form-field">
          <label className="field-label" htmlFor="scan-text">
            Suspicious content
          </label>
          <textarea
            id="scan-text"
            name="scan-text"
            className="input"
            value={text}
            maxLength={MAX_CHARS}
            onChange={(event) => setText(event.target.value)}
            placeholder="Paste the SMS, email, WhatsApp message or link here, for example: 'Your account is locked, verify now at http://...'"
            aria-describedby="scan-char-count"
          />
        </div>

        <div className="samples">
          {SAMPLES.map((sample) => (
            <button
              type="button"
              key={sample.label}
              className="sample-btn"
              onClick={() => applySample(sample)}
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div className="form-row">
          <div>
            <label className="field-label" htmlFor="scan-type">
              Content type
            </label>
            <select
              id="scan-type"
              className="input"
              value={contentType}
              onChange={(event) => setContentType(event.target.value)}
            >
              <option value="auto">Auto detect</option>
              <option value="sms">SMS</option>
              <option value="email">Email</option>
              <option value="message">Chat / other message</option>
              <option value="url">Website link</option>
            </select>
          </div>
          <div>
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Analyzing…
                </>
              ) : (
                'Analyze with AI'
              )}
            </button>
          </div>
        </div>

        <div className="scan-meta">
          <span id="scan-char-count">
            {text.length}/{MAX_CHARS} characters
          </span>
          <span>
            {user
              ? 'Saved to your private history automatically'
              : 'Free preview — sign in to keep a history'}
          </span>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {quotaMessage && (
          <div className="alert alert-info" role="alert">
            {quotaMessage}{' '}
            <Link to="/pricing" style={{ fontWeight: 700 }}>
              See the Premium plan →
            </Link>
          </div>
        )}

        {result && (
          <>
            <AnalysisResult
              analysis={result}
              saved={saved}
              disclaimer={disclaimer}
              onScanAnother={reset}
            />
            {user && (
              <p style={{ marginTop: 12, fontSize: '0.82rem', color: 'var(--muted)' }}>
                Find this result later on your <Link to="/history">History</Link> page.
              </p>
            )}
          </>
        )}
      </form>

      <div className="disclaimer-box" style={{ marginTop: 20 }}>
        <strong>Honest by design:</strong> SCAM SHIELD AI flags risk levels and explains the signals it sees, but
        scammers constantly change tactics. Never treat a LOW result as proof that a message is safe, and never
        share passwords, one-time codes or money based only on a message.
      </div>
    </div>
  );
}
