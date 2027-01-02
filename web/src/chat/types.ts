export type Source = {
  source: "docs" | "stackoverflow" | "failure";
  title: string;
  heading: string;
  author: string;
  url: string;
};

/** Result for one YAML file in the answer, in the order they appear. */
export type Check = { status: "valid" | "invalid" | "unchecked"; problems: string[] };

export type QuizQuestion = {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  source: Source;
};

export type FinalAnswer = {
  id: string;
  /** The thumbs up (1) or down (0) it got earlier. */
  score: 0 | 1 | null;
  answer: string;
  sources: Source[];
  /** Found in the search, but not numbered in the answer. */
  related: Source[];
  checks: Check[];
  quiz: QuizQuestion[];
};

export type Turn = {
  id: string;
  question: string;
  /** How many secrets were hidden in the question. */
  hidden?: number;
  steps: string[];
  status: "running" | "done" | "error" | "stopped";
  result?: FinalAnswer;
  error?: string;
  /** Loaded from an earlier visit, so its answer isn't animated again. */
  restored?: boolean;
};

export type ChatInfo = { id: string; title: string; updated_at: string };
