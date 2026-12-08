(() => {
  'use strict';
  const STATUS_URL='/api/status', STORAGE_KEY='vortex-maintenance-dino-best-v2';
  let busy=false,overlay,messageEl,canvas,ctx,scoreEl,raf=0,active=false,running=false,score=0,best=0,elapsed=0,lastTime=0,spawnIn=1.2,playerY=0,velocityY=0,obstacles=[],legPhase=0;
  const W=640,H=190,GROUND=153,PLAYER_X=62,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function build(){
    if(overlay)return;
    const style=document.createElement('style');
    style.textContent=[
      "#vortexMaintenance{position:fixed;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;overflow:auto;box-sizing:border-box;padding:22px 15px calc(22px + env(safe-area-inset-bottom));background:radial-gradient(ellipse at 50% 0%,#263d5e 0%,#14243a 46%,#091321 100%);color:#f4f7ff;font-family:system-ui,-apple-system,sans-serif}",
      "#vortexMaintenance.active{display:flex}#vortexMaintenance *{box-sizing:border-box}",
      "#vortexMaintenance .vm-wrap{width:min(700px,100%);text-align:center}",
      "#vortexMaintenance .vm-mark{font-size:35px;margin-bottom:8px;filter:drop-shadow(0 5px 12px #0006)}",
      "#vortexMaintenance h1{font-size:clamp(26px,6vw,40px);line-height:1.12;margin:12px 0;letter-spacing:-1px}",
      "#vortexMaintenance .vm-message{font-size:15px;line-height:1.6;color:#c5d3e6;margin:0 auto 18px;max-width:530px;white-space:pre-wrap}",
      "#vortexMaintenance .vm-tag{display:inline-flex;padding:7px 12px;border:1px solid #7186a4;border-radius:999px;color:#d4e2f5;font-size:11px;letter-spacing:1.1px;background:#ffffff0b}",
      "#vortexMaintenance .vm-game{margin:20px auto 0;background:linear-gradient(145deg,#172b43,#101d30);border:1px solid #405674;border-radius:22px;padding:17px;box-shadow:0 20px 70px #0006}",
      "#vortexMaintenance .vm-game h2{font-size:18px;margin:0 0 5px}",
      "#vortexMaintenance .vm-help{color:#aebfd4;font-size:12px;line-height:1.5;margin:0 0 12px}",
      "#vortexMaintenance canvas{width:100%;height:auto;aspect-ratio:640/190;display:block;background:#b9d9d4;border-radius:13px;touch-action:manipulation;box-shadow:inset 0 0 0 1px #ffffff35}",
      "#vortexMaintenance .vm-hud{display:flex;justify-content:space-between;gap:12px;color:#dce9fa;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;margin:11px 2px 0}",
      "#vortexMaintenance .vm-jump{margin-top:13px;border:0;border-radius:13px;padding:12px 30px;background:linear-gradient(135deg,#e7f1ff,#b9d5fa);color:#14263d;font-weight:800;font-size:15px;box-shadow:0 5px 0 #7999c1;cursor:pointer}",
      "#vortexMaintenance .vm-jump:active{transform:translateY(3px);box-shadow:0 2px 0 #7999c1}",
      "body.vm-locked{overflow:hidden!important}body.vm-locked #appShell{visibility:hidden!important}",
      "@media(max-width:520px){#vortexMaintenance .vm-game{padding:11px;border-radius:18px}#vortexMaintenance .vm-help{font-size:11px}}"
    ].join("");
    document.head.append(style);
    overlay=document.createElement('section');overlay.id='vortexMaintenance';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
    overlay.innerHTML='<div class="vm-wrap"><div class="vm-mark">🛠️</div><span class="vm-tag">VORTEX AI · ТЕХНИЧЕСКИЕ РАБОТЫ</span><h1>Приложение временно закрыто</h1><p class="vm-message" id="vmMessage">Мы скоро вернёмся. Попробуй зайти немного позже.</p><div class="vm-game"><h2>Пока ждёшь — сыграй с динозавриком!</h2><p class="vm-help">Прыгай через кактусы, камни и летающих птеродактилей. Нажми на поле или кнопку «Прыжок».</p><canvas id="vmDino" width="640" height="190" aria-label="Игра с динозавриком"></canvas><div class="vm-hud"><span id="vmScore">Счёт: 0</span><span id="vmBest">Рекорд: 0</span></div><button class="vm-jump" id="vmJump" type="button">Прыжок</button></div></div>';
    document.body.append(overlay);messageEl=overlay.querySelector('#vmMessage');canvas=overlay.querySelector('#vmDino');ctx=canvas.getContext('2d');scoreEl=overlay.querySelector('#vmScore');
    try{best=Number(localStorage.getItem(STORAGE_KEY))||0;}catch{}
    overlay.querySelector('#vmJump').addEventListener('click',jump);canvas.addEventListener('pointerdown',jump);
    window.addEventListener('keydown',event=>{if(active&&(event.code==='Space'||event.code==='ArrowUp')){event.preventDefault();jump();}});
    updateHud();
  }
  function updateHud(){if(scoreEl)scoreEl.textContent='Счёт: '+score;const el=overlay&&overlay.querySelector('#vmBest');if(el)el.textContent='Рекорд: '+best;}
  function roundedRect(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  function drawBackground(){
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#bfe4e0');sky.addColorStop(1,'#e5e9cf');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ffffff77';ctx.beginPath();ctx.arc(510,43,20,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#8bbab1';ctx.beginPath();ctx.moveTo(0,133);ctx.lineTo(95,83);ctx.lineTo(175,133);ctx.lineTo(260,94);ctx.lineTo(350,133);ctx.lineTo(465,86);ctx.lineTo(570,133);ctx.lineTo(640,101);ctx.lineTo(640,GROUND);ctx.lineTo(0,GROUND);ctx.fill();
    ctx.fillStyle='#6e9e87';ctx.fillRect(0,GROUND,W,4);ctx.strokeStyle='#799b80';ctx.lineWidth=2;
    for(let i=0;i<18;i++){const x=((i*53-(elapsed*65)%53)+W)%W;ctx.beginPath();ctx.moveTo(x,GROUND+12);ctx.lineTo(x+8,GROUND+9);ctx.stroke();}
  }
  function drawDino(){
    const y=GROUND-43+playerY,bob=playerY===0&&running?Math.sin(legPhase)*1.5:0;ctx.save();ctx.translate(PLAYER_X,y+bob);
    ctx.fillStyle='#287c69';ctx.beginPath();ctx.moveTo(12,26);ctx.lineTo(-2,20);ctx.lineTo(1,32);ctx.lineTo(-8,37);ctx.lineTo(13,38);ctx.closePath();ctx.fill();
    ctx.fillStyle='#216c5c';const stride=playerY===0?Math.sin(legPhase)*5:0;ctx.fillRect(12,35,8,12+stride);ctx.fillRect(27,35,8,12-stride);
    roundedRect(7,13,35,29,10,'#32977a');roundedRect(23,27,17,12,6,'#a8d7a1');roundedRect(29,2,14,24,7,'#32977a');roundedRect(27,-5,28,21,8,'#32977a');roundedRect(43,3,14,10,5,'#32977a');
    ctx.fillStyle='#e0b85e';for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(13+i*9,13);ctx.lineTo(18+i*9,5);ctx.lineTo(23+i*9,13);ctx.fill();}
    ctx.fillStyle='#f9fff0';ctx.beginPath();ctx.arc(47,1,3.8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#142d2a';ctx.beginPath();ctx.arc(48,1,1.8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1b5b4b';ctx.beginPath();ctx.arc(55,7,1.3,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawCactus(o){const x=o.x,y=GROUND-o.h;ctx.fillStyle='#26795b';roundedRect(x+o.w*.32,y,o.w*.36,o.h,5,'#26795b');roundedRect(x,y+o.h*.43,o.w*.38,7,4,'#26795b');ctx.fillRect(x,y+o.h*.25,7,o.h*.2);roundedRect(x+o.w*.62,y+o.h*.24,7,8,4,'#26795b');ctx.fillRect(x+o.w*.62,y+o.h*.24,7,o.h*.19);ctx.fillStyle='#a5d69c';ctx.fillRect(x+o.w*.42,y+5,2,o.h-10);}
  function drawRock(o){const x=o.x,y=GROUND-o.h;ctx.fillStyle='#7a7770';ctx.beginPath();ctx.moveTo(x,y+o.h);ctx.lineTo(x+3,y+o.h*.4);ctx.lineTo(x+o.w*.32,y);ctx.lineTo(x+o.w*.78,y+o.h*.12);ctx.lineTo(x+o.w,y+o.h);ctx.closePath();ctx.fill();ctx.fillStyle='#aaa69a';ctx.beginPath();ctx.moveTo(x+7,y+o.h*.62);ctx.lineTo(x+o.w*.38,y+6);ctx.lineTo(x+o.w*.55,y+o.h*.58);ctx.closePath();ctx.fill();}
  function drawBird(o){const flap=Math.sin(elapsed*11)*6;ctx.save();ctx.translate(o.x,o.y);ctx.fillStyle='#445c76';ctx.beginPath();ctx.ellipse(0,0,18,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#344a64';ctx.beginPath();ctx.moveTo(-3,-2);ctx.quadraticCurveTo(-15,-20-flap,-25,-11);ctx.quadraticCurveTo(-15,-9,-3,3);ctx.fill();ctx.beginPath();ctx.moveTo(4,-2);ctx.quadraticCurveTo(13,-18+flap,25,-10);ctx.quadraticCurveTo(14,-7,4,4);ctx.fill();ctx.fillStyle='#e2a65e';ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(25,4);ctx.lineTo(15,6);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(10,-3,2.4,0,Math.PI*2);ctx.fill();ctx.restore();}
  function drawObstacle(o){if(o.type==='cactus')drawCactus(o);else if(o.type==='rock')drawRock(o);else drawBird(o);}
  function collision(o){const px=PLAYER_X+7,py=GROUND-43+playerY+5,pw=43,ph=37;let ox=o.x+4,oy,ow=o.w-8,oh;if(o.type==='bird'){oy=o.y-9;oh=18;ox=o.x-13;ow=30;}else{oy=GROUND-o.h+5;oh=o.h-5;}return px<ox+ow&&px+pw>ox&&py<oy+oh&&py+ph>oy;}
  function spawnObstacle(){const roll=Math.random();if(roll<.48){const count=Math.random()<.3?2:1,h=27+Math.random()*18,w=count===2?47:25;obstacles.push({type:'cactus',x:W+10,w,h});}else if(roll<.75){obstacles.push({type:'rock',x:W+10,w:30+Math.random()*13,h:17+Math.random()*10});}else{obstacles.push({type:'bird',x:W+10,w:40,y:GROUND-(Math.random()<.5?62:83)});}}
  function startGame(){score=0;elapsed=0;playerY=0;velocityY=0;obstacles=[];spawnIn=1.5;legPhase=0;running=true;lastTime=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);updateHud();}
  function jump(){if(!active)return;if(!running){startGame();return;}if(playerY===0)velocityY=-610;}
  function loop(now){
    if(!active||!running)return;const dt=lastTime?clamp((now-lastTime)/1000,0,.035):0;lastTime=now;elapsed+=dt;legPhase+=dt*12;
    const speed=220+Math.min(45,elapsed*1.1);velocityY+=1550*dt;playerY=Math.min(0,playerY+velocityY*dt);if(playerY===0)velocityY=0;
    spawnIn-=dt;if(spawnIn<=0){spawnObstacle();spawnIn=1.55+Math.random()*.75-Math.min(elapsed,40)*.006;}
    for(const o of obstacles){o.x-=speed*dt;if(o.type==='bird')o.y+=Math.sin(elapsed*5+o.x*.02)*.12;}
    obstacles=obstacles.filter(o=>o.x>-70);score=Math.floor(elapsed);best=Math.max(best,score);
    drawBackground();for(const o of obstacles)drawObstacle(o);drawDino();
    if(obstacles.some(collision)){running=false;try{localStorage.setItem(STORAGE_KEY,String(best));}catch{}ctx.fillStyle='#17334a';ctx.fillRect(150,65,340,43);ctx.fillStyle='#fff';ctx.font='bold 19px system-ui';ctx.textAlign='center';ctx.fillText('Ой! Нажми, чтобы попробовать ещё',320,93);ctx.textAlign='start';}
    else raf=requestAnimationFrame(loop);updateHud();
  }
  async function checkStatus(){
    if(busy)return;busy=true;
    try{const response=await fetch(STATUS_URL,{method:'GET',cache:'no-store',credentials:'same-origin',headers:{'Accept':'application/json'}});if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();
      if(data.maintenance===true){build();messageEl.textContent=typeof data.message==='string'&&data.message.trim()?data.message:'Мини-приложение временно закрыто на технические работы. Мы скоро вернёмся.';if(!active){active=true;overlay.classList.add('active');document.body.classList.add('vm-locked');startGame();}}
      else{active=false;if(overlay)overlay.classList.remove('active');document.body.classList.remove('vm-locked');running=false;cancelAnimationFrame(raf);}
    }catch(error){console.warn('[VORTEX maintenance] Не удалось получить статус:',error);}finally{busy=false;}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',checkStatus,{once:true});else checkStatus();
  window.addEventListener('pageshow',checkStatus);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkStatus();});window.setInterval(checkStatus,5000);
})();