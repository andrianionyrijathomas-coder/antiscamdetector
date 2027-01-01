import { Link } from 'react-router-dom';
import ScanForm from '../components/ScanForm.jsx';
import { useAuth } from '../auth.jsx';

const STEPS = [
  {
    title: '1. Paste the suspicious content',
    text: 'Copy an SMS, email, chat message, social media DM or website link into the scanner box. No screenshot or app install needed.'
  },
  {
    title: '2. AI analyses the signals',
    text: 'The message is read by an AI model that looks for phishing, payment fraud, social engineering, fake urgency and other scam patterns.'
  },
  {
    title: '3. Get a clear risk decision',
    text: 'You get a LOW, MEDIUM or HIGH risk level, an explanation of why it looks risky and concrete steps to protect yourself.'
  }
];

const FEATURES = [
  {
    icon: '⚡',
    title: 'Instant risk levels',
    text: 'Every analysis returns LOW, MEDIUM or HIGH risk with a 0–100 risk score so you can decide quickly.'
  },
  {
    icon: '🧠',
    title: 'Plain-English explanations',
    text: 'We explain which phrases, links and requests raised suspicion, instead of giving you a mysterious score.'
  },
  {
    icon: '🛡️',
    title: 'Actionable safety steps',
    text: 'Each report lists exactly what to do next: never share codes, verify through official channels, contact your bank, report fraud.'
  },
  {
    icon: '📚',
    title: 'Private analysis history',
    text: 'Signed-in users get a searchable history of past analyses and a dashboard showing your risk exposure over time.'
  },
  {
    icon: '🔒',
    title: 'Security first',
    text: 'Passwords are hashed with bcrypt, sessions use signed httpOnly cookies and every history record is private to your account.'
  },
  {
    icon: '🌍',
    title: 'Built for everyone',
    text: 'Works on Android, iPhone, tablets and desktop, in plain English for internet users around the world.'
  }
];

export default function Home() {
  const { user } = useAuth();

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">AI-powered scam protection</span>
            <h1>
              Detect scams before they cost you <span className="accent">money or data</span>
            </h1>
            <p className="hero-lead">
              SCAM SHIELD AI checks suspicious SMS, emails, chat messages and website links with artificial
              intelligence. In seconds you get a clear risk level, a plain-English explanation of the scam
              signals and practical steps to protect yourself.
            </p>
            <div className="hero-actions">
              <Link to={user ? '/scan' : '/register'} className="btn btn-primary btn-lg">
                {user ? 'Open the scam scanner' : 'Get started free'}
              </Link>
              <a href="#try-it" className="btn btn-ghost btn-lg">
                Try the scanner now
              </a>
            </div>
            <ul className="hero-points">
              <li>
                <span className="check-icon">✓</span> No credit card needed for the Free plan
              </li>
              <li>
                <span className="check-icon">✓</span> Explains why a message might be a scam
              </li>
              <li>
                <span className="check-icon">✓</span> Works on mobile, tablet and desktop
              </li>
              <li>
                <span className="check-icon">✓</span> Honest guidance — never a 100% guarantee
              </li>
            </ul>
          </div>

          <div id="try-it">
            <ScanForm compact />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="how-it-works">
        <div className="container">
          <div className="section-head">
            <h2 id="how-it-works">How SCAM SHIELD AI works</h2>
            <p>Three simple steps between a suspicious message and a confident decision.</p>
          </div>
          <div className="steps-grid">
            {STEPS.map((step) => (
              <article className="step-card" key={step.title}>
                <div className="step-num" aria-hidden="true">
                  {step.title.slice(0, 1)}
                </div>
                <h3>{step.title.slice(3)}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="features">
        <div className="container">
          <div className="section-head">
            <h2 id="features">Everything you need to stay safe online</h2>
            <p>
              Built like a professional cybersecurity tool, but simple enough for anyone to use in seconds.
            </p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((feature) => (
              <article className="feature-card" key={feature.title}>
                <div className="icon" aria-hidden="true">
                  {feature.icon}
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="threats">
        <div className="container">
          <div className="section-head">
            <h2 id="threats">Scams we help you spot</h2>
            <p>The detector is tuned for the fraud types that target people worldwide every day.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card">
              <h3>Phishing &amp; fake logins</h3>
              <p>Fake bank, delivery and streaming alerts that push you to “verify your account” on lookalike websites.</p>
            </article>
            <article className="feature-card">
              <h3>Payment &amp; gift card fraud</h3>
              <p>Requests to pay with gift cards, crypto, wire transfers or payment apps to people you cannot verify.</p>
            </article>
            <article className="feature-card">
              <h3>Prizes, lotteries &amp; refunds</h3>
              <p>“You have won” messages, fake tax refunds and inheritance offers that need an upfront fee.</p>
            </article>
            <article className="feature-card">
              <h3>Romance &amp; wrong-number scams</h3>
              <p>Friendly strangers, pig-butchering openers and requests to keep conversations secret.</p>
            </article>
            <article className="feature-card">
              <h3>Fake jobs &amp; easy money</h3>
              <p>Work-from-home offers with unrealistic daily payouts that end in advance-fee requests.</p>
            </article>
            <article className="feature-card">
              <h3>Malicious links</h3>
              <p>Shortened links, raw IP addresses and domains commonly used to host credential-stealing pages.</p>
            </article>
          </div>

          <div className="cta-band">
            <div>
              <h2>Protect yourself in seconds</h2>
              <p>Create a free account to save every analysis and track your risk exposure on the dashboard.</p>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to={user ? '/scan' : '/register'} className="btn btn-primary btn-lg">
                {user ? 'Scan a message' : 'Create free account'}
              </Link>
              <Link to="/pricing" className="btn btn-ghost btn-lg">
                Compare plans
              </Link>
            </div>
          </div>

          <div className="disclaimer-box">
            <strong>Important:</strong> SCAM SHIELD AI is an AI assistant that highlights scam signals and gives
            safety recommendations. Detection is not perfect and results are guidance, not a guarantee. We never
            guarantee 100% scam detection accuracy. Always verify important requests through official channels.
          </div>
        </div>
      </section>
    </>
  );
}
