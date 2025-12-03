// Space Dodger - simple canvas game
// Controls: Arrow keys or WASD. Up/W = boost. Space = pause.

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // logical width/height (canvas internal), keep aspect ratio and scale with CSS
  const W = 800, H = 600;
  canvas.width = W;
  canvas.height = H;

  // HUD
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const overlay = document.getElementById('overlay');
  const restartBtn = document.getElementById('restart');
  const msgTitle = document.getElementById('msg-title');
  const msgText = document.getElementById('msg-text');

  // persistent best score in localStorage
  const BEST_KEY = 'space-dodger-best';
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  bestEl.textContent = 'Best: ' + best;

  // Player
  const ship = {
    x: W / 2,
    y: H - 70,
    radius: 16,
    vx: 0,
    speed: 280, // px/sec
    boostSpeed: 420,
    friction: 0.9,
    color: '#7fe7ff'
  };

  // Input
  const keys = { left: false, right: false, up: false, pause: false };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
    if (e.code === 'Space') { keys.pause = !keys.pause; e.preventDefault(); }
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && gameOver) startGame();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
  });

  // Asteroids
  let asteroids = [];
  function spawnAsteroid() {
    const size = rand(18, 55);
    const x = rand(size, W - size);
    const speed = rand(80, 220) + difficulty * 20;
    const spin = rand(-2, 2);
    asteroids.push({ x, y: -size, r: size, speed, spin, angle: Math.random() * Math.PI * 2 });
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  // Game state
  let lastTime = 0;
  let spawnTimer = 0;
  let spawnInterval = 0.9; // seconds
  let score = 0;
  let difficulty = 0; // increases over time
  let gameOver = false;
  let paused = false;

  function startGame() {
    // reset state
    asteroids = [];
    spawnTimer = 0;
    spawnInterval = 0.9;
    score = 0;
    difficulty = 0;
    gameOver = false;
    paused = false;
    overlay.classList.add('hidden');
    ship.x = W / 2;
    ship.vx = 0;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function endGame() {
    gameOver = true;
    overlay.classList.remove('hidden');
    msgTitle.textContent = 'Game Over';
    msgText.textContent = `Score: ${Math.floor(score)} — Press Enter or Restart`;
    if (score > best) {
      best = Math.floor(score);
      localStorage.setItem(BEST_KEY, best);
      bestEl.textContent = 'Best: ' + best;
      msgTitle.textContent = 'New High Score!';
    }
  }

  restartBtn.addEventListener('click', startGame);

  function loop(ts) {
    if (gameOver) return;
    if (!lastTime) lastTime = ts;
    const dt = Math.min((ts - lastTime) / 1000, 0.033); // clamp dt
    lastTime = ts;

    if (keys.pause) paused = !paused, keys.pause = false;
    if (paused) {
      draw(); // still draw paused state
      requestAnimationFrame(loop);
      return;
    }

    update(dt);
    draw();

    if (!gameOver) requestAnimationFrame(loop);
  }

  function update(dt) {
    // increase difficulty and spawn rate slowly
    difficulty += dt * 0.06;
    spawnInterval = Math.max(0.35, 0.9 - difficulty * 0.08);

    spawnTimer += dt;
    if (spawnTimer >= spawnInterval) {
      spawnTimer = 0;
      spawnAsteroid();
    }

    // player movement
    const targetSpeed = (keys.up ? ship.boostSpeed : ship.speed);
    if (keys.left) ship.vx = -targetSpeed;
    else if (keys.right) ship.vx = targetSpeed;
    else ship.vx = 0;

    ship.x += ship.vx * dt;
    // Clamp to canvas
    ship.x = Math.max(ship.radius + 6, Math.min(W - ship.radius - 6, ship.x));

    // update asteroids
    for (let i = asteroids.length - 1; i >= 0; i--) {
      const a = asteroids[i];
      a.y += a.speed * dt;
      a.angle += a.spin * dt;

      // collision: circle vs circle (simple)
      const dx = a.x - ship.x;
      const dy = a.y - ship.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < a.r + ship.radius - 2) {
        // crash
        endGame();
        return;
      }

      // remove offscreen
      if (a.y - a.r > H + 50) asteroids.splice(i, 1);
    }

    // scoring: per second plus small bonus for surviving difficulty
    score += dt * (10 + difficulty * 2);
    scoreEl.textContent = 'Score: ' + Math.floor(score);
  }

  // drawing
  function draw() {
    // clear
    ctx.clearRect(0, 0, W, H);

    // starfield background
    drawStars();

    // draw ship (triangle + thruster)
    drawShip(ship.x, ship.y, ship.radius);

    // draw asteroids
    for (const a of asteroids) drawAsteroid(a);

    // paused overlay
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = '28px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2);
    }
  }

  // small cached stars
  const stars = [];
  for (let i = 0; i < 140; i++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.3, twink: Math.random() });
  }
  function drawStars() {
    // move faint parallax
    ctx.fillStyle = '#000814';
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const o = 0.6 + 0.4 * Math.sin((performance.now() / 700) + st.twink * 7);
      ctx.fillStyle = `rgba(255,255,255,${o * 0.9})`;
      ctx.beginPath();
      ctx.arc(st.x, (st.y + (performance.now() / 60 * (st.s * 0.03))) % H, st.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShip(x, y, r) {
    // thruster when boosting
    if (keys.up) {
      ctx.beginPath();
      ctx.moveTo(x - 8, y + r);
      ctx.lineTo(x, y + r + 20 + Math.random() * 8);
      ctx.lineTo(x + 8, y + r);
      ctx.fillStyle = '#ffbf6b';
      ctx.fill();
    }

    // ship body (triangle)
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = ship.color;
    ctx.beginPath();
    ctx.moveTo(0, -r - 4);
    ctx.lineTo(-r, r);
    ctx.lineTo(r, r);
    ctx.closePath();
    ctx.fill();

    // cockpit
    ctx.fillStyle = '#041f2d';
    ctx.beginPath();
    ctx.ellipse(0, -2, r * 0.45, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAsteroid(a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    // rough polygon
    const spikes = Math.max(6, Math.round(a.r / 6));
    ctx.beginPath();
    for (let i = 0; i < spikes; i++) {
      const ang = (i / spikes) * Math.PI * 2;
      const rad = a.r - (Math.sin(i * 1.7) * a.r * 0.18);
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#7a6d60';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(20,20,20,0.6)';
    ctx.stroke();
    ctx.restore();
  }

  // start automatically
  startGame();
})();
