import type { ChatMsg } from './store';

export type AIResult =
  | { ok: true; text: string }
  | { ok: false; reason: 'no_backend' | 'no_key' | 'unauthorized' | 'error'; message: string };

type Task = 'simulator' | 'hint' | 'feedback' | 'diagnostic-eval' | 'analysis';

// קריאה לשרת המתווך (netlify/functions/ai.mjs). המפתח לעולם לא נשלח לדפדפן.
export async function callAI(opts: {
  task: Task;
  system: string;
  messages: ChatMsg[];
  maxTokens?: number;
  passcode?: string;
}): Promise<AIResult> {
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(opts.passcode ? { 'x-app-passcode': opts.passcode } : {}),
      },
      body: JSON.stringify({
        task: opts.task,
        system: opts.system,
        messages: opts.messages,
        max_tokens: opts.maxTokens ?? 800,
      }),
    });
    if (res.status === 401) return { ok: false, reason: 'unauthorized', message: 'קוד הגישה חסר או שגוי (ראי הגדרות).' };
    if (res.status === 503) return { ok: false, reason: 'no_key', message: 'לא הוגדר מפתח AI בשרת.' };
    if (res.status === 404) return { ok: false, reason: 'no_backend', message: 'שרת ה-AI אינו זמין בסביבה הנוכחית.' };
    if (!res.ok) return { ok: false, reason: 'error', message: `שגיאה בשרת (${res.status}).` };
    const data = (await res.json()) as { text?: string };
    return { ok: true, text: data.text ?? '' };
  } catch {
    return { ok: false, reason: 'no_backend', message: 'אין חיבור לשרת ה-AI.' };
  }
}

export const DEMO_NOTE =
  'מצב הדגמה: התגובה הבאה מוכנה מראש ולא נוצרה על ידי מודל AI. היא מיועדת לבדיקת הממשק בלבד.';
