import { hashString, mulberry32, type Rng } from './rules';
import { scoreRound } from './scoring';
import type { FinishReason, RoundOutcome } from './types';
// Kaynak ve değişiklikler için public/zemberek-license.txt
import dictionary from './turkish.txt?raw';

export const ALPHABET = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
const words = dictionary
  .trim()
  .split(/\s+/)
  .sort((a, b) => b.length - a.length);
const index = new Set(words);
const vowels = (text: string) => text.match(/[AEIİOÖUÜ]/g)?.length ?? 0;

export function normalizeWord(text: string): string {
  return text.normalize('NFC').toLocaleUpperCase('tr-TR').replace(/Â/g, 'A').replace(/Î/g, 'İ').replace(/Û/g, 'U');
}

export const isWord = (word: string) => index.has(word);

/** Önce normal harfleri tüket, yalnızca bir eksik harfi jokerle karşıla. */
export function fitsRack(word: string, letters: string): boolean {
  let joker = true;
  for (const ch of word) {
    const at = letters.indexOf(ch);
    if (at >= 0) letters = letters.slice(0, at) + letters.slice(at + 1);
    else if (joker) joker = false;
    else return false;
  }
  return true;
}

// Çevrimiçi maçta saat güncellendikçe aynı harfler için sözlüğü yeniden tarama.
const solutions = new Map<string, readonly string[]>();

/** Liste uzunluğa göre azalan sırada. İlk eşleşmeden sonra daha kısa sözcüklere bakma. */
export function longestWords(letters: string): readonly string[] {
  const cached = solutions.get(letters);
  if (cached) return cached;
  const matches: string[] = [];
  for (const word of words) {
    if (matches.length && word.length < matches[0].length) break;
    if (fitsRack(word, letters)) matches.push(word);
  }
  if (solutions.size >= 32) solutions.delete(solutions.keys().next().value!);
  solutions.set(letters, matches);
  return matches;
}

export function decodeLetters(raw?: string): string | null {
  if (!raw || raw.length > 16) return null;
  const letters = normalizeWord(raw);
  if (letters.length !== 8 || [...letters].some((c) => !ALPHABET.includes(c))) return null;
  return longestWords(letters).length ? letters : null;
}

export function shuffled<T>(values: readonly T[], rng: Rng = Math.random): T[] {
  const next = values.slice();
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

// En az 7 harfli bir çözüm garanti et, oyuncuya 3 veya 4 sesli ver.
// 9 harfli sözcüklerde son harfi joker karşılar.
const seeds = words.filter((word) => {
  if (word.length < 7 || new Set(word).size < 6) return false;
  const count = vowels(word.slice(0, 8));
  return count === 3 || count === 4;
});

export function generateLetters(rng: Rng = Math.random): string {
  let rack = seeds[Math.floor(rng() * seeds.length)].slice(0, 8);
  if (rack.length === 7) {
    const pool = vowels(rack) === 3 ? 'AEİIOÖUÜ' : 'BLMNRSKTY';
    rack += pool[Math.floor(rng() * pool.length)];
  }
  return shuffled([...rack], rng).join('');
}

export const dailyLetters = (key: string) => generateLetters(mulberry32(hashString('kelime:' + key)));

export interface WordBest {
  word: string;
  atMs: number;
}

export function wordOutcome(
  best: WordBest | null,
  longest: number,
  endedAtMs: number,
  reason: FinishReason,
): RoundOutcome {
  return {
    word: best?.word ?? '',
    value: best?.word.length ?? null,
    diff: best ? longest - best.word.length : null,
    reachedAtMs: best?.atMs ?? null,
    steps: [],
    reason,
    endedAtMs,
  };
}

/** 9 harften 3 harfe kadar her basamak farklı puan verir. */
export const wordPoints = (diff: number) => [100, 80, 60, 45, 30, 20, 10][diff] ?? 0;
export const wordScore = (outcome: RoundOutcome) => scoreRound(outcome, wordPoints);
