// שרת מתווך מאובטח ל-AI. מפתח ה-API נשאר בצד השרת בלבד (משתנה סביבה ANTHROPIC_API_KEY).
// משתני סביבה אופציונליים:
//   APP_PASSCODE     — קוד גישה פשוט; אם מוגדר, כל בקשה חייבת לשלוח אותו בכותרת x-app-passcode.
//   ANTHROPIC_MODEL  — מזהה המודל (ברירת מחדל: claude-haiku-5-5, זול ומהיר יותר).

const ALLOWED_TASKS = new Set(['simulator', 'hint', 'feedback', 'diagnostic-eval', 'analysis']);
const MAX_TOKENS_CAP = 1500;

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const expected = process.env.APP_PASSCODE;
  if (expected && req.headers.get('x-app-passcode') !== expected) {
    return json({ error: 'unauthorized' }, 401);
  }

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json({ error: 'no_key' }, 503);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  const { task, system, messages, max_tokens } = body ?? {};
  if (!ALLOWED_TASKS.has(task)) return json({ error: 'bad_task' }, 400);
  if (typeof system !== 'string' || system.length === 0 || system.length > 12000) {
    return json({ error: 'bad_system' }, 400);
  }
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 60) {
    return json({ error: 'bad_messages' }, 400);
  }

  const clean = [];
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string' || m.content.length > 8000) {
      return json({ error: 'bad_message' }, 400);
    }
    clean.push({ role: m.role, content: m.content });
  }
  // ה-API דורש שההודעה הראשונה תהיה של המשתמש.
  if (clean[0].role === 'assistant') clean.unshift({ role: 'user', content: '(המאמנת נכנסת לשיחה)' });
  if (clean[clean.length - 1].role !== 'user') {
    return json({ error: 'last_message_must_be_user' }, 400);
  }

  const maxTokens = Math.min(Number(max_tokens) || 800, MAX_TOKENS_CAP);
  const model = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';

  let upstream;
  try {
    upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: clean }),
    });
  } catch {
    return json({ error: 'upstream_unreachable' }, 502);
  }

  if (!upstream.ok) return json({ error: 'upstream', status: upstream.status }, 502);

  const data = await upstream.json();
  const text = (data.content ?? [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('');
  return json({ text });
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

export const config = { path: '/api/ai' };
