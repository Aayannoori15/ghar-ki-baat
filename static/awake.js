// The front pages are always on. The app behind them naps when nobody is using it, so wake it early and wait for it here.
const BACKEND = document.body.dataset.backend || "";

async function awake(seconds = 120) {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    // Only the real app gives an answer this page may read. The host's own loading page doesn't count.
    try { if ((await fetch(`${BACKEND}/awake`, { cache:"no-store" })).ok) return true; } catch {}
    await new Promise(done => setTimeout(done, 1500));
  }
  return false;
}
