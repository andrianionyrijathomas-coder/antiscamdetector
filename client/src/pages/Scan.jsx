import ScanForm from '../components/ScanForm.jsx';
import { useAuth } from '../auth.jsx';

export default function Scan() {
  const { user, usage } = useAuth();

  return (
    <div className="container">
      <div className="page-head">
        <h1>Scam scanner</h1>
        <p>
          Paste any suspicious message, email, chat or link. The AI checks it for phishing, fraud and social
          engineering signals and returns a risk level with explanations and safety advice.
          {user && usage && !usage.unlimited
            ? ` Free plan usage this month: ${usage.used}/${usage.limit} analyses.`
            : ''}
        </p>
      </div>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <ScanForm />
      </div>
    </div>
  );
}
