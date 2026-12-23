import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { scoreRound, type Score } from '../game/scoring';
import type { Solution } from '../game/solver';
import { recordGame } from '../state/stats';
import type { Puzzle, RoundOutcome } from '../game/types';

/**
 * Turun puanı. Çözücü sonucu (sınırsız işlemle ulaşılabilecek en iyi fark) gelince
 * hesaplanır; çözücü takılırsa kısa bir beklemeden sonra hedefe göre puanlanır.
 */
export function useRoundScore(outcome: RoundOutcome | null, solution: Solution | null | undefined): Score | null {
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    setTimedOut(false);
    if (!outcome || solution !== undefined) return;
    const t = setTimeout(() => setTimedOut(true), 2500);
    return () => clearTimeout(t);
  }, [outcome, solution]);

  return useMemo(() => {
    if (!outcome) return null;
    if (solution === undefined && !timedOut) return null;
    return scoreRound({
      diff: outcome.diff,
      reachedAtMs: outcome.reachedAtMs,
      bestPossibleDiff: solution?.diff ?? 0,
    });
  }, [outcome, solution === undefined ? undefined : solution?.diff ?? null, timedOut]);
}

/** Tek başına oynanan işlemin ve yarışmadaki işlem turunun kayıtları aynı biçimde tutulur. */
export function useSoloResult(
  game: { puzzle: Puzzle; timeLimit: number; opLimit: number; custom: boolean },
  outcome: RoundOutcome | null,
  solution: Solution | null | undefined,
) {
  const { puzzle, timeLimit, opLimit, custom } = game;
  const score = useRoundScore(outcome, solution);
  const recorded = useRef<RoundOutcome | null>(null);
  useEffect(() => {
    if (score && outcome && recorded.current !== outcome) {
      recorded.current = outcome;
      recordGame(score.total, outcome.diff);
    }
  }, [score, outcome]);

  const payload = useMemo(
    () =>
      score && outcome && !custom
        ? {
            mode: 'solo' as const,
            score: score.total,
            numbers: puzzle.numbers,
            target: puzzle.target,
            value: outcome.value,
            diff: outcome.diff,
            reachedAtMs: outcome.reachedAtMs,
            timeLimit,
            operationLimit: opLimit,
            steps: outcome.steps,
          }
        : null,
    [score, outcome, custom, puzzle, timeLimit, opLimit],
  );
  return { score, payload };
}
