// Runs in the trade page after a match: scrolls to the newest listing and highlights it. It never clicks anything.
//
// The page puts each batch of matches in a new .resultset above the older ones, and loads the listings of a batch
// only once it has been scrolled into view.
(() => {
  const MARK = 'data-new-match';
  const PAUSE = 2000;      // Leave the page still for this long after the user last did something in it.
  const GIVE_UP = 30000;

  if (!window.poeLiveMonitor) {
    const state = window.poeLiveMonitor = { seen: new WeakSet(), run: 0, lastAction: -PAUSE, follow: false };

    const style = document.createElement('style');
    style.textContent = `
      @keyframes new-match { 50% { box-shadow: 0 0 26px 8px #ffc83d; } }
      [${MARK}] { outline: 3px solid #ffc83d !important; outline-offset: 2px; animation: new-match .8s ease-in-out 6; }
      [${MARK}] .direct-btn { outline: 2px solid #ffc83d !important; outline-offset: 2px; }`;
    document.head.append(style);

    let x, y;
    const acted = () => { state.lastAction = performance.now(); state.follow = false; };
    addEventListener('mousemove', e => {
      // The browser also sends this when the page moves under a resting mouse.
      if (x !== undefined && (e.screenX !== x || e.screenY !== y)) state.lastAction = performance.now();
      x = e.screenX; y = e.screenY;
    }, true);
    for (const type of ['wheel', 'keydown', 'pointerdown']) addEventListener(type, acted, { capture: true, passive: true });

    // Expanding or shrinking the window reflows the page; keep the match in view until the user moves on.
    addEventListener('resize', () => { if (state.follow) requestAnimationFrame(state.show); });

    state.show = () => {
      const row = document.querySelector(`[${MARK}]`);
      if (!row) return;
      const button = row.querySelector('.direct-btn');
      const target = button && row.offsetHeight > innerHeight * 0.9 ? button : row;
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
    };
  }

  const state = window.poeLiveMonitor;
  const run = ++state.run;
  const start = performance.now();
  const sleep = ms => new Promise(done => setTimeout(done, ms));
  const until = async check => {
    for (;;) {
      if (run !== state.run || performance.now() - start > GIVE_UP) return null;
      const result = check();
      if (result) return result;
      await sleep(100);
    }
  };
  const idle = () => performance.now() - state.lastAction >= PAUSE;
  const loadedRows = set => [...set.querySelectorAll('.row[data-id]:not(.error)')];

  (async () => {
    // This can run before the page has handled the match itself, so wait for a batch not dealt with before.
    const newest = await until(() => {
      const first = document.querySelector('.results .resultset');
      return first && !state.seen.has(first) && idle() ? first : null;
    });
    if (!newest) return;
    newest.scrollIntoView({ block: 'center', behavior: 'instant' });

    if (!await until(() => newest.querySelector('.row[data-id]') && idle())) return;
    document.querySelectorAll(`[${MARK}]`).forEach(row => row.removeAttribute(MARK));
    for (const set of document.querySelectorAll('.results .resultset')) {
      if (state.seen.has(set)) continue;
      state.seen.add(set);
      loadedRows(set).forEach(row => row.setAttribute(MARK, ''));
    }
    state.follow = true;
    state.show();
    // Once more when images have settled the height.
    await sleep(400);
    if (run === state.run && state.follow && idle()) state.show();
  })();
})();
