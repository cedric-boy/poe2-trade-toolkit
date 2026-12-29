// Offscreen ticker: wakes the service worker once a second so the poll
// schedule keeps running even when the trade tab is hidden / the worker sleeps.
const TICK_MS = 1000;

function tick() {
  try {
    chrome.runtime.sendMessage({ type: "tick" }).catch(() => {});
  } catch {}
}

setInterval(tick, TICK_MS);
tick();

// ---------------- sound cues ----------------
// Offscreen doc is created with the AUDIO_PLAYBACK reason, so this plays without
// a user gesture even when the trade tab is in the background.
let ac = null;

function audioCtx() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ac = new AC();
  }
  return ac;
}

function tone(c, { freq, at, dur, type = "sine", gain = 0.18 }) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = c.currentTime + at;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

function playSound(name) {
  try {
    const c = audioCtx();
    if (c.state === "suspended") c.resume();
    if (name === "teleport") {
      // rising three-note chime
      tone(c, { freq: 880, at: 0, dur: 0.12, gain: 0.22 });
      tone(c, { freq: 1320, at: 0.14, dur: 0.16, gain: 0.22 });
      tone(c, { freq: 1760, at: 0.32, dur: 0.25, gain: 0.2 });
    } else if (name === "blip") {
      tone(c, { freq: 660, at: 0, dur: 0.07, gain: 0.12 });
    } else if (name === "error") {
      tone(c, { freq: 220, at: 0, dur: 0.3, type: "sawtooth", gain: 0.12 });
    }
  } catch (e) {}
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "play-sound") playSound(msg.sound);
});
