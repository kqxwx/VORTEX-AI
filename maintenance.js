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

    style.textContent += `
      #vortexMaintenance{background:radial-gradient(ellipse at 50% -15%,rgba(70,118,180,.32),transparent 48%),radial-gradient(ellipse at 100% 100%,rgba(27,174,157,.12),transparent 40%),#070d18;padding:24px 16px}
      #vortexMaintenance:before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.16;background-image:linear-gradient(rgba(155,190,224,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(155,190,224,.08) 1px,transparent 1px);background-size:42px 42px;mask-image:linear-gradient(to bottom,black,transparent 90%)}
      #vortexMaintenance .vm-wrap{position:relative;width:min(680px,100%);padding:clamp(22px,5vw,42px);border:1px solid rgba(166,197,231,.18);border-radius:30px;background:linear-gradient(145deg,rgba(24,39,61,.94),rgba(10,20,34,.96));box-shadow:0 32px 100px rgba(0,0,0,.52),inset 0 1px rgba(255,255,255,.07);backdrop-filter:blur(22px);text-align:left}
      #vortexMaintenance .vm-head{display:flex;align-items:center;gap:12px;margin-bottom:28px}
      #vortexMaintenance .vm-logo{width:44px;height:44px;display:grid;place-items:center;border-radius:15px;background:linear-gradient(145deg,#8de8d1,#4d9dc3);box-shadow:0 8px 26px rgba(73,190,177,.2);color:#092131}
      #vortexMaintenance .vm-brand{font-size:13px;font-weight:850;letter-spacing:2px;color:#f2f7ff}
      #vortexMaintenance .vm-brand small{display:block;margin-top:3px;font-size:9px;letter-spacing:2.1px;color:#829ab8;font-weight:700}
      #vortexMaintenance .vm-tag{margin-left:auto;display:inline-flex;align-items:center;gap:8px;padding:8px 11px;border:1px solid rgba(242,184,100,.23);border-radius:999px;background:rgba(220,154,70,.08);color:#f3c98d;font-size:9px;letter-spacing:1.15px;font-weight:800}
      #vortexMaintenance .vm-tag:before{content:"";width:6px;height:6px;border-radius:50%;background:#efb76d;box-shadow:0 0 12px #efb76d}
      #vortexMaintenance h1{max-width:530px;font-size:clamp(31px,6.6vw,48px);line-height:1.04;letter-spacing:-1.9px;margin:0 0 14px;font-weight:800;background:linear-gradient(100deg,#fff 15%,#b8d5f3 72%,#8fe0d1);-webkit-background-clip:text;background-clip:text;color:transparent}
      #vortexMaintenance .vm-message{font-size:14px;line-height:1.75;color:#a9bad0;margin:0 0 26px;max-width:500px}
      #vortexMaintenance .vm-game{margin:0;background:linear-gradient(145deg,rgba(31,53,75,.9),rgba(17,32,49,.92));border:1px solid rgba(163,198,226,.17);border-radius:22px;padding:17px;box-shadow:inset 0 1px rgba(255,255,255,.045)}
      #vortexMaintenance .vm-game-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:4px}
      #vortexMaintenance .vm-game h2{font-size:15px;letter-spacing:-.2px;margin:0;color:#f3f8ff}
      #vortexMaintenance .vm-game-kicker{font-size:9px;font-weight:800;letter-spacing:1.3px;color:#7fd9c7}
      #vortexMaintenance .vm-help{color:#9aafc7;font-size:11px;line-height:1.55;margin:5px 0 13px}
      #vortexMaintenance canvas{background:#dce9d9;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.2),inset 0 0 0 1px rgba(255,255,255,.65)}
      #vortexMaintenance .vm-hud{color:#c7d8eb;font-size:11px;margin:12px 2px 0}
      #vortexMaintenance .vm-jump{margin-top:13px;width:100%;border-radius:12px;padding:13px 20px;background:linear-gradient(100deg,#a5f0d9,#8bc5e9);color:#092638;font-size:13px;letter-spacing:.1px;box-shadow:0 4px 0 #518eaa;transition:filter .15s,transform .15s}
      #vortexMaintenance .vm-jump:hover{filter:brightness(1.07)}
      #vortexMaintenance .vm-jump:active{transform:translateY(2px);box-shadow:0 2px 0 #518eaa}
      #vortexMaintenance .vm-foot{display:flex;justify-content:space-between;gap:12px;margin-top:18px;color:#7187a1;font-size:10px}
      #vortexMaintenance .vm-foot span:last-child{color:#8ba8bf}
      @media(max-width:520px){#vortexMaintenance{padding:12px 10px calc(12px + env(safe-area-inset-bottom))}#vortexMaintenance .vm-wrap{padding:21px 15px;border-radius:23px}#vortexMaintenance .vm-head{margin-bottom:24px}#vortexMaintenance .vm-logo{width:39px;height:39px}#vortexMaintenance .vm-tag{font-size:8px;padding:7px 8px;letter-spacing:.6px}#vortexMaintenance h1{font-size:34px}#vortexMaintenance .vm-message{font-size:13px;margin-bottom:20px}#vortexMaintenance .vm-game{padding:12px;border-radius:17px}#vortexMaintenance .vm-game h2{font-size:13px}#vortexMaintenance .vm-foot{font-size:9px}}
    `;
    document.head.append(style);
    overlay=document.createElement('section');overlay.id='vortexMaintenance';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
    overlay.innerHTML='<div class="vm-wrap"><div class="vm-head"><div class="vm-logo"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 7.2v9.6L12 21l7.5-4.2V7.2L12 3Z"/><path d="m8 13 2.4 2.4L16.5 9"/></svg></div><div class="vm-brand">VORTEX AI<small>PERSONAL AI SPACE</small></div><span class="vm-tag">ТЕХНИЧЕСКИЕ РАБОТЫ</span></div><h1>Скоро снова<br>будем на связи.</h1><p class="vm-message" id="vmMessage">Мы временно обновляем приложение, чтобы оно работало ещё лучше. Спасибо, что остаёшься с нами — скоро вернёмся.</p><div class="vm-game"><div class="vm-game-head"><h2>Пока ждёшь — небольшой челлендж</h2><span class="vm-game-kicker">OFFLINE GAME</span></div><p class="vm-help">Помоги динозавру преодолеть препятствия. Нажми на поле или кнопку ниже, чтобы прыгнуть.</p><canvas id="vmDino" width="640" height="190" aria-label="Офлайн игра с динозавром"></canvas><div class="vm-hud"><span id="vmScore">СЧЁТ · 0</span><span id="vmBest">РЕКОРД · 0</span></div><button class="vm-jump" id="vmJump" type="button">НАЧАТЬ / ПРЫЖОК&nbsp; ↑</button></div><div class="vm-foot"><span>VORTEX AI · ОБНОВЛЕНИЕ СИСТЕМЫ</span><span>Спасибо за терпение ✦</span></div></div>';
    document.body.append(overlay);messageEl=overlay.querySelector('#vmMessage');canvas=overlay.querySelector('#vmDino');ctx=canvas.getContext('2d');scoreEl=overlay.querySelector('#vmScore');
    try{best=Number(localStorage.getItem(STORAGE_KEY))||0;}catch{}
    overlay.querySelector('#vmJump').addEventListener('click',jump);canvas.addEventListener('pointerdown',jump);
    window.addEventListener('keydown',event=>{if(active&&(event.code==='Space'||event.code==='ArrowUp')){event.preventDefault();jump();}});
    updateHud();
  }
  function updateHud(){if(scoreEl)scoreEl.textContent='СЧЁТ · '+score;const el=overlay&&overlay.querySelector('#vmBest');if(el)el.textContent='РЕКОРД · '+best;}
  function roundedRect(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
  function drawBackground(){
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#bfe4e0');sky.addColorStop(1,'#e5e9cf');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ffffff77';ctx.beginPath();ctx.arc(510,43,20,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#8bbab1';ctx.beginPath();ctx.moveTo(0,133);ctx.lineTo(95,83);ctx.lineTo(175,133);ctx.lineTo(260,94);ctx.lineTo(350,133);ctx.lineTo(465,86);ctx.lineTo(570,133);ctx.lineTo(640,101);ctx.lineTo(640,GROUND);ctx.lineTo(0,GROUND);ctx.fill();
    ctx.fillStyle='#6e9e87';ctx.fillRect(0,GROUND,W,4);ctx.strokeStyle='#799b80';ctx.lineWidth=2;
    for(let i=0;i<18;i++){const x=((i*53-(elapsed*65)%53)+W)%W;ctx.beginPath();ctx.moveTo(x,GROUND+12);ctx.lineTo(x+8,GROUND+9);ctx.stroke();}
  }
  function drawDino(){
    const groundY=GROUND-43+playerY, bob=playerY===0&&running?Math.sin(legPhase)*1.8:0, stride=playerY===0?Math.sin(legPhase)*6:0;
    ctx.save();ctx.translate(PLAYER_X,groundY+bob);
    // soft ground shadow
    ctx.fillStyle='rgba(25,62,54,.18)';ctx.beginPath();ctx.ellipse(25,48-playerY*.04,27,5,0,0,Math.PI*2);ctx.fill();
    // tail
    const tail=ctx.createLinearGradient(-13,18,12,35);tail.addColorStop(0,'#176c61');tail.addColorStop(1,'#43b99a');
    ctx.fillStyle=tail;ctx.beginPath();ctx.moveTo(13,25);ctx.quadraticCurveTo(0,20,-7,26);ctx.lineTo(-15,36);ctx.quadraticCurveTo(0,39,14,34);ctx.closePath();ctx.fill();
    // legs with little feet
    const legGrad=ctx.createLinearGradient(0,32,0,53);legGrad.addColorStop(0,'#238875');legGrad.addColorStop(1,'#155d55');
    ctx.fillStyle=legGrad;
    ctx.save();ctx.translate(17,35);ctx.rotate(stride*.025);roundedRect(-3,0,8,15,3,'#217d70');roundedRect(-7,12,14,5,3,'#155d55');ctx.restore();
    ctx.save();ctx.translate(31,35);ctx.rotate(-stride*.025);roundedRect(-2,0,8,15,3,'#2c9b82');roundedRect(-1,12,14,5,3,'#1c6b60');ctx.restore();
    // body
    const body=ctx.createLinearGradient(5,9,38,44);body.addColorStop(0,'#70d6a8');body.addColorStop(.55,'#36ad88');body.addColorStop(1,'#167467');
    ctx.fillStyle=body;ctx.beginPath();ctx.moveTo(7,22);ctx.quadraticCurveTo(5,9,20,9);ctx.lineTo(37,13);ctx.quadraticCurveTo(45,23,39,37);ctx.quadraticCurveTo(29,46,12,39);ctx.quadraticCurveTo(4,34,7,22);ctx.fill();
    // belly
    const belly=ctx.createLinearGradient(13,24,36,39);belly.addColorStop(0,'#e1e9ae');belly.addColorStop(1,'#9ccf91');
    ctx.fillStyle=belly;ctx.beginPath();ctx.moveTo(13,27);ctx.quadraticCurveTo(25,34,39,27);ctx.lineTo(37,36);ctx.quadraticCurveTo(25,43,13,35);ctx.closePath();ctx.fill();
    // neck and oversized friendly head
    ctx.fillStyle='#39b58e';ctx.beginPath();ctx.moveTo(27,22);ctx.lineTo(28,5);ctx.quadraticCurveTo(31,-1,39,2);ctx.lineTo(44,23);ctx.closePath();ctx.fill();
    const head=ctx.createLinearGradient(27,-7,55,18);head.addColorStop(0,'#7be0b1');head.addColorStop(.55,'#42bd96');head.addColorStop(1,'#238b78');
    ctx.fillStyle=head;ctx.beginPath();ctx.moveTo(29,1);ctx.quadraticCurveTo(30,-9,43,-8);ctx.quadraticCurveTo(55,-7,57,3);ctx.quadraticCurveTo(61,7,56,14);ctx.lineTo(40,17);ctx.quadraticCurveTo(31,14,29,1);ctx.fill();
    // snout and nostril
    ctx.fillStyle='#69d6a8';ctx.beginPath();ctx.ellipse(52,9,9,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#17695c';ctx.beginPath();ctx.arc(54,5,1.3,0,Math.PI*2);ctx.fill();
    // cheek, eye and sparkle
    ctx.fillStyle='rgba(242,143,130,.65)';ctx.beginPath();ctx.arc(39,9,3.2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f7fff0';ctx.beginPath();ctx.ellipse(43,-1,4.2,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#123b36';ctx.beginPath();ctx.arc(44,-.5,2.1,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(44.7,-2,1,0,Math.PI*2);ctx.fill();
    // tiny back spikes
    for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#f2c978':'#f6d78e';ctx.beginPath();ctx.moveTo(10+i*7,13);ctx.quadraticCurveTo(13+i*7,3,18+i*7,12);ctx.closePath();ctx.fill();}
    // smile
    ctx.strokeStyle='#155c50';ctx.lineWidth=1.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(48,13);ctx.quadraticCurveTo(52,16,56,12);ctx.stroke();
    ctx.restore();
  }
  function drawCactus(o){
    const x=o.x,y=GROUND-o.h,w=o.w,h=o.h;
    ctx.save();ctx.shadowColor='rgba(15,76,53,.22)';ctx.shadowBlur=7;ctx.shadowOffsetY=3;
    const g=ctx.createLinearGradient(x,y,x+w,y);g.addColorStop(0,'#176b50');g.addColorStop(.45,'#4ab77a');g.addColorStop(1,'#17684e');
    roundedRect(x+w*.34,y,w*.34,h,7,g);
    roundedRect(x,y+h*.42,w*.39,7,4,g);roundedRect(x,y+h*.23,7,h*.22,4,g);
    roundedRect(x+w*.62,y+h*.24,7,8,4,g);roundedRect(x+w*.62,y+h*.24,7,h*.2,4,g);
    ctx.shadowColor='transparent';ctx.strokeStyle='rgba(222,255,207,.55)';ctx.lineWidth=1.3;
    for(let i=0;i<4;i++){const yy=y+9+i*(h-18)/4;ctx.beginPath();ctx.moveTo(x+w*.47,yy);ctx.lineTo(x+w*.47,yy+4);ctx.stroke();}
    ctx.fillStyle='#f2d28b';ctx.beginPath();ctx.arc(x+w*.51,y+2,2.5,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function drawRock(o){
    const x=o.x,y=GROUND-o.h,w=o.w,h=o.h;ctx.save();
    ctx.shadowColor='rgba(28,39,47,.25)';ctx.shadowBlur=7;ctx.shadowOffsetY=3;
    const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#b5b8ae');g.addColorStop(.45,'#777f7b');g.addColorStop(1,'#424e50');
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x,y+h);ctx.lineTo(x+3,y+h*.42);ctx.lineTo(x+w*.27,y+2);ctx.lineTo(x+w*.72,y+h*.08);ctx.lineTo(x+w,y+h*.7);ctx.lineTo(x+w*.88,y+h);ctx.closePath();ctx.fill();
    ctx.shadowColor='transparent';ctx.fillStyle='rgba(239,244,220,.45)';ctx.beginPath();ctx.moveTo(x+5,y+h*.58);ctx.lineTo(x+w*.3,y+6);ctx.lineTo(x+w*.48,y+h*.52);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(36,52,54,.35)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+w*.64,y+h*.3);ctx.lineTo(x+w*.54,y+h*.65);ctx.lineTo(x+w*.75,y+h*.78);ctx.stroke();ctx.restore();
  }
  function drawBird(o){
    const flap=Math.sin(elapsed*10)*7;ctx.save();ctx.translate(o.x,o.y);
    // wing membranes and body: stylized little pterosaur
    ctx.fillStyle='#405a78';ctx.beginPath();ctx.moveTo(-3,1);ctx.quadraticCurveTo(-17,-18-flap,-30,-15);ctx.quadraticCurveTo(-24,-3,-5,7);ctx.closePath();ctx.fill();
    ctx.fillStyle='#7189a4';ctx.beginPath();ctx.moveTo(-8,-2);ctx.quadraticCurveTo(-21,-14-flap,-27,-13);ctx.quadraticCurveTo(-17,-8,-8,2);ctx.fill();
    ctx.fillStyle='#405a78';ctx.beginPath();ctx.moveTo(3,1);ctx.quadraticCurveTo(18,-18+flap,30,-14);ctx.quadraticCurveTo(23,-2,5,7);ctx.closePath();ctx.fill();
    ctx.fillStyle='#7189a4';ctx.beginPath();ctx.moveTo(8,-2);ctx.quadraticCurveTo(22,-14+flap,27,-12);ctx.quadraticCurveTo(17,-7,8,2);ctx.fill();
    const body=ctx.createLinearGradient(-3,-8,10,8);body.addColorStop(0,'#8299b1');body.addColorStop(1,'#344b68');ctx.fillStyle=body;ctx.beginPath();ctx.ellipse(0,1,12,6,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#526c89';ctx.beginPath();ctx.arc(10,-3,6,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e7b46e';ctx.beginPath();ctx.moveTo(14,-2);ctx.lineTo(25,1);ctx.lineTo(14,3);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(11,-5,2.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#172c43';ctx.beginPath();ctx.arc(12,-5,1,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#344b68';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-7,3);ctx.lineTo(-17,10);ctx.stroke();ctx.restore();
  }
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