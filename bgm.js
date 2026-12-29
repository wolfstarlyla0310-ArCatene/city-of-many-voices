/* Original instrumental soundtrack, shared across every game screen. */
(() => {
  'use strict';
  const key = 'city-settings';
  const music = new Audio(new URL('./assets/newsroom-bgm.mp3', document.baseURI).href);
  music.loop = true;
  music.preload = 'none';
  let unlocked = false, pending = false, resume = false;
  const readVolume = () => {
    try {
      const n = JSON.parse(localStorage.getItem(key) || '{}').volume;
      return (typeof n === 'number' && Number.isFinite(n)) ? Math.max(0, Math.min(100, n)) : 70;
    } catch { return 70; }
  };
  const setVolume = value => {
    music.volume = Math.max(0, Math.min(1, value / 100));
  };
  setVolume(readVolume());
  const start = () => {
    if (document.hidden || music.volume === 0 || pending || !music.paused) return;
    pending = true;
    try {
      Promise.resolve(music.play()).then(() => {
        unlocked = true;
      }).catch(() => {
        // Autoplay restrictions: the next intentional interaction retries.
      }).finally(() => { pending = false; });
    } catch { pending = false; }
  };
  // Browser autoplay policy: start on real interaction, not page load.
  const gesture = () => { unlocked = true; start(); };
  document.addEventListener('pointerdown', gesture, { passive: true, capture: true });
  document.addEventListener('click', gesture, { capture: true });
  document.addEventListener('keydown', gesture, { capture: true });
  document.addEventListener('input', event => {
    if (event.target?.id !== 'volume') return;
    const value = Number(event.target.value);
    if (!Number.isFinite(value)) return;
    setVolume(value);
    if (music.volume === 0) music.pause();
    else if (unlocked || event.isTrusted) { unlocked = true; start(); }
  });
  window.addEventListener('storage', event => {
    if (event.key !== key) return;
    setVolume(readVolume());
    if (music.volume === 0) music.pause();
    else if (unlocked) start();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resume = unlocked && (!music.paused || pending);
      music.pause();
    } else if (resume) {
      resume = false;
      start();
    }
  });
  window.addEventListener('pagehide', () => music.pause());
})();
