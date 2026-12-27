(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* =====================================================================
     1. PERSONALIZED GUEST NAME
     ===================================================================== */
  function resolveGuestName() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('guest');
    const raw = (fromQuery && fromQuery.trim()) || window.__GUEST_NAME || 'Dear Family & Friends';
    const safeName = raw.slice(0, 64);

    const scrollName = document.getElementById('gsL1');
    const greeting = document.getElementById('guestGreeting');
    if (scrollName) scrollName.textContent = safeName;
    if (greeting && fromQuery && fromQuery.trim()) {
      greeting.textContent = `${safeName}, we request the pleasure of your presence`;
    }
  }

  /* =====================================================================
     2. ROYAL INDIAN WEDDING SOUNDSCAPE (WEB AUDIO API)
     ===================================================================== */
  const SoundEngine = (() => {
    let ctx = null;
    let masterGain = null;
    let isPlaying = false;
    let melodyTimer = null;
    let droneOscs = [];
    let noteIndex = 0;

    // Raga Yaman / Bhupali pentatonic frequencies (Hz)
    const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const PHRASE = [0, 2, 4, 5, 4, 3, 2, 1, 2, 4, 6, 5, 4, 2, 3, 0];

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.28;
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function playTempleBell() {
      const audio = ensureContext();
      if (!audio) return;
      const now = audio.currentTime;

      const partials = [
        { freq: 248, gain: 0.42, decay: 3.6 },
        { freq: 498, gain: 0.24, decay: 2.9 },
        { freq: 742, gain: 0.16, decay: 2.2 },
        { freq: 1094, gain: 0.1, decay: 1.7 },
        { freq: 1580, gain: 0.06, decay: 1.2 },
      ];

      partials.forEach((p) => {
        const osc = audio.createOscillator();
        const g = audio.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(p.gain, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + p.decay + 0.05);
      });
    }

    function playSparkleChime() {
      const audio = ensureContext();
      if (!audio) return;
      const now = audio.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = audio.createOscillator();
        const g = audio.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.065);
        g.gain.setValueAtTime(0.001, now + i * 0.065);
        g.gain.exponentialRampToValueAtTime(0.13, now + i * 0.065 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.065 + 0.85);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now + i * 0.065);
        osc.stop(now + i * 0.065 + 0.9);
      });
    }

    function playDholBeat() {
      const audio = ensureContext();
      if (!audio) return;
      const now = audio.currentTime;
      // Festive triple dhol thump (dha-ge-na)
      [
        { t: 0, f0: 145, f1: 68, vol: 0.36 },
        { t: 0.14, f0: 210, f1: 115, vol: 0.22 },
        { t: 0.27, f0: 165, f1: 72, vol: 0.34 },
      ].forEach((hit) => {
        const osc = audio.createOscillator();
        const g = audio.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hit.f0, now + hit.t);
        osc.frequency.exponentialRampToValueAtTime(hit.f1, now + hit.t + 0.14);
        g.gain.setValueAtTime(0.001, now + hit.t);
        g.gain.exponentialRampToValueAtTime(hit.vol, now + hit.t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, now + hit.t + 0.22);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now + hit.t);
        osc.stop(now + hit.t + 0.25);
      });
    }

    function pluckNote(freq, duration = 1.6, volume = 0.11) {
      const audio = ensureContext();
      if (!audio || !isPlaying) return;
      const now = audio.currentTime;

      const osc = audio.createOscillator();
      const harmonic = audio.createOscillator();
      const filter = audio.createBiquadFilter();
      const g = audio.createGain();

      osc.type = 'triangle';
      harmonic.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      harmonic.frequency.setValueAtTime(freq * 2, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + duration);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(volume, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(filter);
      harmonic.connect(filter);
      filter.connect(g);
      g.connect(masterGain);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + duration + 0.05);
      harmonic.stop(now + duration + 0.05);
    }

    function startDrone() {
      const audio = ensureContext();
      if (!audio) return;
      stopDrone();
      const now = audio.currentTime;

      [130.81, 196.0].forEach((freq, idx) => {
        const osc = audio.createOscillator();
        const filter = audio.createBiquadFilter();
        const g = audio.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(360, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.035, now + 1.4);
        osc.connect(filter);
        filter.connect(g);
        g.connect(masterGain);
        osc.start(now);
        droneOscs.push({ osc, gain: g });
      });
    }

    function stopDrone() {
      if (!ctx) return;
      const now = ctx.currentTime;
      droneOscs.forEach(({ osc, gain }) => {
        try {
          gain.gain.cancelScheduledValues(now);
          gain.gain.linearRampToValueAtTime(0.0001, now + 0.4);
          osc.stop(now + 0.45);
        } catch (_) {}
      });
      droneOscs = [];
    }

    function updateButtonUI() {
      const btn = document.getElementById('musicButton');
      const footerBtn = document.getElementById('footerMusicBtn');
      if (btn) {
        btn.classList.toggle('is-playing', isPlaying);
        btn.setAttribute('aria-pressed', String(isPlaying));
      }
      if (footerBtn) {
        footerBtn.textContent = isPlaying ? '♫ Pause wedding music' : '♫ Play wedding music';
      }
    }

    function start() {
      if (isPlaying) return;
      const audio = ensureContext();
      if (!audio) return;
      isPlaying = true;
      updateButtonUI();
      startDrone();

      const step = () => {
        if (!isPlaying) return;
        const idx = PHRASE[noteIndex % PHRASE.length];
        noteIndex += 1;
        pluckNote(SCALE[idx], 2.1, 0.11);
        const delay = noteIndex % 4 === 0 ? 1150 : 760;
        melodyTimer = window.setTimeout(step, delay);
      };
      melodyTimer = window.setTimeout(step, 450);
    }

    function stop() {
      isPlaying = false;
      updateButtonUI();
      if (melodyTimer) {
        window.clearTimeout(melodyTimer);
        melodyTimer = null;
      }
      stopDrone();
    }

    function toggle() {
      if (isPlaying) stop();
      else start();
    }

    return {
      playTempleBell,
      playSparkleChime,
      playDholBeat,
      start,
      stop,
      toggle,
      isPlaying: () => isPlaying,
    };
  })();

  /* =====================================================================
     3. OPENING PALACE DOORS & NAVIGATION
     ===================================================================== */
  function initOpeningDoors() {
    const opening = document.getElementById('opening');
    const inkNames = document.getElementById('inkNames');
    const musicBtn = document.getElementById('musicButton');
    const footerMusicBtn = document.getElementById('footerMusicBtn');
    const replayBtn = document.getElementById('replayOpeningBtn');
    const backToTopBtn = document.getElementById('backToTopBtn');

    if (musicBtn) {
      musicBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        SoundEngine.toggle();
      });
    }

    if (footerMusicBtn) {
      footerMusicBtn.addEventListener('click', () => {
        SoundEngine.toggle();
      });
    }

    if (!opening) return;

    let triggered = false;

    function openInvitation() {
      if (triggered) return;
      triggered = true;

      SoundEngine.playTempleBell();
      opening.classList.add('is-ringing');

      window.setTimeout(() => {
        opening.classList.add('is-opening');
        SoundEngine.start();
      }, prefersReducedMotion ? 80 : 620);

      window.setTimeout(() => {
        opening.classList.add('is-done');
        document.body.classList.remove('locked');
        if (inkNames) inkNames.classList.add('revealed');
      }, prefersReducedMotion ? 160 : 1850);
    }

    opening.addEventListener('click', openInvitation);
    opening.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openInvitation();
      }
    });

    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        triggered = false;
        opening.classList.remove('is-ringing', 'is-opening', 'is-done');
        document.body.classList.add('locked');
        opening.focus();
      });
    }

    if (backToTopBtn) {
      backToTopBtn.addEventListener('click', () => {
        const inv = document.getElementById('invitation');
        if (inv) inv.scrollIntoView({ behavior: 'smooth' });
      });
    }

    document.querySelectorAll('[data-scroll-to]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = btn.getAttribute('data-scroll-to');
        const target = targetId ? document.getElementById(targetId) : null;
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  /* =====================================================================
     4. INTERACTIVE HEART SCRATCH CARD (K & M -> 27 JANUARY 2027)
     ===================================================================== */
  function initHeartScratchCard() {
    const canvas = document.getElementById('scratchCanvas');
    const container = document.getElementById('heartScratch');
    const confettiBox = document.getElementById('confettiContainer');
    const revealBtn = document.getElementById('scratchRevealBtn');
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const W = canvas.width;
    const H = canvas.height;
    let drawing = false;
    let revealed = false;
    let strokeCount = 0;

    function traceHeartPath(c) {
      c.beginPath();
      c.moveTo(130, 226);
      c.bezierCurveTo(125, 221, 16, 146, 16, 74);
      c.bezierCurveTo(16, 33, 48, 6, 84, 6);
      c.bezierCurveTo(106, 6, 122, 18, 130, 33);
      c.bezierCurveTo(138, 18, 154, 6, 176, 6);
      c.bezierCurveTo(212, 6, 244, 33, 244, 74);
      c.bezierCurveTo(244, 146, 135, 221, 130, 226);
      c.closePath();
    }

    function paintGoldFoil() {
      ctx.save();
      ctx.clearRect(0, 0, W, H);
      traceHeartPath(ctx);
      ctx.clip();

      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#f3d98d');
      grad.addColorStop(0.28, '#d49d3a');
      grad.addColorStop(0.52, '#ffefc0');
      grad.addColorStop(0.76, '#c48a28');
      grad.addColorStop(1, '#ecd080');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255, 250, 225, 0.24)';
      ctx.lineWidth = 1;
      for (let i = -H; i < W + H; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - H * 0.55, H);
        ctx.stroke();
      }

      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,240,0.45)' : 'rgba(130,82,16,0.22)';
        ctx.fillRect(Math.random() * W, Math.random() * H, 1.8, 1.8);
      }

      // Embossed Royal Wax Seal Monogram: K & M
      ctx.beginPath();
      ctx.arc(130, 108, 34, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(122, 22, 36, 0.16)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(108, 62, 12, 0.52)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(130, 108, 28, 0, Math.PI * 2);
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.65)';
      ctx.stroke();

      ctx.fillStyle = '#5c2d08';
      ctx.font = '600 18px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('K & M', 130, 109);

      ctx.font = 'italic 13px "Cormorant Garamond", Georgia, serif';
      ctx.fillStyle = 'rgba(92, 45, 8, 0.85)';
      ctx.fillText('rub gently', 130, 158);
      ctx.restore();

      ctx.save();
      traceHeartPath(ctx);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255, 244, 206, 0.72)';
      ctx.stroke();
      ctx.restore();
    }

    function launchConfetti() {
      if (!confettiBox) return;
      confettiBox.innerHTML = '';
      const colors = ['#ffd978', '#d9a441', '#9e1b32', '#fff1c2', '#e88b9a', '#c084fc'];
      for (let i = 0; i < 42; i++) {
        const piece = document.createElement('span');
        piece.className = 'confetti-piece';
        const angle = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.35;
        const dist = 70 + Math.random() * 115;
        piece.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
        piece.style.setProperty('--ty', `${Math.sin(angle) * dist - 20}px`);
        piece.style.setProperty('--rot', `${(Math.random() - 0.5) * 520}deg`);
        piece.style.background = colors[i % colors.length];
        piece.style.animationDelay = `${Math.random() * 0.16}s`;
        confettiBox.appendChild(piece);
      }
    }

    function completeReveal() {
      if (revealed) return;
      revealed = true;
      container.classList.add('revealed');
      if (revealBtn) revealBtn.classList.add('hidden');
      launchConfetti();
      SoundEngine.playSparkleChime();
    }

    function checkProgress() {
      if (revealed) return;
      const data = ctx.getImageData(40, 26, 180, 170).data;
      let cleared = 0;
      const total = data.length / 4;
      for (let i = 3; i < data.length; i += 16) {
        if (data[i] < 40) cleared += 1;
      }
      if (cleared / (total / 4) >= 0.42) completeReveal();
    }

    function getCanvasPoint(evt) {
      const rect = canvas.getBoundingClientRect();
      const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
      const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    }

    function scratchAt(pt) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const brush = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, 24);
      brush.addColorStop(0, 'rgba(0, 0, 0, 1)');
      brush.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = brush;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      strokeCount += 1;
      if (strokeCount % 6 === 0) checkProgress();
    }

    paintGoldFoil();

    canvas.addEventListener('pointerdown', (e) => {
      if (revealed) return;
      drawing = true;
      canvas.setPointerCapture(e.pointerId);
      scratchAt(getCanvasPoint(e));
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!drawing || revealed) return;
      scratchAt(getCanvasPoint(e));
    });

    canvas.addEventListener('pointerup', () => {
      if (!drawing) return;
      drawing = false;
      checkProgress();
    });

    canvas.addEventListener('pointercancel', () => { drawing = false; });
    if (revealBtn) revealBtn.addEventListener('click', completeReveal);
  }

  /* =====================================================================
     5. LIVE FLIP COUNTDOWN -> VAIDIK VIVAAH · 27 JANUARY 2027 · 8:00 AM IST
     ===================================================================== */
  function initCountdown() {
    const els = {
      days: document.getElementById('days'),
      hours: document.getElementById('hours'),
      minutes: document.getElementById('minutes'),
      seconds: document.getElementById('seconds'),
      sub: document.getElementById('countdownSub'),
    };
    if (!els.days) return;

    const targetMs = new Date('2027-01-27T08:00:00+05:30').getTime();
    const prev = { days: '', hours: '', minutes: '', seconds: '' };

    function setUnit(key, val) {
      const formatted = String(val).padStart(2, '0');
      if (prev[key] !== formatted) {
        prev[key] = formatted;
        els[key].textContent = formatted;
        const card = els[key].closest('.flip-card');
        if (card) {
          card.classList.remove('is-flipping');
          void card.offsetWidth;
          card.classList.add('is-flipping');
        }
      }
    }

    function tick() {
      const now = Date.now();
      let diff = targetMs - now;

      if (diff >= 0) {
        if (els.sub) els.sub.textContent = 'Until our Vaidik Vivaah · 27 January 2027 · 8:00 AM IST';
      } else {
        diff = Math.abs(diff);
        if (els.sub) els.sub.textContent = 'Happily celebrating forever · Since 27 January 2027';
      }

      setUnit('days', Math.floor(diff / 86400000));
      setUnit('hours', Math.floor((diff % 86400000) / 3600000));
      setUnit('minutes', Math.floor((diff % 3600000) / 60000));
      setUnit('seconds', Math.floor((diff % 60000) / 1000));
    }

    tick();
    window.setInterval(tick, 1000);
  }

  /* =====================================================================
     6. INTERACTIVE CELEBRATION PARTICLE CANVASES
        - Carnival Haldi (pink, lilac, sunshine yellow confetti & color puffs)
        - Vaidik Vivaah (crimson & blush rose petals)
        - The Baarat (golden fireworks, marigold & dhol beat burst)
        - Varmaala (rose, jasmine, blush & marigold flower petals)
     ===================================================================== */
  function createInteractiveCanvas(config) {
    const section = document.getElementById(config.sectionId);
    const canvas = document.getElementById(config.canvasId);
    if (!section || !canvas) return;

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let isVisible = false;
    const particles = [];

    function resize() {
      const rect = section.getBoundingClientRect();
      width = Math.max(300, rect.width);
      height = Math.max(500, rect.height);
      canvas.width = width;
      canvas.height = height;

      if (particles.length === 0 && config.ambientCount) {
        for (let i = 0; i < config.ambientCount; i++) {
          particles.push(config.makeAmbient(width, height));
        }
      }
    }

    function burst(cx, cy) {
      const added = config.makeBurst(cx, cy, width, height);
      particles.push(...added);
      if (particles.length > 260) {
        particles.splice(config.ambientCount || 0, particles.length - 260);
      }
      if (config.onBurst) config.onBurst();
    }

    function animate() {
      if (isVisible) {
        ctx.clearRect(0, 0, width, height);
        for (let i = particles.length - 1; i >= 0; i--) {
          const alive = config.updateAndDraw(ctx, particles[i], width, height);
          if (!alive) particles.splice(i, 1);
        }
      }
      window.requestAnimationFrame(animate);
    }

    section.addEventListener('click', (e) => {
      if (
        e.target.closest('.scroll-indicator') ||
        e.target.closest('a') ||
        e.target.closest('.attire-showcase')
      ) {
        return;
      }
      const rect = section.getBoundingClientRect();
      const x = e.target.closest('button') ? width * 0.5 : e.clientX - rect.left;
      const y = e.target.closest('button') ? height * 0.42 : e.clientY - rect.top;
      burst(x, y);
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisible = entry.isIntersecting;
        });
      },
      { threshold: 0.12 }
    );
    io.observe(section);

    resize();
    window.addEventListener('resize', resize);
    if (!prefersReducedMotion) animate();
  }

  function drawPetalShape(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, Math.max(0.26, Math.abs(Math.cos(p.flip))));
    ctx.globalAlpha = p.alpha;
    const grad = ctx.createLinearGradient(-p.size, -p.size, p.size, p.size);
    grad.addColorStop(0, p.c1);
    grad.addColorStop(1, p.c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -p.size * 0.7);
    ctx.bezierCurveTo(p.size * 0.85, -p.size * 0.9, p.size * 0.95, p.size * 0.45, 0, p.size * 0.85);
    ctx.bezierCurveTo(-p.size * 0.95, p.size * 0.45, -p.size * 0.85, -p.size * 0.9, 0, -p.size * 0.7);
    ctx.fill();
    ctx.restore();
  }

  function initEventChaptersFX() {
    // 1. CARNIVAL HALDI — pink, lilac & sunshine yellow confetti + soft color clouds
    const HALDI_COLORS = ['#f472b6', '#c084fc', '#facc15', '#fb923c', '#f9a8d4', '#fde047'];
    createInteractiveCanvas({
      sectionId: 'haldi',
      canvasId: 'haldiCanvas',
      ambientCount: 22,
      makeAmbient: (w, h) => ({
        kind: 'confetti',
        ambient: true,
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.7,
        vy: 0.65 + Math.random() * 1.1,
        w: 7 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.08,
        sway: Math.random() * Math.PI * 2,
        color: HALDI_COLORS[Math.floor(Math.random() * HALDI_COLORS.length)],
        alpha: 0.75,
      }),
      makeBurst: (cx, cy) => {
        const list = [];
        // Pastel carnival color puffs
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = 1.4 + Math.random() * 3.4;
          list.push({
            kind: 'puff',
            x: cx,
            y: cy,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s - 0.5,
            r: 18 + Math.random() * 34,
            color: HALDI_COLORS[i % HALDI_COLORS.length],
            alpha: 0.34,
          });
        }
        // Crisp carnival confetti ribbons
        for (let i = 0; i < 42; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = 3 + Math.random() * 7.5;
          list.push({
            kind: 'confetti',
            ambient: false,
            x: cx,
            y: cy,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s - 3.6,
            w: 7 + Math.random() * 7,
            h: 4 + Math.random() * 5,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.22,
            sway: Math.random() * Math.PI * 2,
            color: HALDI_COLORS[i % HALDI_COLORS.length],
            alpha: 1,
          });
        }
        return list;
      },
      onBurst: () => SoundEngine.playSparkleChime(),
      updateAndDraw: (ctx, p, w, h) => {
        if (p.kind === 'puff') {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.r += 1.1;
          p.alpha -= 0.009;
          if (p.alpha <= 0) return false;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, p.color);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return true;
        }
        p.sway += 0.04;
        p.rot += p.vRot;
        if (p.ambient) {
          p.x += p.vx + Math.sin(p.sway) * 0.55;
          p.y += p.vy;
          if (p.y > h + 20) { p.y = -15; p.x = Math.random() * w; }
        } else {
          p.vy += 0.14;
          p.vx *= 0.985;
          p.x += p.vx + Math.sin(p.sway) * 0.4;
          p.y += p.vy;
          p.alpha -= 0.006;
          if (p.y > h + 30 || p.alpha <= 0) return false;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
        return true;
      },
    });

    // 2. VAIDIK VIVAAH — Shower of Crimson & Blush Rose Petals
    const ROSE_PALETTE = [
      ['#e11d48', '#881337'],
      ['#fb7185', '#be123c'],
      ['#fda4af', '#e11d48'],
      ['#f59e0b', '#d97706'],
    ];
    createInteractiveCanvas({
      sectionId: 'vivaah',
      canvasId: 'vivaahCanvas',
      ambientCount: 18,
      makeAmbient: (w, h) => {
        const [c1, c2] = ROSE_PALETTE[Math.floor(Math.random() * ROSE_PALETTE.length)];
        return {
          ambient: true, x: Math.random() * w, y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.8, vy: 0.85 + Math.random() * 1.2,
          size: 8 + Math.random() * 8, rot: Math.random() * 6.28, vRot: (Math.random() - 0.5) * 0.07,
          flip: Math.random() * 6.28, vFlip: 0.04 + Math.random() * 0.05, sway: Math.random() * 6.28,
          c1, c2, alpha: 0.85,
        };
      },
      makeBurst: (cx, cy, w) => {
        const list = [];
        for (let i = 0; i < 38; i++) {
          const [c1, c2] = ROSE_PALETTE[i % ROSE_PALETTE.length];
          const fromTop = i >= 18;
          const a = Math.random() * Math.PI * 2;
          const s = 2.5 + Math.random() * 5.8;
          list.push({
            ambient: false,
            x: fromTop ? Math.random() * w : cx,
            y: fromTop ? -20 - Math.random() * 120 : cy,
            vx: fromTop ? (Math.random() - 0.5) * 1.8 : Math.cos(a) * s,
            vy: fromTop ? 2 + Math.random() * 3.2 : Math.sin(a) * s - 2.6,
            size: 9 + Math.random() * 9,
            rot: Math.random() * 6.28, vRot: (Math.random() - 0.5) * 0.1,
            flip: Math.random() * 6.28, vFlip: 0.05 + Math.random() * 0.06, sway: Math.random() * 6.28,
            c1, c2, alpha: 0.94,
          });
        }
        return list;
      },
      onBurst: () => SoundEngine.playSparkleChime(),
      updateAndDraw: (ctx, p, w, h) => {
        p.sway += 0.03;
        p.rot += p.vRot;
        p.flip += p.vFlip;
        if (p.ambient) {
          p.x += p.vx + Math.sin(p.sway) * 0.65;
          p.y += p.vy;
          if (p.y > h + 24) { p.y = -20; p.x = Math.random() * w; }
        } else {
          p.vy += 0.075;
          p.vx *= 0.985;
          p.x += p.vx + Math.sin(p.sway) * 0.55;
          p.y += p.vy;
          if (p.y > h + 30) return false;
        }
        drawPetalShape(ctx, p);
        return true;
      },
    });

    // 3. THE BAARAT — Fireworks, Golden Sparkles, Confetti & Dhol Pulse
    const BAARAT_COLORS = ['#ffd875', '#ff9900', '#ff4d6d', '#fff3c4', '#fbbf24', '#38bdf8'];
    const baaratFrame = document.getElementById('baaratFrame');
    createInteractiveCanvas({
      sectionId: 'baarat',
      canvasId: 'baaratCanvas',
      ambientCount: 24,
      makeAmbient: (w, h) => ({
        kind: 'spark',
        ambient: true,
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.4,
        vy: -0.35 - Math.random() * 0.6,
        r: 1.5 + Math.random() * 2.5,
        color: '#ffe596',
        alpha: 0.4 + Math.random() * 0.45,
      }),
      makeBurst: (cx, cy) => {
        const list = [];
        for (let i = 0; i < 46; i++) {
          const a = (Math.PI * 2 * i) / 46 + (Math.random() - 0.5) * 0.25;
          const s = 3.2 + Math.random() * 7.8;
          list.push({
            kind: i % 3 === 0 ? 'ribbon' : 'spark',
            ambient: false,
            x: cx,
            y: cy,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s - 2.2,
            r: 2.2 + Math.random() * 3.4,
            rot: Math.random() * 6.28,
            vRot: (Math.random() - 0.5) * 0.24,
            color: BAARAT_COLORS[i % BAARAT_COLORS.length],
            alpha: 1,
          });
        }
        return list;
      },
      onBurst: () => {
        SoundEngine.playDholBeat();
        if (baaratFrame) {
          baaratFrame.classList.remove('is-booming');
          void baaratFrame.offsetWidth;
          baaratFrame.classList.add('is-booming');
        }
      },
      updateAndDraw: (ctx, p, w, h) => {
        if (p.ambient) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -12) { p.y = h + 12; p.x = Math.random() * w; }
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          return true;
        }
        p.vy += 0.14;
        p.vx *= 0.97;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.014;
        if (p.alpha <= 0) return false;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'ribbon') {
          p.rot += p.vRot;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-5, -3, 10, 6);
        } else {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return true;
      },
    });

    // 4. VARMAALA — Flower Petals (Rose, Jasmine, Blush & Marigold)
    const FLOWER_PALETTE = [
      ['#e14b62', '#9f1239'],
      ['#f9a8d4', '#db2777'],
      ['#fff7ed', '#fed7aa'],
      ['#facc15', '#ea580c'],
    ];
    createInteractiveCanvas({
      sectionId: 'varmaala',
      canvasId: 'varmaalaCanvas',
      ambientCount: 20,
      makeAmbient: (w, h) => {
        const [c1, c2] = FLOWER_PALETTE[Math.floor(Math.random() * FLOWER_PALETTE.length)];
        return {
          ambient: true, x: Math.random() * w, y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.85, vy: 0.85 + Math.random() * 1.2,
          size: 8 + Math.random() * 9, rot: Math.random() * 6.28, vRot: (Math.random() - 0.5) * 0.07,
          flip: Math.random() * 6.28, vFlip: 0.04 + Math.random() * 0.05, sway: Math.random() * 6.28,
          c1, c2, alpha: 0.88,
        };
      },
      makeBurst: (cx, cy, w) => {
        const list = [];
        for (let i = 0; i < 44; i++) {
          const [c1, c2] = FLOWER_PALETTE[i % FLOWER_PALETTE.length];
          const fromTop = i >= 20;
          const a = Math.random() * Math.PI * 2;
          const s = 2.6 + Math.random() * 6;
          list.push({
            ambient: false,
            x: fromTop ? Math.random() * w : cx,
            y: fromTop ? -20 - Math.random() * 130 : cy,
            vx: fromTop ? (Math.random() - 0.5) * 2 : Math.cos(a) * s,
            vy: fromTop ? 2 + Math.random() * 3.4 : Math.sin(a) * s - 2.6,
            size: 9 + Math.random() * 9,
            rot: Math.random() * 6.28, vRot: (Math.random() - 0.5) * 0.1,
            flip: Math.random() * 6.28, vFlip: 0.05 + Math.random() * 0.06, sway: Math.random() * 6.28,
            c1, c2, alpha: 0.95,
          });
        }
        return list;
      },
      onBurst: () => SoundEngine.playSparkleChime(),
      updateAndDraw: (ctx, p, w, h) => {
        p.sway += 0.032;
        p.rot += p.vRot;
        p.flip += p.vFlip;
        if (p.ambient) {
          p.x += p.vx + Math.sin(p.sway) * 0.65;
          p.y += p.vy;
          if (p.y > h + 24) { p.y = -20; p.x = Math.random() * w; }
        } else {
          p.vy += 0.075;
          p.vx *= 0.985;
          p.x += p.vx + Math.sin(p.sway) * 0.55;
          p.y += p.vy;
          if (p.y > h + 30) return false;
        }
        drawPetalShape(ctx, p);
        return true;
      },
    });
  }

  /* =====================================================================
     7. SANGEET NIGHT LIGHTS + TAP-TO-DANCE CARICATURE
     ===================================================================== */
  function initSangeetSection() {
    const section = document.getElementById('sangeet');
    const canvas = document.getElementById('sangeetCanvas');
    const danceBtn = document.getElementById('sgDance');
    const danceTrigger = document.getElementById('sgDanceTrigger');
    const notesContainer = document.getElementById('sangeetNotes');
    if (!section || !canvas) return;

    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let isVisible = false;
    let dancing = false;
    let noteTimer = null;
    const lights = [];

    function resize() {
      const rect = section.getBoundingClientRect();
      width = Math.max(300, rect.width);
      height = Math.max(500, rect.height);
      canvas.width = width;
      canvas.height = height;

      if (lights.length === 0) {
        for (let i = 0; i < 64; i++) {
          lights.push({
            x: Math.random() * width,
            y: Math.random() * height,
            r: 1.5 + Math.random() * 4.5,
            phase: Math.random() * Math.PI * 2,
            speed: 0.015 + Math.random() * 0.03,
            driftY: -0.15 - Math.random() * 0.35,
            hue: i % 3 === 0 ? '#ffe7a1' : i % 3 === 1 ? '#f5b942' : '#ffcf86',
          });
        }
      }
    }

    function spawnFloatingNote() {
      if (!notesContainer) return;
      const glyphs = ['♪', '♫', '♩', '♬'];
      const el = document.createElement('span');
      el.className = 'floating-note';
      el.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      el.style.left = `${22 + Math.random() * 56}%`;
      el.style.bottom = `${18 + Math.random() * 22}%`;
      el.style.setProperty('--nx', `${(Math.random() - 0.5) * 140}px`);
      notesContainer.appendChild(el);
      window.setTimeout(() => el.remove(), 2700);
    }

    function setDancing(next) {
      dancing = next;
      section.classList.toggle('is-dancing', dancing);
      if (danceBtn) danceBtn.setAttribute('aria-pressed', String(dancing));
      if (danceTrigger) {
        danceTrigger.textContent = dancing
          ? 'Dancing under the fairy lights — tap to pause ✧'
          : 'Tap the illustration to dance under the lights ✧';
      }
      if (noteTimer) {
        window.clearInterval(noteTimer);
        noteTimer = null;
      }
      if (dancing) {
        spawnFloatingNote();
        spawnFloatingNote();
        SoundEngine.playSparkleChime();
        noteTimer = window.setInterval(spawnFloatingNote, 480);
      }
    }

    const toggleDance = (e) => {
      e.stopPropagation();
      setDancing(!dancing);
    };

    if (danceBtn) danceBtn.addEventListener('click', toggleDance);
    if (danceTrigger) danceTrigger.addEventListener('click', toggleDance);

    function animate() {
      if (isVisible) {
        ctx.clearRect(0, 0, width, height);
        const speedBoost = dancing ? 2.4 : 1;
        lights.forEach((l) => {
          l.phase += l.speed * speedBoost;
          l.y += l.driftY * speedBoost;
          if (l.y < -12) {
            l.y = height + 12;
            l.x = Math.random() * width;
          }
          const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(l.phase));
          const grad = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 3.2);
          grad.addColorStop(0, l.hue);
          grad.addColorStop(1, 'rgba(255, 215, 110, 0)');
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(l.x, l.y, l.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }
      window.requestAnimationFrame(animate);
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisible = entry.isIntersecting;
          if (!entry.isIntersecting && dancing) setDancing(false);
        });
      },
      { threshold: 0.15 }
    );
    io.observe(section);

    resize();
    window.addEventListener('resize', resize);
    if (!prefersReducedMotion) animate();
  }

  /* =====================================================================
     8. WEDDING INVITATION FILM CINEMA (KAUSTUBH & MRUNALINI)
     ===================================================================== */
  function initWeddingCinema() {
    const section = document.getElementById('weddingVideo');
    const bulbsContainer = document.getElementById('marqueeBulbs');
    const canvas = document.getElementById('invitationFilmCanvas');
    const playOverlay = document.getElementById('filmPlayOverlay');
    const toggleBtn = document.getElementById('filmToggleBtn');
    const replayBtn = document.getElementById('filmReplayBtn');
    const scrubber = document.getElementById('filmScrubber');
    const timeDisplay = document.getElementById('filmTime');
    if (!section || !canvas) return;

    if (bulbsContainer && bulbsContainer.children.length === 0) {
      const perEdgeH = 12;
      const perEdgeV = 6;
      const addBulb = (leftPct, topPct, idx) => {
        const b = document.createElement('span');
        b.className = 'marquee-bulb';
        b.style.left = `${leftPct}%`;
        b.style.top = `${topPct}%`;
        b.style.transform = 'translate(-50%, -50%)';
        b.style.animationDelay = `${(idx % 6) * 0.28}s`;
        bulbsContainer.appendChild(b);
      };
      for (let i = 0; i <= perEdgeH; i++) {
        const x = 2 + (96 * i) / perEdgeH;
        addBulb(x, 1.8, i);
        addBulb(x, 98.2, i + 2);
      }
      for (let j = 1; j < perEdgeV; j++) {
        const y = 4 + (92 * j) / perEdgeV;
        addBulb(1.2, y, j + 1);
        addBulb(98.8, y, j + 3);
      }
    }

    const imageSources = {
      haldi: './src/assets/images/caricature_carnival_haldi_1798378683224.jpg',
      sangeet: './src/assets/images/caricature_sangeet_night_1798378683556.jpg',
      vivaah: './src/assets/images/caricature_vaidik_vivaah_1798378685158.jpg',
      baarat: './src/assets/images/caricature_grand_baarat_1798378686466.jpg',
      varmaala: './src/assets/images/caricature_varmaala_garlands_1798378685596.jpg',
    };
    const imgs = {};
    Object.entries(imageSources).forEach(([key, src]) => {
      const im = new Image();
      im.referrerPolicy = 'no-referrer';
      im.src = src;
      imgs[key] = im;
    });

    const SCENES = [
      {
        imgKey: 'haldi',
        kicker: 'PATIL FAMILY WITH JADHAV FAMILY',
        title: 'Kaustubh & Mrunalini',
        subtitle: 'Carnival Haldi · 26 Jan 2027 · 3:30 PM · Pool Side',
        script: true,
      },
      {
        imgKey: 'sangeet',
        kicker: 'TUESDAY · 26 JANUARY 2027 · 7:00 PM ONWARDS',
        title: 'Sangeet Night',
        subtitle: 'Open Lawn · Fairy lights, music & stardust',
      },
      {
        imgKey: 'vivaah',
        kicker: 'WEDNESDAY · 27 JANUARY 2027 · 8:00 AM',
        title: 'Vaidik Vivaah',
        subtitle: 'Open Lawn · Sacred vows & morning blessings',
      },
      {
        imgKey: 'baarat',
        kicker: 'WEDNESDAY · 27 JANUARY 2027 · 11:30 AM',
        title: 'The Baarat',
        subtitle: 'Hotel VITS Satyajeet · Dhol, dance & grand arrival',
      },
      {
        imgKey: 'varmaala',
        kicker: 'WEDNESDAY · 27 JANUARY 2027 · 2:15 PM',
        title: 'Varmaala · Nobel Hall',
        subtitle: 'Hotel VITS Satyajeet, Karad, Maharashtra',
      },
    ];

    const DURATION = 25;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    let playing = false;
    let currentTime = 0;
    let lastStamp = 0;

    const motes = Array.from({ length: 36 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1 + Math.random() * 2.4,
      vy: -0.25 - Math.random() * 0.45,
      a: 0.25 + Math.random() * 0.55,
    }));

    function drawCoverImage(im, zoom, panX, alpha) {
      if (!im || !im.complete || im.naturalWidth === 0) return;
      const scale = Math.max(W / im.naturalWidth, H / im.naturalHeight) * zoom;
      const dw = im.naturalWidth * scale;
      const dh = im.naturalHeight * scale;
      const dx = (W - dw) * 0.5 + panX;
      const dy = (H - dh) * 0.34;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(im, dx, dy, dw, dh);
      ctx.restore();
    }

    function formatTime(sec) {
      const s = Math.max(0, Math.floor(sec));
      return `0:${String(s).padStart(2, '0')}`;
    }

    function renderFrame(t) {
      ctx.fillStyle = '#140508';
      ctx.fillRect(0, 0, W, H);

      const segLen = DURATION / SCENES.length;
      const idx = Math.min(SCENES.length - 1, Math.floor(t / segLen));
      const local = (t - idx * segLen) / segLen;
      const scene = SCENES[idx];

      const fadeIn = Math.min(1, local / 0.16);
      const fadeOut = Math.min(1, (1 - local) / 0.16);
      const alpha = Math.min(fadeIn, fadeOut);

      const zoom = 1.03 + local * 0.08;
      const panX = (idx % 2 === 0 ? 1 : -1) * (local - 0.5) * 28;
      drawCoverImage(imgs[scene.imgKey], zoom, panX, 0.7 * alpha);

      const scrim = ctx.createRadialGradient(W * 0.5, H * 0.48, 40, W * 0.5, H * 0.5, W * 0.65);
      scrim.addColorStop(0, 'rgba(26, 7, 11, 0.46)');
      scrim.addColorStop(1, 'rgba(12, 3, 5, 0.86)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(246, 225, 168, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(24, 22, W - 48, H - 44);
      ctx.strokeStyle = 'rgba(217, 168, 78, 0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(32, 30, W - 64, H - 60);

      motes.forEach((m) => {
        if (playing) {
          m.y += m.vy;
          if (m.y < 0) m.y = H;
        }
        ctx.fillStyle = `rgba(255, 234, 170, ${m.a * alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const rise = (1 - fadeIn) * 14;

      ctx.fillStyle = '#f6e1a8';
      ctx.font = '600 16px "Cinzel", Georgia, serif';
      ctx.fillText(scene.kicker, W / 2, H * 0.37 + rise);

      ctx.strokeStyle = 'rgba(246, 225, 168, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 70, H * 0.425 + rise);
      ctx.lineTo(W / 2 + 70, H * 0.425 + rise);
      ctx.stroke();

      ctx.fillStyle = '#fff4cf';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 16;
      ctx.font = scene.script ? '400 72px "Great Vibes", cursive' : '600 44px "Cinzel", Georgia, serif';
      ctx.fillText(scene.title, W / 2, H * 0.52 + rise);

      ctx.shadowBlur = 8;
      ctx.fillStyle = 'rgba(255, 244, 218, 0.94)';
      ctx.font = 'italic 24px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(scene.subtitle, W / 2, H * 0.64 + rise);
      ctx.restore();

      if (scrubber) scrubber.value = String(Math.round((t / DURATION) * 1000));
      if (timeDisplay) timeDisplay.textContent = `${formatTime(t)} / ${formatTime(DURATION)}`;
    }

    function setPlaying(next) {
      playing = next;
      if (toggleBtn) toggleBtn.textContent = playing ? 'Pause' : 'Play';
      if (playOverlay) playOverlay.classList.toggle('is-hidden', playing);
      if (playing) {
        if (currentTime >= DURATION - 0.05) currentTime = 0;
        lastStamp = performance.now();
        if (!SoundEngine.isPlaying()) SoundEngine.start();
      }
    }

    function loop(ts) {
      if (playing) {
        const dt = Math.min(0.08, (ts - lastStamp) / 1000);
        lastStamp = ts;
        currentTime += dt;
        if (currentTime >= DURATION) {
          currentTime = DURATION;
          setPlaying(false);
        }
      }
      renderFrame(currentTime);
      window.requestAnimationFrame(loop);
    }

    if (playOverlay) playOverlay.addEventListener('click', () => setPlaying(true));
    if (toggleBtn) toggleBtn.addEventListener('click', () => setPlaying(!playing));
    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        currentTime = 0;
        setPlaying(true);
      });
    }
    if (scrubber) {
      scrubber.addEventListener('input', () => {
        currentTime = (Number(scrubber.value) / 1000) * DURATION;
        renderFrame(currentTime);
      });
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) section.classList.add('curtains-open');
          else if (playing) setPlaying(false);
        });
      },
      { threshold: 0.25 }
    );
    io.observe(section);

    window.requestAnimationFrame(loop);
  }

  /* =====================================================================
     9. SCROLL REVEALS & CHAPTER PROGRESS RAIL
     ===================================================================== */
  function initScrollObservers() {
    const dirSec = document.getElementById('directions');
    const finalCrystal = document.getElementById('finalCrystal');

    const revealTargets = [dirSec, finalCrystal].filter(Boolean);
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('in-view');
        });
      },
      { threshold: 0.25 }
    );
    revealTargets.forEach((el) => revealObserver.observe(el));

    const railLinks = Array.from(document.querySelectorAll('#chapterRail a'));
    const ribbonLinks = Array.from(document.querySelectorAll('#scrollUpRibbon .sur-links a'));
    const sections = railLinks
      .map((a) => document.getElementById(a.getAttribute('data-chapter')))
      .filter(Boolean);

    const railObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            railLinks.forEach((link) => {
              link.classList.toggle('active', link.getAttribute('data-chapter') === id);
            });
            ribbonLinks.forEach((link) => {
              link.classList.toggle('active', link.getAttribute('data-scroll-to') === id);
            });
          }
        });
      },
      { threshold: 0.35 }
    );
    sections.forEach((s) => railObserver.observe(s));
  }

  /* =====================================================================
     10. SCROLL-UP CONCIERGE RIBBON, PROGRESS BAR & FLOATING MEDALLION
     ===================================================================== */
  function initScrollUpFeatures() {
    const progressBar = document.getElementById('scrollProgressBar');
    const ribbon = document.getElementById('scrollUpRibbon');
    const fab = document.getElementById('scrollUpFab');

    let lastScrollY = window.scrollY || 0;
    let ticking = false;

    function setScrollUpVisible(visible) {
      if (ribbon) ribbon.classList.toggle('is-visible', visible);
      if (fab) fab.classList.toggle('is-visible', visible);
      document.body.classList.toggle('scroll-up-active', visible);
    }

    function updateOnScroll() {
      ticking = false;
      const currentY = window.scrollY || 0;
      const docHeight = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress = Math.min(1, Math.max(0, currentY / docHeight));

      if (progressBar) {
        progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      if (document.body.classList.contains('locked')) {
        setScrollUpVisible(false);
        lastScrollY = currentY;
        return;
      }

      const delta = currentY - lastScrollY;
      if (currentY < 180) {
        setScrollUpVisible(false);
      } else if (delta < -6 && currentY > 300) {
        setScrollUpVisible(true);
      } else if (delta > 12) {
        setScrollUpVisible(false);
      }

      lastScrollY = currentY;
    }

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(updateOnScroll);
        }
      },
      { passive: true }
    );

    if (fab) {
      fab.addEventListener('click', () => {
        const hero = document.getElementById('invitation');
        if (hero) hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  /* =====================================================================
     11. PALACE JHAROKHA COSTUME WINDOWS (WOMEN & MEN PER EVENT)
     ===================================================================== */
  function initCostumeWindows() {
    const showcases = Array.from(document.querySelectorAll('.attire-showcase'));
    if (!showcases.length) return;

    const showcaseObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
          }
        });
      },
      { threshold: 0.16 }
    );

    showcases.forEach((showcase) => {
      showcaseObserver.observe(showcase);
      const windows = Array.from(showcase.querySelectorAll('.costume-window'));
      const toggleBtn = showcase.querySelector('[data-toggle-windows]');

      function syncToggleLabel() {
        if (!toggleBtn) return;
        const allOpen = windows.length > 0 && windows.every((w) => w.classList.contains('is-open'));
        toggleBtn.textContent = allOpen ? 'Close Windows' : 'Open Both Windows';
      }

      function setWindowState(win, open) {
        win.classList.toggle('is-open', open);
        win.setAttribute('aria-expanded', open ? 'true' : 'false');
      }

      windows.forEach((win) => {
        const toggleSingle = (e) => {
          e.stopPropagation();
          const next = !win.classList.contains('is-open');
          setWindowState(win, next);
          if (next) SoundEngine.playSparkleChime();
          syncToggleLabel();
        };

        win.addEventListener('click', toggleSingle);
        win.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleSingle(e);
          }
        });
      });

      if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const allOpen = windows.every((w) => w.classList.contains('is-open'));
          const next = !allOpen;
          windows.forEach((w) => setWindowState(w, next));
          if (next) SoundEngine.playSparkleChime();
          syncToggleLabel();
        });
      }
    });
  }

  /* =====================================================================
     12. 3D PERSPECTIVE HOVER TILT & GOLDEN SHEEN ON CARICATURE CARDS
     ===================================================================== */
  function initTiltCards() {
    if (prefersReducedMotion) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const cards = Array.from(document.querySelectorAll('.tilt-card'));
    cards.forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        const rotY = (x - 0.5) * 9;
        const rotX = (0.5 - y) * 9;
        card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        card.style.transform = `perspective(920px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-4px)`;
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }

  /* =====================================================================
     13. FINALE BLESSINGS PETAL & GOLD SHOWER + GRATITUDE TOAST
     ===================================================================== */
  function initBlessingsShower() {
    const section = document.getElementById('blessings');
    const canvas = document.getElementById('blessingsCanvas');
    const btn = document.getElementById('sendBlessingsBtn');
    const toast = document.getElementById('blessingToast');
    if (!section || !canvas || !btn) return;

    const ctx = canvas.getContext('2d');
    const particles = [];
    let animId = null;
    let toastTimer = null;
    let blessingCount = 0;

    const MESSAGES = [
      'Your warm blessings have been received with love ❀',
      'Thank you for showering Kaustubh & Mrunalini with joy ✧',
      'With gratitude from the Patil & Jadhav Families ❀',
      'May your blessings light the beginning of their forever ✧',
    ];

    function resize() {
      const rect = section.getBoundingClientRect();
      canvas.width = Math.max(300, rect.width);
      canvas.height = Math.max(400, rect.height);
    }

    function launchShower() {
      resize();
      const w = canvas.width;
      const h = canvas.height;
      const colors = ['#ffe699', '#f472b6', '#e11d48', '#f59e0b', '#fff5d6'];

      for (let i = 0; i < 46; i++) {
        particles.push({
          x: w * 0.5 + (Math.random() - 0.5) * Math.min(w * 0.65, 360),
          y: h * 0.72 + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 5.2,
          vy: -4.2 - Math.random() * 5.4,
          size: 5 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.14,
          color: colors[i % colors.length],
          kind: i % 3 === 0 ? 'spark' : 'petal',
          alpha: 1,
        });
      }

      if (!animId) animate();
    }

    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 0.12;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        p.alpha -= 0.011;
        if (p.alpha <= 0 || p.y > canvas.height + 24) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.kind === 'spark') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.52, p.size, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (particles.length > 0) {
        animId = window.requestAnimationFrame(animate);
      } else {
        animId = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    btn.addEventListener('click', () => {
      SoundEngine.playSparkleChime();
      if (!prefersReducedMotion) launchShower();
      if (toast) {
        toast.textContent = MESSAGES[blessingCount % MESSAGES.length];
        blessingCount += 1;
        toast.classList.add('is-visible');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => {
          toast.classList.remove('is-visible');
        }, 4200);
      }
    });

    window.addEventListener('resize', resize);
  }

  /* =====================================================================
     BOOTSTRAP
     ===================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    resolveGuestName();
    initOpeningDoors();
    initHeartScratchCard();
    initCountdown();
    initEventChaptersFX();
    initSangeetSection();
    initWeddingCinema();
    initScrollObservers();
    initScrollUpFeatures();
    initCostumeWindows();
    initTiltCards();
    initBlessingsShower();
  });
})();
