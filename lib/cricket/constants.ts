import type { Outcome } from "@/types/domain";

export type OutcomeMeta = {
  outcome: Outcome;
  label: string;
  shortLabel: string;
  points: number;
  tone: "quiet" | "run" | "boundary" | "danger";
};

export const OUTCOMES: OutcomeMeta[] = [
  { outcome: "dot", label: "Dot Ball", shortLabel: "Dot", points: 1, tone: "quiet" },
  { outcome: "single", label: "Single", shortLabel: "1", points: 1, tone: "run" },
  { outcome: "double", label: "Double", shortLabel: "2", points: 1, tone: "run" },
  { outcome: "four", label: "Four (4)", shortLabel: "4", points: 2, tone: "boundary" },
  { outcome: "six", label: "Six (6)", shortLabel: "6", points: 1, tone: "boundary" },
  { outcome: "wicket", label: "Wicket", shortLabel: "W", points: 2, tone: "danger" }
];

export const OUTCOME_LABELS = Object.fromEntries(
  OUTCOMES.map((item) => [item.outcome, item.label])
) as Record<Outcome, string>;

export const DEFAULT_POINTS = Object.fromEntries(
  OUTCOMES.map((item) => [item.outcome, item.points])
) as Record<Outcome, number>;
