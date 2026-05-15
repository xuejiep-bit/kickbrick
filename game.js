(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const scoreEl = document.getElementById('score');
  const hiEl = document.getElementById('hi');
  const livesEl = document.getElementById('lives');
  const levelEl = document.getElementById('level');
  const mutedEl = document.getElementById('muted');

  const W = canvas.width;
  const H = canvas.height;

  const COLORS = ['#ff2bd6', '#ff8a00', '#fff21f', '#39ff14', '#00fff7'];

  const state = {
    running: false,
    paused: false,
    muted: false,
    score: 0,
    hi: parseInt(localStorage.getItem('brickbuster_hi') || '0', 10),
    lives: 3,
    level: 1,
    paddle: { x: W / 2 - 50, y: H - 40, w: 100, h: 10, speed: 8 },
    ball: { x: W / 2, y: H - 60, r: 6, vx: 4, vy: -4, stuck: true },
    bricks: [],
    particles: [],
    flashes: [],
    keys: {},
    pointerX: null,
  };

  function buildLevel(level) {
    const rows = Math.min(4 + level, 8);
    const cols = 10;
    const pad = 4;
    const offsetTop = 60;
    const offsetLeft = 20;
    const brickW = (W - offsetLeft * 2 - pad * (cols - 1)) / cols;
    const brickH = 18;
    const bricks = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        bricks.push({
          x: offsetLeft + c * (brickW + pad),
          y: offsetTop + r * (brickH + pad),
          w: brickW,
          h: brickH,
          color: COLORS[r % COLORS.length],
          hp: 1,
          alive: true,
        });
      }
    }
    return bricks;
  }

  // --- AUDIO (chiptune-ish beeps) ---
  let actx = null;
  function audio() {
    if (state.muted) return null;
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    return actx;
  }
  function beep(freq, dur = 0.07, type = 'square', gain = 0.05) {
    const a = audio();
    if (!a) return;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g).connect(a.destination);
    osc.start();
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    osc.stop(a.currentTime + dur);
  }

  // --- INPUT ---
  window.addEventListener('keydown', (e) => {
    state.keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') {
      e.preventDefault();
      if (!state.running) start();
      else if (state.ball.stuck) launchBall();
    }
    if (e.key.toLowerCase() === 'p' && state.running) togglePause();
    if (e.key.toLowerCase() === 'm') toggleMute();
  });
  window.addEventListener('keyup', (e) => { state.keys[e.key.toLowerCase()] = false; });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.pointerX = ((e.clientX - rect.left) / rect.width) * W;
  });
  canvas.addEventListener('touchmove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const t = e.touches[0];
    state.pointerX = ((t.clientX - rect.left) / rect.width) * W;
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('click', () => {
    if (!state.running) start();
    else if (state.ball.stuck) launchBall();
  });
  overlay.addEventListener('click', () => { if (!state.running) start(); });

  function toggleMute() {
    state.muted = !state.muted;
    mutedEl.textContent = state.muted ? '♪ OFF' : '♪ ON';
  }
  function togglePause() {
    state.paused = !state.paused;
    if (state.paused) showOverlay('PAUSED', 'PRESS P TO RESUME');
    else hideOverlay();
  }

  function showOverlay(title, sub) {
    overlay.classList.remove('hidden');
    overlay.innerHTML = `<div class="overlay-inner"><h1>${title}</h1><p class="blink">${sub}</p></div>`;
  }
  function hideOverlay() { overlay.classList.add('hidden'); }

  function launchBall() {
    state.ball.stuck = false;
    const angle = (Math.random() * 0.6 - 0.3) - Math.PI / 2; // up-ish
    const speed = 5.5 + state.level * 0.2;
    state.ball.vx = Math.cos(angle) * speed;
    state.ball.vy = Math.sin(angle) * speed;
    beep(660, 0.06, 'square');
  }

  function start() {
    state.running = true;
    state.paused = false;
    state.score = 0;
    state.lives = 3;
    state.level = 1;
    state.bricks = buildLevel(1);
    resetBall();
    hideOverlay();
    beep(440, 0.05); setTimeout(() => beep(660, 0.05), 70); setTimeout(() => beep(880, 0.08), 140);
    updateHud();
  }

  function nextLevel() {
    state.level += 1;
    state.bricks = buildLevel(state.level);
    resetBall();
    beep(523, 0.08); setTimeout(() => beep(784, 0.08), 80); setTimeout(() => beep(1046, 0.12), 160);
    showOverlay(`LEVEL ${state.level}`, 'PRESS SPACE');
    state.ball.stuck = true;
  }

  function resetBall() {
    state.ball.stuck = true;
    state.paddle.x = W / 2 - state.paddle.w / 2;
    state.ball.x = state.paddle.x + state.paddle.w / 2;
    state.ball.y = state.paddle.y - 10;
    state.ball.vx = 0;
    state.ball.vy = 0;
  }

  function gameOver() {
    state.running = false;
    if (state.score > state.hi) {
      state.hi = state.score;
      localStorage.setItem('brickbuster_hi', String(state.hi));
    }
    updateHud();
    showOverlay('GAME OVER', `SCORE ${state.score} — CLICK TO RESTART`);
    beep(220, 0.2, 'sawtooth', 0.08);
    setTimeout(() => beep(165, 0.3, 'sawtooth', 0.08), 200);
  }

  function updateHud() {
    scoreEl.textContent = String(state.score).padStart(4, '0');
    hiEl.textContent = String(state.hi).padStart(4, '0');
    livesEl.textContent = '♥'.repeat(Math.max(0, state.lives)) || '×';
    levelEl.textContent = String(state.level);
  }

  function spawnParticles(x, y, color) {
    for (let i = 0; i < 8; i++) {
      state.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4 - 1,
        life: 30 + Math.random() * 20,
        color,
      });
    }
  }

  // --- UPDATE ---
  function update() {
    // paddle
    if (state.pointerX !== null) {
      state.paddle.x += (state.pointerX - (state.paddle.x + state.paddle.w / 2)) * 0.35;
    }
    if (state.keys['arrowleft'] || state.keys['a']) state.paddle.x -= state.paddle.speed;
    if (state.keys['arrowright'] || state.keys['d']) state.paddle.x += state.paddle.speed;
    state.paddle.x = Math.max(0, Math.min(W - state.paddle.w, state.paddle.x));

    if (state.ball.stuck) {
      state.ball.x = state.paddle.x + state.paddle.w / 2;
      state.ball.y = state.paddle.y - state.ball.r - 2;
    } else {
      state.ball.x += state.ball.vx;
      state.ball.y += state.ball.vy;

      // walls
      if (state.ball.x < state.ball.r) { state.ball.x = state.ball.r; state.ball.vx *= -1; beep(330, 0.03); }
      if (state.ball.x > W - state.ball.r) { state.ball.x = W - state.ball.r; state.ball.vx *= -1; beep(330, 0.03); }
      if (state.ball.y < state.ball.r) { state.ball.y = state.ball.r; state.ball.vy *= -1; beep(330, 0.03); }

      // paddle collision
      const p = state.paddle;
      if (
        state.ball.y + state.ball.r >= p.y &&
        state.ball.y + state.ball.r <= p.y + p.h + 6 &&
        state.ball.x >= p.x && state.ball.x <= p.x + p.w &&
        state.ball.vy > 0
      ) {
        const hit = (state.ball.x - (p.x + p.w / 2)) / (p.w / 2); // -1..1
        const speed = Math.hypot(state.ball.vx, state.ball.vy);
        const angle = hit * (Math.PI / 3); // up to 60deg
        state.ball.vx = Math.sin(angle) * speed;
        state.ball.vy = -Math.abs(Math.cos(angle) * speed);
        beep(550, 0.04);
      }

      // brick collision
      for (const b of state.bricks) {
        if (!b.alive) continue;
        if (
          state.ball.x + state.ball.r > b.x &&
          state.ball.x - state.ball.r < b.x + b.w &&
          state.ball.y + state.ball.r > b.y &&
          state.ball.y - state.ball.r < b.y + b.h
        ) {
          b.alive = false;
          state.score += 10 * state.level;
          spawnParticles(b.x + b.w / 2, b.y + b.h / 2, b.color);
          state.flashes.push({ x: b.x, y: b.y, w: b.w, h: b.h, life: 6 });

          // decide bounce axis by overlap
          const overlapX = Math.min(state.ball.x + state.ball.r - b.x, b.x + b.w - (state.ball.x - state.ball.r));
          const overlapY = Math.min(state.ball.y + state.ball.r - b.y, b.y + b.h - (state.ball.y - state.ball.r));
          if (overlapX < overlapY) state.ball.vx *= -1; else state.ball.vy *= -1;
          beep(700 + Math.random() * 200, 0.05);
          break;
        }
      }

      // bottom
      if (state.ball.y > H + 20) {
        state.lives -= 1;
        updateHud();
        if (state.lives <= 0) { gameOver(); return; }
        resetBall();
        beep(200, 0.18, 'triangle', 0.07);
      }
    }

    // particles
    for (const p of state.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15;
      p.life -= 1;
    }
    state.particles = state.particles.filter(p => p.life > 0);
    state.flashes = state.flashes.filter(f => --f.life > 0);

    // level clear
    if (state.bricks.every(b => !b.alive)) {
      nextLevel();
    }

    updateHud();
  }

  // --- DRAW ---
  function draw() {
    // bg
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // subtle grid
    ctx.strokeStyle = 'rgba(0, 255, 247, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // bricks
    for (const b of state.bricks) {
      if (!b.alive) continue;
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(b.x, b.y, b.w, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(b.x, b.y + b.h - 2, b.w, 2);
    }

    // flashes (brick destruction)
    for (const f of state.flashes) {
      ctx.fillStyle = `rgba(255,255,255,${f.life / 6 * 0.8})`;
      ctx.fillRect(f.x, f.y, f.w, f.h);
    }

    // paddle
    const p = state.paddle;
    ctx.shadowColor = '#00fff7';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#00fff7';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(p.x, p.y, p.w, 2);

    // ball
    ctx.shadowColor = '#fff21f';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fff21f';
    ctx.beginPath();
    ctx.arc(state.ball.x, state.ball.y, state.ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // particles
    for (const pa of state.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pa.life / 40));
      ctx.fillStyle = pa.color;
      ctx.fillRect(pa.x, pa.y, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    if (state.running && !state.paused) update();
    draw();
    requestAnimationFrame(loop);
  }

  updateHud();
  loop();
})();
