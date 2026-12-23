import { signal } from '@preact/signals';
import { memo } from 'preact/compat';
import { useEffect, useMemo } from 'preact/hooks';
import type { RoundOutcome } from '../../game/types';
import { ALPHABET, isWord, longestWords, normalizeWord, shuffled, wordOutcome, type WordBest } from '../../game/words';
import { buzz, sfx } from '../../state/sound';
import { Icon } from '../Icon';
import { Sheet } from '../ui';
import { createClock } from './clock';
import { Clock, TimerBar } from './RoundPlayer';
import './word.css';

interface Props {
  letters: string;
  timeLimit: number;
  startAt?: number;
  initialBest?: WordBest | null;
  onBest?: (best: WordBest) => void;
  onFinish: (outcome: RoundOutcome) => void;
}

interface Pick {
  slot: number;
  letter: string;
}

const JOKER = 8;
const slots = Array.from({ length: 9 }, (_, i) => i);

function createWordController(props: Props) {
  const longest = longestWords(props.letters)[0]?.length ?? 0;
  const selected = signal<Pick[]>([]);
  const order = signal(slots.slice(0, JOKER));
  const best = signal(props.initialBest ?? null);
  const choosing = signal(false);
  const confirm = signal(false);
  const warning = signal('');
  const clock = createClock(props.timeLimit, props.startAt, () => finish(true));
  let timer: ReturnType<typeof setTimeout>;

  function finish(timeout: boolean) {
    if (clock.phase.value !== 'playing') return;
    clock.phase.value = 'done';
    clock.stop();
    if (timeout) sfx.end();
    else if (best.value?.word.length === longest) sfx.exact();
    props.onFinish(wordOutcome(best.value, longest, clock.elapsed(), timeout ? 'timeout' : 'submit'));
  }

  function active() {
    clock.tick();
    return clock.phase.value === 'playing';
  }

  function edit(next: Pick[]) {
    if (!active()) return;
    confirm.value = false;
    warning.value = '';
    const removed = next.length < selected.value.length;
    selected.value = next;
    const word = next.map((p) => p.letter).join('');
    if (isWord(word) && word.length > (best.value?.word.length ?? 0)) {
      best.value = { word, atMs: clock.elapsed() };
      props.onBest?.(best.value);
      sfx.combine();
      buzz(20);
    } else if (removed) sfx.undo();
    else sfx.pick();
  }

  function used(slot: number) {
    return selected.value.some((p) => p.slot === slot);
  }

  function add(slot: number, letter = props.letters[slot]) {
    if (used(slot) || !active()) return;
    choosing.value = false;
    edit([...selected.value, { slot, letter }]);
  }

  function requestFinish() {
    if (!active()) return;
    if (confirm.value) return finish(false);
    confirm.value = true;
    clearTimeout(timer);
    timer = setTimeout(() => (confirm.value = false), 3000);
  }

  function onKey(e: KeyboardEvent) {
    if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing || !active()) return;
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea') || (!choosing.value && document.querySelector('dialog[open]'))) return;
    const ch = normalizeWord(e.key);
    if (ch.length === 1 && ALPHABET.includes(ch)) {
      e.preventDefault();
      const slot = order.value.find((i) => !used(i) && props.letters[i] === ch);
      if (choosing.value) add(JOKER, ch);
      else if (slot !== undefined) add(slot);
      else if (!used(JOKER)) add(JOKER, ch);
      else {
        warning.value = 'Bu harf kalmadı ve jokeri kullandın.';
        sfx.nope();
      }
    } else if (!choosing.value) {
      if (e.key === 'Backspace') {
        e.preventDefault();
        edit(selected.value.slice(0, -1));
      } else if (e.key === 'Escape') edit([]);
      else if (e.key === 'Enter' && !target.closest('button, a')) {
        e.preventDefault();
        if (!e.repeat) requestFinish();
      }
    }
  }

  function dispose() {
    clock.stop();
    clearTimeout(timer);
    window.removeEventListener('keydown', onKey);
  }
  return { clock, selected, best, order, warning, choosing, confirm, used, add, edit, requestFinish, onKey, dispose };
}

export const WordRound = memo(
  function WordRound(props: Props) {
    const ctl = useMemo(() => createWordController(props), []);
    useEffect(() => {
      window.addEventListener('keydown', ctl.onKey);
      ctl.clock.tick();
      return ctl.dispose;
    }, [ctl]);

    const hidden = ctl.clock.phase.value === 'countdown';
    const picks = ctl.selected.value;
    const word = picks.map((p) => p.letter).join('');
    const best = ctl.best.value?.word;
    const valid = isWord(word);
    const confirm = ctl.confirm.value;
    const warning = ctl.warning.value;
    const hint = hidden
      ? 'Hazır ol…'
      : confirm
        ? best
          ? best + ' ile turu bitiriyorsun.'
          : 'Henüz geçerli kelimen yok. Puanın 0 olacak.'
        : warning ||
          (valid
            ? word === best
              ? 'En uzun kelimen kaydedildi!'
              : 'Geçerli kelime. Daha uzununu dene.'
            : word.length >= 3
              ? 'Henüz geçerli değil. Harf ekle veya değiştir.'
              : word
                ? 'En az 3 harf kullan.'
                : 'En uzun kelimeyi oluştur. Joker her harf olabilir.');

    return (
      <div class="round word-round">
        <section class="board" aria-label="Kelime tahtası">
          <div class="board__top">
            <span class="board__label">Kelimen</span>
            <Clock ctl={ctl.clock} />
          </div>
          <div class="word-slots">
            {hidden ? (
              <span class="board__count num" key={ctl.clock.countdown.value}>
                {ctl.clock.countdown.value}
              </span>
            ) : (
              slots.map((i) => {
                const pick = picks[i];
                return pick ? (
                  <button
                    type="button"
                    class={`flap num${pick.slot === JOKER ? ' is-joker' : ''}`}
                    key={pick.slot}
                    aria-label={`${pick.letter} harfini çıkar`}
                    onClick={() => ctl.edit(picks.filter((p) => p !== pick))}
                  >
                    {pick.letter}
                  </button>
                ) : (
                  <span key={`blank${i}`} class="word-blank" aria-hidden="true" />
                );
              })
            )}
          </div>
          <TimerBar ctl={ctl.clock} />
        </section>
        <div class="word-best">
          <div aria-live="polite">
            <span class="eyebrow">En uzun kelimen</span>
            <div class="status__value num">
              {best || '–'} {best && <small>{best.length} harf</small>}
            </div>
          </div>
          <button
            type="button"
            class="btn btn--sm"
            disabled={hidden}
            onClick={() => {
              ctl.order.value = shuffled(ctl.order.value);
              sfx.op();
            }}
          >
            <Icon name="shuffle" size={18} /> Karıştır
          </button>
        </div>
        <p
          role="status"
          class={`hint hint__help ${confirm ? '' : warning || (!valid && word.length === 9) ? 'is-bad' : valid ? 'is-good' : ''}`}
        >
          {hint}
        </p>
        <section class="word-rack" aria-label="Harfler">
          {[...ctl.order.value, JOKER].map((slot) => {
            const joker = slot === JOKER;
            const letter = joker ? 'Joker' : props.letters[slot];
            return (
              <button
                type="button"
                key={slot}
                class={`tile num${joker ? ' joker' : ''}`}
                disabled={hidden || ctl.used(slot)}
                aria-label={hidden ? 'Gizli' : letter}
                onClick={() => (joker ? (ctl.choosing.value = true) : ctl.add(slot))}
              >
                {hidden ? (
                  '?'
                ) : joker ? (
                  <span>
                    <Icon name="star" size={30} />
                    Joker
                  </span>
                ) : (
                  letter
                )}
              </button>
            );
          })}
        </section>
        <section class="actions">
          <button type="button" class="btn" disabled={!word} onClick={() => ctl.edit(picks.slice(0, -1))}>
            <Icon name="undo" />
            Geri al
          </button>
          <button type="button" class="btn" disabled={!word} onClick={() => ctl.edit([])}>
            <Icon name="reset" />
            Temizle
          </button>
          <button
            type="button"
            class={`btn ${confirm ? 'btn--dark' : 'btn--primary'}`}
            disabled={hidden}
            onClick={ctl.requestFinish}
          >
            <Icon name={confirm ? 'flag' : 'check'} />
            {confirm ? 'Emin misin?' : 'Bitir'}
          </button>
        </section>
        <p class="word-note muted">
          En uzun geçerli kelimen otomatik kaydedilir. Bir harfi çıkarmak için tahtada o harfe dokun.
        </p>
        <Sheet open={ctl.choosing.value} title="Joker için harf seç" onClose={() => (ctl.choosing.value = false)}>
          <div class="joker-letters">
            {[...ALPHABET].map((letter) => (
              <button type="button" class="btn num" key={letter} onClick={() => ctl.add(JOKER, letter)}>
                {letter}
              </button>
            ))}
          </div>
        </Sheet>
      </div>
    );
  },
  () => true,
);
