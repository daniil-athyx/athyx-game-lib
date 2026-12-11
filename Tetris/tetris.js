(function () {
  'use strict';

  const COLS = 10;
  const ROWS = 20;
  const BLOCK = Math.max(20, Math.min(32, Math.floor((window.innerHeight - 64) / ROWS)));

  const boardCanvas = document.getElementById('boardCanvas');
  const ctx = boardCanvas.getContext('2d');
  boardCanvas.width = COLS * BLOCK;
  boardCanvas.height = ROWS * BLOCK;

  const holdCanvas = document.getElementById('holdCanvas');
  const hctx = holdCanvas.getContext('2d');
  const nextCanvas = document.getElementById('nextCanvas');
  const nctx = nextCanvas.getContext('2d');

  const scoreEl = document.getElementById('scoreVal');
  const bestEl = document.getElementById('bestVal');
  const levelEl = document.getElementById('levelVal');
  const linesEl = document.getElementById('linesVal');
  const overlayEl = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlaySub = document.getElementById('overlaySub');
  const playBtn = document.getElementById('playBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const muteBtn = document.getElementById('muteBtn');
  const calloutEl = document.getElementById('callout');

  const COLORS = {
    I: { fill: '#06b6d4', light: '#67e8f9', dark: '#0e7490' },
    O: { fill: '#eab308', light: '#fef08a', dark: '#a16207' },
    T: { fill: '#a855f7', light: '#e9d5ff', dark: '#6b21a8' },
    S: { fill: '#22c55e', light: '#bbf7d0', dark: '#15803d' },
    Z: { fill: '#ef4444', light: '#fecaca', dark: '#b91c1c' },
    J: { fill: '#3b82f6', light: '#bfdbfe', dark: '#1d4ed8' },
    L: { fill: '#f97316', light: '#fed7aa', dark: '#c2410c' }
  };

  const SHAPES = {
    I: [
      [[0,1],[1,1],[2,1],[3,1]],
      [[2,0],[2,1],[2,2],[2,3]],
      [[0,2],[1,2],[2,2],[3,2]],
      [[1,0],[1,1],[1,2],[1,3]]
    ],
    O: [
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[2,1]]
    ],
    T: [
      [[1,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[2,1],[1,2]],
      [[1,0],[0,1],[1,1],[1,2]]
    ],
    S: [
      [[1,0],[2,0],[0,1],[1,1]],
      [[1,0],[1,1],[2,1],[2,2]],
      [[1,1],[2,1],[0,2],[1,2]],
      [[0,0],[0,1],[1,1],[1,2]]
    ],
    Z: [
      [[0,0],[1,0],[1,1],[2,1]],
      [[2,0],[1,1],[2,1],[1,2]],
      [[0,1],[1,1],[1,2],[2,2]],
      [[1,0],[0,1],[1,1],[0,2]]
    ],
    J: [
      [[0,0],[0,1],[1,1],[2,1]],
      [[1,0],[2,0],[1,1],[1,2]],
      [[0,1],[1,1],[2,1],[2,2]],
      [[1,0],[1,1],[0,2],[1,2]]
    ],
    L: [
      [[2,0],[0,1],[1,1],[2,1]],
      [[1,0],[1,1],[1,2],[2,2]],
      [[0,1],[1,1],[2,1],[0,2]],
      [[0,0],[1,0],[1,1],[1,2]]
    ]
  };

  // Official SRS Wall Kick tables
  const KICKS_JLSTZ = {
    '0>1': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    '1>0': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    '1>2': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    '2>1': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    '2>3': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
    '3>2': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    '3>0': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    '0>3': [[0,0],[1,0],[1,-1],[0,2],[1,2]]
  };

  const KICKS_I = {
    '0>1': [[0,0],[-2,0],[1,0],[-2,1],[1,-2]],
    '1>0': [[0,0],[2,0],[-1,0],[2,-1],[-1,2]],
    '1>2': [[0,0],[-1,0],[2,0],[-1,-2],[2,1]],
    '2>1': [[0,0],[1,0],[-2,0],[1,2],[-2,-1]],
    '2>3': [[0,0],[2,0],[-1,0],[2,-1],[-1,2]],
    '3>2': [[0,0],[-2,0],[1,0],[-2,1],[1,-2]],
    '3>0': [[0,0],[1,0],[-2,0],[1,2],[-2,-1]],
    '0>3': [[0,0],[-1,0],[2,0],[-1,-2],[2,1]]
  };

  // Web Audio Synth SFX
  let audioCtx = null;
  let muted = false;
  function playTone(freq, dur, type = 'triangle', vol = 0.08, endFreq = null) {
    if (muted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, audioCtx.currentTime + dur);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  let board = [];
  let bag = [];
  let queue = [];
  let current = null;
  let holdType = null;
  let holdUsed = false;
  let score = 0;
  let bestScore = parseInt(localStorage.getItem('athyx_tetris_best') || '0', 10) || 0;
  let lines = 0;
  let level = 1;
  let combo = -1;
  let backToBack = false;
  let state = 'title'; // title | playing | paused | gameover
  let dropAccum = 0;
  let lockTimer = 0;
  let lockResets = 0;
  let lastTime = 0;
  let particles = [];
  let flashRows = [];
  let flashTimer = 0;
  let calloutTimer = null;

  bestEl.textContent = bestScore.toLocaleString();

  function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function refillBag() {
    const types = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }
    bag.push(...types);
  }

  function nextFromBag() {
    if (bag.length === 0) refillBag();
    return bag.shift();
  }

  function ensureQueue() {
    while (queue.length < 5) queue.push(nextFromBag());
  }

  function getCells(type, rot, x, y) {
    return SHAPES[type][rot].map(([cx, cy]) => [x + cx, y + cy]);
  }

  function collides(type, rot, x, y) {
    const cells = getCells(type, rot, x, y);
    for (const [cx, cy] of cells) {
      if (cx < 0 || cx >= COLS || cy >= ROWS) return true;
      if (cy >= 0 && board[cy][cx]) return true;
    }
    return false;
  }

  function spawnPiece(type = null) {
    ensureQueue();
    const t = type || queue.shift();
    ensureQueue();
    const piece = { type: t, rot: 0, x: 3, y: -1, lastWasRotate: false };
    if (collides(piece.type, piece.rot, piece.x, piece.y + 1)) {
      if (collides(piece.type, piece.rot, piece.x, piece.y)) {
        triggerGameOver();
        return;
      }
    } else {
      piece.y = 0;
    }
    current = piece;
    holdUsed = false;
    lockTimer = 0;
    lockResets = 0;
    dropAccum = 0;
    drawPreviews();
  }

  function triggerGameOver() {
    state = 'gameover';
    playTone(220, 0.35, 'sawtooth', 0.1, 70);
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem('athyx_tetris_best', String(bestScore));
      bestEl.textContent = bestScore.toLocaleString();
    }
    overlayTitle.textContent = 'GAME OVER';
    overlaySub.textContent = `Score: ${score.toLocaleString()} • Level ${level} • ${lines} Lines`;
    playBtn.textContent = 'PLAY AGAIN';
    overlayEl.classList.remove('hidden');
  }

  function showCallout(text) {
    calloutEl.textContent = text;
    calloutEl.classList.remove('show');
    void calloutEl.offsetWidth;
    calloutEl.classList.add('show');
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => calloutEl.classList.remove('show'), 950);
  }

  function spawnLineParticles(row) {
    for (let x = 0; x < COLS; x++) {
      const col = board[row][x] || 'I';
      const color = COLORS[col].light;
      for (let i = 0; i < 3; i++) {
        particles.push({
          x: (x + 0.5) * BLOCK,
          y: (row + 0.5) * BLOCK,
          vx: (Math.random() - 0.5) * 260,
          vy: (Math.random() - 0.7) * 220,
          size: 3 + Math.random() * 4,
          color,
          life: 0.45 + Math.random() * 0.25
        });
      }
    }
  }

  function isTSpin() {
    if (!current || current.type !== 'T' || !current.lastWasRotate) return false;
    const cx = current.x + 1;
    const cy = current.y + 1;
    const corners = [[cx - 1, cy - 1], [cx + 1, cy - 1], [cx - 1, cy + 1], [cx + 1, cy + 1]];
    let filled = 0;
    for (const [x, y] of corners) {
      if (x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x])) filled++;
    }
    return filled >= 3;
  }

  function lockPiece() {
    const tSpin = isTSpin();
    const cells = getCells(current.type, current.rot, current.x, current.y);
    let toppedOut = false;
    for (const [cx, cy] of cells) {
      if (cy < 0) {
        toppedOut = true;
      } else {
        board[cy][cx] = current.type;
      }
    }
    if (toppedOut) {
      triggerGameOver();
      return;
    }

    const fullRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (board[r].every(cell => cell !== null)) fullRows.push(r);
    }

    if (fullRows.length > 0) {
      combo++;
      fullRows.forEach(r => spawnLineParticles(r));
      flashRows = fullRows.slice();
      flashTimer = 0.14;

      for (const r of fullRows) {
        board.splice(r, 1);
        board.unshift(Array(COLS).fill(null));
      }

      const cleared = fullRows.length;
      lines += cleared;
      const newLevel = Math.floor(lines / 10) + 1;
      if (newLevel > level) {
        level = newLevel;
        playTone(523, 0.12, 'sine', 0.1, 784);
      }

      let pts = 0;
      let label = '';
      if (tSpin) {
        pts = [400, 800, 1200, 1600][cleared] || 1200;
        label = `T-SPIN ${['', 'SINGLE', 'DOUBLE', 'TRIPLE'][cleared] || ''}!`;
      } else {
        pts = [0, 100, 300, 500, 800][cleared] || 800;
        if (cleared === 4) label = 'TETRIS!';
        else if (cleared === 3) label = 'TRIPLE!';
        else if (cleared === 2) label = 'DOUBLE!';
      }

      const isDifficult = cleared === 4 || tSpin;
      if (isDifficult && backToBack) {
        pts = Math.round(pts * 1.5);
        label = 'B2B ' + label;
      }
      backToBack = isDifficult;

      if (combo > 0) {
        pts += 50 * combo;
        if (!label && combo >= 2) label = `${combo}x COMBO!`;
      }

      score += pts * level;
      if (label) showCallout(label);

      if (cleared === 4) {
        playTone(523, 0.12, 'square', 0.08, 1046);
      } else {
        playTone(440 + cleared * 90, 0.11, 'triangle', 0.09, 660 + cleared * 90);
      }
    } else {
      combo = -1;
      playTone(150, 0.05, 'sine', 0.06, 95);
    }

    updateStatsUI();
    spawnPiece();
  }

  function updateStatsUI() {
    scoreEl.textContent = score.toLocaleString();
    levelEl.textContent = String(level);
    linesEl.textContent = String(lines);
    if (score > bestScore) {
      bestScore = score;
      bestEl.textContent = bestScore.toLocaleString();
      localStorage.setItem('athyx_tetris_best', String(bestScore));
    }
  }

  function moveHorizontal(dx) {
    if (!current || state !== 'playing') return false;
    if (!collides(current.type, current.rot, current.x + dx, current.y)) {
      current.x += dx;
      current.lastWasRotate = false;
      if (lockTimer > 0 && lockResets < 15) {
        lockTimer = 0;
        lockResets++;
      }
      playTone(280, 0.03, 'triangle', 0.04);
      return true;
    }
    return false;
  }

  function rotate(dir) {
    if (!current || state !== 'playing') return false;
    if (current.type === 'O') return true;
    const from = current.rot;
    const to = (from + dir + 4) % 4;
    const table = current.type === 'I' ? KICKS_I : KICKS_JLSTZ;
    const kicks = table[`${from}>${to}`] || [[0, 0]];
    for (const [kx, ky] of kicks) {
      if (!collides(current.type, to, current.x + kx, current.y + ky)) {
        current.x += kx;
        current.y += ky;
        current.rot = to;
        current.lastWasRotate = true;
        if (lockTimer > 0 && lockResets < 15) {
          lockTimer = 0;
          lockResets++;
        }
        playTone(420, 0.045, 'triangle', 0.06, 520);
        return true;
      }
    }
    return false;
  }

  function softDrop() {
    if (!current || state !== 'playing') return false;
    if (!collides(current.type, current.rot, current.x, current.y + 1)) {
      current.y++;
      current.lastWasRotate = false;
      score += 1;
      dropAccum = 0;
      updateStatsUI();
      return true;
    }
    return false;
  }

  function hardDrop() {
    if (!current || state !== 'playing') return;
    let dist = 0;
    while (!collides(current.type, current.rot, current.x, current.y + 1)) {
      current.y++;
      dist++;
    }
    score += dist * 2;
    playTone(190, 0.07, 'square', 0.07, 80);
    updateStatsUI();
    lockPiece();
  }

  function holdPiece() {
    if (!current || state !== 'playing' || holdUsed) return;
    const prev = holdType;
    holdType = current.type;
    holdUsed = true;
    playTone(360, 0.05, 'sine', 0.06, 480);
    if (prev) {
      spawnPiece(prev);
      holdUsed = true;
    } else {
      spawnPiece();
      holdUsed = true;
    }
    drawPreviews();
  }

  function getGhostY() {
    let gy = current.y;
    while (!collides(current.type, current.rot, current.x, gy + 1)) gy++;
    return gy;
  }

  function drawBlock(targetCtx, x, y, size, type, alpha = 1) {
    const c = COLORS[type];
    targetCtx.save();
    targetCtx.globalAlpha = alpha;
    const px = x * size;
    const py = y * size;
    const pad = 1.5;
    const w = size - pad * 2;

    targetCtx.fillStyle = c.fill;
    targetCtx.fillRect(px + pad, py + pad, w, w);

    // Top-left bevel highlight
    targetCtx.fillStyle = c.light;
    targetCtx.fillRect(px + pad, py + pad, w, 3);
    targetCtx.fillRect(px + pad, py + pad, 3, w);

    // Bottom-right bevel shadow
    targetCtx.fillStyle = c.dark;
    targetCtx.fillRect(px + pad, py + pad + w - 3, w, 3);
    targetCtx.fillRect(px + pad + w - 3, py + pad, 3, w);

    // Subtle inner shine
    targetCtx.fillStyle = 'rgba(255,255,255,0.14)';
    targetCtx.fillRect(px + pad + 4, py + pad + 4, w - 8, (w - 8) * 0.45);
    targetCtx.restore();
  }

  function drawMiniPiece(targetCtx, type, offsetY, cellSize, alpha = 1) {
    const cells = SHAPES[type][0];
    let minX = 4, maxX = 0, minY = 4, maxY = 0;
    for (const [cx, cy] of cells) {
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
    }
    const pw = (maxX - minX + 1) * cellSize;
    const ox = (targetCtx.canvas.width - pw) / 2 - minX * cellSize;
    const oy = offsetY - minY * cellSize;
    for (const [cx, cy] of cells) {
      targetCtx.save();
      targetCtx.translate(ox, oy);
      drawBlock(targetCtx, cx, cy, cellSize, type, alpha);
      targetCtx.restore();
    }
  }

  function drawPreviews() {
    hctx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
    if (holdType) {
      drawMiniPiece(hctx, holdType, 18, 22, holdUsed ? 0.35 : 1);
    }

    nctx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    for (let i = 0; i < Math.min(4, queue.length); i++) {
      drawMiniPiece(nctx, queue[i], 14 + i * 64, 20, 1);
    }
  }

  function drawBoard() {
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * BLOCK + 0.5, 0);
      ctx.lineTo(x * BLOCK + 0.5, boardCanvas.height);
      ctx.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * BLOCK + 0.5);
      ctx.lineTo(boardCanvas.width, y * BLOCK + 0.5);
      ctx.stroke();
    }

    // Placed blocks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c]) drawBlock(ctx, c, r, BLOCK, board[r][c], 1);
      }
    }

    // Line-clear flash
    if (flashTimer > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.6, flashTimer * 4)})`;
      for (const r of flashRows) {
        ctx.fillRect(0, r * BLOCK, boardCanvas.width, BLOCK);
      }
    }

    // Ghost + Active piece
    if (current && state !== 'title') {
      const gy = getGhostY();
      const ghostCells = getCells(current.type, current.rot, current.x, gy);
      for (const [cx, cy] of ghostCells) {
        if (cy >= 0) {
          ctx.save();
          ctx.strokeStyle = COLORS[current.type].light;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx * BLOCK + 2.5, cy * BLOCK + 2.5, BLOCK - 5, BLOCK - 5);
          ctx.restore();
        }
      }
      const activeCells = getCells(current.type, current.rot, current.x, current.y);
      for (const [cx, cy] of activeCells) {
        if (cy >= 0) drawBlock(ctx, cx, cy, BLOCK, current.type, 1);
      }
    }

    // Particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    }
  }

  function getGravityInterval() {
    // Guideline-like speed curve (seconds per row)
    return Math.max(0.05, Math.pow(0.8 - (level - 1) * 0.007, level - 1));
  }

  function startGame() {
    board = createBoard();
    bag = [];
    queue = [];
    holdType = null;
    holdUsed = false;
    score = 0;
    lines = 0;
    level = 1;
    combo = -1;
    backToBack = false;
    particles = [];
    flashRows = [];
    flashTimer = 0;
    state = 'playing';
    updateStatsUI();
    spawnPiece();
    overlayEl.classList.add('hidden');
    pauseBtn.textContent = 'Pause';
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      overlayTitle.textContent = 'PAUSED';
      overlaySub.textContent = 'Press P or click Resume to continue.';
      playBtn.textContent = 'RESUME';
      overlayEl.classList.remove('hidden');
      pauseBtn.textContent = 'Resume';
    } else if (state === 'paused') {
      state = 'playing';
      lastTime = performance.now();
      overlayEl.classList.add('hidden');
      pauseBtn.textContent = 'Pause';
    }
  }

  // DAS / ARR smooth keyboard handling
  const keys = {};
  let dasDir = 0;
  let dasTimer = 0;
  let arrTimer = 0;
  const DAS_DELAY = 0.14;
  const ARR_RATE = 0.035;

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'KeyP') {
      togglePause();
      return;
    }
    if (e.code === 'KeyR' && state !== 'title') {
      startGame();
      return;
    }
    if (state !== 'playing') {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (state === 'paused') togglePause();
        else startGame();
      }
      return;
    }

    if (e.repeat) return;
    keys[e.code] = true;

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      dasDir = -1;
      dasTimer = 0;
      arrTimer = 0;
      moveHorizontal(-1);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      dasDir = 1;
      dasTimer = 0;
      arrTimer = 0;
      moveHorizontal(1);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      softDrop();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyX' || e.code === 'KeyW') {
      rotate(1);
    } else if (e.code === 'KeyZ' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
      rotate(-1);
    } else if (e.code === 'Space') {
      hardDrop();
    } else if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      holdPiece();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && dasDir === -1) {
      dasDir = (keys['ArrowRight'] || keys['KeyD']) ? 1 : 0;
      dasTimer = 0;
    }
    if ((e.code === 'ArrowRight' || e.code === 'KeyD') && dasDir === 1) {
      dasDir = (keys['ArrowLeft'] || keys['KeyA']) ? -1 : 0;
      dasTimer = 0;
    }
  });

  playBtn.onclick = () => {
    if (state === 'paused') togglePause();
    else startGame();
  };
  pauseBtn.onclick = togglePause;
  muteBtn.onclick = () => {
    muted = !muted;
    muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  };

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;

    if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 520 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state === 'playing' && current) {
      // DAS / ARR horizontal movement
      if (dasDir !== 0) {
        dasTimer += dt;
        if (dasTimer >= DAS_DELAY) {
          arrTimer += dt;
          while (arrTimer >= ARR_RATE) {
            arrTimer -= ARR_RATE;
            if (!moveHorizontal(dasDir)) break;
          }
        }
      }

      // Soft drop hold
      const softHeld = keys['ArrowDown'] || keys['KeyS'];
      const interval = softHeld ? Math.min(0.045, getGravityInterval()) : getGravityInterval();
      dropAccum += dt;

      if (dropAccum >= interval) {
        dropAccum = 0;
        if (!collides(current.type, current.rot, current.x, current.y + 1)) {
          current.y++;
          current.lastWasRotate = false;
          if (softHeld) {
            score += 1;
            updateStatsUI();
          }
          lockTimer = 0;
        }
      }

      // Lock delay when grounded
      if (collides(current.type, current.rot, current.x, current.y + 1)) {
        lockTimer += dt;
        if (lockTimer >= 0.5) {
          lockPiece();
        }
      } else {
        lockTimer = 0;
      }
    }

    drawBoard();
    requestAnimationFrame(tick);
  }

  board = createBoard();
  drawBoard();
  requestAnimationFrame((t) => { lastTime = t; tick(t); });
})();
