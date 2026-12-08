(() => {
  'use strict';
  const STATUS_URL = '/api/status';
  const STORAGE_KEY = 'vortex-maintenance-dino-best-v1';
  let busy = false;
  let overlay, messageEl, canvas, ctx, scoreEl, raf = 0;
  let active = false, running = false, score = 0, best = 0, frame = 0, playerY = 0, velocityY = 0, obstacles = [];
  const ground = 122;

  function build() {
    if (overlay) return;
    const style = document.createElement('style');
    style.textContent = `
      #vortexMaintenance{position:fixed;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;overflow:auto;box-sizing:border-box;padding:24px 16px calc(24px + env(safe-area-inset-bottom));background:radial-gradient(ellipse at 50% 0%,#20304b 0%,#101827 48%,#080d17 100%);color:#f4f7ff;font-family:system-ui,sans-serif}
      #vortexMaintenance.active{display:flex}
      #vortexMaintenance *{box-sizing:border-box}
      #vortexMaintenance .vm-wrap{width:min(680px,100%);text-align:center}
      #vortexMaintenance .vm-mark{font-size:38px;margin-bottom:8px}
      #vortexMaintenance h1{font-size:clamp(28px,6vw,42px);margin:8px 0 12px;letter-spacing:-1px}
      #vortexMaintenance .vm-message{font-size:16px;line-height:1.6;color:#c4cee0;margin:0 auto 22px;max-width:520px;white-space:pre-wrap}
      #vortexMaintenance .vm-tag{display:inline-flex;padding:7px 12px;border:1px solid #53627a;border-radius:999px;color:#cbd8ef;font-size:12px;letter-spacing:1px}
      #vortexMaintenance .vm-game{margin:24px auto 0;background:#111d2c;border:1px solid #35445a;border-radius:20px;padding:18px;box-shadow:0 20px 70px #0006}
      #vortexMaintenance .vm-game h2{font-size:18px;margin:0 0 5px}
      #vortexMaintenance .vm-help{color:#aab8cd;font-size:13px;margin:0 0 12px}
      #vortexMaintenance canvas{width:100%;height:150px;display:block;background:linear-gradient(#17263a,#1a2936);border-radius:12px;touch-action:manipulation}
      #vortexMaintenance .vm-score{font-variant-numeric:tabular-nums;color:#d9e6fa;font-size:13px;margin-top:10px}
      #vortexMaintenance .vm-jump{margin-top:12px;border:0;border-radius:12px;padding:12px 24px;background:#dce9ff;color:#152239;font-weight:800;font-size:15px}
      body.vm-locked{overflow:hidden!important}
      body.vm-locked #appShell{visibility:hidden!important}
      @media(max-width:520px){#vortexMaintenance .vm-game{padding:12px}}
    `;
    document.head.append(style);
    overlay = document.createElement('section');
    overlay.id = 'vortexMaintenance';
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.innerHTML = '<div class="vm-wrap"><div class="vm-mark">🛠️</div><span class="vm-tag">VORTEX AI · ТЕХНИЧЕСКИЕ РАБОТЫ</span><h1>Приложение закрыто на технические работы</h1><p class="vm-message" id="vmMessage">Мы скоро вернёмся. Попробуй зайти немного позже.</p><div class="vm-game"><h2>Пока ждёшь — сыграй!</h2><p class="vm-help">Нажимай «Прыжок», касайся поля или используй пробел, чтобы перепрыгивать препятствия.</p><canvas id="vmDino" width="640" height="150" aria-label="Игра с динозавриком"></canvas><div class="vm-score" id="vmScore">Счёт: 0 · Рекорд: 0</div><button class="vm-jump" id="vmJump" type="button">Прыжок</button></div></div>';
    document.body.append(overlay);
    messageEl = overlay.querySelector('#vmMessage');
    canvas = overlay.querySelector('#vmDino');
    ctx = canvas.getContext('2d');
    scoreEl = overlay.querySelector('#vmScore');
    try { best = Number(localStorage.getItem(STORAGE_KEY)) || 0; } catch {}
    overlay.querySelector('#vmJump').addEventListener('click', jump);
    canvas.addEventListener('pointerdown', jump);
    window.addEventListener('keydown', event => {
      if (active && (event.code === 'Space' || event.code === 'ArrowUp')) {
        event.preventDefault();
        jump();
      }
    });
    updateScore();
  }

  function updateScore() {
    if (scoreEl) scoreEl.textContent = 'Счёт: ' + score + ' · Рекорд: ' + best;
  }
  function startGame() {
    score = 0; frame = 0; playerY = 0; velocityY = 0; obstacles = [];
    running = true;
    cancelAnimationFrame(raf);
    loop();
  }
  function jump() {
    if (!active) return;
    if (!running) { startGame(); return; }
    if (playerY >= -1) velocityY = -10.8;
  }
  function loop() {
    if (!active || !running) return;
    frame++;
    ctx.clearRect(0,0,640,150);
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0,ground+12); ctx.lineTo(640,ground+12); ctx.stroke();
    velocityY += .48;
    playerY = Math.min(0,playerY + velocityY);
    if (playerY === 0) velocityY = 0;
    if (frame % 78 === 0) obstacles.push({x:650,h:22+Math.random()*18,w:13+Math.random()*8});
    for (const obstacle of obstacles) {
      obstacle.x -= 5.1;
      ctx.fillStyle = '#9acb8b';
      ctx.fillRect(obstacle.x,ground-obstacle.h+12,obstacle.w,obstacle.h);
      ctx.fillRect(obstacle.x-5,ground-obstacle.h+20,5,7);
    }
    obstacles = obstacles.filter(obstacle => obstacle.x > -30);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('🦖',45,ground+8+playerY);
    for (const obstacle of obstacles) {
      if (obstacle.x < 70 && obstacle.x+obstacle.w > 48 && ground+playerY > ground-obstacle.h+8) {
        running = false;
        best = Math.max(best,score);
        try { localStorage.setItem(STORAGE_KEY,String(best)); } catch {}
        ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif';
        ctx.fillText('Игра окончена — нажми, чтобы снова!',150,62);
        break;
      }
    }
    if (running) {
      if (frame % 8 === 0) score++;
      best = Math.max(best,score);
      raf = requestAnimationFrame(loop);
    }
    updateScore();
  }

  async function checkStatus() {
    if (busy) return;
    busy = true;
    try {
      const response = await fetch(STATUS_URL,{method:'GET',cache:'no-store',credentials:'same-origin',headers:{'Accept':'application/json'}});
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (data.maintenance === true) {
        build();
        messageEl.textContent = typeof data.message === 'string' && data.message.trim() ? data.message : 'Мини-приложение временно закрыто на технические работы. Мы скоро вернёмся.';
        if (!active) {
          active = true;
          overlay.classList.add('active');
          document.body.classList.add('vm-locked');
          startGame();
        }
      } else {
        active = false;
        if (overlay) overlay.classList.remove('active');
        document.body.classList.remove('vm-locked');
        running = false;
        cancelAnimationFrame(raf);
      }
    } catch (error) {
      console.warn('[VORTEX maintenance] Не удалось получить статус:',error);
    } finally {
      busy = false;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',checkStatus,{once:true});
  else checkStatus();
  window.addEventListener('pageshow',checkStatus);
  document.addEventListener('visibilitychange',() => { if (!document.hidden) checkStatus(); });
  window.setInterval(checkStatus,5000);
})();