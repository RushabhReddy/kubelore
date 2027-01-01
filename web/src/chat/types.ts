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
  answer: string;
  sources: Source[];
  /** Docs pages to read, when the answer didn't say which sources it used. */
  related: Source[];
  checks: Check[];
  quiz: QuizQuestion[];
};

export type Turn = {
  id: string;
  question: string;
  steps: string[];
  status: "running" | "done" | "error" | "stopped";
  result?: FinalAnswer;
  error?: string;
  /** Loaded from an earlier visit, so its answer isn't animated again. */
  restored?: boolean;
};
