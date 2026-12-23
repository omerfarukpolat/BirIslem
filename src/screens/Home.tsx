import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Icon, LogoMark } from '../components/Icon';
import { AccountSheet, Avatar, HowToSheet, SettingsSheet } from '../components/sheets';
import { SignInButton } from '../components/SignInButton';
import { useTitle } from '../components/ui';
import { dailyKey, dailyNumber } from '../game/daily';
import { formatTimeLimit } from '../game/format';
import { session } from '../state/auth';
import { player } from '../state/player';
import { firebaseEnabled } from '../services/config';
import { settings } from '../state/settings';
import { currentStreak, readDailyWord, stats } from '../state/stats';
import './home.css';

export default function Home() {
  useTitle('');
  const { route } = useLocation();
  const [sheet, setSheet] = useState<null | 'settings' | 'howto' | 'account'>(null);
  const close = () => setSheet(null);

  const today = dailyKey();
  const dailyWord = readDailyWord(today);
  const todayRecord = stats.value.daily[today];
  const streak = currentStreak(today);
  const s = settings.value;
  const st = stats.value;
  const p = player.value;

  return (
    <main class="page home">
      <header class="home__bar">
        <a class="brand" href="/" aria-label="Bir Kelime Bir İşlem ana sayfa">
          <LogoMark size={34} />
          <span>Bir Kelime Bir İşlem</span>
        </a>
        <div class="home__bar-right">
          <button type="button" class="icon-btn" aria-label="Ayarlar" onClick={() => setSheet('settings')}>
            <Icon name="sliders" />
          </button>
          {firebaseEnabled &&
            (p ? (
              <button type="button" class="avatar-btn" aria-label="Hesap" onClick={() => setSheet('account')}>
                {p.google ? (
                  <Avatar name={p.name} photo={session.value?.photoURL ?? null} size={36} />
                ) : (
                  <Avatar anonymous size={36} />
                )}
              </button>
            ) : (
              <SignInButton class="btn btn--sm signin" ariaLabel="Google ile giriş yap" label={<span>Giriş</span>} />
            ))}
        </div>
      </header>

      <section class="hero">
        <h1>
          Sekiz harf, <br />
          altı sayı,
          <br />
          <em>tek hedef.</em>
        </h1>
        <p class="muted">
          En uzun kelimeyi bul. Eksik bir harfi jokerle tamamlayabilirsin. İkinci turda dört işlemle hedef sayıya ulaş.
        </p>
      </section>

      <nav class="modes" aria-label="Oyun modları">
        <section class="mode mode--solo">
          <span class="mode__badge num" aria-hidden="true">
            1
          </span>
          <div class="mode__text">
            <h2 class="mode__title">Tek başına</h2>
            <p class="mode__desc">
              Kelime ve işlem · Tur başına {formatTimeLimit(s.timeLimit)}
              {s.operationLimit ? ` · ${s.operationLimit} işlem hakkı` : ''}
            </p>
          </div>
          <a class="btn btn--primary mode__start" href="/yarisma">
            Yarışmaya başla <Icon name="arrow" />
          </a>
          <div class="mode__split">
            <a class="btn" href="/kelime">
              Bir Kelime
            </a>
            <a class="btn" href="/game" aria-label="Bir İşlem · Tek başına">
              Bir İşlem
            </a>
          </div>
        </section>

        <section class="mode mode--daily">
          <span class="mode__badge num">{Number(today.slice(8))}</span>
          <div class="mode__text">
            <h2 class="mode__title">Günün sorusu</h2>
            <p class="mode__desc">
              #{dailyNumber(today)} · Her bölüm için tek hak
              {streak > 1 && <span class="mode__streak"> · İşlem serin {streak} gün</span>}
            </p>
          </div>
          <div class="mode__split">
            <a class="btn btn--sm" href="/gunun-kelimesi" aria-label="Günün kelimesi">
              {dailyWord?.result && <Icon name="check" size={16} />} Kelime
              {dailyWord?.score != null ? ` · ${dailyWord.score} puan` : ''}
            </a>
            <a class="btn btn--sm" href="/gunun-sorusu" aria-label="Günün sorusu · İşlem">
              {todayRecord && <Icon name="check" size={16} />} İşlem{todayRecord ? ` · ${todayRecord.score} puan` : ''}
            </a>
          </div>
        </section>

        <div class="mode mode--versus">
          <span class="mode__badge num">2+</span>
          <span class="mode__text">
            <span class="mode__title">Karşılıklı</span>
            <span class="mode__desc">Aynı sorularda arkadaşlarınla yarış.</span>
          </span>
          <div class="mode__split">
            <button type="button" class="btn btn--sm" onClick={() => route('/karsilikli')}>
              <Icon name="phone" size={18} />
              Aynı cihazda
            </button>
            <button
              type="button"
              class="btn btn--sm"
              onClick={() => route('/oda')}
              disabled={!firebaseEnabled}
              title={firebaseEnabled ? undefined : 'Çevrimiçi oyun şu an kullanılamıyor'}
            >
              <Icon name="globe" size={18} />
              Çevrimiçi oda
            </button>
          </div>
        </div>
      </nav>

      <div class="home__links">
        <button type="button" class="chip" onClick={() => route('/leaderboard')}>
          <Icon name="trophy" size={18} />
          Sıralama
        </button>
        <button type="button" class="chip" onClick={() => setSheet('howto')}>
          <Icon name="help" size={18} />
          Nasıl oynanır?
        </button>
      </div>

      {st.played > 0 && (
        <dl class="mystats" aria-label="Bu cihazdaki istatistiklerin">
          <div>
            <dt>Oyun</dt>
            <dd class="num">{st.played}</dd>
          </div>
          <div>
            <dt>Tam isabet</dt>
            <dd class="num">{st.exact}</dd>
          </div>
          <div>
            <dt>En iyi</dt>
            <dd class="num">{st.best}</dd>
          </div>
          <div>
            <dt>Ortalama</dt>
            <dd class="num">{Math.round(st.total / st.played)}</dd>
          </div>
        </dl>
      )}

      <footer class="home__foot">
        <a href="/gizlilik">Gizlilik</a>
      </footer>

      <SettingsSheet open={sheet === 'settings'} onClose={close} />
      <HowToSheet open={sheet === 'howto'} onClose={close} />
      <AccountSheet open={sheet === 'account'} onClose={close} />
    </main>
  );
}
