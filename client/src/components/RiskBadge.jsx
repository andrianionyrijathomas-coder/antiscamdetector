const LABELS = {
  LOW: 'Low risk',
  MEDIUM: 'Medium risk',
  HIGH: 'High risk'
};

export default function RiskBadge({ level, onDark = false }) {
  const normalized = String(level || '').toUpperCase();
  const cls = normalized === 'HIGH' ? 'high' : normalized === 'MEDIUM' ? 'medium' : 'low';
  return (
    <span className={`risk-badge risk-${cls}${onDark ? ' on-dark' : ''}`}>
      <span className="dot" aria-hidden="true" />
      {LABELS[normalized] || 'Risk unknown'}
    </span>
  );
}
