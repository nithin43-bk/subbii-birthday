/* ==========================================================================
   script.js — Story Controller & Scene Engines (Scenes 1–4 active)
   All personal text comes from window.CONFIG (config.js).
   ========================================================================== */

(() => {
  "use strict";

  const CFG = window.CONFIG;
  if (!CFG) return;

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isSmallScreen = () => window.innerWidth < 640;

  /* ---------- Utilities ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

  function scaleCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function drawMiniHeart(ctx, x, y, size, color, rot = 0, alpha = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = color;
    const s = size;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s * 0.55, -s * 0.25, -s * 1.15, s * 0.18, 0, s * 1.05);
    ctx.bezierCurveTo(s * 1.15, s * 0.18, s * 0.55, -s * 0.25, 0, s * 0.35);
    ctx.fill();
    ctx.restore();
  }

  /* ---------- Background Music Controller (MP3 + Lush Built-in Soundtrack Fallback) ---------- */
  const AudioCtrl = (() => {
    const audio = $("#bg-music");
    const btn = $("#mute-btn");
    let useSynth = false;
    let started = false;
    let muted = false;
    let pausedForMedia = false;

    // Built-in original warm cinematic soundtrack (F major, ~68 BPM, Felt Piano + Pad + Celesta)
    let actx = null;
    let masterGain = null;
    let delayNode = null;
    let barTimer = null;
    let barIdx = 0;

    // 8-bar emotional friendship/birthday progression
    const CHORDS = [
      { pad: [174.61, 220.00, 261.63, 329.63], arp: [261.63, 329.63, 349.23, 440.00], mel: [[0, 523.25, 1.5], [2, 440.00, 1.0], [3, 523.25, 1.0]] }, // Fmaj7
      { pad: [146.83, 220.00, 261.63, 329.63], arp: [220.00, 261.63, 329.63, 349.23], mel: [[0, 587.33, 1.5], [1.5, 523.25, 0.75], [2.5, 440.00, 1.5]] }, // Dm9
      { pad: [116.54, 174.61, 220.00, 293.66], arp: [233.08, 293.66, 349.23, 440.00], mel: [[0, 466.16, 1.25], [1.5, 523.25, 1.25], [3, 440.00, 1.0]] }, // Bbmaj7
      { pad: [130.81, 196.00, 261.63, 293.66], arp: [261.63, 293.66, 329.63, 392.00], mel: [[0, 392.00, 2.0], [2.5, 440.00, 1.2]] }, // C6sus4
      { pad: [174.61, 220.00, 261.63, 329.63], arp: [261.63, 349.23, 440.00, 523.25], mel: [[0, 698.46, 1.5], [2, 659.25, 1.0], [3, 523.25, 1.0]] }, // Fmaj7 (lift)
      { pad: [110.00, 164.81, 220.00, 261.63], arp: [220.00, 261.63, 329.63, 392.00], mel: [[0, 587.33, 1.25], [1.5, 523.25, 1.25], [3, 440.00, 1.0]] }, // Am7
      { pad: [146.83, 174.61, 220.00, 293.66], arp: [220.00, 293.66, 349.23, 440.00], mel: [[0, 523.25, 1.5], [2, 466.16, 1.0], [3, 440.00, 1.0]] }, // Dm7
      { pad: [130.81, 196.00, 233.08, 293.66], arp: [196.00, 261.63, 329.63, 392.00], mel: [[0, 392.00, 1.6], [2, 349.23, 0.9], [3, 329.63, 1.0]] }, // C9
    ];

    function initSynth() {
      if (actx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      actx = new AC();
      masterGain = actx.createGain();
      masterGain.gain.setValueAtTime(muted || pausedForMedia ? 0.0001 : 0.28, actx.currentTime);

      // Gentle dreamy hall delay
      delayNode = actx.createDelay(1.0);
      delayNode.delayTime.value = 0.36;
      const fb = actx.createGain();
      fb.gain.value = 0.3;
      const wetFilter = actx.createBiquadFilter();
      wetFilter.type = "lowpass";
      wetFilter.frequency.value = 1800;
      const wetGain = actx.createGain();
      wetGain.gain.value = 0.34;

      delayNode.connect(wetFilter);
      wetFilter.connect(fb);
      fb.connect(delayNode);
      wetFilter.connect(wetGain);
      wetGain.connect(masterGain);
      masterGain.connect(actx.destination);
      return true;
    }

    function playPad(freqs, startAt, dur) {
      freqs.forEach((f, idx) => {
        const osc = actx.createOscillator();
        const filt = actx.createBiquadFilter();
        const g = actx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, startAt);
        osc.detune.setValueAtTime((idx - 1.5) * 4, startAt);
        filt.type = "lowpass";
        filt.frequency.setValueAtTime(620, startAt);
        filt.frequency.linearRampToValueAtTime(1050, startAt + dur * 0.5);
        filt.frequency.linearRampToValueAtTime(520, startAt + dur);
        g.gain.setValueAtTime(0.0001, startAt);
        g.gain.linearRampToValueAtTime(0.065, startAt + dur * 0.28);
        g.gain.linearRampToValueAtTime(0.0001, startAt + dur + 0.35);
        osc.connect(filt);
        filt.connect(g);
        g.connect(masterGain);
        osc.start(startAt);
        osc.stop(startAt + dur + 0.45);
      });
    }

    function playPianoNote(freq, startAt, dur, vol = 0.085) {
      const osc = actx.createOscillator();
      const osc2 = actx.createOscillator();
      const filt = actx.createBiquadFilter();
      const g = actx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, startAt);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, startAt);
      const g2 = actx.createGain();
      g2.gain.value = 0.14;
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(2100, startAt);
      filt.frequency.exponentialRampToValueAtTime(580, startAt + dur);
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.exponentialRampToValueAtTime(vol, startAt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      osc.connect(filt);
      osc2.connect(g2);
      g2.connect(filt);
      filt.connect(g);
      g.connect(masterGain);
      g.connect(delayNode);
      osc.start(startAt);
      osc2.start(startAt);
      osc.stop(startAt + dur + 0.08);
      osc2.stop(startAt + dur + 0.08);
    }

    function scheduleBar() {
      if (!actx || !started) return;
      const beat = 0.88; // ~68 BPM romantic ballad feel
      const barDur = beat * 4;
      const now = actx.currentTime + 0.06;
      const chord = CHORDS[barIdx % CHORDS.length];
      barIdx++;

      if (!muted && !pausedForMedia) {
        playPad(chord.pad, now, barDur);
        chord.arp.forEach((f, i) => {
          playPianoNote(f, now + i * beat * 0.92, beat * 2.1, 0.07);
        });
        chord.mel.forEach(([bOff, f, len]) => {
          playPianoNote(f, now + bOff * beat, len * beat * 1.4, 0.095);
        });
      }

      barTimer = setTimeout(scheduleBar, barDur * 1000 - 40);
    }

    function setSynthLevel(target, fade = 0.45) {
      if (!actx || !masterGain) return;
      try {
        if (actx.state === "suspended" && target > 0.01) actx.resume?.();
        masterGain.gain.cancelScheduledValues(actx.currentTime);
        masterGain.gain.setTargetAtTime(Math.max(0.0001, target), actx.currentTime, fade * 0.35);
      } catch (_) {}
    }

    // Prefer assets/music.mp3 if present; otherwise automatically play our warm original soundtrack!
    if (CFG.AUDIO && CFG.AUDIO.music) {
      audio.src = CFG.AUDIO.music;
      audio.volume = 0.45;
      audio.addEventListener("error", () => {
        useSynth = true;
        btn.classList.remove("is-hidden");
        if (started && !muted && !pausedForMedia) {
          if (initSynth() && !barTimer) scheduleBar();
        }
      });
    } else {
      useSynth = true;
    }

    btn.setAttribute("aria-label", CFG.UI.muteAria);
    btn.classList.remove("is-hidden");

    function startOnFirstTap() {
      if (started) return;
      started = true;
      if (useSynth) {
        if (initSynth()) {
          setSynthLevel(muted || pausedForMedia ? 0.0001 : 0.28, 0.5);
          if (!barTimer) scheduleBar();
        }
        return;
      }
      audio.muted = muted;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          useSynth = true;
          btn.classList.remove("is-hidden");
          if (initSynth()) {
            setSynthLevel(muted || pausedForMedia ? 0.0001 : 0.28, 0.5);
            if (!barTimer) scheduleBar();
          }
        });
      }
    }

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      muted = !muted;
      btn.classList.toggle("is-muted", muted);
      btn.setAttribute("aria-pressed", String(muted));
      if (!started) {
        startOnFirstTap();
        return;
      }
      if (useSynth) {
        setSynthLevel(muted || pausedForMedia ? 0.0001 : 0.28, 0.25);
      } else {
        audio.muted = muted;
        if (!muted && !pausedForMedia) audio.play?.().catch?.(() => {});
      }
    });

    function pauseForVideo() {
      pausedForMedia = true;
      if (useSynth) {
        setSynthLevel(0.0001, 0.22);
      } else if (!audio.paused) {
        audio.pause();
      }
    }

    function resumeAfterVideo() {
      pausedForMedia = false;
      if (!started || muted) return;
      if (useSynth) {
        setSynthLevel(0.28, 0.55);
      } else {
        const p = audio.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    }

    window.addEventListener("pointerdown", startOnFirstTap, { once: true, passive: true });
    window.addEventListener("keydown", startOnFirstTap, { once: true });

    return { startOnFirstTap, pauseForVideo, resumeAfterVideo };
  })();

  /* ---------- Hydrate personal text from CONFIG ---------- */
  document.title = CFG.PAGE_TITLE;

  $("#s1-prompt").textContent = CFG.SCENE_1.prompt;
  $("#s1-hint").textContent = CFG.SCENE_1.hint;
  $("#s1-after").textContent = CFG.SCENE_1.afterText;
  $("#s1-bow-zone").setAttribute("aria-label", CFG.SCENE_1.fireButtonAria);
  $("#s1-continue").textContent = CFG.UI.tapToContinue;

  $("#s2-intro").textContent = CFG.SCENE_2.intro;
  $("#s2-subtitle").textContent = CFG.SCENE_2.subtitle;
  $("#s2-continue").textContent = CFG.UI.tapToContinue;

  $("#s3-continue").textContent = CFG.SCENE_3.continueHint;

  $("#s4-prompt").textContent = CFG.SCENE_4.prompt;
  $("#s4-gift-btn").setAttribute("aria-label", CFG.SCENE_4.openAria);

  $("#s5-whisper").textContent = CFG.SCENE_5.whisper;
  $("#s5-continue").textContent = CFG.UI.tapToContinue;

  $("#s6-title").textContent = CFG.SCENE_6.title;
  $("#s6-line").textContent = CFG.SCENE_6.line;
  $("#s6-continue").textContent = CFG.SCENE_6.continueHint;

  $("#s7-heading").textContent = CFG.SCENE_7.heading;
  $("#s7-enter-btn").textContent = CFG.SCENE_7.prompt;

  $("#s8-prompt").textContent = CFG.SCENE_8.prompt;
  $("#s8-nameplate").textContent = CFG.SCENE_8.namePlate;
  $("#s8-welcome").textContent = CFG.SCENE_8.welcome;
  $("#s8-door-btn").setAttribute("aria-label", CFG.SCENE_8.doorAria);

  $("#s9-room-label").textContent = CFG.SCENE_9.roomLabel;
  $("#s9-title").textContent = CFG.SCENE_9.title;
  $("#s9-hint").textContent = CFG.SCENE_9.hint;
  $("#s9-prev").setAttribute("aria-label", CFG.SCENE_9.prevAria);
  $("#s9-next-photo").setAttribute("aria-label", CFG.SCENE_9.nextAria);
  $("#s9-next-room").textContent = CFG.SCENE_9.nextButton;

  $("#s10-room-label").textContent = CFG.SCENE_10.roomLabel;
  $("#s10-title").textContent = CFG.SCENE_10.title;
  $("#s10-hint").textContent = CFG.SCENE_10.hint;
  $("#s10-moves-label").textContent = CFG.SCENE_10.movesLabel;
  $("#s10-time-label").textContent = CFG.SCENE_10.timeLabel;
  $("#s10-solve-btn").textContent = CFG.SCENE_10.solveButton;
  $("#s10-next-room").textContent = CFG.SCENE_10.nextButton;

  $("#s11-room-label").textContent = CFG.SCENE_11.roomLabel;
  $("#s11-title").textContent = CFG.SCENE_11.title;
  $("#s11-env-hint").textContent = CFG.SCENE_11.envelopeHint;
  $("#s11-salutation").textContent = CFG.SCENE_11.salutation;
  $("#s11-signoff").textContent = CFG.SCENE_11.signOff;
  $("#s11-signature").textContent = CFG.SCENE_11.signature;
  $("#voice-label").textContent = CFG.SCENE_11.voiceLabel;
  $("#voice-play-btn").setAttribute("aria-label", CFG.SCENE_11.voicePlayAria);
  $("#s11-next-room").textContent = CFG.SCENE_11.nextButton;

  $("#s12-room-label").textContent = CFG.SCENE_12.roomLabel;
  $("#s12-title").textContent = CFG.SCENE_12.title;
  $("#s12-seal-btn").textContent = CFG.SCENE_12.sealButton;
  $("#s12-stamp").textContent = CFG.SCENE_12.stampText;
  $("#s12-finish-btn").textContent = CFG.SCENE_12.finishButton;

  $("#s13-room-label").textContent = CFG.SCENE_13.roomLabel;
  $("#s13-title").textContent = CFG.SCENE_13.title;
  $("#s13-subtitle").textContent = CFG.SCENE_13.subtitle;
  $("#s13-next-room").textContent = CFG.SCENE_13.nextButton;

  $("#s14-room-label").textContent = CFG.SCENE_14.roomLabel;
  $("#s14-title").textContent = CFG.SCENE_14.title;
  $("#s14-subtitle").textContent = CFG.SCENE_14.subtitle;
  $("#s14-sound-text").textContent = CFG.SCENE_14.soundBadge;
  $("#s14-finale-btn").textContent = CFG.SCENE_14.nextButton;

  $("#final-title").textContent = CFG.FINAL.title;
  $("#final-subtitle").textContent = CFG.FINAL.subtitle;
  $("#final-footer").textContent = CFG.FINAL.footer;
  $("#replay-btn").textContent = CFG.UI.replayButton;

  $("#room-dots").setAttribute("aria-label", CFG.UI.roomProgressAria);

  /* ---------- Shared Confetti Cannon ---------- */
  function fireConfetti(canvas, durationMs = 2600) {
    const { ctx, w, h } = scaleCanvas(canvas);
    const colors = ["#e83e72", "#ffd6e5", "#e0a83a", "#ffe38e", "#ffffff", "#ff8ab0"];
    const count = prefersReducedMotion ? 22 : isSmallScreen() ? 55 : 95;
    const pieces = [];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const spd = 5 + Math.random() * 11;
      pieces.push({
        x: w * (0.3 + Math.random() * 0.4),
        y: h * 0.52,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2,
        w: 6 + Math.random() * 7,
        h: 4 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
      });
    }

    const start = performance.now();
    let id = null;
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of pieces) {
        p.vy += 0.24;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (elapsed > durationMs * 0.55) {
          p.alpha = Math.max(0, 1 - (elapsed - durationMs * 0.55) / (durationMs * 0.45));
        }
        if (p.alpha > 0.02 && p.y < h + 40) {
          alive++;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }
      if (alive > 0 && elapsed < durationMs) {
        id = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    }
    id = requestAnimationFrame(frame);
    return () => id && cancelAnimationFrame(id);
  }

  /* ---------- Soft Gradient Photo Placeholder Helper ---------- */
  const PLACEHOLDER_GRADIENTS = [
    "linear-gradient(145deg, #ff8ab0 0%, #c2185b 100%)",
    "linear-gradient(145deg, #f6c07d 0%, #e85a81 100%)",
    "linear-gradient(145deg, #f9a8c4 0%, #8e2354 100%)",
    "linear-gradient(145deg, #ffd1b3 0%, #d84b7a 100%)",
    "linear-gradient(145deg, #f29db9 0%, #6f1d45 100%)",
    "linear-gradient(145deg, #e0a83a 0%, #c2185b 100%)",
    "linear-gradient(145deg, #ff9ebb 0%, #b02863 100%)",
    "linear-gradient(145deg, #f8b7a5 0%, #7d1b49 100%)",
  ];

  function createPlaceholderEl(photo, idx) {
    const ph = document.createElement("div");
    ph.className = "photo-placeholder";
    ph.style.background = PLACEHOLDER_GRADIENTS[idx % PLACEHOLDER_GRADIENTS.length];
    ph.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<path d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.27 5.82 22 7 14.14l-5-4.87 7.1-1.01L12 2z"/>' +
      "</svg>";
    const sp = document.createElement("span");
    sp.textContent = photo.caption || "";
    ph.appendChild(sp);
    return ph;
  }

  function createSafePhotoEl(photo, idx) {
    const wrap = document.createDocumentFragment();
    const img = document.createElement("img");
    img.src = photo.src;
    img.alt = photo.caption || "";
    img.loading = "eager";
    img.decoding = "async";
    if (photo.position) {
      img.style.objectPosition = photo.position;
    }
    img.addEventListener("error", () => {
      if (img.parentNode) {
        img.replaceWith(createPlaceholderEl(photo, idx));
      }
    });
    wrap.appendChild(img);
    return wrap;
  }

  /* ---------- Realistic 3D Butterfly Engine (anatomical SVG wings + 3D depth) ---------- */
  const BUTTERFLY_SPECIES = [
    {
      name: "morpho",
      tail: false,
      c1: "#d6f8ff", c2: "#00c8ff", c3: "#0a4fb8", border: "#0c111e", vein: "#0a1730",
      spot: "#f2fbff", eye: "#7ee8ff", glow: "rgba(0, 200, 255, 0.42)",
    },
    {
      name: "monarch",
      tail: false,
      c1: "#ffd466", c2: "#ff8c14", c3: "#d94a0a", border: "#15100f", vein: "#18100d",
      spot: "#fff8eb", eye: "#ffe8ad", glow: "rgba(255, 148, 36, 0.36)",
    },
    {
      name: "swallowtail",
      tail: true,
      c1: "#fff6bd", c2: "#f5c230", c3: "#d1880a", border: "#1b140d", vein: "#2a1a0d",
      spot: "#fff7dc", eye: "#e84a70", glow: "rgba(245, 202, 70, 0.38)",
    },
    {
      name: "rose",
      tail: true,
      c1: "#ffe2ee", c2: "#ff669c", c3: "#bd185a", border: "#240a18", vein: "#360c22",
      spot: "#fff6fa", eye: "#ffe089", glow: "rgba(255, 102, 156, 0.42)",
    },
    {
      name: "amethyst",
      tail: false,
      c1: "#f3e5ff", c2: "#b066ff", c3: "#5c20b8", border: "#180d28", vein: "#25103d",
      spot: "#fbf5ff", eye: "#ffd97d", glow: "rgba(176, 102, 255, 0.4)",
    },
    {
      name: "pearl",
      tail: true,
      c1: "#ffffff", c2: "#f9e3ee", c3: "#e5a6c2", border: "#2f2228", vein: "#523a44",
      spot: "#ffffff", eye: "#f6c959", glow: "rgba(255, 240, 248, 0.48)",
    },
  ];

  let bflyUid = 0;

  function makeWingSvg(sp, mirror) {
    const uid = ++bflyUid;
    const gId = `bfg_${uid}`;
    const sId = `bfs_${uid}`;
    const transform = mirror ? ' transform="translate(60 0) scale(-1 1)"' : "";
    const hindPath = sp.tail
      ? "M3 46 C14 46, 30 50, 39 60 C43 65, 41 72, 36 75 C32 78, 30 84, 32 91 C32.5 93.5, 28.5 95, 27 92 C25 87, 25 82, 22 80 C16 83, 9 80, 5 72 C2 64, 2 55, 3 46 Z"
      : "M3 46 C14 46, 31 50, 38 60 C43 67, 40 77, 32 82 C24 87, 13 85, 7 77 C2 70, 2 58, 3 46 Z";

    return `
      <svg viewBox="0 0 60 98" aria-hidden="true">
        <defs>
          <radialGradient id="${gId}" cx="22%" cy="46%" r="86%">
            <stop offset="0%" stop-color="${sp.c1}" stop-opacity="0.98"/>
            <stop offset="46%" stop-color="${sp.c2}" stop-opacity="0.96"/>
            <stop offset="86%" stop-color="${sp.c3}" stop-opacity="0.97"/>
            <stop offset="100%" stop-color="${sp.border}" stop-opacity="0.98"/>
          </radialGradient>
          <linearGradient id="${sId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.46"/>
            <stop offset="42%" stop-color="#ffffff" stop-opacity="0.06"/>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.18"/>
          </linearGradient>
        </defs>
        <g${transform}>
          <!-- Realistic scalloped Hindwing (behind forewing) -->
          <path d="${hindPath}" fill="url(#${gId})" stroke="${sp.border}" stroke-width="2.1" stroke-linejoin="round"/>
          <!-- Realistic arched Forewing with scalloped apex -->
          <path d="M3 42 C5 22, 19 7, 38 5 C49 4, 57 9, 55 18 C54 25, 49 32, 46 37 C43 42, 34 46, 22 46 C12 46, 6 45, 3 44 Z"
                fill="url(#${gId})" stroke="${sp.border}" stroke-width="2.2" stroke-linejoin="round"/>

          <!-- Iridescent satin wing sheen -->
          <path d="M5 41 C9 23, 21 10, 38 8 C46 7, 51 11, 49 17 C45 27, 29 41, 5 41 Z"
                fill="url(#${sId})"/>

          <!-- Velvety dark outer margins -->
          <path d="M38 5 C49 4, 57 9, 55 18 C54 25, 49 32, 46 37 C44 33, 47 26, 48 18 C49 11, 45 8, 37 8 Z"
                fill="${sp.border}" fill-opacity="0.88"/>

          <!-- Authentic butterfly discal cell & branching venation -->
          <g fill="none" stroke="${sp.vein}" stroke-linecap="round" stroke-opacity="0.72">
            <!-- Forewing discal cell + radials -->
            <path d="M4 42 C12 31, 22 22, 31 19 C32 24, 29 31, 22 36 C15 41, 8 43, 4 42" stroke-width="1.35"/>
            <path d="M24 23 L46 9 M31 19 L53 13 M31 24 L52 21 M29 29 L48 29 M24 35 L43 37 M16 40 L34 43" stroke-width="1.15"/>
            <!-- Hindwing cell + radiating veins -->
            <path d="M5 47 C13 54, 19 61, 18 67" stroke-width="1.25"/>
            <path d="M12 52 L36 58 M16 58 L39 67 M18 64 L34 75 M15 68 L26 81 M10 66 L14 79" stroke-width="1.05"/>
          </g>

          <!-- Delicate marginal white lace spots (forewing) -->
          <g fill="${sp.spot}" fill-opacity="0.92">
            <circle cx="48" cy="9" r="1.45"/>
            <circle cx="52.5" cy="14" r="1.6"/>
            <circle cx="52" cy="20" r="1.35"/>
            <circle cx="49" cy="26" r="1.3"/>
            <circle cx="46" cy="31.5" r="1.15"/>
            <circle cx="43.5" cy="12" r="1.15"/>
            <circle cx="47.5" cy="16.8" r="1.1"/>
          </g>

          <!-- Hindwing eyespot / accent mark -->
          <circle cx="24" cy="70" r="3.4" fill="${sp.border}" fill-opacity="0.72"/>
          <circle cx="24" cy="70" r="2.1" fill="${sp.eye}" fill-opacity="0.92"/>
          <circle cx="23.2" cy="69.1" r="0.85" fill="#ffffff" fill-opacity="0.95"/>

          <!-- Hindwing marginal pearls -->
          <g fill="${sp.spot}" fill-opacity="0.86">
            <circle cx="35.5" cy="61" r="1.2"/>
            <circle cx="36.5" cy="68" r="1.3"/>
            <circle cx="32" cy="74.5" r="1.15"/>
            <circle cx="15" cy="78" r="1.25"/>
          </g>
        </g>
      </svg>`;
  }

  function createButterflyEl(size, species, flapSec, blurPx = 0) {
    const el = document.createElement("div");
    el.className = "bfly";
    el.style.setProperty("--b-size", `${size}px`);
    el.style.setProperty("--b-flap", `${flapSec}s`);
    el.style.setProperty("--b-glow", species.glow);
    if (blurPx > 0) {
      el.style.setProperty("--b-blur", `blur(${blurPx.toFixed(1)}px)`);
    }

    const inner = document.createElement("div");
    inner.className = "bfly-inner";

    const left = document.createElement("div");
    left.className = "bfly-wing left";
    left.innerHTML = makeWingSvg(species, true);

    const right = document.createElement("div");
    right.className = "bfly-wing right";
    right.innerHTML = makeWingSvg(species, false);

    const body = document.createElement("div");
    body.className = "bfly-body";

    inner.appendChild(left);
    inner.appendChild(right);
    inner.appendChild(body);
    el.appendChild(inner);
    return el;
  }

  function launchButterflyBurst(container, ox, oy) {
    if (!container || prefersReducedMotion) return;
    container.innerHTML = "";
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const count = isSmallScreen() ? 30 : 52;

    for (let i = 0; i < count; i++) {
      const species = BUTTERFLY_SPECIES[i % BUTTERFLY_SPECIES.length];
      // Depth-of-field tiers: far (blurred), mid (crisp), near (hero close-up!)
      const tier = i % 4 === 0 ? "near" : i % 4 === 3 ? "far" : "mid";
      const baseSize = isSmallScreen()
        ? tier === "near" ? 56 : tier === "far" ? 28 : 40
        : tier === "near" ? 72 : tier === "far" ? 32 : 50;
      const size = baseSize + Math.random() * 14;
      const blurPx = tier === "far" ? 1.2 : 0;
      const flapSec = 0.28 + Math.random() * 0.2;
      const el = createButterflyEl(size, species, flapSec, blurPx);
      container.appendChild(el);

      // Erupt upward & outward from inside the open 3D gift box
      const angle = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
      const spread = Math.min(w, h) * (tier === "near" ? 0.82 : tier === "far" ? 0.56 : 0.72) * (0.65 + Math.random() * 0.5);
      const wave = (Math.random() - 0.5) * 90;

      const tx1 = ox + Math.cos(angle) * spread * 0.3 + wave * 0.4;
      const ty1 = oy + Math.sin(angle) * spread * 0.42 - 70;
      const tx2 = ox + Math.cos(angle) * spread * 0.74 + wave;
      const ty2 = oy + Math.sin(angle) * spread * 0.84 - 110 - Math.random() * 60;
      const tx3 = tx2 + (Math.random() - 0.5) * 240;
      const ty3 = Math.min(ty2 - 120 - Math.random() * 160, -140);

      const zMid = tier === "near" ? 240 : tier === "far" ? -160 : 40 + Math.random() * 120;
      const zEnd = tier === "near" ? 320 : tier === "far" ? -240 : 20;
      const bank = (Math.cos(angle) >= 0 ? 1 : -1) * (16 + Math.random() * 26);
      const delay = i * 32 + Math.random() * 180;
      const duration = 2300 + Math.random() * 1600;

      el.animate(
        [
          {
            transform: `translate3d(${ox}px, ${oy}px, -60px) rotateX(34deg) rotateZ(${(Math.random() - 0.5) * 20}deg) scale(0.14)`,
            opacity: 0,
            offset: 0,
          },
          {
            transform: `translate3d(${ox + (tx1 - ox) * 0.3}px, ${oy - 68}px, ${zMid * 0.4}px) rotateX(18deg) rotateZ(${bank * 0.45}deg) scale(0.82)`,
            opacity: 1,
            offset: 0.14,
          },
          {
            transform: `translate3d(${tx1}px, ${ty1}px, ${zMid}px) rotateX(${8 + Math.random() * 14}deg) rotateY(${bank * 0.5}deg) rotateZ(${bank}deg) scale(1.08)`,
            opacity: 1,
            offset: 0.38,
          },
          {
            transform: `translate3d(${tx2}px, ${ty2}px, ${zMid * 0.72}px) rotateX(${-10 + Math.random() * 22}deg) rotateY(${-bank * 0.45}deg) rotateZ(${bank * 0.72}deg) scale(1.0)`,
            opacity: 0.96,
            offset: 0.72,
          },
          {
            transform: `translate3d(${tx3}px, ${ty3}px, ${zEnd}px) rotateX(16deg) rotateY(${bank * 0.7}deg) rotateZ(${bank * 0.35}deg) scale(0.72)`,
            opacity: 0,
            offset: 1,
          },
        ],
        {
          duration,
          delay,
          easing: "cubic-bezier(0.22, 0.84, 0.34, 1)",
          fill: "both",
        }
      );
    }
  }

  function launchAmbientButterflies(container, count) {
    if (!container || prefersReducedMotion) return;
    container.innerHTML = "";
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    for (let i = 0; i < count; i++) {
      const species = BUTTERFLY_SPECIES[i % BUTTERFLY_SPECIES.length];
      const tier = i % 3 === 0 ? "near" : i % 3 === 2 ? "far" : "mid";
      const size = (isSmallScreen()
        ? tier === "near" ? 50 : tier === "far" ? 26 : 36
        : tier === "near" ? 64 : tier === "far" ? 30 : 44) + Math.random() * 10;
      const blurPx = tier === "far" ? 1.1 : 0;
      const flapSec = 0.36 + Math.random() * 0.24;
      const el = createButterflyEl(size, species, flapSec, blurPx);
      container.appendChild(el);

      const fromLeft = i % 2 === 0;
      const startX = fromLeft ? -90 : w + 90;
      const endX = fromLeft ? w + 110 : -110;
      const baseY = h * (0.12 + Math.random() * 0.74);
      const y1 = baseY + (Math.random() - 0.5) * 140;
      const y2 = baseY + (Math.random() - 0.5) * 180;
      const y3 = baseY + (Math.random() - 0.5) * 130;
      const z = tier === "near" ? 160 : tier === "far" ? -120 : 10;
      const tiltZ = fromLeft ? 28 : -28;
      const duration = (tier === "far" ? 8600 : tier === "near" ? 5800 : 7000) + Math.random() * 2600;
      const delay = i * 480 + Math.random() * 600;

      el.animate(
        [
          { transform: `translate3d(${startX}px, ${baseY}px, ${z}px) rotateY(${fromLeft ? 18 : -18}deg) rotateZ(${tiltZ}deg) scale(0.86)`, opacity: 0 },
          { transform: `translate3d(${startX + (endX - startX) * 0.25}px, ${y1}px, ${z + 55}px) rotateY(${fromLeft ? -14 : 14}deg) rotateZ(${tiltZ * 0.55}deg) scale(1.06)`, opacity: tier === "far" ? 0.76 : 0.96, offset: 0.18 },
          { transform: `translate3d(${startX + (endX - startX) * 0.58}px, ${y2}px, ${z - 25}px) rotateY(${fromLeft ? 16 : -16}deg) rotateZ(${tiltZ * 0.9}deg) scale(0.96)`, opacity: tier === "far" ? 0.74 : 0.94, offset: 0.58 },
          { transform: `translate3d(${startX + (endX - startX) * 0.85}px, ${y3}px, ${z + 40}px) rotateY(${fromLeft ? -12 : 12}deg) rotateZ(${tiltZ * 0.6}deg) scale(1.02)`, opacity: tier === "far" ? 0.7 : 0.9, offset: 0.85 },
          { transform: `translate3d(${endX}px, ${y3 - 40}px, ${z}px) rotateY(${fromLeft ? 14 : -14}deg) rotateZ(${tiltZ}deg) scale(0.82)`, opacity: 0 },
        ],
        {
          duration,
          delay,
          iterations: Infinity,
          easing: "ease-in-out",
          fill: "both",
        }
      );
    }
  }

  /* ---------- Gentle subtle knock sound (Web Audio API, no external file) ---------- */
  function playSoftKnock() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(165, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(62, ctx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
      setTimeout(() => ctx.close?.(), 260);
    } catch {
      // Ignore audio errors silently
    }
  }

  /* ---------- Scene Manager ---------- */
  const SCENE_ORDER = [
    "scene-1",
    "scene-2",
    "scene-3",
    "scene-4",
    "scene-5",
    "scene-6",
    "scene-7",
    "scene-8",
    "scene-9",
    "scene-10",
    "scene-11",
    "scene-12",
    "scene-13",
    "scene-14",
    "scene-final",
  ];

  const ROOM_IDS = ["scene-9", "scene-10", "scene-11", "scene-12", "scene-13", "scene-14"];
  const sceneHooks = {};
  const sceneCleanups = {};
  let currentSceneId = null;
  let transitionToken = 0;

  function updateRoomDots(id) {
    const nav = $("#room-dots");
    const idx = ROOM_IDS.indexOf(id);
    if (idx === -1) {
      nav.classList.add("is-hidden");
      return;
    }
    nav.classList.remove("is-hidden");
    $$(".room-dot", nav).forEach((dot, i) => {
      dot.classList.toggle("is-active", i === idx);
      dot.classList.toggle("is-done", i < idx);
    });
  }

  function goToScene(id, opts = {}) {
    if (!SCENE_ORDER.includes(id)) return;
    if (currentSceneId === id) return;

    const myToken = ++transitionToken;
    const instant = Boolean(opts.instant);

    if (currentSceneId && sceneCleanups[currentSceneId]) {
      sceneCleanups[currentSceneId]();
    }

    SCENE_ORDER.forEach((sid) => {
      const el = document.getElementById(sid);
      if (!el) return;
      if (instant) {
        el.classList.add("is-instant");
        el.classList.toggle("is-active", sid === id);
        // Force reflow so transition skips only on initial paint
        void el.offsetWidth;
        el.classList.remove("is-instant");
      } else {
        el.classList.toggle("is-active", sid === id);
      }
    });

    currentSceneId = id;
    updateRoomDots(id);

    if (sceneHooks[id]) {
      sceneHooks[id](myToken);
    }
  }

  // Click on room progress dots to jump between unlocked rooms
  $$(".room-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      const target = dot.dataset.target;
      if (target) goToScene(target);
    });
  });

  /* ==========================================================================
     SCENE 1: BOW AND ARROW
     ========================================================================== */
  (() => {
    const scene = $("#scene-1");
    const bowZone = $("#s1-bow-zone");
    const bowWrap = $("#s1-bow-wrap");
    const bowString = $("#s1-bowstring");
    const bowBody = $("#s1-bow-body");
    const nockedArrow = $("#s1-nocked-arrow");
    const heartWrap = $("#s1-heart-wrap");
    const afterText = $("#s1-after");
    const aimLine = $("#s1-aim-line");
    const flyingArrow = $("#s1-flying-arrow");
    const burstCanvas = $("#s1-burst-canvas");
    const continueBtn = $("#s1-continue");

    let dragging = false;
    let fired = false;
    let startPt = { x: 0, y: 0 };
    let pullDist = 0;
    let baseAngleDeg = -32;
    let rafId = null;
    let autoTimer = null;

    function getCenters() {
      const sRect = scene.getBoundingClientRect();
      const bRect = bowWrap.getBoundingClientRect();
      const hRect = heartWrap.getBoundingClientRect();
      return {
        bow: {
          x: bRect.left - sRect.left + bRect.width / 2,
          y: bRect.top - sRect.top + bRect.height / 2,
        },
        heart: {
          x: hRect.left - sRect.left + hRect.width / 2,
          y: hRect.top - sRect.top + hRect.height / 2,
        },
      };
    }

    function aimBowAtHeart() {
      const { bow, heart } = getCenters();
      const dx = heart.x - bow.x;
      const dy = heart.y - bow.y;
      baseAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      bowWrap.style.transform = `rotate(${baseAngleDeg}deg)`;
    }

    function setPullVisual(dist) {
      const clamped = Math.max(0, Math.min(dist, 54));
      const strX = -12 - clamped * 0.72;
      const tipShift = -8 - clamped * 0.14;
      bowString.setAttribute("d", `M${tipShift} -54 L${strX} 0 L${tipShift} 54`);
      bowBody.setAttribute(
        "d",
        `M${tipShift} -54 C${28 - clamped * 0.08} -36 ${30 - clamped * 0.06} -14 26 0 C${30 - clamped * 0.06} 14 ${28 - clamped * 0.08} 36 ${tipShift} 54`
      );
      nockedArrow.setAttribute("transform", `translate(${strX}, 0)`);

      if (clamped > 6) {
        const { bow, heart } = getCenters();
        aimLine.setAttribute("x1", bow.x);
        aimLine.setAttribute("y1", bow.y);
        aimLine.setAttribute("x2", heart.x);
        aimLine.setAttribute("y2", heart.y);
        aimLine.style.opacity = String(Math.min(0.65, clamped / 55));
      } else {
        aimLine.style.opacity = "0";
      }
    }

    function spawnHeartBurst(originX, originY) {
      const { ctx, w, h } = scaleCanvas(burstCanvas);
      const count = prefersReducedMotion ? 16 : isSmallScreen() ? 38 : 68;
      const palette = ["#e83e72", "#c2185b", "#ff7ea8", "#ffabc5", "#e0a83a", "#f9ebc8"];
      const particles = [];

      // Shockwave ring
      let ringR = 14;
      let ringAlpha = 0.85;

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.6 + Math.random() * 8.2;
        particles.push({
          x: originX + (Math.random() - 0.5) * 28,
          y: originY + (Math.random() - 0.5) * 28,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.2,
          size: 7 + Math.random() * 14,
          rot: (Math.random() - 0.5) * 1.4,
          vrot: (Math.random() - 0.5) * 0.08,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 1,
          decay: 0.008 + Math.random() * 0.011,
        });
      }

      const startTime = performance.now();
      function frame(now) {
        const elapsed = now - startTime;
        ctx.clearRect(0, 0, w, h);

        if (ringAlpha > 0.01) {
          ringR += 7.5;
          ringAlpha *= 0.9;
          ctx.save();
          ctx.beginPath();
          ctx.arc(originX, originY, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(232, 62, 114, ${ringAlpha})`;
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.restore();
        }

        let alive = 0;
        for (const p of particles) {
          p.vy += 0.14;
          p.vx *= 0.992;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vrot;
          p.alpha -= p.decay;
          if (p.alpha > 0.02) {
            alive++;
            drawMiniHeart(ctx, p.x, p.y, p.size, p.color, p.rot, p.alpha);
          }
        }

        if ((alive > 0 || ringAlpha > 0.02) && elapsed < 3600) {
          rafId = requestAnimationFrame(frame);
        } else {
          ctx.clearRect(0, 0, w, h);
          rafId = null;
        }
      }
      rafId = requestAnimationFrame(frame);
    }

    function fireArrow(token) {
      if (fired) return;
      fired = true;
      dragging = false;
      bowZone.classList.add("is-spent");
      aimLine.style.opacity = "0";

      // Reset bowstring with a subtle snap & hide nocked arrow
      setPullVisual(0);
      nockedArrow.style.opacity = "0";

      const { bow, heart } = getCenters();
      const ctrlX = (bow.x + heart.x) * 0.45;
      const ctrlY = Math.min(bow.y, heart.y) - (isSmallScreen() ? 55 : 95);
      const flightDuration = prefersReducedMotion ? 160 : 560;
      const startTime = performance.now();

      flyingArrow.setAttribute("opacity", "1");

      function step(now) {
        if (token !== transitionToken) return;
        const t = Math.min(1, (now - startTime) / flightDuration);
        const ease = 1 - Math.pow(1 - t, 2.2);

        const inv = 1 - ease;
        const x = inv * inv * bow.x + 2 * inv * ease * ctrlX + ease * ease * heart.x;
        const y = inv * inv * bow.y + 2 * inv * ease * ctrlY + ease * ease * heart.y;

        // Tangent angle
        const dx = 2 * inv * (ctrlX - bow.x) + 2 * ease * (heart.x - ctrlX);
        const dy = 2 * inv * (ctrlY - bow.y) + 2 * ease * (heart.y - ctrlY);
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI;

        flyingArrow.setAttribute("transform", `translate(${x}, ${y}) rotate(${ang})`);

        if (t < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          flyingArrow.setAttribute("opacity", "0");
          heartWrap.classList.add("is-bursting");
          spawnHeartBurst(heart.x, heart.y);
          bowWrap.style.opacity = "0.28";

          setTimeout(() => {
            if (token !== transitionToken) return;
            afterText.classList.add("is-visible");
            continueBtn.classList.remove("is-hidden");
          }, 340);

          autoTimer = setTimeout(() => {
            if (token === transitionToken) goToScene("scene-2");
          }, 3600);
        }
      }

      rafId = requestAnimationFrame(step);
    }

    function onPointerDown(e) {
      if (fired) return;
      AudioCtrl.startOnFirstTap();
      dragging = true;
      startPt = { x: e.clientX, y: e.clientY };
      pullDist = 0;
      bowZone.setPointerCapture?.(e.pointerId);
    }

    function onPointerMove(e) {
      if (!dragging || fired) return;
      const dx = e.clientX - startPt.x;
      const dy = e.clientY - startPt.y;
      // Project drag opposite the heart direction, or use raw distance
      const rad = (baseAngleDeg * Math.PI) / 180;
      const backProj = -(dx * Math.cos(rad) + dy * Math.sin(rad));
      pullDist = Math.max(0, backProj, Math.hypot(dx, dy) * 0.65);
      setPullVisual(pullDist);
    }

    function onPointerUp(e) {
      if (!dragging || fired) return;
      dragging = false;
      bowZone.releasePointerCapture?.(e.pointerId);
      if (pullDist >= 22) {
        fireArrow(transitionToken);
      } else {
        // Gentle spring-back nudge if pull was too tiny
        if (window.gsap) {
          window.gsap.fromTo(
            bowWrap,
            { scale: 1.08 },
            { scale: 1, duration: 0.35, ease: "elastic.out(1, 0.45)" }
          );
        }
        setPullVisual(0);
      }
    }

    bowZone.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    bowZone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        AudioCtrl.startOnFirstTap();
        fireArrow(transitionToken);
      }
    });

    continueBtn.addEventListener("click", () => goToScene("scene-2"));

    const onResize = () => {
      if (currentSceneId === "scene-1") aimBowAtHeart();
    };
    window.addEventListener("resize", onResize);

    sceneHooks["scene-1"] = () => {
      fired = false;
      dragging = false;
      pullDist = 0;
      clearTimeout(autoTimer);
      if (rafId) cancelAnimationFrame(rafId);

      bowZone.classList.remove("is-spent");
      bowWrap.style.opacity = "1";
      nockedArrow.style.opacity = "1";
      flyingArrow.setAttribute("opacity", "0");
      heartWrap.classList.remove("is-bursting");
      afterText.classList.remove("is-visible");
      continueBtn.classList.add("is-hidden");
      setPullVisual(0);

      const { ctx, w, h } = scaleCanvas(burstCanvas);
      ctx.clearRect(0, 0, w, h);

      requestAnimationFrame(aimBowAtHeart);
    };

    sceneCleanups["scene-1"] = () => {
      clearTimeout(autoTimer);
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    };
  })();

  /* ==========================================================================
     SCENE 2: 3D BIRTHDAY PARTY ROOM (PANDA, BALLOONS, BUTTERFLY CAKE & SONG)
     ========================================================================== */
  (() => {
    const scene = $("#scene-2");
    const intro = $("#s2-intro");
    const titleEl = $("#s2-title");
    const underlinePath = $("#s2-underline-path");
    const underlineSpark = $("#s2-underline-spark");
    const subtitle = $("#s2-subtitle");
    const cakeBtn = $("#s2-cake-btn");
    const cakeHint = $("#s2-cake-hint");
    const songPill = $("#s2-song-pill");
    const songText = $("#s2-song-text");
    const partyCanvas = $("#s2-party-canvas");
    const butterflyLayer = $("#s2-butterfly-layer");
    const continueBtn = $("#s2-continue");

    let timers = [];
    let isLit = false;
    let isCut = false;
    let rafId = null;
    let cutBurstParts = [];
    let songCtx = null;
    let songTimer = null;
    let songMuted = false;

    const clearTimers = () => {
      timers.forEach((t) => clearTimeout(t));
      timers = [];
    };

    // Cute Music-Box "Happy Birthday to You" Synthesizer (Web Audio API — zero external files!)
    const HB_NOTES = [
      // [frequency Hz, beats]
      [261.63, 0.75], [261.63, 0.25], [293.66, 1], [261.63, 1], [349.23, 1], [329.63, 2],
      [261.63, 0.75], [261.63, 0.25], [293.66, 1], [261.63, 1], [392.00, 1], [349.23, 2],
      [261.63, 0.75], [261.63, 0.25], [523.25, 1], [440.00, 1], [349.23, 1], [329.63, 1], [293.66, 1.5],
      [466.16, 0.75], [466.16, 0.25], [440.00, 1], [349.23, 1], [392.00, 1], [349.23, 2.4],
    ];

    function stopBirthdaySong() {
      clearTimeout(songTimer);
      songTimer = null;
      if (songCtx) {
        try { songCtx.close(); } catch (_) {}
        songCtx = null;
      }
      songPill.classList.add("is-paused");
      AudioCtrl.resumeAfterVideo();
    }

    function playBellNote(ctx, freq, startAt, dur) {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, startAt);
      overtone.type = "sine";
      overtone.frequency.setValueAtTime(freq * 2, startAt);

      const og = ctx.createGain();
      og.gain.setValueAtTime(0.08, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, startAt + Math.max(0.28, dur * 1.15));

      osc.connect(gain);
      overtone.connect(og);
      og.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startAt);
      overtone.start(startAt);
      osc.stop(startAt + Math.max(0.32, dur * 1.2));
      overtone.stop(startAt + Math.max(0.32, dur * 1.2));
    }

    function startBirthdaySong(token) {
      if (songMuted) return;
      stopBirthdaySong();
      AudioCtrl.pauseForVideo();
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      try {
        songCtx = new AudioCtor();
        if (songCtx.state === "suspended") songCtx.resume?.();
        const beatSec = 0.44;
        let t = songCtx.currentTime + 0.08;
        HB_NOTES.forEach(([freq, beats]) => {
          const d = beats * beatSec;
          playBellNote(songCtx, freq, t, d);
          // Warm low octave chime on downbeats
          if (beats >= 1.5) playBellNote(songCtx, freq * 0.5, t, d * 1.1);
          t += d;
        });
        const totalMs = (t - songCtx.currentTime + 0.6) * 1000;
        songPill.classList.remove("is-paused");
        songText.textContent = "Playing Happy Birthday ♪";

        songTimer = setTimeout(() => {
          if (token === transitionToken && isLit && !songMuted) {
            startBirthdaySong(token);
          }
        }, totalMs);
      } catch (_) {}
    }

    // Floating flowers, petals & golden sparkle shower when lights turn ON!
    function drawFlower(ctx, x, y, r, color, rot, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      for (let i = 0; i < 5; i++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.58, r * 0.36, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#ffe89e";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function startRoomCelebration(token) {
      if (prefersReducedMotion) return;
      const { ctx, w, h } = scaleCanvas(partyCanvas);
      const colors = ["#ff80b5", "#ffd0e4", "#fff4f8", "#ffe089", "#ffb39c", "#d6a4ff"];
      const count = isSmallScreen() ? 38 : 62;
      const items = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * w,
        y: -20 - Math.random() * h,
        vy: 1.1 + Math.random() * 2.1,
        swayAmp: 12 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        size: 6 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.04,
        color: colors[i % colors.length],
        isFlower: i % 3 !== 0,
      }));

      function frame(now) {
        if (token !== transitionToken || !isLit) return;
        ctx.clearRect(0, 0, w, h);
        for (const p of items) {
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.y > h + 24) {
            p.y = -24;
            p.x = Math.random() * w;
          }
          const sx = p.x + Math.sin(now * 0.0018 + p.phase) * p.swayAmp;
          if (p.isFlower) {
            drawFlower(ctx, sx, p.y, p.size, p.color, p.rot, 0.92);
          } else {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = 0.85;
            ctx.beginPath();
            ctx.arc(sx, p.y, p.size * 0.36, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }

        // Cake-cut burst particles (hearts + gold confetti!)
        for (let i = cutBurstParts.length - 1; i >= 0; i--) {
          const b = cutBurstParts[i];
          b.vy += 0.16;
          b.x += b.vx;
          b.y += b.vy;
          b.rot += b.vrot;
          b.alpha -= 0.011;
          if (b.alpha <= 0.02) { cutBurstParts.splice(i, 1); continue; }
          if (b.isHeart) {
            drawMiniHeart(ctx, b.x, b.y, b.size, b.color, b.rot, b.alpha);
          } else {
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.rot);
            ctx.globalAlpha = b.alpha;
            ctx.fillStyle = b.color;
            ctx.fillRect(-b.size * 0.45, -b.size * 0.3, b.size * 0.9, b.size * 0.6);
            ctx.restore();
          }
        }

        rafId = requestAnimationFrame(frame);
      }
      rafId = requestAnimationFrame(frame);
    }

    function buildTitleLetters() {
      const text = CFG.SCENE_2.title;
      titleEl.innerHTML = "";
      titleEl.setAttribute("aria-label", text);
      for (const ch of text) {
        const span = document.createElement("span");
        span.className = "s2-letter" + (ch === " " ? " is-space" : "");
        span.textContent = ch === " " ? "\u00a0" : ch;
        span.setAttribute("aria-hidden", "true");
        titleEl.appendChild(span);
      }
    }

    function spawnCakeCutBurst() {
      const rect = cakeBtn.getBoundingClientRect();
      const sRect = partyCanvas.getBoundingClientRect();
      const ox = rect.left - sRect.left + rect.width * 0.5;
      const oy = rect.top - sRect.top + rect.height * 0.48;
      const palette = ["#ffe089", "#ff6fa5", "#fff", "#ffb3d1", "#c69bff", "#8ee0ff"];
      const count = isSmallScreen() ? 42 : 70;
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
        const spd = 3.5 + Math.random() * 8.2;
        cutBurstParts.push({
          x: ox + (Math.random() - 0.5) * 32,
          y: oy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2.2,
          size: 6 + Math.random() * 9,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 0.16,
          color: palette[i % palette.length],
          isHeart: i % 2 === 0,
          alpha: 1,
        });
      }
    }

    function triggerLightCandle(token) {
      if (isLit) return;
      isLit = true;
      songMuted = false;
      scene.classList.add("is-lit");
      songPill.classList.remove("is-hidden");
      continueBtn.classList.remove("is-hidden");
      if (cakeHint) cakeHint.textContent = "Now tap the cake to cut it! \uD83C\uDF70";

      startBirthdaySong(token);
      startRoomCelebration(token);
      launchAmbientButterflies(butterflyLayer, isSmallScreen() ? 10 : 16);
    }

    function triggerCutCake() {
      if (!isLit || isCut) return;
      isCut = true;
      scene.classList.add("is-cut");
      if (cakeHint) cakeHint.textContent = `First slice is for you, ${CFG.HER_NAME}! \uD83C\uDF82`;
      setTimeout(() => {
        spawnCakeCutBurst();
      }, 420);
      // Extra celebration butterfly burst right from the cut cake!
      const rect = cakeBtn.getBoundingClientRect();
      const sRect = butterflyLayer.getBoundingClientRect();
      launchButterflyBurst(butterflyLayer, rect.left - sRect.left + rect.width * 0.5, rect.top - sRect.top + rect.height * 0.45);
      // Bring back gentle ambient butterflies after burst
      timers.push(setTimeout(() => {
        if (isLit) launchAmbientButterflies(butterflyLayer, isSmallScreen() ? 12 : 18);
      }, 3600));
    }

    buildTitleLetters();

    cakeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!isLit) triggerLightCandle(transitionToken);
      else if (!isCut) triggerCutCake();
    });

    songPill.addEventListener("click", (e) => {
      e.stopPropagation();
      songMuted = !songMuted;
      if (songMuted) {
        stopBirthdaySong();
        songText.textContent = "Song paused · Tap to play";
      } else {
        startBirthdaySong(transitionToken);
      }
    });

    continueBtn.addEventListener("click", () => goToScene("scene-3"));

    sceneHooks["scene-2"] = (token) => {
      clearTimers();
      stopBirthdaySong();
      if (rafId) cancelAnimationFrame(rafId);
      isLit = false;
      isCut = false;
      cutBurstParts = [];
      songMuted = false;
      scene.classList.remove("is-lit", "is-cut");
      if (cakeHint) cakeHint.textContent = "Tap the candle to light & celebrate!";
      intro.classList.remove("is-visible");
      subtitle.classList.remove("is-visible");
      songPill.classList.add("is-hidden");
      continueBtn.classList.add("is-hidden");
      butterflyLayer.innerHTML = "";
      const { ctx, w, h } = scaleCanvas(partyCanvas);
      ctx.clearRect(0, 0, w, h);

      const letters = $$(".s2-letter", titleEl);
      letters.forEach((l) => l.classList.remove("is-in"));

      const len = underlinePath.getTotalLength();
      underlinePath.style.transition = "none";
      underlinePath.style.strokeDasharray = `${len}`;
      underlinePath.style.strokeDashoffset = `${len}`;
      underlineSpark.style.transition = "none";
      underlineSpark.setAttribute("opacity", "0");

      const fast = prefersReducedMotion;

      timers.push(setTimeout(() => { if (token === transitionToken) intro.classList.add("is-visible"); }, fast ? 100 : 280));

      const letterStart = fast ? 180 : 620;
      const letterStep = fast ? 18 : 85;
      letters.forEach((span, idx) => {
        timers.push(setTimeout(() => { if (token === transitionToken) span.classList.add("is-in"); }, letterStart + idx * letterStep));
      });

      const lineAt = letterStart + letters.length * letterStep + (fast ? 60 : 120);
      timers.push(setTimeout(() => {
        if (token !== transitionToken) return;
        underlinePath.style.transition = fast ? "stroke-dashoffset 0.2s ease" : "stroke-dashoffset 0.85s cubic-bezier(0.22, 1, 0.36, 1)";
        underlinePath.style.strokeDashoffset = "0";
        timers.push(setTimeout(() => {
          if (token !== transitionToken) return;
          underlineSpark.style.transition = "opacity 0.4s ease";
          underlineSpark.setAttribute("opacity", "1");
          subtitle.classList.add("is-visible");
        }, fast ? 80 : 620));
      }, lineAt));
    };

    sceneCleanups["scene-2"] = () => {
      clearTimers();
      stopBirthdaySong();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      isLit = false;
      isCut = false;
      cutBurstParts = [];
      butterflyLayer.innerHTML = "";
    };
  })();

  /* ==========================================================================
     SCENE 3: HEART TREE
     ========================================================================== */
  (() => {
    const scene = $("#scene-3");
    const treeSvg = $("#s3-tree-svg");
    const crownCanvas = $("#s3-hearts-canvas");
    const driftCanvas = $("#s3-drift-canvas");
    const linesWrap = $("#s3-lines");
    const cursorEl = $("#s3-cursor");
    const continueBtn = $("#s3-continue");

    let timers = [];
    let crownRaf = null;
    let driftRaf = null;
    let driftHearts = [];

    function clearAll() {
      timers.forEach((t) => clearTimeout(t));
      timers = [];
      if (crownRaf) cancelAnimationFrame(crownRaf);
      if (driftRaf) cancelAnimationFrame(driftRaf);
      crownRaf = null;
      driftRaf = null;
    }

    function generateCrownHearts(w, h) {
      const count = prefersReducedMotion ? 110 : isSmallScreen() ? 165 : 270;
      const palette = [
        "#e83e72",
        "#c2185b",
        "#f66d98",
        "#ff9bb9",
        "#f8c3d2",
        "#e0a83a",
        "#f6d26d",
        "#ffd6b5",
      ];

      // Center the heart crown precisely over the tree branches
      const svgRect = treeSvg.getBoundingClientRect();
      const stageRect = crownCanvas.getBoundingClientRect();
      const cx = svgRect.left - stageRect.left + svgRect.width * 0.5;
      const cy = svgRect.top - stageRect.top + svgRect.height * 0.34;
      const scale = Math.min(svgRect.width, svgRect.height) * 0.0255;

      const pts = [];
      let attempts = 0;
      while (pts.length < count && attempts < count * 40) {
        attempts++;
        // Sample inside bounding box and accept inside parametric heart
        const u = (Math.random() * 2 - 1) * 1.18;
        const v = (Math.random() * 2 - 1) * 1.18;
        // Implicit heart formula (oriented upright)
        const a = u * u + v * v - 1;
        const inside = a * a * a - u * u * v * v * v <= 0;
        if (inside) {
          const distFromCenter = Math.hypot(u, v);
          pts.push({
            x: cx + u * scale * 15.6,
            y: cy - v * scale * 14.8,
            size: 5.5 + Math.random() * 7.8 + (distFromCenter < 0.55 ? 2 : 0),
            color: palette[Math.floor(Math.random() * palette.length)],
            rot: (Math.random() - 0.5) * 0.65,
            delay: pts.length * (prefersReducedMotion ? 2 : 12) + Math.random() * 140,
            swayPhase: Math.random() * Math.PI * 2,
          });
        }
      }
      // Sort loosely from inner/bottom up so it blooms naturally
      pts.sort((a, b) => b.y - a.y + (Math.random() - 0.5) * 70);
      pts.forEach((p, idx) => {
        p.delay = idx * (prefersReducedMotion ? 1.5 : 10.5);
      });
      return pts;
    }

    function animateCrown(token) {
      const { ctx, w, h } = scaleCanvas(crownCanvas);
      const hearts = generateCrownHearts(w, h);
      const start = performance.now();

      function frame(now) {
        if (token !== transitionToken) return;
        const elapsed = now - start;
        ctx.clearRect(0, 0, w, h);

        let done = true;
        for (const p of hearts) {
          const localT = (elapsed - p.delay) / 360;
          if (localT <= 0) {
            done = false;
            continue;
          }
          const t = Math.min(1, localT);
          // Back-out pop easing
          const c1 = 1.70158;
          const c3 = c1 + 1;
          const popScale =
            t < 1 ? 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2) : 1;
          if (t < 1) done = false;

          const sway = prefersReducedMotion ? 0 : Math.sin(elapsed * 0.0016 + p.swayPhase) * 2.2;
          drawMiniHeart(
            ctx,
            p.x + sway,
            p.y,
            p.size * Math.max(0.01, popScale),
            p.color,
            p.rot + sway * 0.02,
            Math.min(0.95, t * 1.4)
          );
        }

        if (!done || !prefersReducedMotion) {
          crownRaf = requestAnimationFrame(frame);
        }
      }
      crownRaf = requestAnimationFrame(frame);
    }

    function animateDriftingHearts(token) {
      const { ctx, w, h } = scaleCanvas(driftCanvas);
      const palette = ["#e83e72", "#ff9bb9", "#e0a83a", "#f8c3d2"];
      const maxDrift = prefersReducedMotion ? 0 : isSmallScreen() ? 8 : 15;
      driftHearts = [];

      function spawn() {
        return {
          x: w * (0.38 + Math.random() * 0.56),
          y: h * (0.14 + Math.random() * 0.25),
          vx: -0.45 - Math.random() * 0.55,
          vy: 0.55 + Math.random() * 0.75,
          size: 5 + Math.random() * 6,
          rot: (Math.random() - 0.5) * 1.2,
          phase: Math.random() * Math.PI * 2,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 0.85,
        };
      }

      for (let i = 0; i < maxDrift; i++) {
        const p = spawn();
        p.y = Math.random() * h;
        driftHearts.push(p);
      }

      function frame(now) {
        if (token !== transitionToken) return;
        ctx.clearRect(0, 0, w, h);
        for (let i = 0; i < driftHearts.length; i++) {
          const p = driftHearts[i];
          p.x += p.vx + Math.sin(now * 0.0014 + p.phase) * 0.55;
          p.y += p.vy;
          p.rot += 0.012;
          if (p.y > h + 20 || p.x < -20) {
            driftHearts[i] = spawn();
          }
          drawMiniHeart(ctx, p.x, p.y, p.size, p.color, p.rot, p.alpha);
        }
        driftRaf = requestAnimationFrame(frame);
      }

      if (maxDrift > 0) driftRaf = requestAnimationFrame(frame);
    }

    async function typeCardLines(token) {
      linesWrap.innerHTML = "";
      cursorEl.classList.remove("is-done");
      const lines = CFG.SCENE_3.lines || [];

      for (let i = 0; i < lines.length; i++) {
        if (token !== transitionToken) return;
        const lineEl = document.createElement("div");
        lineEl.className = "s3-line";
        linesWrap.appendChild(lineEl);

        const text = lines[i];
        if (prefersReducedMotion) {
          lineEl.textContent = text;
        } else {
          for (let c = 0; c < text.length; c++) {
            if (token !== transitionToken) return;
            lineEl.textContent += text[c];
            await sleep(i === 1 ? 75 : 44);
          }
        }
        await sleep(prefersReducedMotion ? 100 : 320);
      }

      if (token !== transitionToken) return;
      cursorEl.classList.add("is-done");
      continueBtn.classList.remove("is-hidden");

      timers.push(
        setTimeout(() => {
          if (token === transitionToken) goToScene("scene-4");
        }, 3800)
      );
    }

    function drawTreeStrokes() {
      const paths = $$(".tree-stroke", treeSvg);
      paths.forEach((p, idx) => {
        const len = p.getTotalLength();
        p.style.transition = "none";
        p.style.strokeDasharray = `${len}`;
        p.style.strokeDashoffset = `${len}`;

        const delay = prefersReducedMotion
          ? 0
          : p.classList.contains("trunk-main")
          ? 40
          : p.classList.contains("trunk-root-l") || p.classList.contains("trunk-root-r")
          ? 80
          : p.className.baseVal.includes("branch")
          ? 460 + (idx % 4) * 90
          : 780 + (idx % 4) * 80;

        const dur = prefersReducedMotion ? 0.15 : p.classList.contains("trunk-main") ? 0.85 : 0.65;

        requestAnimationFrame(() => {
          timers.push(
            setTimeout(() => {
              p.style.transition = `stroke-dashoffset ${dur}s cubic-bezier(0.22, 1, 0.36, 1)`;
              p.style.strokeDashoffset = "0";
            }, delay)
          );
        });
      });
    }

    continueBtn.addEventListener("click", () => goToScene("scene-4"));
    scene.addEventListener("click", (e) => {
      if (e.target === continueBtn) return;
      if (!continueBtn.classList.contains("is-hidden")) goToScene("scene-4");
    });

    sceneHooks["scene-3"] = (token) => {
      clearAll();
      continueBtn.classList.add("is-hidden");
      linesWrap.innerHTML = "";
      cursorEl.classList.remove("is-done");

      drawTreeStrokes();

      timers.push(
        setTimeout(() => {
          if (token !== transitionToken) return;
          animateCrown(token);
          animateDriftingHearts(token);
        }, prefersReducedMotion ? 80 : 760)
      );

      timers.push(
        setTimeout(() => {
          if (token !== transitionToken) return;
          typeCardLines(token);
        }, prefersReducedMotion ? 120 : 950)
      );
    };

    sceneCleanups["scene-3"] = clearAll;
  })();

  /* ==========================================================================
     SCENE 4: GIFT BOX (3D open + butterfly explosion!)
     ========================================================================== */
  (() => {
    const scene = $("#scene-4");
    const giftBtn = $("#s4-gift-btn");
    const popCanvas = $("#s4-pop-canvas");
    const butterflyLayer = $("#s4-butterfly-layer");
    let opened = false;
    let canSkip = false;
    let rafId = null;
    let nextTimer = null;
    let skipTimer = null;

    // Interactive 3D rotation following cursor/finger before opening
    const cubeEl = giftBtn.querySelector(".gift-3d");
    scene.addEventListener("pointermove", (e) => {
      if (opened || prefersReducedMotion || !cubeEl) return;
      const rect = giftBtn.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const ry = Math.max(-48, Math.min(28, -24 + ((e.clientX - cx) / window.innerWidth) * 76));
      const rx = Math.max(-34, Math.min(-6, -18 - ((e.clientY - cy) / window.innerHeight) * 28));
      cubeEl.style.setProperty("--rx", `${rx.toFixed(1)}deg`);
      cubeEl.style.setProperty("--ry", `${ry.toFixed(1)}deg`);
    });
    scene.addEventListener("pointerleave", () => {
      cubeEl?.style.setProperty("--rx", "-18deg");
      cubeEl?.style.setProperty("--ry", "-28deg");
    });

    function spawnGiftBurst() {
      const { ctx, w, h } = scaleCanvas(popCanvas);
      const rect = giftBtn.getBoundingClientRect();
      const sRect = popCanvas.getBoundingClientRect();
      const ox = rect.left - sRect.left + rect.width * 0.5;
      const oy = rect.top - sRect.top + rect.height * 0.42;

      const palette = ["#e83e72", "#ffd6e5", "#e0a83a", "#ffe089", "#ff8ab0", "#fff", "#d6a4ff"];
      const count = prefersReducedMotion ? 14 : isSmallScreen() ? 36 : 64;
      const parts = [];
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.88 + Math.random() * Math.PI * 0.76;
        const spd = 4.5 + Math.random() * 9.5;
        parts.push({
          x: ox + (Math.random() - 0.5) * 48,
          y: oy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2.8,
          size: 5 + Math.random() * 9,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 0.14,
          color: palette[Math.floor(Math.random() * palette.length)],
          isHeart: Math.random() > 0.35,
          alpha: 1,
        });
      }

      const start = performance.now();
      function frame(now) {
        ctx.clearRect(0, 0, w, h);
        let alive = 0;
        for (const p of parts) {
          p.vy += 0.18;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vrot;
          p.alpha -= 0.011;
          if (p.alpha > 0.02) {
            alive++;
            if (p.isHeart) {
              drawMiniHeart(ctx, p.x, p.y, p.size, p.color, p.rot, p.alpha);
            } else {
              ctx.save();
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rot);
              ctx.globalAlpha = p.alpha;
              ctx.fillStyle = p.color;
              ctx.fillRect(-p.size * 0.4, -p.size * 0.4, p.size * 0.8, p.size * 0.8);
              ctx.restore();
            }
          }
        }
        if (alive > 0 && now - start < 2900) {
          rafId = requestAnimationFrame(frame);
        } else {
          ctx.clearRect(0, 0, w, h);
          rafId = null;
        }
      }
      rafId = requestAnimationFrame(frame);
    }

    giftBtn.addEventListener("click", () => {
      if (opened) return;
      opened = true;
      AudioCtrl.startOnFirstTap();
      giftBtn.style.setProperty("--rx", "0deg");
      giftBtn.style.setProperty("--ry", "0deg");
      giftBtn.classList.add("is-opening");

      const rect = giftBtn.getBoundingClientRect();
      const sRect = butterflyLayer.getBoundingClientRect();
      const ox = rect.left - sRect.left + rect.width * 0.5;
      const oy = rect.top - sRect.top + rect.height * 0.44;

      spawnGiftBurst();
      launchButterflyBurst(butterflyLayer, ox, oy);

      skipTimer = setTimeout(() => {
        canSkip = true;
      }, 950);

      nextTimer = setTimeout(() => {
        goToScene("scene-5");
      }, prefersReducedMotion ? 750 : 3450);
    });

    scene.addEventListener("click", () => {
      if (opened && canSkip) {
        goToScene("scene-5");
      }
    });

    sceneHooks["scene-4"] = () => {
      opened = false;
      canSkip = false;
      clearTimeout(nextTimer);
      clearTimeout(skipTimer);
      if (rafId) cancelAnimationFrame(rafId);
      giftBtn.classList.remove("is-opening");
      cubeEl?.style.setProperty("--rx", "-18deg");
      cubeEl?.style.setProperty("--ry", "-28deg");
      butterflyLayer.innerHTML = "";
      const { ctx, w, h } = scaleCanvas(popCanvas);
      ctx.clearRect(0, 0, w, h);
    };

    sceneCleanups["scene-4"] = () => {
      clearTimeout(nextTimer);
      clearTimeout(skipTimer);
      if (rafId) cancelAnimationFrame(rafId);
      butterflyLayer.innerHTML = "";
    };
  })();

  /* ==========================================================================
     SCENE 5: ROSE SHOWER (~150 layered roses + 3D butterflies)
     ========================================================================== */
  (() => {
    const scene = $("#scene-5");
    const canvas = $("#s5-rose-canvas");
    const butterflyLayer = $("#s5-butterfly-layer");
    const whisper = $("#s5-whisper");
    const continueBtn = $("#s5-continue");

    let rafId = null;
    let timers = [];
    const clearTimers = () => {
      timers.forEach((t) => clearTimeout(t));
      timers = [];
    };

    const ROSE_THEMES = [
      { outer: "#e83e72", mid: "#f6789f", inner: "#ffd4e3", core: "#c2185b" }, // pink
      { outer: "#f28da8", mid: "#ffb5ca", inner: "#ffe8ef", core: "#d83c6b" }, // blush pink
      { outer: "#f79c82", mid: "#ffc0a8", inner: "#ffe9de", core: "#d96a56" }, // peach
      { outer: "#f2dadf", mid: "#fff2f5", inner: "#ffffff", core: "#e6a3b5" }, // white-rose
    ];

    function drawRose(ctx, x, y, r, theme, rot, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

      // Tiny sage leaves behind rose
      ctx.fillStyle = "#7a9c6e";
      for (const ang of [-2.4, 0.7]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(r * 0.9, 0, r * 0.45, r * 0.22, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Outer petals ring
      ctx.fillStyle = theme.outer;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.56, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mid petals ring
      ctx.fillStyle = theme.mid;
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5 + 0.35;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner spiral highlight
      ctx.fillStyle = theme.inner;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();

      // Core swirl
      ctx.strokeStyle = theme.core;
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0.2, Math.PI * 1.65);
      ctx.stroke();

      ctx.restore();
    }

    function startShower(token) {
      const { ctx, w, h } = scaleCanvas(canvas);
      const count = prefersReducedMotion ? 42 : isSmallScreen() ? 98 : 155;
      const roses = [];

      for (let i = 0; i < count; i++) {
        const r = (isSmallScreen() ? 15 : 18) + Math.random() * (isSmallScreen() ? 22 : 28);
        roses.push({
          x: Math.random() * w,
          y: -r * 1.5 - Math.random() * h * 0.72,
          targetY: Math.random() * (h + r),
          vy: 2.8 + Math.random() * 4.4,
          swayAmp: 10 + Math.random() * 20,
          swayFreq: 0.0016 + Math.random() * 0.0018,
          phase: Math.random() * Math.PI * 2,
          r,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.032,
          theme: ROSE_THEMES[Math.floor(Math.random() * ROSE_THEMES.length)],
          clearDelay: Math.random() * 520,
          alpha: 1,
          settled: false,
        });
      }

      const clearStart = prefersReducedMotion ? 1600 : 2850;
      const startTime = performance.now();

      function frame(now) {
        if (token !== transitionToken) return;
        const elapsed = now - startTime;
        ctx.clearRect(0, 0, w, h);

        let visible = 0;
        for (const p of roses) {
          if (elapsed < clearStart) {
            p.y += p.vy;
            if (p.y > h + p.r * 1.6) {
              // Recycle during cover phase so screen stays richly blanketed
              if (elapsed < clearStart - 600) {
                p.y = -p.r * 2;
                p.x = Math.random() * w;
              }
            }
            p.rot += p.vrot;
            visible++;
          } else {
            // Clear away gracefully downward with fade
            const cElapsed = elapsed - clearStart - p.clearDelay;
            if (cElapsed > 0) {
              p.y += p.vy * 1.65 + 2.4;
              p.alpha = Math.max(0, 1 - cElapsed / 1100);
            }
            if (p.alpha > 0.02 && p.y < h + p.r * 2.5) visible++;
          }

          const sway = prefersReducedMotion ? 0 : Math.sin(now * p.swayFreq + p.phase) * p.swayAmp;
          drawRose(ctx, p.x + sway, p.y, p.r, p.theme, p.rot, p.alpha);
        }

        if (visible > 0 && elapsed < clearStart + 2100) {
          rafId = requestAnimationFrame(frame);
        } else {
          ctx.clearRect(0, 0, w, h);
          rafId = null;
        }
      }

      rafId = requestAnimationFrame(frame);

      timers.push(
        setTimeout(() => {
          if (token !== transitionToken) return;
          whisper.classList.add("is-visible");
          continueBtn.classList.remove("is-hidden");
        }, prefersReducedMotion ? 200 : 1200)
      );

      timers.push(
        setTimeout(() => {
          if (token === transitionToken) goToScene("scene-6");
        }, prefersReducedMotion ? 2600 : 4950)
      );
    }

    continueBtn.addEventListener("click", () => goToScene("scene-6"));
    scene.addEventListener("click", () => {
      if (!continueBtn.classList.contains("is-hidden")) goToScene("scene-6");
    });

    sceneHooks["scene-5"] = (token) => {
      clearTimers();
      if (rafId) cancelAnimationFrame(rafId);
      whisper.classList.remove("is-visible");
      continueBtn.classList.add("is-hidden");
      startShower(token);
      launchAmbientButterflies(butterflyLayer, isSmallScreen() ? 9 : 14);
    };

    sceneCleanups["scene-5"] = () => {
      clearTimers();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      butterflyLayer.innerHTML = "";
    };
  })();

  /* ==========================================================================
     SCENE 6: FROM ME TO YOU
     ========================================================================== */
  (() => {
    const scene = $("#scene-6");
    const continueBtn = $("#s6-continue");
    let timers = [];
    const clearTimers = () => {
      timers.forEach((t) => clearTimeout(t));
      timers = [];
    };

    continueBtn.addEventListener("click", () => goToScene("scene-7"));
    scene.addEventListener("click", (e) => {
      if (e.target === continueBtn) return;
      if (!continueBtn.classList.contains("is-hidden")) goToScene("scene-7");
    });

    sceneHooks["scene-6"] = (token) => {
      clearTimers();
      scene.classList.remove("is-revealed");
      continueBtn.classList.add("is-hidden");

      requestAnimationFrame(() => {
        timers.push(
          setTimeout(() => {
            if (token !== transitionToken) return;
            scene.classList.add("is-revealed");
          }, 80)
        );
      });

      timers.push(
        setTimeout(() => {
          if (token !== transitionToken) return;
          continueBtn.classList.remove("is-hidden");
        }, prefersReducedMotion ? 250 : 1400)
      );

      timers.push(
        setTimeout(() => {
          if (token === transitionToken) goToScene("scene-7");
        }, prefersReducedMotion ? 3200 : 5400)
      );
    };

    sceneCleanups["scene-6"] = clearTimers;
  })();

  /* ==========================================================================
     SCENE 7: PHOTO COLLAGE (all photos in CONFIG.PHOTOS)
     ========================================================================== */
  (() => {
    const grid = $("#s7-grid");
    const enterBtn = $("#s7-enter-btn");
    const TILTS = [-4.2, 3.1, -2.4, 4.4, 2.8, -3.8, 3.5, -2.6];
    let timers = [];
    const clearTimers = () => {
      timers.forEach((t) => clearTimeout(t));
      timers = [];
    };

    function buildCollage() {
      grid.innerHTML = "";
      const photos = CFG.PHOTOS || [];
      photos.forEach((photo, idx) => {
        const card = document.createElement("figure");
        card.className = "polaroid";
        card.setAttribute("role", "listitem");
        card.style.setProperty("--tilt", `${TILTS[idx % TILTS.length]}deg`);
        card.style.setProperty("--tape-rot", `${(idx % 2 === 0 ? -1 : 1) * (2 + (idx % 3))}deg`);
        card.style.margin = "0";

        const frame = document.createElement("div");
        frame.className = "polaroid-frame";
        frame.appendChild(createSafePhotoEl(photo, idx));

        const cap = document.createElement("figcaption");
        cap.className = "polaroid-caption";
        cap.textContent = photo.caption || "";

        card.appendChild(frame);
        card.appendChild(cap);

        // Live per-card 3D cursor tilt
        card.addEventListener("pointermove", (e) => {
          if (prefersReducedMotion) return;
          const r = card.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width - 0.5) * 20;
          const py = -((e.clientY - r.top) / r.height - 0.5) * 18;
          card.style.setProperty("--px", `${px.toFixed(1)}deg`);
          card.style.setProperty("--py", `${py.toFixed(1)}deg`);
        });
        card.addEventListener("pointerleave", () => {
          card.style.setProperty("--px", "0deg");
          card.style.setProperty("--py", "0deg");
        });

        grid.appendChild(card);
      });
    }

    buildCollage();

    enterBtn.addEventListener("click", () => goToScene("scene-8"));

    sceneHooks["scene-7"] = (token) => {
      clearTimers();
      enterBtn.classList.add("is-hidden");
      const cards = $$(".polaroid", grid);
      cards.forEach((c) => c.classList.remove("is-in"));

      const step = prefersReducedMotion ? 30 : cards.length > 20 ? 85 : cards.length > 10 ? 110 : 210;
      cards.forEach((c, idx) => {
        timers.push(
          setTimeout(() => {
            if (token !== transitionToken) return;
            c.classList.add("is-in");
          }, 180 + idx * step)
        );
      });

      timers.push(
        setTimeout(() => {
          if (token !== transitionToken) return;
          enterBtn.classList.remove("is-hidden");
        }, 240 + cards.length * step + 180)
      );
    };

    sceneCleanups["scene-7"] = clearTimers;
  })();

  /* ==========================================================================
     SCENE 8: MUSEUM DOOR (knock 3 times -> 3D swing open -> Room 1)
     ========================================================================== */
  (() => {
    const scene = $("#scene-8");
    const doorBtn = $("#s8-door-btn");
    const dots = $$(".s8-dot", $("#s8-knock-dots"));
    const ripple = $("#s8-ripple");
    const status = $("#s8-status");
    let knocks = 0;
    let open = false;
    let advanceTimer = null;

    function triggerKnock(token) {
      if (open) return;
      AudioCtrl.startOnFirstTap();
      playSoftKnock();

      knocks++;
      dots.forEach((d, i) => d.classList.toggle("is-filled", i < knocks));

      // Door shake & ring swing
      doorBtn.classList.remove("is-knocking");
      ripple.classList.remove("is-pop");
      void doorBtn.offsetWidth;
      doorBtn.classList.add("is-knocking");
      ripple.classList.add("is-pop");

      if (knocks < 3) {
        const msgs = CFG.SCENE_8.knocksLeft || [];
        status.textContent = msgs[knocks - 1] || "";
      } else {
        open = true;
        status.textContent = "";
        scene.classList.add("is-open");
        advanceTimer = setTimeout(() => {
          if (token === transitionToken) goToScene("scene-9");
        }, prefersReducedMotion ? 1100 : 2250);
      }
    }

    doorBtn.addEventListener("click", () => triggerKnock(transitionToken));
    scene.addEventListener("click", (e) => {
      if (open && e.target !== doorBtn) {
        goToScene("scene-9");
      }
    });

    sceneHooks["scene-8"] = () => {
      knocks = 0;
      open = false;
      clearTimeout(advanceTimer);
      scene.classList.remove("is-open");
      doorBtn.classList.remove("is-knocking");
      ripple.classList.remove("is-pop");
      dots.forEach((d) => d.classList.remove("is-filled"));
      status.textContent = "";
    };

    sceneCleanups["scene-8"] = () => {
      clearTimeout(advanceTimer);
    };
  })();

  /* ==========================================================================
     SCENE 9: ROOM 1 — SCRATCH PHOTO (canvas gold foil, auto-reveal at 60%)
     ========================================================================== */
  (() => {
    const photoLayer = $("#s9-photo-layer");
    const scratchCanvas = $("#s9-scratch-canvas");
    const captionEl = $("#s9-caption");
    const clearedNote = $("#s9-cleared-note");
    const prevBtn = $("#s9-prev");
    const nextPhotoBtn = $("#s9-next-photo");
    const nextRoomBtn = $("#s9-next-room");

    const photos = CFG.SCRATCH_PHOTOS || CFG.PHOTOS || [];
    const revealedSet = new Set();
    let activeIdx = 0;
    let scratching = false;
    let lastPt = null;
    let strokeCount = 0;
    let isCurrentCleared = false;

    function paintGoldFoil() {
      const { ctx, w, h } = scaleCanvas(scratchCanvas);
      ctx.globalCompositeOperation = "source-over";
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#d49b2d");
      grad.addColorStop(0.28, "#f9df8a");
      grad.addColorStop(0.55, "#c98b1e");
      grad.addColorStop(0.8, "#f6d67a");
      grad.addColorStop(1, "#aa7314");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle brushed metallic shimmer
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1.5;
      for (let i = -h; i < w + h; i += 14) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - h * 0.4, h);
        ctx.stroke();
      }

      // Soft sparkles
      ctx.fillStyle = "rgba(255, 255, 240, 0.5)";
      for (let i = 0; i < 34; i++) {
        const sx = Math.random() * w;
        const sy = Math.random() * h;
        ctx.beginPath();
        ctx.arc(sx, sy, 1 + Math.random() * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Embossed prompt
      ctx.fillStyle = "rgba(61, 12, 36, 0.55)";
      ctx.font = 'bold 20px "Patrick Hand", cursive';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Scratch here", w / 2, h / 2);
    }

    function checkClearedPercent() {
      if (isCurrentCleared) return;
      const w = scratchCanvas.width;
      const h = scratchCanvas.height;
      if (w === 0 || h === 0) return;
      const ctx = scratchCanvas.getContext("2d");
      const data = ctx.getImageData(0, 0, w, h).data;
      let cleared = 0;
      let total = 0;
      const step = 16; // sample stride for 60fps
      for (let i = 3; i < data.length; i += 4 * step) {
        total++;
        if (data[i] < 128) cleared++;
      }
      if (total > 0 && cleared / total >= 0.6) {
        isCurrentCleared = true;
        revealedSet.add(activeIdx);
        scratchCanvas.classList.add("is-revealed");
        clearedNote.textContent = CFG.SCENE_9.clearedNote;
      }
    }

    function scratchAt(clientX, clientY) {
      if (isCurrentCleared) return;
      const rect = scratchCanvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const ctx = scratchCanvas.getContext("2d");
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = isSmallScreen() ? 42 : 48;

      ctx.beginPath();
      if (lastPt) {
        ctx.moveTo(lastPt.x, lastPt.y);
        ctx.lineTo(x, y);
      } else {
        ctx.moveTo(x, y);
        ctx.lineTo(x + 0.1, y + 0.1);
      }
      ctx.stroke();

      lastPt = { x, y };
      strokeCount++;
      if (strokeCount % 6 === 0) {
        checkClearedPercent();
      }
    }

    function loadPhoto(idx) {
      if (photos.length === 0) return;
      activeIdx = (idx + photos.length) % photos.length;
      const photo = photos[activeIdx];
      photoLayer.innerHTML = "";
      photoLayer.appendChild(createSafePhotoEl(photo, activeIdx));
      captionEl.textContent = `${activeIdx + 1} / ${photos.length} · ${photo.caption || ""}`;

      if (revealedSet.has(activeIdx)) {
        isCurrentCleared = true;
        scratchCanvas.classList.add("is-revealed");
        clearedNote.textContent = CFG.SCENE_9.clearedNote;
      } else {
        isCurrentCleared = false;
        scratchCanvas.classList.remove("is-revealed");
        clearedNote.textContent = "";
        requestAnimationFrame(paintGoldFoil);
      }
    }

    scratchCanvas.addEventListener("pointerdown", (e) => {
      if (isCurrentCleared) return;
      scratching = true;
      lastPt = null;
      scratchCanvas.setPointerCapture?.(e.pointerId);
      scratchAt(e.clientX, e.clientY);
    });
    scratchCanvas.addEventListener("pointermove", (e) => {
      if (!scratching) return;
      scratchAt(e.clientX, e.clientY);
    });
    const endScratch = (e) => {
      if (!scratching) return;
      scratching = false;
      lastPt = null;
      scratchCanvas.releasePointerCapture?.(e.pointerId);
      checkClearedPercent();
    };
    scratchCanvas.addEventListener("pointerup", endScratch);
    scratchCanvas.addEventListener("pointercancel", endScratch);

    prevBtn.addEventListener("click", () => loadPhoto(activeIdx - 1));
    nextPhotoBtn.addEventListener("click", () => loadPhoto(activeIdx + 1));
    nextRoomBtn.addEventListener("click", () => goToScene("scene-10"));

    sceneHooks["scene-9"] = () => {
      loadPhoto(activeIdx);
    };
  })();

  /* ==========================================================================
     SCENE 10: ROOM 2 — 3x3 PHOTO PUZZLE (tap to swap + drag + Solve fallback)
     ========================================================================== */
  (() => {
    const board = $("#s10-board");
    const movesEl = $("#s10-moves");
    const timeEl = $("#s10-time");
    const solvedMsg = $("#s10-solved-msg");
    const solveBtn = $("#s10-solve-btn");
    const nextBtn = $("#s10-next-room");
    const confettiCanvas = $("#s10-confetti-canvas");

    let order = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    let moves = 0;
    let seconds = 0;
    let timerId = null;
    let selectedSlot = null;
    let solved = false;
    let dragSlot = null;
    let stopConfetti = null;
    let sourceCanvas = null;

    function buildFallbackArtCanvas() {
      const c = document.createElement("canvas");
      c.width = 600;
      c.height = 600;
      const ctx = c.getContext("2d");

      // Rich sunset-to-plum artistic gradient so every 3x3 tile is unique & fun to solve
      const bg = ctx.createLinearGradient(0, 0, 600, 600);
      bg.addColorStop(0, "#ffe4b5");
      bg.addColorStop(0.35, "#ff99b8");
      bg.addColorStop(0.72, "#d8336e");
      bg.addColorStop(1, "#4a102b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 600, 600);

      // Crescent golden arch halo
      ctx.strokeStyle = "rgba(255, 232, 160, 0.72)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(300, 300, 210, 0, Math.PI * 2);
      ctx.stroke();

      // Big centered glowing birthday star
      ctx.save();
      ctx.translate(300, 300);
      const sg = ctx.createRadialGradient(-30, -40, 15, 0, 0, 190);
      sg.addColorStop(0, "#fff8dc");
      sg.addColorStop(0.45, "#f3bd4b");
      sg.addColorStop(1, "#c2185b");
      ctx.fillStyle = sg;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? 168 : 76;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Corner botanical stars
      ctx.fillStyle = "#ffe69e";
      const stars = [
        [95, 92, 18], [506, 104, 14], [108, 498, 12], [492, 488, 20],
        [190, 82, 8], [430, 520, 9],
      ];
      for (const [sx, sy, sr] of stars) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Diagonal ribbon flourish
      ctx.strokeStyle = "rgba(255, 248, 232, 0.45)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(40, 540);
      ctx.quadraticCurveTo(300, 390, 560, 140);
      ctx.stroke();

      return c;
    }

    function loadSourceImage() {
      return new Promise((resolve) => {
        const idx = CFG.SCENE_10.puzzlePhotoIndex || 0;
        const photo = (CFG.PHOTOS || [])[idx];
        if (!photo || !photo.src) {
          resolve(buildFallbackArtCanvas());
          return;
        }
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas");
          c.width = 600;
          c.height = 600;
          const ctx = c.getContext("2d");
          // Cover crop
          const scale = Math.max(600 / img.width, 600 / img.height);
          const sw = 600 / scale;
          const sh = 600 / scale;
          const sx = (img.width - sw) / 2;
          const sy = (img.height - sh) / 2;
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 600, 600);
          resolve(c);
        };
        img.onerror = () => resolve(buildFallbackArtCanvas());
        img.src = photo.src;
      });
    }

    function formatTime(sec) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m}:${String(s).padStart(2, "0")}`;
    }

    function isSolvedOrder(arr) {
      return arr.every((val, i) => val === i);
    }

    function shuffleOrder() {
      const arr = [0, 1, 2, 3, 4, 5, 6, 7, 8];
      do {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
      } while (isSolvedOrder(arr));
      return arr;
    }

    function renderBoard() {
      if (!sourceCanvas) return;
      board.innerHTML = "";
      board.classList.toggle("is-solved", solved);

      order.forEach((pieceIdx, slotIdx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "s10-tile" + (selectedSlot === slotIdx ? " is-selected" : "");
        btn.dataset.slot = String(slotIdx);
        btn.setAttribute("role", "gridcell");
        btn.setAttribute("aria-label", `Puzzle piece ${slotIdx + 1}`);

        const tileCanvas = document.createElement("canvas");
        tileCanvas.width = 200;
        tileCanvas.height = 200;
        const ctx = tileCanvas.getContext("2d");
        const px = (pieceIdx % 3) * 200;
        const py = Math.floor(pieceIdx / 3) * 200;
        ctx.drawImage(sourceCanvas, px, py, 200, 200, 0, 0, 200, 200);
        btn.appendChild(tileCanvas);

        btn.addEventListener("pointerdown", (e) => {
          if (solved) return;
          dragSlot = slotIdx;
          btn._downAt = { x: e.clientX, y: e.clientY };
        });

        btn.addEventListener("click", () => {
          if (solved) return;
          if (selectedSlot === null) {
            selectedSlot = slotIdx;
            renderBoard();
          } else if (selectedSlot === slotIdx) {
            selectedSlot = null;
            renderBoard();
          } else {
            swapSlots(selectedSlot, slotIdx);
          }
        });

        board.appendChild(btn);
      });
    }

    board.addEventListener("pointerup", (e) => {
      if (solved || dragSlot === null) return;
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".s10-tile");
      const fromSlot = dragSlot;
      dragSlot = null;
      if (target && board.contains(target)) {
        const toSlot = Number(target.dataset.slot);
        if (!Number.isNaN(toSlot) && toSlot !== fromSlot) {
          swapSlots(fromSlot, toSlot);
        }
      }
    });

    function markSolved() {
      solved = true;
      selectedSlot = null;
      clearInterval(timerId);
      timerId = null;
      solvedMsg.textContent = CFG.SCENE_10.solvedMessage;
      solveBtn.classList.add("is-hidden");
      nextBtn.classList.remove("is-hidden");
      renderBoard();
      if (stopConfetti) stopConfetti();
      stopConfetti = fireConfetti(confettiCanvas);
    }

    function swapSlots(a, b) {
      [order[a], order[b]] = [order[b], order[a]];
      selectedSlot = null;
      moves++;
      movesEl.textContent = String(moves);
      if (isSolvedOrder(order)) {
        markSolved();
      } else {
        renderBoard();
      }
    }

    solveBtn.addEventListener("click", () => {
      if (solved) return;
      order = [0, 1, 2, 3, 4, 5, 6, 7, 8];
      markSolved();
    });

    nextBtn.addEventListener("click", () => goToScene("scene-11"));

    sceneHooks["scene-10"] = async (token) => {
      clearInterval(timerId);
      if (stopConfetti) stopConfetti();
      solved = false;
      moves = 0;
      seconds = 0;
      selectedSlot = null;
      movesEl.textContent = "0";
      timeEl.textContent = "0:00";
      solvedMsg.textContent = "";
      solveBtn.classList.remove("is-hidden");
      nextBtn.classList.add("is-hidden");

      if (!sourceCanvas) {
        sourceCanvas = await loadSourceImage();
      }
      if (token !== transitionToken) return;

      order = shuffleOrder();
      renderBoard();

      timerId = setInterval(() => {
        if (token !== transitionToken || solved) return;
        seconds++;
        timeEl.textContent = formatTime(seconds);
      }, 1000);
    };

    sceneCleanups["scene-10"] = () => {
      clearInterval(timerId);
      if (stopConfetti) stopConfetti();
    };
  })();

  /* ==========================================================================
     SCENE 11: ROOM 3 — LETTER & VOICE NOTE
     ========================================================================== */
  (() => {
    const stage = $("#s11-stage");
    const sealBtn = $("#s11-seal-btn");
    const parasWrap = $("#s11-paragraphs");
    const nextBtn = $("#s11-next-room");

    const voicePlayer = $("#s11-voice-player");
    const voiceAudio = $("#voice-audio");
    const voicePlayBtn = $("#voice-play-btn");
    const voiceCountdown = $("#voice-countdown");
    const voiceSeek = $("#voice-seek");

    let opened = false;
    let voiceAvailable = Boolean(CFG.AUDIO && CFG.AUDIO.voice);
    let openTimer = null;

    // Populate letter paragraphs from CONFIG
    parasWrap.innerHTML = "";
    (CFG.SCENE_11.letterParagraphs || []).forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      parasWrap.appendChild(p);
    });

    function fmtSec(s) {
      if (!Number.isFinite(s) || s < 0) return "--:--";
      const m = Math.floor(s / 60);
      const r = Math.floor(s % 60);
      return `${m}:${String(r).padStart(2, "0")}`;
    }

    // Configure voice note player (exact original voice untouched!)
    if (CFG.AUDIO && CFG.AUDIO.voice) {
      voiceAudio.src = CFG.AUDIO.voice;
      voiceAudio.muted = false;
      voiceAudio.volume = 1;
      voiceAudio.playbackRate = 1;
      voicePlayer.classList.add("is-available");

      voiceAudio.addEventListener("loadedmetadata", () => {
        voiceAvailable = true;
        voicePlayer.classList.add("is-available");
        voiceCountdown.textContent = fmtSec(voiceAudio.duration);
      });
      voiceAudio.addEventListener("error", () => {
        voiceAvailable = false;
        voicePlayer.classList.remove("is-available");
      });
      voiceAudio.addEventListener("play", () => {
        AudioCtrl.pauseForVideo();
        voicePlayer.classList.add("is-playing");
        voicePlayBtn.setAttribute("aria-label", CFG.SCENE_11.voicePauseAria);
      });
      voiceAudio.addEventListener("pause", () => {
        voicePlayer.classList.remove("is-playing");
        voicePlayBtn.setAttribute("aria-label", CFG.SCENE_11.voicePlayAria);
        AudioCtrl.resumeAfterVideo();
      });
      voiceAudio.addEventListener("timeupdate", () => {
        const dur = voiceAudio.duration || 0;
        const left = Math.max(0, dur - voiceAudio.currentTime);
        voiceCountdown.textContent = fmtSec(left);
        if (voiceSeek && dur > 0) {
          const pct = (voiceAudio.currentTime / dur) * 100;
          voiceSeek.value = String(pct);
          voiceSeek.style.background = `linear-gradient(90deg, #ffe28c ${pct}%, rgba(255,240,220,0.22) ${pct}%)`;
        }
      });
      voiceAudio.addEventListener("ended", () => {
        voicePlayer.classList.remove("is-playing");
        voicePlayBtn.setAttribute("aria-label", CFG.SCENE_11.voicePlayAria);
        voiceCountdown.textContent = fmtSec(voiceAudio.duration);
        if (voiceSeek) {
          voiceSeek.value = "0";
          voiceSeek.style.background = "rgba(255,240,220,0.22)";
        }
        AudioCtrl.resumeAfterVideo();
      });
    }

    if (voiceSeek) {
      voiceSeek.addEventListener("input", () => {
        const dur = voiceAudio.duration || 0;
        if (dur > 0) {
          voiceAudio.currentTime = (Number(voiceSeek.value) / 100) * dur;
        }
      });
    }

    voicePlayBtn.addEventListener("click", () => {
      if (!voiceAvailable) return;
      if (voiceAudio.paused) {
        AudioCtrl.pauseForVideo();
        voiceAudio.muted = false;
        voiceAudio.volume = 1;
        voiceAudio.playbackRate = 1;
        const p = voiceAudio.play();
        p?.catch?.(() => {
          voicePlayer.classList.remove("is-playing");
        });
      } else {
        voiceAudio.pause();
      }
    });

    sealBtn.addEventListener("click", () => {
      if (opened) return;
      opened = true;
      AudioCtrl.startOnFirstTap();
      stage.classList.add("is-opened");
      openTimer = setTimeout(() => {
        stage.classList.add("is-letter-shown");
        requestAnimationFrame(() => {
          stage.classList.add("is-letter-visible");
          nextBtn.classList.remove("is-hidden");
        });
      }, prefersReducedMotion ? 160 : 880);
    });

    nextBtn.addEventListener("click", () => {
      voiceAudio.pause?.();
      voicePlayer.classList.remove("is-playing");
      goToScene("scene-12");
    });

    sceneHooks["scene-11"] = () => {
      clearTimeout(openTimer);
      opened = false;
      stage.classList.remove("is-opened", "is-letter-shown", "is-letter-visible");
      nextBtn.classList.add("is-hidden");
      voiceAudio.pause?.();
      voicePlayer.classList.remove("is-playing");
      if (voiceAvailable && Number.isFinite(voiceAudio.duration)) {
        voiceAudio.currentTime = 0;
        voiceCountdown.textContent = fmtSec(voiceAudio.duration);
      }
    };

    sceneCleanups["scene-11"] = () => {
      clearTimeout(openTimer);
      voiceAudio.pause?.();
      voicePlayer.classList.remove("is-playing");
    };
  })();

  /* ==========================================================================
     SCENE 12: ROOM 4 — PROMISES (5 checkboxes + red SEALED stamp + confetti)
     ========================================================================== */
  (() => {
    const list = $("#s12-list");
    const card = $("#s12-card");
    const stamp = $("#s12-stamp");
    const sealedNote = $("#s12-sealed-note");
    const sealBtn = $("#s12-seal-btn");
    const finishBtn = $("#s12-finish-btn");
    const confettiCanvas = $("#s12-confetti-canvas");

    let sealed = false;
    let stopConfetti = null;

    function buildPromises() {
      list.innerHTML = "";
      (CFG.SCENE_12.promises || []).forEach((text, i) => {
        const li = document.createElement("li");
        const label = document.createElement("label");
        label.className = "s12-item";

        const input = document.createElement("input");
        input.type = "checkbox";
        input.dataset.idx = String(i);
        input.addEventListener("change", updateButtonState);

        const box = document.createElement("span");
        box.className = "s12-check";
        box.setAttribute("aria-hidden", "true");
        box.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

        const span = document.createElement("span");
        span.className = "s12-text";
        span.textContent = text;

        label.appendChild(input);
        label.appendChild(box);
        label.appendChild(span);
        li.appendChild(label);
        list.appendChild(li);
      });
    }

    function updateButtonState() {
      const boxes = $$("input[type='checkbox']", list);
      const allChecked = boxes.length > 0 && boxes.every((b) => b.checked);
      sealBtn.disabled = !allChecked || sealed;
    }

    buildPromises();

    sealBtn.addEventListener("click", () => {
      if (sealed || sealBtn.disabled) return;
      sealed = true;
      sealBtn.disabled = true;
      sealBtn.classList.add("is-hidden");
      card.classList.add("is-thud");
      stamp.classList.add("is-stamped");
      sealedNote.textContent = CFG.SCENE_12.sealedNote;
      finishBtn.classList.remove("is-hidden");
      if (stopConfetti) stopConfetti();
      stopConfetti = fireConfetti(confettiCanvas, 3000);
    });

    finishBtn.addEventListener("click", () => goToScene("scene-13"));

    sceneHooks["scene-12"] = () => {
      sealed = false;
      if (stopConfetti) stopConfetti();
      card.classList.remove("is-thud");
      stamp.classList.remove("is-stamped");
      sealedNote.textContent = "";
      sealBtn.classList.remove("is-hidden");
      finishBtn.classList.add("is-hidden");
      $$("input[type='checkbox']", list).forEach((b) => {
        b.checked = false;
      });
      updateButtonState();
    };

    sceneCleanups["scene-12"] = () => {
      if (stopConfetti) stopConfetti();
    };
  })();

  /* ==========================================================================
     SCENE 13: ROOM 5 — 3D ROTATING OLD MEMORIES CAROUSEL
     ========================================================================== */
  (() => {
    const viewport = $("#s13-viewport");
    const ring = $("#s13-ring");
    const dustCanvas = $("#s13-dust-canvas");
    const butterflyLayer = $("#s13-butterfly-layer");
    const prevBtn = $("#s13-prev");
    const nextBtn = $("#s13-next");
    const counterEl = $("#s13-counter");
    const captionEl = $("#s13-caption");
    const nextRoomBtn = $("#s13-next-room");
    const lightbox = $("#s13-lightbox");
    const lbImg = $("#s13-lb-img");
    const lbCaption = $("#s13-lb-caption");
    const lbClose = $("#s13-lb-close");

    const memories = CFG.OLD_MEMORIES || [];
    const total = memories.length || 1;
    const stepDeg = 360 / total;
    let angle = 0;
    let targetAngle = 0;
    let tiltX = -5;
    let targetTiltX = -5;
    let autoSpin = true;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartAngle = 0;
    let dragStartTilt = -5;
    let dragMoved = false;
    let rafId = null;
    let dustRafId = null;
    let cards = [];

    function buildCarousel() {
      ring.innerHTML = "";
      cards = memories.map((mem, idx) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "s13-card";
        card.style.setProperty("--a", `${idx * stepDeg}deg`);
        card.setAttribute("aria-label", `Memory ${idx + 1}: ${mem.caption || ""}`);

        const img = document.createElement("img");
        img.src = mem.src;
        img.alt = mem.caption || "";
        img.loading = "eager";
        img.decoding = "async";
        if (mem.position) img.style.objectPosition = mem.position;

        card.appendChild(img);
        card.addEventListener("click", () => {
          if (dragMoved) return;
          openLightbox(mem);
        });
        ring.appendChild(card);
        return card;
      });
    }

    function openLightbox(mem) {
      lbImg.src = mem.src;
      lbImg.alt = mem.caption || "";
      lbCaption.textContent = mem.caption || "";
      lightbox.classList.add("is-open");
      lightbox.setAttribute("aria-hidden", "false");
      autoSpin = false;
    }

    function closeLightbox() {
      lightbox.classList.remove("is-open");
      lightbox.setAttribute("aria-hidden", "true");
      autoSpin = true;
    }

    lbClose.addEventListener("click", closeLightbox);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    function getFrontIndex(deg) {
      const normalized = (((-deg) % 360) + 360) % 360;
      return Math.round(normalized / stepDeg) % total;
    }

    function updateActiveCard() {
      const frontIdx = getFrontIndex(angle);
      cards.forEach((c, i) => c.classList.toggle("is-front", i === frontIdx));
      const mem = memories[frontIdx];
      if (mem) {
        counterEl.textContent = `${String(frontIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
        captionEl.textContent = mem.caption || "";
      }
    }

    function animateCarousel(token) {
      if (token !== transitionToken) return;
      if (autoSpin && !dragging && !prefersReducedMotion) {
        targetAngle -= 0.16;
      }
      angle += (targetAngle - angle) * 0.085;
      tiltX += (targetTiltX - tiltX) * 0.09;
      ring.style.setProperty("--s13-rot", `${angle.toFixed(3)}deg`);
      ring.style.setProperty("--s13-tilt-x", `${tiltX.toFixed(2)}deg`);

      // Dynamic 3D floating wave & proximity scale per card
      const nowRad = performance.now() * 0.0018;
      cards.forEach((c, i) => {
        const cardAng = ((i * stepDeg + angle) * Math.PI) / 180;
        const frontFactor = Math.max(0, Math.cos(cardAng)); // 1 in front, 0 at sides/back
        const fy = prefersReducedMotion ? 0 : Math.sin(nowRad + i * 0.65) * 9;
        const fs = 0.92 + frontFactor * 0.18;
        c.style.setProperty("--fy", `${fy.toFixed(1)}px`);
        c.style.setProperty("--fs", `${fs.toFixed(3)}`);
      });

      updateActiveCard();
      rafId = requestAnimationFrame(() => animateCarousel(token));
    }

    function startDust(token) {
      if (prefersReducedMotion) return;
      const { ctx, w, h } = scaleCanvas(dustCanvas);
      const count = isSmallScreen() ? 55 : 110;
      const cx = w / 2;
      const cy = h / 2;
      const fov = 340;
      // True 3D perspective starfield flying gently out of the vanishing point!
      const stars3d = Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * w * 2.2,
        y: (Math.random() - 0.5) * h * 2.2,
        z: Math.random() * fov + 20,
        pz: fov,
        isRose: Math.random() > 0.72,
      }));
      function frame() {
        if (token !== transitionToken) return;
        ctx.clearRect(0, 0, w, h);
        for (const s of stars3d) {
          s.pz = s.z;
          s.z -= 1.55;
          if (s.z <= 8) {
            s.x = (Math.random() - 0.5) * w * 2.2;
            s.y = (Math.random() - 0.5) * h * 2.2;
            s.z = fov;
            s.pz = fov;
          }
          const scale = fov / s.z;
          const pScale = fov / s.pz;
          const sx = cx + s.x * scale;
          const sy = cy + s.y * scale;
          const px = cx + s.x * pScale;
          const py = cy + s.y * pScale;
          const alpha = Math.min(0.9, (1 - s.z / fov) * 1.15);
          const radius = Math.max(0.7, (1 - s.z / fov) * 2.9);

          ctx.strokeStyle = s.isRose
            ? `rgba(255, 138, 184, ${(alpha * 0.55).toFixed(2)})`
            : `rgba(255, 226, 145, ${(alpha * 0.65).toFixed(2)})`;
          ctx.lineWidth = radius * 0.85;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();

          ctx.fillStyle = s.isRose
            ? `rgba(255, 210, 232, ${alpha.toFixed(2)})`
            : `rgba(255, 245, 200, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        dustRafId = requestAnimationFrame(frame);
      }
      dustRafId = requestAnimationFrame(frame);
    }

    viewport.addEventListener("pointerdown", (e) => {
      dragging = true;
      dragMoved = false;
      autoSpin = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartAngle = targetAngle;
      dragStartTilt = targetTiltX;
      viewport.setPointerCapture?.(e.pointerId);
    });
    viewport.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) dragMoved = true;
      targetAngle = dragStartAngle + dx * 0.36;
      targetTiltX = Math.max(-20, Math.min(10, dragStartTilt - dy * 0.08));
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      viewport.releasePointerCapture?.(e.pointerId);
      setTimeout(() => { autoSpin = !lightbox.classList.contains("is-open"); }, 2200);
    };
    viewport.addEventListener("pointerup", endDrag);
    viewport.addEventListener("pointercancel", endDrag);

    prevBtn.addEventListener("click", () => {
      autoSpin = false;
      targetAngle = Math.round(targetAngle / stepDeg) * stepDeg + stepDeg;
      setTimeout(() => { autoSpin = !lightbox.classList.contains("is-open"); }, 3500);
    });
    nextBtn.addEventListener("click", () => {
      autoSpin = false;
      targetAngle = Math.round(targetAngle / stepDeg) * stepDeg - stepDeg;
      setTimeout(() => { autoSpin = !lightbox.classList.contains("is-open"); }, 3500);
    });
    nextRoomBtn.addEventListener("click", () => goToScene("scene-14"));

    buildCarousel();

    sceneHooks["scene-13"] = (token) => {
      if (rafId) cancelAnimationFrame(rafId);
      if (dustRafId) cancelAnimationFrame(dustRafId);
      closeLightbox();
      angle = 0;
      targetAngle = 0;
      tiltX = -5;
      targetTiltX = -5;
      autoSpin = true;
      animateCarousel(token);
      startDust(token);
      launchAmbientButterflies(butterflyLayer, isSmallScreen() ? 5 : 8);
    };

    sceneCleanups["scene-13"] = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (dustRafId) cancelAnimationFrame(dustRafId);
      rafId = null;
      dustRafId = null;
      closeLightbox();
      butterflyLayer.innerHTML = "";
    };
  })();

  /* ==========================================================================
     SCENE 14: ROOM 6 — CINEMA VIDEO MEMORIES (ORIGINAL VOICE/AUDIO PRESERVED)
     ========================================================================== */
  (() => {
    const screen = $("#s14-screen");
    const video = $("#s14-video");
    const playOverlay = $("#s14-play-overlay");
    const eq = $("#s14-eq");
    const vidTitle = $("#s14-vid-title");
    const vidCaption = $("#s14-vid-caption");
    const reelsWrap = $("#s14-reels");
    const prevBtn = $("#s14-prev-vid");
    const nextBtn = $("#s14-next-vid");
    const finaleBtn = $("#s14-finale-btn");

    const videos = CFG.VIDEOS || [];
    let activeIdx = 0;
    let reelButtons = [];

    function buildReels() {
      reelsWrap.innerHTML = "";
      reelButtons = videos.map((v, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "s14-reel-btn";
        btn.setAttribute("role", "tab");
        btn.innerHTML = `
          <span class="s14-reel-num">0${idx + 1}</span>
          <span class="s14-reel-title">${v.title || `Reel ${idx + 1}`}</span>
        `;
        btn.addEventListener("click", () => loadVideo(idx, true));
        reelsWrap.appendChild(btn);
        return btn;
      });
    }

    function loadVideo(idx, autoPlay = false) {
      if (videos.length === 0) return;
      activeIdx = (idx + videos.length) % videos.length;
      const item = videos[activeIdx];

      screen.classList.add("is-switching");
      video.pause();
      setTimeout(() => {
        video.src = item.src;
        video.muted = false; // Keep original voice/sound 100% preserved!
        video.volume = 1;
        video.load();
        vidTitle.textContent = `${item.title || `Reel ${activeIdx + 1}`}`;
        vidCaption.textContent = item.caption || "";
        reelButtons.forEach((b, i) => {
          b.classList.toggle("is-active", i === activeIdx);
          b.setAttribute("aria-selected", String(i === activeIdx));
        });
        playOverlay.classList.remove("is-hidden");
        eq.classList.remove("is-playing");
        screen.classList.remove("is-switching");

        if (autoPlay) {
          AudioCtrl.pauseForVideo();
          const p = video.play();
          if (p && typeof p.catch === "function") p.catch(() => {});
        }
      }, 220);
    }

    playOverlay.addEventListener("click", () => {
      AudioCtrl.pauseForVideo();
      video.muted = false;
      video.volume = 1;
      const p = video.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    });

    video.addEventListener("play", () => {
      AudioCtrl.pauseForVideo();
      screen.style.setProperty("--vid-rx", "0deg");
      screen.style.setProperty("--vid-ry", "0deg");
      playOverlay.classList.add("is-hidden");
      eq.classList.add("is-playing");
    });

    video.addEventListener("pause", () => {
      eq.classList.remove("is-playing");
      if (video.currentTime === 0 || video.ended) {
        playOverlay.classList.remove("is-hidden");
      }
      AudioCtrl.resumeAfterVideo();
    });

    video.addEventListener("ended", () => {
      eq.classList.remove("is-playing");
      playOverlay.classList.remove("is-hidden");
      AudioCtrl.resumeAfterVideo();
    });

    prevBtn.addEventListener("click", () => loadVideo(activeIdx - 1, true));
    nextBtn.addEventListener("click", () => loadVideo(activeIdx + 1, true));
    finaleBtn.addEventListener("click", () => {
      video.pause();
      AudioCtrl.resumeAfterVideo();
      goToScene("scene-final");
    });

    buildReels();

    // Subtle interactive 3D cinema screen tilt on hover/pointer
    const theaterWrap = screen.parentElement;
    theaterWrap?.addEventListener("pointermove", (e) => {
      if (!video.paused || prefersReducedMotion) return;
      const r = screen.getBoundingClientRect();
      const ry = Math.max(-8, Math.min(8, ((e.clientX - (r.left + r.width / 2)) / r.width) * 16));
      const rx = Math.max(-6, Math.min(6, -((e.clientY - (r.top + r.height / 2)) / r.height) * 12));
      screen.style.setProperty("--vid-rx", `${rx.toFixed(2)}deg`);
      screen.style.setProperty("--vid-ry", `${ry.toFixed(2)}deg`);
    });
    theaterWrap?.addEventListener("pointerleave", () => {
      screen.style.setProperty("--vid-rx", "0deg");
      screen.style.setProperty("--vid-ry", "0deg");
    });

    sceneHooks["scene-14"] = () => {
      screen.style.setProperty("--vid-rx", "0deg");
      screen.style.setProperty("--vid-ry", "0deg");
      loadVideo(0, false);
    };

    sceneCleanups["scene-14"] = () => {
      video.pause();
      eq.classList.remove("is-playing");
      AudioCtrl.resumeAfterVideo();
    };
  })();

  /* ==========================================================================
     FINAL SCREEN (Grand Closing: Curtains + Fireworks + 3D Sky Lanterns + Butterflies)
     ========================================================================== */
  (() => {
    const scene = $("#scene-final");
    const canvas = $("#final-canvas");
    const lanternLayer = $("#final-lantern-layer");
    const butterflyLayer = $("#final-butterfly-layer");
    const replayBtn = $("#replay-btn");
    let rafId = null;
    let fwTimer = null;
    let rockets = [];
    let sparks = [];
    let stars = [];

    const FW_COLORS = ["#ffe089", "#ff6fa5", "#ffffff", "#ffb454", "#c59bff", "#6ee2ff"];

    function spawnFirework(x, y, w, h) {
      const fx = x !== undefined ? x : w * (0.14 + Math.random() * 0.72);
      const fy = y !== undefined ? y : h * (0.12 + Math.random() * 0.42);
      const color = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
      const count = isSmallScreen() ? 28 : 48;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        const spd = 1.6 + Math.random() * (isSmallScreen() ? 3.8 : 5.2);
        sparks.push({
          x: fx,
          y: fy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.01,
          size: 1.8 + Math.random() * 2.2,
          color,
        });
      }
    }

    function buildLanterns() {
      if (prefersReducedMotion || !lanternLayer) return;
      lanternLayer.innerHTML = "";
      const count = isSmallScreen() ? 7 : 12;
      for (let i = 0; i < count; i++) {
        const l = document.createElement("div");
        l.className = "sky-lantern";
        l.style.left = `${4 + (i * (92 / count)) + (Math.random() * 4 - 2)}%`;
        l.style.setProperty("--l-size", `${(isSmallScreen() ? 22 : 26) + Math.random() * 18}px`);
        l.style.setProperty("--l-dur", `${10 + Math.random() * 8}s`);
        l.style.setProperty("--l-delay", `${i * 0.9}s`);
        l.style.setProperty("--l-drift", `${(Math.random() - 0.5) * 70}px`);
        lanternLayer.appendChild(l);
      }
    }

    function startFinaleFx(token) {
      if (prefersReducedMotion) return;
      const { ctx, w, h } = scaleCanvas(canvas);
      sparks = [];
      rockets = [];
      stars = Array.from({ length: isSmallScreen() ? 22 : 40 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vy: -0.25 - Math.random() * 0.45,
        size: 4 + Math.random() * 7,
        phase: Math.random() * Math.PI * 2,
        color: FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)],
        isHeart: Math.random() > 0.5,
      }));

      // Initial celebratory fireworks bursts!
      spawnFirework(w * 0.28, h * 0.24, w, h);
      setTimeout(() => { if (token === transitionToken) spawnFirework(w * 0.72, h * 0.22, w, h); }, 380);
      setTimeout(() => { if (token === transitionToken) spawnFirework(w * 0.5, h * 0.18, w, h); }, 820);

      fwTimer = setInterval(() => {
        if (token !== transitionToken) return;
        spawnFirework(undefined, undefined, w, h);
      }, 1650);

      function frame(now) {
        if (token !== transitionToken) return;
        ctx.clearRect(0, 0, w, h);

        // Ambient twinkling hearts/dust
        for (const p of stars) {
          p.y += p.vy;
          if (p.y < -16) { p.y = h + 16; p.x = Math.random() * w; }
          const sway = Math.sin(now * 0.0014 + p.phase) * 12;
          const alpha = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(now * 0.002 + p.phase));
          if (p.isHeart) {
            drawMiniHeart(ctx, p.x + sway, p.y, p.size, p.color, 0, alpha);
          } else {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(p.x + sway, p.y, p.size * 0.28, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }

        // Fireworks sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.vx *= 0.975;
          s.vy = s.vy * 0.975 + 0.055;
          s.x += s.vx;
          s.y += s.vy;
          s.alpha -= s.decay;
          if (s.alpha <= 0.02) {
            sparks.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = s.alpha;
          ctx.fillStyle = s.color;
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        rafId = requestAnimationFrame(frame);
      }
      rafId = requestAnimationFrame(frame);
    }

    // Tap anywhere on the finale sky to launch a firework (ignore Replay & voice player)
    scene.addEventListener("pointerdown", (e) => {
      if (e.target === replayBtn || replayBtn.contains(e.target)) return;
      const vp = $("#s11-voice-player");
      if (vp && (e.target === vp || vp.contains(e.target))) return;
      if (prefersReducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      spawnFirework(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    });

    replayBtn.addEventListener("click", () => {
      const va = $("#voice-audio");
      va?.pause?.();
      goToScene("scene-1");
    });

    sceneHooks["scene-final"] = (token) => {
      if (rafId) cancelAnimationFrame(rafId);
      clearInterval(fwTimer);
      scene.classList.remove("is-curtain-open");
      requestAnimationFrame(() => {
        setTimeout(() => {
          if (token === transitionToken) scene.classList.add("is-curtain-open");
        }, 120);
      });
      buildLanterns();
      startFinaleFx(token);
      launchAmbientButterflies(butterflyLayer, isSmallScreen() ? 7 : 12);
    };

    sceneCleanups["scene-final"] = () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearInterval(fwTimer);
      rafId = null;
      fwTimer = null;
      const va = $("#voice-audio");
      va?.pause?.();
      $("#s11-voice-player")?.classList.remove("is-playing");
      scene.classList.remove("is-curtain-open");
      if (lanternLayer) lanternLayer.innerHTML = "";
      butterflyLayer.innerHTML = "";
    };
  })();

  /* ---------- Start at Scene 1 (or ?scene=N for quick testing) ---------- */
  const params = new URLSearchParams(window.location.search);
  const startParam = params.get("scene");
  if (startParam && SCENE_ORDER.includes(`scene-${startParam}`)) {
    goToScene(`scene-${startParam}`, { instant: true });
  } else if (startParam === "final") {
    goToScene("scene-final", { instant: true });
  } else {
    goToScene("scene-1", { instant: true });
  }
})();
