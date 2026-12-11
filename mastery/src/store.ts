import { useEffect, useState } from 'react';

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
  passcode: string;
  diagnostic: DiagnosticRecord | null;
  sessions: SessionRecord[];
  journal: JournalEntry[];
  analyses: AnalysisRecord[];
  completedUnits: string[];
};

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

export function useAppState(): [AppState, React.Dispatch<React.SetStateAction<AppState>>] {
  const [state, setState] = useState<AppState>(loadState);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // מכסת האחסון בדפדפן מלאה — המצב נשאר בזיכרון לסשן הנוכחי.
    }
  }, [state]);
  return [state, setState];
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
