import { heuristicAnalyze, detectContentType, GENERIC_RECOMMENDATIONS } from './heuristics.js';

const MAX_INPUT_CHARS = 6000;

const SYSTEM_PROMPT = `You are SCAM SHIELD AI, a cybersecurity analyst who helps everyday internet users understand whether a message is a scam.
Analyse the user's pasted SMS, email, chat message or website link and reply with ONLY a JSON object (no markdown, no commentary) using exactly these keys:
{
  "risk_level": "LOW" | "MEDIUM" | "HIGH",
  "risk_score": integer 0-100,
  "category": short snake_case label such as "phishing", "financial_fraud", "social_engineering", "legitimate", "spam",
  "summary": "1-2 plain-English sentences explaining the overall verdict",
  "reasons": ["3-5 short plain-English reasons why this message might or might not be a scam"],
  "red_flags": ["up to 6 short phrases quoted or paraphrased from the message that raised suspicion"],
  "recommendations": ["3-5 concrete, practical safety steps the user should take now"]
}
Rules:
- Judge only the supplied content. Never claim 100% certainty or guaranteed accuracy; use measured language like "likely", "appears", "signals suggest".
- risk_level LOW means few or no scam indicators, MEDIUM means suspicious signals worth verifying, HIGH means strong signs of a scam.
- Write for a global audience in simple English, no jargon, no URLs of your own.
- Always include at least three recommendations, even for LOW risk (stay cautious, verify, never share codes).`;

function buildUserPrompt(text, contentType) {
  return `Content type hint: ${contentType}

Analyse this content provided by the user:
"""
${text}
"""`;
}

function providerChain() {
  const chain = [];
  if (process.env.GROQ_API_KEY) {
    chain.push({
      id: 'groq',
      kind: 'openai-compatible',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      jsonMode: true
    });
  }
  if (process.env.OPENAI_API_KEY) {
    chain.push({
      id: 'openai',
      kind: 'openai-compatible',
      url: `${(process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')}/chat/completions`,
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      jsonMode: true
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    chain.push({
      id: 'openrouter',
      kind: 'openai-compatible',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
      jsonMode: true
    });
  }
  if (process.env.GEMINI_API_KEY) {
    chain.push({
      id: 'gemini',
      kind: 'gemini',
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash'
    });
  }
  // Free OpenAI-compatible endpoint. Works without a key (rate-limited per
  // network); a free POLLINATIONS_API_KEY from enter.pollinations.ai removes
  // the limit. Kept last so configured providers are always preferred.
  chain.push({
    id: 'pollinations',
    kind: 'openai-compatible',
    url: 'https://text.pollinations.ai/openai',
    apiKey: process.env.POLLINATIONS_API_KEY || null,
    model: process.env.POLLINATIONS_MODEL || 'openai-fast',
    jsonMode: false
  });
  return chain;
}

function parseRetryAfter(text) {
  const match = /Retry after (\d+)\s*s/i.exec(String(text || ''));
  return match ? Number(match[1]) : null;
}
}

async function callOpenAICompatible(provider, text, contentType) {
  const body = {
    model: provider.model,
    temperature: 0.2,
    max_tokens: 900,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildUserPrompt(text, contentType) }
    ]
  };
  if (provider.jsonMode) body.response_format = { type: 'json_object' };

  const headers = { 'Content-Type': 'application/json' };
  if (provider.apiKey) headers.Authorization = `Bearer ${provider.apiKey}`;

  const response = await fetch(provider.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) {
    let detail = '';
    try {
      detail = (await response.text()).replace(/\s+/g, ' ').slice(0, 200);
    } catch {
      /* body not readable */
    }
    const headerRetry = Number(response.headers.get('retry-after'));
    const retryAfter = Number.isFinite(headerRetry) && headerRetry > 0 ? headerRetry : parseRetryAfter(detail);
    const error = new Error(`${provider.id} responded with HTTP ${response.status}${detail ? `: ${detail}` : ''}`);
    error.status = response.status;
    error.retryAfter = retryAfter;
    error.transient = [402, 408, 429, 500, 502, 503, 504].includes(response.status);
    throw error;
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new Error(`${provider.id} returned an empty completion`);
  }
  return content;
}

async function callGemini(provider, text, contentType) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${provider.model}:generateContent?key=${encodeURIComponent(provider.apiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: buildUserPrompt(text, contentType) }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json', maxOutputTokens: 900 }
    }),
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) {
    throw new Error(`gemini responded with HTTP ${response.status}`);
  }
  const data = await response.json();
  const content = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '';
  if (!content.trim()) throw new Error('gemini returned an empty completion');
  return content;
}

function extractJsonObject(raw) {
  if (!raw) return null;
  let text = String(raw).trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  const candidate = text.slice(start, end + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    try {
      // common model slip: trailing commas
      return JSON.parse(candidate.replace(/,\s*([}\]])/g, '$1'));
    } catch {
      return null;
    }
  }
}

function toStringArray(value, max) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : item == null ? '' : String(item).trim()))
    .filter((item) => item.length > 0 && item.length <= 400)
    .slice(0, max);
}

function normalizeAiResult(raw, heuristic) {
  const riskRaw = String(raw?.risk_level ?? raw?.riskLevel ?? '').toUpperCase();
  let score = Number(raw?.risk_score ?? raw?.riskScore);
  if (!Number.isFinite(score)) score = NaN;
  if (Number.isFinite(score)) score = Math.round(score);
  if (score < 0 || score > 100) score = Number.isFinite(score) ? Math.min(100, Math.max(0, score)) : NaN;

  let riskLevel = ['LOW', 'MEDIUM', 'HIGH'].includes(riskRaw) ? riskRaw : null;
  if (!riskLevel && Number.isFinite(score)) {
    riskLevel = score >= 65 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';
  }
  if (!riskLevel) return null;

  // Blend with deterministic signals so an over-confident model cannot return
  // "LOW" for content that clearly asks for one-time codes or crypto payments.
  const strongSignals = heuristic.signalsMatched.length;
  if (riskLevel === 'LOW' && heuristic.riskScore >= 65 && strongSignals >= 2) {
    riskLevel = 'HIGH';
  } else if (riskLevel === 'LOW' && heuristic.riskScore >= 45) {
    riskLevel = 'MEDIUM';
  }
  if (!Number.isFinite(score)) {
    score = heuristic.riskScore;
  }
  if (riskLevel === 'HIGH' && score < 65) score = 65 + Math.min(20, heuristic.riskScore > 65 ? 10 : 0);
  if (riskLevel === 'MEDIUM' && (score < 30 || score >= 65)) score = Math.min(60, Math.max(32, score || 45));
  if (riskLevel === 'LOW' && score >= 40) score = Math.min(39, score);
  score = Math.round(score);

  const summaryCandidate = String(raw?.summary ?? raw?.explanation ?? '').trim();
  const summary =
    summaryCandidate.length >= 12
      ? summaryCandidate.slice(0, 800)
      : heuristic.summary;

  const reasons = toStringArray(raw?.reasons, 6);
  if (reasons.length < 2) reasons.push(...heuristic.reasons.slice(0, 2 - reasons.length));

  const recommendations = toStringArray(raw?.recommendations ?? raw?.safety_recommendations, 6);
  while (recommendations.length < 3) {
    const next = GENERIC_RECOMMENDATIONS[recommendations.length % GENERIC_RECOMMENDATIONS.length];
    if (!recommendations.includes(next)) recommendations.push(next);
    else break;
  }

  const redFlags = toStringArray(raw?.red_flags ?? raw?.redFlags, 6);

  return {
    riskLevel,
    riskScore: score,
    category: String(raw?.category ?? heuristic.category ?? 'unknown')
      .trim()
      .toLowerCase()
      .replace(/[^a-z_]/g, '_')
      .slice(0, 40) || 'unknown',
    summary,
    reasons,
    recommendations,
    redFlags: redFlags.length ? redFlags : heuristic.redFlags,
    signalsMatched: heuristic.signalsMatched,
    engine: 'ai'
  };
}

export function providerSummary() {
  const chain = providerChain();
  const active = chain[0];
  return {
    configured: chain.filter((p) => p.apiKey).map((p) => p.id),
    defaultProvider: active.id,
    defaultModel: active.model,
    freeKeylessFallback: 'pollinations'
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Analyze suspicious content. Tries configured AI providers first and always
 * degrades to the deterministic rule engine with an explicit `engine` marker.
 */
export async function analyzeContent(inputText, requestedType = 'auto') {
  const text = String(inputText || '').trim().slice(0, MAX_INPUT_CHARS);
  const contentType = requestedType && requestedType !== 'auto' ? requestedType : detectContentType(text);
  const heuristic = heuristicAnalyze(text);
  const errors = [];

  for (const provider of providerChain()) {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const raw = provider.kind === 'gemini'
          ? await callGemini(provider, text, contentType)
          : await callOpenAICompatible(provider, text, contentType);
        const parsed = extractJsonObject(raw);
        if (!parsed) {
          errors.push(`${provider.id}: response was not valid JSON`);
          console.warn(`[analyzer] ${provider.id} returned no valid JSON`);
          break;
        }
        const normalized = normalizeAiResult(parsed, heuristic);
        if (!normalized) {
          errors.push(`${provider.id}: response was missing a risk assessment`);
          console.warn(`[analyzer] ${provider.id} returned an incomplete assessment`);
          break;
        }
        return {
          ...normalized,
          contentType,
          provider: provider.id,
          model: provider.model
        };
      } catch (error) {
        // One bounded retry for transient provider limits (e.g. free-tier
        // rate limits that reset within a few seconds).
        const retryWaitOk = error.retryAfter == null || error.retryAfter <= 10;
        if (error.transient && attempt === 1 && retryWaitOk) {
          const delayMs = error.retryAfter != null ? error.retryAfter * 1000 + 300 : 1200;
          console.warn(`[analyzer] ${provider.id} attempt 1 failed (${error.message}); retrying in ${Math.round(delayMs / 1000)}s`);
          await sleep(delayMs);
          continue;
        }
        errors.push(`${provider.id}: ${error.message}`);
        console.warn(`[analyzer] ${provider.id} failed: ${error.message}`);
        break;
      }
    }
  }

  return {
    ...heuristic,
    contentType,
    provider: 'rule-engine',
    model: 'scam-shield-rules-v1',
    providerErrors: errors
  };
}
