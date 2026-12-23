import { generatePuzzle, type Rng } from './rules';
import type { GameMode, MatchPuzzle } from './types';
import { generateLetters } from './words';

export const GAME_MODES = [
  { value: 'number', label: 'İşlem' },
  { value: 'word', label: 'Kelime' },
  { value: 'mixed', label: 'Karışık' },
] as const;

/** Tur indeksi sıfırdan başlar. Eski maçlarda mod alanı yoktur. */
export function matchPuzzle(mode: GameMode | undefined, index: number, rng?: Rng): MatchPuzzle {
  return mode === 'word' || (mode === 'mixed' && index % 2 === 0)
    ? { letters: generateLetters(rng) }
    : generatePuzzle(rng);
}
