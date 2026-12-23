import { useMemo, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Icon } from '../components/Icon';
import { ScoreCard, SolutionCompare, useSolution } from '../components/result/Result';
import { RoundPlayer } from '../components/round/RoundPlayer';
import { WordRound } from '../components/round/WordRound';
import { TopBar, useTitle } from '../components/ui';
import { DAILY_TIME_LIMIT, dailyKey, dailyNumber } from '../game/daily';
import { formatDayKey, formatElapsed, formatTimeLimit } from '../game/format';
import { decodePuzzle, encodePuzzle, generatePuzzle } from '../game/rules';
import { MAX_SCORE } from '../game/scoring';
import type { Puzzle, RoundOutcome } from '../game/types';
import { dailyLetters, decodeLetters, generateLetters, longestWords, wordScore } from '../game/words';
import { shareOrCopy } from '../lib/share';
import { firebaseEnabled } from '../services/config';
import { settings, TIME_OPTIONS, OP_LIMIT_OPTIONS } from '../state/settings';
import { readDailyWord, recordGame, saveDailyWord } from '../state/stats';
import { SaveStatus } from './SaveStatus';
import { useSoloResult } from './useRoundScore';
import './daily.css';
import './word-game.css';

export default function WordGame() {
  const { path, query, route } = useLocation();
  const [game, setGame] = useState(0);
  return (
    <Session
      key={JSON.stringify([path, query, game])}
      path={path}
      query={query}
      restart={() => {
        if (Object.keys(query).length) route(path, true);
        else setGame((n) => n + 1);
      }}
    />
  );
}

function Session({ path, query, restart }: { path: string; query: Record<string, string>; restart: () => void }) {
  const mixed = path === '/yarisma';
  const daily = path === '/gunun-kelimesi';
  const [game] = useState(() => {
    const day = dailyKey();
    const shared = daily ? null : decodeLetters(query.harfler);
    const saved = daily ? readDailyWord(day) : null;
    const rival = Number(query.puan);
    const prefs = settings.peek();
    return {
      day,
      saved,
      letters: daily ? dailyLetters(day) : (shared ?? generateLetters()),
      custom: !!shared,
      rival: shared && Number.isInteger(rival) && rival >= 0 && rival <= MAX_SCORE * (mixed ? 2 : 1) ? rival : null,
      time: daily
        ? DAILY_TIME_LIMIT
        : shared && TIME_OPTIONS.some((t) => t === Number(query.t))
          ? Number(query.t)
          : prefs.timeLimit,
      limit: shared && OP_LIMIT_OPTIONS.some((i) => i === Number(query.i)) ? Number(query.i) : prefs.operationLimit,
      puzzle: mixed ? (shared && decodePuzzle(query.soru)) || generatePuzzle() : null,
    };
  });
  const { letters, day, puzzle, time, limit, rival, custom } = game;
  const [progress, setProgress] = useState(game.saved);
  const [result, setResult] = useState<RoundOutcome | null>(game.saved?.result ?? null);
  const [numberTurn, setNumberTurn] = useState(false);
  const title = daily ? 'Günün kelimesi' : mixed ? (numberTurn ? '2/2 · Bir İşlem' : '1/2 · Bir Kelime') : 'Bir Kelime';
  useTitle(title);
  const start = () => {
    const play = { day, startedAt: Date.now() + 3000 };
    saveDailyWord(play);
    setProgress(play);
  };
  const finish = (outcome: RoundOutcome) => {
    const score = wordScore(outcome).total;
    if (progress) saveDailyWord({ ...progress, result: outcome, score });
    else recordGame(score, outcome.diff);
    setResult(outcome);
  };
  const share = (total: number) => {
    const q = new URLSearchParams({ harfler: letters, t: String(time), puan: String(total) });
    if (puzzle) {
      q.set('soru', encodePuzzle(puzzle));
      q.set('i', String(limit));
    }
    const name = daily ? `Günün kelimesi #${dailyNumber(day)}` : mixed ? 'Bir Kelime Bir İşlem' : 'Bir Kelime';
    shareOrCopy({
      title: name,
      text: `${name} oyununda ${total} puan aldım. Sen geçebilir misin?`,
      url: location.origin + path + (daily ? '' : '?' + q),
    });
  };

  return (
    <main class="page">
      <TopBar title={title} />
      {daily && !progress ? (
        <section class="daily-intro">
          <div class="daily-date">
            <span class="daily-date__day num">{Number(day.slice(8))}</span>
            <span class="daily-date__rest">{formatDayKey(day).split(' ').slice(1).join(' ')}</span>
          </div>
          <h2>Bugün herkes aynı harflerle oynuyor.</h2>
          <ul class="daily-rules">
            <li>
              <Icon name="star" />
              <span>8 harf ve 1 jokerle en uzun kelimeyi bul.</span>
            </li>
            <li>
              <Icon name="clock" />
              <span>2 dakikan ve tek hakkın var. Sayfayı yenilesen de süren devam eder.</span>
            </li>
            <li>
              <Icon name="check" />
              <span>En az 3 harf kullan. En uzun geçerli kelimen otomatik kaydedilir.</span>
            </li>
          </ul>
          <button class="btn btn--primary btn--lg" onClick={start}>
            Başla <Icon name="arrow" />
          </button>
        </section>
      ) : !result ? (
        <>
          <WordRound
            letters={letters}
            timeLimit={time}
            startAt={progress ? performance.now() + (progress.startedAt - Date.now()) : undefined}
            initialBest={progress?.best}
            onBest={progress ? (best) => saveDailyWord({ ...progress, best }) : undefined}
            onFinish={finish}
          />
          {rival !== null && (
            <p class="challenge-note">
              Rakibinin puanı <b>{rival}</b>
            </p>
          )}
        </>
      ) : numberTurn && puzzle ? (
        <SecondRound
          puzzle={puzzle}
          wordResult={result}
          time={time}
          limit={limit}
          rival={rival}
          custom={custom}
          restart={restart}
          share={share}
        />
      ) : (
        <WordResult
          letters={letters}
          result={result}
          time={time}
          day={daily ? day : null}
          canSave={!custom && !game.saved?.result}
          rival={rival}
          next={mixed ? () => setNumberTurn(true) : null}
          restart={restart}
          share={share}
        />
      )}
    </main>
  );
}

interface Actions {
  rival: number | null;
  share: (score: number) => void;
  restart: () => void;
}

function WordResult({
  letters,
  result,
  time,
  day,
  canSave,
  next,
  rival,
  restart,
  share,
}: Actions & {
  letters: string;
  result: RoundOutcome;
  time: number;
  day: string | null;
  canSave: boolean;
  next: (() => void) | null;
}) {
  const solutions = useMemo(() => longestWords(letters), [letters]);
  const score = wordScore(result);
  const best = solutions[0].length;
  const payload = useMemo(
    () => ({
      mode: day ? ('daily' as const) : ('solo' as const),
      puzzleId: day ? 'kelime_' + day : undefined,
      letters,
      numbers: [],
      target: best,
      value: result.value,
      diff: result.diff,
      reachedAtMs: result.reachedAtMs,
      timeLimit: time,
      operationLimit: 0,
      steps: [],
      score: score.total,
    }),
    [result],
  );
  return (
    <div class="result-stack">
      <section class={`scorecard ${result.diff === 0 ? 'tone-good' : ''}`}>
        <div class="scorecard__main">
          <p class="scorecard__verdict">
            {result.diff === 0
              ? 'En uzun kelimeyi buldun!'
              : result.word
                ? `${result.word} · ${result.value} harf`
                : result.reason === 'timeout'
                  ? 'Süre doldu'
                  : 'Geçerli kelime yok'}
          </p>
          <p class="scorecard__score num">
            {score.total}
            <span>puan</span>
          </p>
          <p class="scorecard__parts">
            <span>
              Kelime <b class="num">{score.closeness}</b>
            </span>
            <span>
              Hız <b class="num">+{score.bonus}</b>
            </span>
          </p>
        </div>
        <dl class="scorecard__facts word-facts">
          <div>
            <dt>Kelimen</dt>
            <dd class="num">{result.word || '–'}</dd>
          </div>
          <div>
            <dt>Harf</dt>
            <dd class="num">{result.value ?? '–'}</dd>
          </div>
          <div>
            <dt>Süre</dt>
            <dd class="num">{formatElapsed(result.reachedAtMs)}</dd>
          </div>
        </dl>
      </section>
      <div class="word-solution">
        <h2>
          {best} harfli en uzun {solutions.length > 1 ? 'kelimeler' : 'kelime'}
        </h2>
        <p class="num">{solutions.join(' · ')}</p>
        <p class="muted">{[...letters].join(' · ')} + joker</p>
      </div>
      {next ? (
        <>
          <button type="button" class="btn btn--primary btn--lg" onClick={next}>
            İşlem turuna geç <Icon name="arrow" />
          </button>
          <p class="result-meta muted">İkinci tur {formatTimeLimit(time)} sürer. İki turun puanı toplanır.</p>
        </>
      ) : day ? (
        <>
          <div class="result-actions">
            <button class="btn btn--primary" onClick={() => share(score.total)}>
              <Icon name="share" /> Paylaş
            </button>
            <a class="btn" href="/gunun-sorusu">
              Günün işlemi
            </a>
          </div>
          {firebaseEnabled && (
            <a class="btn" href="/leaderboard?tab=kelime">
              Günün sıralaması
            </a>
          )}
        </>
      ) : (
        <EndActions total={score.total} rival={rival} restart={restart} share={share} />
      )}
      {canSave && <SaveStatus payload={payload} />}
      {rival !== null && !next && <p class="save-note">Paylaşılan sorular sıralamaya kaydedilmez.</p>}
    </div>
  );
}

function SecondRound({
  puzzle,
  wordResult,
  time,
  limit,
  custom,
  ...actions
}: Actions & {
  puzzle: Puzzle;
  wordResult: RoundOutcome;
  time: number;
  limit: number;
  custom: boolean;
}) {
  const [outcome, setOutcome] = useState<RoundOutcome | null>(null);
  const solution = useSolution(puzzle);
  const { score, payload } = useSoloResult({ puzzle, timeLimit: time, opLimit: limit, custom }, outcome, solution);
  const first = wordScore(wordResult).total;
  if (!outcome)
    return (
      <RoundPlayer
        puzzle={puzzle}
        timeLimit={time}
        opLimit={limit}
        onFinish={setOutcome}
        footer={
          <p class="challenge-note">
            Kelime turu · <b>{wordResult.word || '–'}</b> · {first} puan
          </p>
        }
      />
    );
  return (
    <div class="result-stack">
      {score && (
        <section class="challenge-verdict">
          <h2 class="challenge-verdict__title">
            Toplam {first + score.total} / {MAX_SCORE * 2} puan
          </h2>
          <p>
            Kelime {wordResult.word && `(${wordResult.word})`} <b>{first}</b> + İşlem <b>{score.total}</b>
          </p>
        </section>
      )}
      <ScoreCard outcome={outcome} score={score} target={puzzle.target} />
      <SolutionCompare
        mine={outcome.steps}
        myValue={outcome.value}
        solution={solution}
        target={puzzle.target}
        opLimit={limit}
      />
      {score && <EndActions total={first + score.total} mixed {...actions} />}
      {custom ? <p class="save-note">Paylaşılan sorular sıralamaya kaydedilmez.</p> : <SaveStatus payload={payload} />}
    </div>
  );
}

function EndActions({ total, mixed, share, restart, rival }: Actions & { total: number; mixed?: boolean }) {
  return (
    <>
      {rival !== null && (
        <p class="challenge-note">
          <b>{total === rival ? 'Berabere!' : total > rival ? 'Kazandın!' : 'Rakibin önde.'}</b> Sen {total} · Rakibin{' '}
          {rival}
        </p>
      )}
      <div class="result-actions">
        <button type="button" class="btn btn--primary" onClick={restart}>
          {mixed ? 'Yeni yarışma' : 'Yeni harfler'} <Icon name="arrow" />
        </button>
        <button type="button" class="btn" onClick={() => share(total)}>
          <Icon name="share" /> Meydan oku
        </button>
      </div>
    </>
  );
}
