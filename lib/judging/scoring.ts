export const SCORE_MIN = 0;
export const SCORE_MAX = 100;

export interface JudgingCriteriaScores {
  alignment: number;
  execution: number;
  innovation: number;
  technical: number;
}

export interface NormalizedRubricWeights extends JudgingCriteriaScores {
  isBalanced: boolean;
}

export interface JudgingScoreFields {
  alignment_score: number;
  execution_score: number;
  innovation_score: number;
  technical_score: number;
  total_score: number;
}

/**
 * Parses and clamps a numeric score into [0, max], rounded to 1 decimal place.
 */
export function clampScore(value: unknown, max = SCORE_MAX): number {
  const upper = Number.isFinite(max) && max > SCORE_MIN ? max : SCORE_MAX;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return SCORE_MIN;
  const clamped = Math.max(SCORE_MIN, Math.min(upper, num));
  return Math.round(clamped * 10) / 10;
}

function matchCriterionKey(rawKey: string): keyof JudgingCriteriaScores | null {
  const key = rawKey.trim().toLowerCase();
  if (key.includes("align") || key.includes("pitch") || key.includes("present")) {
    return "alignment";
  }
  if (key.includes("exec")) {
    return "execution";
  }
  if (key.includes("innov")) {
    return "innovation";
  }
  if (key.includes("tech")) {
    return "technical";
  }
  return null;
}

/**
 * Normalizes an event judging_rubric object into fractional weights summing to 1.0.
 * Falls back to balanced 25% weights across all four criteria if unset or invalid.
 */
export function normalizeRubricWeights(
  rubric?: Record<string, number> | null
): NormalizedRubricWeights {
  const rawWeights: JudgingCriteriaScores = {
    alignment: 0,
    execution: 0,
    innovation: 0,
    technical: 0,
  };

  if (rubric && typeof rubric === "object") {
    for (const [key, value] of Object.entries(rubric)) {
      const target = matchCriterionKey(key);
      const numeric = typeof value === "number" ? value : Number(value);
      if (target && Number.isFinite(numeric) && numeric > 0) {
        rawWeights[target] += numeric;
      }
    }
  }

  const sum =
    rawWeights.alignment +
    rawWeights.execution +
    rawWeights.innovation +
    rawWeights.technical;

  if (sum <= 0) {
    return {
      alignment: 0.25,
      execution: 0.25,
      innovation: 0.25,
      technical: 0.25,
      isBalanced: true,
    };
  }

  const alignment = rawWeights.alignment / sum;
  const execution = rawWeights.execution / sum;
  const innovation = rawWeights.innovation / sum;
  const technical = rawWeights.technical / sum;
  const isBalanced =
    Math.abs(alignment - 0.25) < 0.001 &&
    Math.abs(execution - 0.25) < 0.001 &&
    Math.abs(innovation - 0.25) < 0.001 &&
    Math.abs(technical - 0.25) < 0.001;

  return {
    alignment,
    execution,
    innovation,
    technical,
    isBalanced,
  };
}

/**
 * Formats the active rubric split for display in the Judging Matrix header.
 */
export function formatRubricSummary(
  rubric?: Record<string, number> | null
): string {
  const weights = normalizeRubricWeights(rubric);
  if (weights.isBalanced) {
    return "Config: 25%_BALANCED_SPLIT";
  }
  const pct = (w: number) => Math.round(w * 100);
  return `Config: ${pct(weights.innovation)}% INNOV / ${pct(weights.technical)}% TECH / ${pct(weights.execution)}% EXEC / ${pct(weights.alignment)}% ALIGN`;
}

/**
 * Deterministically computes a bounded [0, 100] weighted total score.
 */
export function computeWeightedTotalScore(
  criteria: JudgingCriteriaScores,
  rubric?: Record<string, number> | null
): number {
  const weights = normalizeRubricWeights(rubric);
  const alignment = clampScore(criteria.alignment);
  const execution = clampScore(criteria.execution);
  const innovation = clampScore(criteria.innovation);
  const technical = clampScore(criteria.technical);

  const rawTotal =
    alignment * weights.alignment +
    execution * weights.execution +
    innovation * weights.innovation +
    technical * weights.technical;

  return clampScore(rawTotal, SCORE_MAX);
}

/**
 * Normalizes a persisted hf_judging_results record onto the canonical 0-100 scale.
 * Automatically rescales legacy /40 manual entries (four 0-10 scores summed together)
 * and recomputes overflowed totals (e.g. >100) cleanly inside [0, 100].
 */
export function normalizeJudgingResult<T extends Partial<JudgingScoreFields>>(
  raw: T,
  rubric?: Record<string, number> | null
): T & JudgingScoreFields {
  const parseNonNegative = (v: unknown): number => {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  };

  const rawAlign = parseNonNegative(raw.alignment_score);
  const rawExec = parseNonNegative(raw.execution_score);
  const rawInnov = parseNonNegative(raw.innovation_score);
  const rawTech = parseNonNegative(raw.technical_score);
  const rawTotal = parseNonNegative(raw.total_score);

  const maxCriterion = Math.max(rawAlign, rawExec, rawInnov, rawTech);
  const sumCriteria = rawAlign + rawExec + rawInnov + rawTech;

  const isLegacyScale40 =
    maxCriterion > 0 &&
    maxCriterion <= 10 &&
    rawTotal > maxCriterion + 0.5 &&
    Math.abs(rawTotal - sumCriteria) <= 1.0;

  const scale = isLegacyScale40 ? 10 : 1;

  const alignment_score = clampScore(rawAlign * scale, SCORE_MAX);
  const execution_score = clampScore(rawExec * scale, SCORE_MAX);
  const innovation_score = clampScore(rawInnov * scale, SCORE_MAX);
  const technical_score = clampScore(rawTech * scale, SCORE_MAX);
  const total_score = computeWeightedTotalScore(
    {
      alignment: alignment_score,
      execution: execution_score,
      innovation: innovation_score,
      technical: technical_score,
    },
    rubric
  );

  return {
    ...raw,
    alignment_score,
    execution_score,
    innovation_score,
    technical_score,
    total_score,
  };
}

/**
 * Normalizes DNA milestone weights into positive integers summing to 100.
 */
export function normalizeMilestoneWeights<T extends { weight?: unknown }>(
  milestones: T[]
): Array<T & { weight: number }> {
  if (milestones.length === 0) return [];

  const weights = milestones.map((m) => {
    const w = Number(m.weight);
    return Number.isFinite(w) && w > 0 ? w : 1;
  });
  const sum = weights.reduce((acc, w) => acc + w, 0);

  const scaled = weights.map((w) => Math.floor((w / sum) * 100));
  let remainder = 100 - scaled.reduce((acc, w) => acc + w, 0);

  const fractions = weights
    .map((w, idx) => ({ idx, frac: (w / sum) * 100 - scaled[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < fractions.length && remainder > 0; i++, remainder--) {
    scaled[fractions[i].idx] += 1;
  }

  return milestones.map((m, idx) => ({
    ...m,
    weight: scaled[idx],
  }));
}

/**
 * Computes bounded [0, 100] progress percentage from DNA milestone statuses and weights.
 */
export function computeMilestoneProgress(
  milestones: Array<{ weight?: number | null; status?: string | null }> | null | undefined
): number {
  if (!milestones || milestones.length === 0) return 0;
  const raw = milestones.reduce((acc, m) => {
    const weight = clampScore(m.weight ?? 0, SCORE_MAX);
    if (m.status === "complete") return acc + weight;
    if (m.status === "in_progress") return acc + weight * 0.3;
    return acc;
  }, 0);
  return Math.max(0, Math.min(100, Math.round(raw)));
}
