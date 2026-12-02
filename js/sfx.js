/**
 * sfx.js — game sounds made with WebAudio, and the English recordings.
 * Sfx.say(en) plays audio/en/<slug>.mp3 and falls back to the browser voice.
 * Nothing here may throw: a phone with no sound still plays the game.
 */
(function () {
  'use strict';
  let ctx = null;
  let current = null;
  const Sfx = { on: true };

  function ac() {
    if (!Sfx.on) return null;
    try {
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function tone(freq, start, dur, type, vol, slideTo) {
    const c = ac();
    if (!c) return;
    try {
      const o = c.createOscillator(), g = c.createGain();
      const t = c.currentTime + start;
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* no sound */ }
  }
  Sfx.unlock = () => { ac(); };
  Sfx.tap = () => tone(520, 0, 0.05, 'triangle', 0.06);
  Sfx.hit = () => { tone(180, 0, 0.12, 'square', 0.1, 70); tone(660, 0.04, 0.12, 'triangle', 0.12); tone(880, 0.12, 0.16, 'triangle', 0.12); };
  Sfx.crit = () => { tone(150, 0, 0.16, 'sawtooth', 0.12, 50); tone(784, 0.05, 0.1, 'triangle', 0.13); tone(988, 0.13, 0.1, 'triangle', 0.13); tone(1319, 0.21, 0.22, 'triangle', 0.13); };
  Sfx.wrong = () => { tone(220, 0, 0.18, 'sawtooth', 0.1, 110); tone(140, 0.16, 0.26, 'sawtooth', 0.1, 80); };
  Sfx.pair = () => tone(740, 0, 0.1, 'triangle', 0.1, 990);
  Sfx.coin = () => { tone(988, 0, 0.07, 'square', 0.06); tone(1319, 0.07, 0.18, 'square', 0.06); };
  Sfx.win = () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((fq, i) => tone(fq, i * 0.11, 0.2, 'triangle', 0.13)); };
  Sfx.lose = () => { [392, 330, 262, 196].forEach((fq, i) => tone(fq, i * 0.18, 0.3, 'triangle', 0.11)); };
  Sfx.tick = () => tone(1200, 0, 0.03, 'square', 0.03);
  Sfx.power = () => { tone(440, 0, 0.1, 'sine', 0.1, 880); tone(880, 0.1, 0.2, 'sine', 0.1, 1760); };

  function speak(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = 0.9;
      window.speechSynthesis.speak(u);
    } catch (e) { /* no voice */ }
  }
  Sfx.stopSay = () => {
    try { if (current) { current.onended = null; current.onerror = null; current.pause(); } } catch (e) { /* ignore */ }
    current = null;
  };
  /** Plays a recording; calls done() once when it ends (or after maxMs). If the file fails, the browser voice reads `text`. Recordings play even when game sounds are off. */
  Sfx.playFile = (url, text, done, maxMs) => {
    let called = false;
    const fin = () => { if (!called) { called = true; if (done) done(); } };
    Sfx.stopSay();
    try {
      const a = new Audio(url);
      current = a;
      a.onended = fin;
      a.onerror = () => { speak(text); setTimeout(fin, 900); };
      const p = a.play();
      if (p && p.catch) p.catch(() => { setTimeout(fin, 300); });
    } catch (e) { speak(text); setTimeout(fin, 600); }
    if (maxMs) setTimeout(fin, maxMs);
  };
  Sfx.say = (en, done, maxMs) => Sfx.playFile('audio/en/' + window.WM.slug(en) + '.mp3', en, done, maxMs);

  /**
   * Mic: the phone's speech recogniser. listen(onHeard, onFail) gives the
   * guesses for one utterance. `broken` turns true when the device refuses,
   * and the game then falls back to "say it, then check yourself".
   */
  const Mic = { broken: false, rec: null };
  Mic.usable = () => !Mic.broken && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  Mic.stop = () => { try { if (Mic.rec) Mic.rec.abort(); } catch (e) { /* ignore */ } Mic.rec = null; };
  Mic.listen = (onHeard, onFail) => {
    let over = false;
    const end = (fn, arg) => { if (over) return; over = true; clearTimeout(timer); Mic.rec = null; fn(arg); };
    let timer = 0;
    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SR();
      Mic.stop();
      Mic.rec = rec;
      rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 5;
      rec.onresult = e => {
        const out = [];
        try { const r = e.results[0]; for (let i = 0; i < r.length; i++) out.push(String(r[i].transcript || '')); } catch (x) { /* empty */ }
        end(onHeard, out);
      };
      rec.onerror = e => {
        const why = (e && e.error) || 'error';
        if (why !== 'no-speech' && why !== 'aborted') Mic.broken = true;
        end(onFail, why);
      };
      rec.onend = () => end(onFail, 'no-speech');
      rec.start();
      timer = setTimeout(() => { try { rec.stop(); } catch (x) { /* ignore */ } }, 9000);
    } catch (e) { Mic.broken = true; end(onFail, 'error'); }
  };
  window.Mic = Mic;
  Sfx.buzz = ms => { try { if (Sfx.on && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } };

  Sfx.tone = tone;
  window.Sfx = Sfx;
})();
