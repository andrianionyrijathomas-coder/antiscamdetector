import { Link } from 'react-router-dom';
import RiskBadge from './RiskBadge.jsx';
import { useAuth } from '../auth.jsx';

const CATEGORY_LABELS = {
  phishing: 'Phishing attempt',
  financial_fraud: 'Financial fraud',
  social_engineering: 'Social engineering',
  legitimate: 'Looks legitimate',
  spam: 'Spam',
  unknown: 'Unclassified'
};

export default function AnalysisResult({ analysis, saved, disclaimer, onScanAnother }) {
  const { user } = useAuth();
  if (!analysis) return null;

  const level = String(analysis.riskLevel || 'LOW').toUpperCase();
  const levelClass = level === 'HIGH' ? 'high' : level === 'MEDIUM' ? 'medium' : 'low';
  const score = Math.max(0, Math.min(100, Number(analysis.riskScore) || 0));
  const reasons = analysis.reasons || [];
  const recommendations = analysis.recommendations || [];
  const redFlags = analysis.redFlags || [];
  const categoryLabel = CATEGORY_LABELS[analysis.category] || analysis.category || 'Unclassified';
  const isAi = analysis.engine === 'ai' || (analysis.provider && analysis.provider !== 'rule-engine');

  return (
    <section className="result-card" aria-live="polite" data-testid="analysis-result">
      <div className="result-head">
        <div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, letterSpacing: '0.08em' }}>
            RISK ASSESSMENT · {categoryLabel.toUpperCase()}
          </div>
          <div style={{ marginTop: 10 }}>
            <RiskBadge level={level} />
          </div>
        </div>
        <div className="score-wrap" aria-label={`Risk score ${score} out of 100`}>
          <div className="score-track">
            <div className={`score-fill ${levelClass}`} style={{ width: `${score}%` }} />
          </div>
          <span className="score-value">{score}/100</span>
        </div>
      </div>

      <p className="result-summary">{analysis.summary}</p>

      {reasons.length > 0 && (
        <div className="result-section">
          <h4>Why this message might be a scam</h4>
          <ul className="result-list">
            {reasons.map((reason, index) => (
              <li key={index}>
                <span className="bullet" aria-hidden="true" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {redFlags.length > 0 && (
        <div className="result-section">
          <h4>Signals detected in the message</h4>
          <div className="flag-chips">
            {redFlags.map((flag, index) => (
              <span className="flag-chip" key={index}>
                {flag}
              </span>
            ))}
          </div>
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="result-section">
          <h4>Safety recommendations</h4>
          <ul className="result-list recs">
            {recommendations.map((tip, index) => (
              <li key={index}>
                <span className="bullet" aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="result-foot">
        <div>
          <span className="engine-tag">
            {isAi ? 'AI analysis' : 'Rule-based analysis'}
            {analysis.provider ? ` · ${analysis.provider}` : ''}
          </span>
        </div>
        <div>{disclaimer || 'This is risk guidance only. SCAM SHIELD AI never guarantees 100% scam detection accuracy.'}</div>
        {saved ? (
          <div style={{ color: '#15803d', fontWeight: 600 }}>Saved to your analysis history.</div>
        ) : user ? null : (
          <div>
            <Link to="/login">Sign in</Link> or <Link to="/register">create a free account</Link> to save
            analyses to your history.
          </div>
        )}
        {onScanAnother && (
          <div>
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 4 }} onClick={onScanAnother}>
              Analyze another message
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
