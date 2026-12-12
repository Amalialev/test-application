import { useCallback, useEffect, useRef, useState } from 'react';
import { cloudEnabled, fetchRemote, pushRemote } from './cloud';

export type ChatMsg = { role: 'user' | 'assistant'; content: string };

export type SessionRecord = {
  id: string;
  scenarioId: string;
  date: string;
  mode: 'guided' | 'full';
  messages: ChatMsg[];
  feedback?: string;
  demo: boolean;
};

export type SkillAssessment = {
  skill: string;
  level: number | null; // 1–5, או null כשאין מספיק ראיות
  notEvaluable: boolean;
  evidence: string;
  works: string;
  practice: string;
};

export type DiagnosticRecord = {
  date: string;
  answers: string[];
  assessments: SkillAssessment[] | null;
  demo: boolean;
  rawEvaluation?: string;
};

export type JournalEntry = {
  id: string;
  date: string;
  happened: string;
  felt: string;
  wanted: string;
  tried: string;
  hard: string;
  responsibility: string;
  learnedAboutClient: string;
  learnedAboutSelf: string;
  tryNext: string;
  themes: string[];
};

export type AnalysisRecord = { id: string; date: string; result: string; demo: boolean };

export type AppState = {
  version: 1;
  owner?: string; // מזהה המשתמשת שהנתונים שייכים לה (כשמחוברים לענן)
  passcode: string;
  diagnostic: DiagnosticRecord | null;
  sessions: SessionRecord[];
  journal: JournalEntry[];
  analyses: AnalysisRecord[];
  completedUnits: string[];
};

export type SyncStatus = 'local' | 'loading' | 'saving' | 'synced' | 'error';

const KEY = 'mastery.v1';

export const emptyState: AppState = {
  version: 1,
  passcode: '',
  diagnostic: null,
  sessions: [],
  journal: [],
  analyses: [],
  completedUnits: [],
};

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return { ...emptyState, ...parsed, version: 1 };
  } catch {
    return emptyState;
  }
}

/**
 * מצב הנתונים של האפליקציה.
 * - בלי משתמשת מחוברת: נשמר רק במכשיר (localStorage).
 * - עם משתמשת מחוברת: הענן הוא המקור. localStorage הוא מטמון בלבד.
 *   אין כתיבה לענן לפני שהנתונים מהענן נטענו, כדי לא לדרוס אותם בנתונים ריקים.
 */
export function useAppState(userId: string | null) {
  const [state, setState] = useState<AppState>(loadState);
  const [status, setStatus] = useState<SyncStatus>(userId ? 'loading' : 'local');
  const [message, setMessage] = useState<string | null>(null);
  const loaded = useRef(false);

  // מטמון מקומי
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // מכסת האחסון מלאה — הנתונים נשארים בזיכרון לסשן.
    }
  }, [state]);

  // טעינה מהענן בהתחברות
  useEffect(() => {
    if (!cloudEnabled) return;
    if (!userId) {
      loaded.current = false;
      setStatus('local');
      return;
    }
    let cancelled = false;
    loaded.current = false;
    setStatus('loading');
    setMessage(null);
    void (async () => {
      const { data, error } = await fetchRemote(userId);
      if (cancelled) return;
      if (error) {
        setStatus('error');
        setMessage(error);
        return;
      }
      loaded.current = true;
      if (data) {
        setState({ ...emptyState, ...data, version: 1, owner: userId });
        setStatus('synced');
      } else {
        // משתמשת חדשה בענן: מאמצים את הנתונים המקומיים רק אם הם לא שייכים למשתמשת אחרת.
        setState((prev) => ({
          ...(prev.owner && prev.owner !== userId ? emptyState : prev),
          owner: userId,
        }));
        setStatus('saving');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // שמירה לענן (עם השהיה קצרה לאיחוד שינויים)
  useEffect(() => {
    if (!userId || !loaded.current) return;
    setStatus('saving');
    const t = window.setTimeout(async () => {
      const { error } = await pushRemote(userId, state);
      if (error) {
        setStatus('error');
        setMessage(error);
      } else {
        setStatus('synced');
        setMessage(null);
      }
    }, 800);
    return () => window.clearTimeout(t);
  }, [state, userId]);

  // איפוס מלא, לפני התנתקות: עוצר כתיבה לענן ומוחק את המטמון המקומי
  const reset = useCallback(() => {
    loaded.current = false;
    setState(emptyState);
    setMessage(null);
    try {
      localStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  }, []);

  return { state, setState, sync: { status, message }, reset };
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
