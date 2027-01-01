/**
 * Deterministic rule-based scam signal engine.
 * Used as a transparent fallback when no AI provider is reachable and as a
 * cross-check for AI results. It never claims perfect accuracy.
 */

const SIGNAL_RULES = [
  {
    id: 'urgency',
    label: 'Creates artificial urgency or pressure to act fast',
    weight: 18,
    pattern:
      /\b(act now|act immediately|immediately|urgent|urgently|within 24 hours|within 48 hours|right now|expires today|last chance|final notice|final warning|time is running out)\b/i
  },
  {
    id: 'account-threat',
    label: 'Claims an account is blocked, suspended or needs urgent verification',
    weight: 22,
    pattern:
      /\b(account (has been |will be |is )?(suspended|blocked|locked|closed|disabled|deactivated)|verify your (account|identity|details|information)|confirm your (identity|details|account)|reactivate your account|unusual (login|activity|sign[- ]in)|security alert)\b/i
  },
  {
    id: 'credential-request',
    label: 'Asks for passwords, PINs, one-time codes or card details',
    weight: 26,
    pattern:
      /\b(password|passcode|\bpin\b|otp|one[- ]time (code|password)|verification code|security code|cvv|cvc|card number|credit card (number|details)|social security|national id)\b/i
  },
  {
    id: 'prize',
    label: 'Promises a prize, lottery win or unexpected reward',
    weight: 20,
    pattern:
      /\b(you (have )?won|winner|congratulations|lottery|jackpot|prize|claim your (reward|prize|gift)|free gift|unclaimed (funds|prize)|lucky (winner|number))\b/i
  },
  {
    id: 'crypto-investment',
    label: 'Pushes cryptocurrency or guaranteed-return investments',
    weight: 16,
    pattern:
      /\b(bitcoin|crypto(currency)?|usdt|binance|forex|guaranteed (returns|profit)|double your (money|investment)|risk[- ]free (investment|profit)|investment opportunity|passive income)\b/i
  },
  {
    id: 'payment-rail',
    label: 'Requests payment through gift cards, wire transfers or crypto',
    weight: 18,
    pattern:
      /\b(gift card|itunes (card|gift)|steam card|google play card|wire transfer|western union|moneygram|zelle|venmo|cash ?app|bank transfer|send (me )?(money|funds)|transfer (the )?funds)\b/i
  },
  {
    id: 'package-scam',
    label: 'Mentions a held parcel that requires an upfront fee',
    weight: 12,
    pattern:
      /\b(package|parcel|shipment|delivery)\b[^.?!\n]{0,40}\b(fee|held|customs|unpaid|pending|failed|redelivery|reschedule)\b/i
  },
  {
    id: 'wrong-number',
    label: 'Uses a "wrong number" or friendly stranger opener common in pig-butchering scams',
    weight: 14,
    pattern:
      /\b(whoops,? wrong number|wrong number|is this (you|john|mary)|my (phone|number) (broke|changed)|let'?s be friends|nice to meet you)\b/i
  },
  {
    id: 'job-scam',
    label: 'Offers easy money or a job with no real hiring process',
    weight: 12,
    pattern:
      /\b(work from home|earn (up to )?\$?\d+|easy money|part[- ]time job offer|no experience (needed|required)|daily (payout|payment)|commission (per task|based))\b/i
  },
  {
    id: 'short-link',
    label: 'Uses shortened links that hide the real destination',
    weight: 14,
    pattern: /\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly|rb\.gy|shorturl\.at|rebrand\.ly|tiny\.cc)\b/i
  },
  {
    id: 'suspicious-tld',
    label: 'Uses a domain ending often abused by phishing sites',
    weight: 10,
    pattern: /https?:\/\/[^\s/]+\.(xyz|top|tk|ml|ga|cf|gq|zip|mov|click|buzz|rest|icu|cyou|sbs|cfd|shop|online)\b/i
  },
  {
    id: 'ip-url',
    label: 'Links to a raw IP address instead of a real domain',
    weight: 12,
    pattern: /https?:\/\/\d{1,3}(\.\d{1,3}){3}/i
  },
  {
    id: 'brand-impersonation',
    label: 'Mentions a well-known brand or bank alongside a link',
    weight: 9,
    pattern:
      /\b(paypal|amazon|netflix|apple|microsoft|google|facebook|whatsapp|instagram|dhl|fedex|ups|usps|irs|hmrc|bank of america|chase|wells fargo|barclays|hsbc|santander|revolut|binance|coinbase)\b[\s\S]*?(https?:\/\/|www\.)/i
  },
  {
    id: 'generic-greeting',
    label: 'Uses a generic greeting instead of your name',
    weight: 8,
    pattern: /\b(dear customer|dear user|dear client|dear sir|dear madam|dear account holder|dear member|valued customer)\b/i
  },
  {
    id: 'threat-legal',
    label: 'Threatens legal action, arrest or fines',
    weight: 12,
    pattern: /\b(legal action|police|arrest|warrant|court case|fine|penalty|lawsuit|criminal charges)\b/i
  },
  {
    id: 'refund-advance-fee',
    label: 'Mentions refunds, inheritance or advance-fee money transfers',
    weight: 11,
    pattern:
      /\b(refund|tax refund|inheritance|next of kin|unclaimed (funds|money)|confidential business|transfer of funds|beneficiary|advance fee)\b/i
  },
  {
    id: 'secrecy',
    label: 'Asks you to keep the request secret',
    weight: 15,
    pattern:
      /\b(do not tell|don'?t tell anyone|keep (this|it) (secret|confidential)|between us|do not inform|confidential)\b/i
  },
  {
    id: 'poor-phrasing',
    label: 'Contains phrasing typical of mass scam campaigns',
    weight: 6,
    pattern: /\b(kindly|revert back|do the needful|your attention is required|dear beneficiary|trusted partner)\b/i
  },
  {
    id: 'no-reply-sender',
    label: 'Sender address does not match the organisation it claims to be from',
    weight: 13,
    pattern:
      /(paypal|amazon|netflix|apple|microsoft|google|bank)\b[^\n]{0,80}(@(gmail|yahoo|hotmail|outlook|proton)\.[a-z]+)/i
  },
  {
    id: 'caps-pressure',
    label: 'Uses all-caps shouting or excessive punctuation to push a reaction',
    weight: 5,
    pattern: /\b[A-Z]{6,}\b|[!?]{3,}/
  }
];

const GENERIC_RECOMMENDATIONS = [
  'Do not click links or call phone numbers in this message. Open the official website or app yourself and navigate to your account.',
  'Never share passwords, PINs, one-time codes or full card numbers — legitimate organisations will not ask for them by message.',
  'Never send money, gift cards or cryptocurrency to someone you have not verified through an official channel.',
  'Verify the sender independently: contact the organisation using the phone number printed on your card or official website.',
  'If you already sent money or shared a code, contact your bank immediately and change the affected passwords.',
  'Report the message to your national cybercrime or fraud reporting service, then delete it.'
];

const LOW_RISK_RECOMMENDATIONS = [
  'Stay cautious: this message shows few scam signals, but no detector is perfect — never share codes or passwords.',
  'If the message asks you to act on an account, open the official app or website directly instead of using any link.',
  'Keep evidence of odd messages and report anything that later looks fraudulent.'
];

function truncate(text, max = 300) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function detectContentType(text) {
  const value = (text || '').trim();
  if (/^https?:\/\/\S+$/i.test(value) || /^(www\.)\S+$/i.test(value)) return 'url';
  if (/\b(subject:|from:|to:|reply-to:|unsubscribe)\b/i.test(value) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(value)) {
    return 'email';
  }
  if (value.length <= 400) return 'sms';
  return 'message';
}

export function heuristicAnalyze(text) {
  const value = String(text || '');
  const matched = SIGNAL_RULES.filter((rule) => rule.pattern.test(value));

  let score = matched.reduce((sum, rule) => sum + rule.weight, 0);
  if (value.length > 1200) score += 3; // long arbitrary narratives are a common scam carrier
  score = Math.max(5, Math.min(98, Math.round(score)));

  const riskLevel = score >= 65 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';

  const reasons = matched.slice(0, 6).map((rule) => rule.label);
  if (matched.length === 0) {
    reasons.push(
      'No common scam phrases were detected, which lowers the assessed risk.',
      'Automated checks can miss new or highly targeted scams, so treat this as guidance rather than certainty.'
    );
  } else if (matched.length === 1) {
    reasons.push(
      'Only one signal matched, so the message may be legitimate — verify the sender before acting.'
    );
  }

  const redFlags = matched.slice(0, 8).map((rule) => {
    const match = value.match(rule.pattern);
    return match ? truncate(match[0].replace(/\s+/g, ' ').trim(), 120) : rule.label;
  });

  const recommendations =
    riskLevel === 'HIGH'
      ? [
          'Stop interacting: do not reply, click any link, call any number or send money from this message.',
          ...GENERIC_RECOMMENDATIONS
        ]
      : riskLevel === 'MEDIUM'
        ? GENERIC_RECOMMENDATIONS.slice(0, 5)
        : LOW_RISK_RECOMMENDATIONS;

  const summary =
    riskLevel === 'HIGH'
      ? 'This message contains several strong scam indicators and matches patterns seen in phishing and fraud campaigns.'
      : riskLevel === 'MEDIUM'
        ? 'This message shows some suspicious signals. Verify the sender through an official channel before you act on it.'
        : 'No strong scam indicators were found in this message, but stay careful with links, codes and money requests.';

  return {
    riskLevel,
    riskScore: score,
    category: matched.some((r) => ['credential-request', 'account-threat', 'brand-impersonation', 'no-reply-sender', 'short-link', 'suspicious-tld', 'ip-url'].includes(r.id))
      ? 'phishing'
      : matched.some((r) => ['prize', 'crypto-investment', 'job-scam', 'payment-rail', 'package-scam', 'refund-advance-fee'].includes(r.id))
        ? 'financial_fraud'
        : matched.some((r) => ['wrong-number', 'secrecy'].includes(r.id))
          ? 'social_engineering'
          : 'unknown',
    summary,
    reasons: reasons.slice(0, 6),
    recommendations: recommendations.slice(0, 6),
    redFlags: redFlags.length ? redFlags : ['No specific red-flag phrases detected'],
    signalsMatched: matched.map((r) => r.id),
    engine: 'heuristic',
    provider: 'rule-engine',
    model: 'scam-shield-rules-v1'
  };
}

export { SIGNAL_RULES, GENERIC_RECOMMENDATIONS };
