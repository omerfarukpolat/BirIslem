import { expect, it } from 'vitest';
import { mulberry32 } from './rules';
import {
  decodeLetters,
  generateLetters,
  isWord,
  longestWords,
  normalizeWord,
  fitsRack,
  wordOutcome,
  wordScore,
  dailyLetters,
} from './words';

it('normalizes Turkish text, keeps I and İ distinct and accepts only dictionary words', () => {
  expect(normalizeWord('ıiçöşğüâîû')).toBe('IİÇÖŞĞÜAİU');
  for (const word of ['İŞLEM', 'KAĞIT', 'IŞIK', 'KİTAPLIK', 'KELİME', 'ÇİÇEK']) expect(isWord(word)).toBe(true);
  for (const word of ['İŞ', 'ABC', 'İSLEM', 'KELİMELER', 'ANKARA', 'GĞĞ']) expect(isWord(word)).toBe(false);
});

it('spends at most one joker and respects repeated letters', () => {
  expect(fitsRack('KELİME', 'KELİMEBR')).toBe(true);
  expect(fitsRack('KELİME', 'KELİMABR')).toBe(true);
  expect(fitsRack('KELİME', 'KALİMABR')).toBe(false);
  expect(fitsRack('KELİME', 'KELIMABR')).toBe(false);
  expect(decodeLetters('çİçekler')).toBe('ÇİÇEKLER');
  expect(decodeLetters('çİçekler!')).toBeNull();
  expect(decodeLetters('abc')).toBeNull();
  expect(decodeLetters('ĞĞĞĞĞĞĞĞ')).toBeNull();
  expect(longestWords('KİTAPLIK')).toContain('KİTAPLIK');
});

it('deals balanced, solvable racks and a reproducible daily game', () => {
  const rng = mulberry32(23);
  const racks = Array.from({ length: 60 }, () => generateLetters(rng));
  expect(new Set(racks).size).toBe(60);
  for (const rack of racks) {
    expect(rack.length).toBe(8);
    expect(rack.match(/[AEIİOÖUÜ]/g)?.length).toBeOneOf([3, 4]);
    const words = longestWords(rack);
    expect(words[0].length).toBeGreaterThanOrEqual(7);
    expect(words.every((w) => fitsRack(w, rack) && w.length === words[0].length)).toBe(true);
  }
  expect(dailyLetters('2026-10-12')).toBe(dailyLetters('2026-10-12'));
  expect(dailyLetters('2026-10-12')).not.toBe(dailyLetters('2026-10-13'));
});

it('awards more for length than speed, counts only the best and scores no answer as zero', () => {
  const empty = wordOutcome(null, 9, 120000, 'timeout');
  expect(wordScore(empty).total).toBe(0);
  expect(empty.diff).toBeNull();
  const score = (word: string, atMs: number) => wordScore(wordOutcome({ word, atMs }, 9, 120000, 'submit')).total;
  expect(score('TELEFERİK', 100)).toBe(125);
  for (let n = 4; n <= 9; n++) expect(score('A'.repeat(n), 120000)).toBeGreaterThanOrEqual(score('A'.repeat(n - 1), 1));
});
