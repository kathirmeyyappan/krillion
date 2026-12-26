let lock: WakeLockSentinel | undefined;

/** Keeps the screen on while the game is in view. Some phones only allow it after a tap. */
async function hold() {
  if (document.hidden || (lock && !lock.released)) return;
  lock = await navigator.wakeLock?.request('screen').catch(() => undefined);
}

document.addEventListener('visibilitychange', hold);
addEventListener('pointerdown', hold);
hold();
