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
      "#vortexMaintenance canvas{width:100%;height:auto;aspect-ratio:640/190;display:block;background:#fff;border-radius:13px;touch-action:manipulation;box-shadow:inset 0 0 0 1px #ffffff35}",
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
      #vortexMaintenance canvas{background:#fff;border-radius:0;box-shadow:none}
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
    ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
    // Faint Chrome-style clouds
    ctx.fillStyle='#e8e8e8';
    const clouds=[[(W-((elapsed*18+80)%(W+100))),39,34],[(W-((elapsed*13+330)%(W+100))),67,25],[(W-((elapsed*16+520)%(W+100))),28,29]];
    for(const [x,y,w] of clouds){ctx.fillRect(x,y,w,3);ctx.fillRect(x+7,y-4,w-13,4);ctx.fillRect(x+13,y-7,w-22,4);}
    // Ground and scrolling pixel-like grit
    ctx.fillStyle='#535353';ctx.fillRect(0,GROUND,W,2);
    for(let i=0;i<30;i++){const x=((i*47-(elapsed*185)%47)+W)%W;const yy=GROUND+8+(i%3)*5;ctx.fillRect(x,yy,2+(i%3),1);}
  }
  function drawDino(){
    const x=PLAYER_X,y=GROUND-48+playerY,ink='#535353';
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    // Compact, high-contrast T-rex silhouette: long tail, heavy body,
    // raised head, square muzzle and tiny forearms.
    const sprite=[
      "..................######",
      ".................########",
      ".................########",
      ".................##......",
      ".................######..",
      "..................#####..",
      "...................####..",
      "...................#####.",
      ".......##.........######..",
      "......####.......#######..",
      "..######################...",
      ".#######################....",
      "########################....",
      "#####################.......",
      "###############.............",
      "##########..................",
      "######......................"
    ];
    const px=2.2;
    ctx.fillStyle=ink;
    sprite.forEach((row,ri)=>{for(let ci=0;ci<row.length;ci++)if(row[ci]==='#')ctx.fillRect(ci*px,ri*px,px,px);});
    // Small arm and eye are deliberately cut out in the same pixel style.
    ctx.fillStyle='#fff';ctx.fillRect(43,7,2.4,2.4);
    ctx.fillStyle=ink;ctx.fillRect(39,23,4,2);ctx.fillRect(42,25,3,2);
    // Two distinct running poses; feet stay planted on the baseline.
    if(playerY===0){
      const pose=Math.floor(legPhase/2)%2;
      if(pose===0){
        ctx.fillRect(29,35,5,8);ctx.fillRect(31,42,8,2.5);
        ctx.fillRect(42,35,5,5);ctx.fillRect(45,39,7,2.5);
      }else{
        ctx.fillRect(29,35,5,5);ctx.fillRect(25,39,7,2.5);
        ctx.fillRect(42,35,5,8);ctx.fillRect(43,42,8,2.5);
      }
    }
    ctx.restore();
  }
  function drawCactus(o){
    const x=Math.round(o.x),base=GROUND,ink='#535353';
    ctx.fillStyle=ink;
    // Pixel cactus: central trunk and two raised arms
    ctx.fillRect(x+9,base-o.h,8,o.h);
    ctx.fillRect(x+2,base-o.h*.62,7,Math.max(5,o.h*.12));
    ctx.fillRect(x+2,base-o.h*.82,6,o.h*.22);
    ctx.fillRect(x+17,base-o.h*.48,7,Math.max(5,o.h*.12));
    ctx.fillRect(x+18,base-o.h*.68,6,o.h*.22);
    ctx.fillRect(x+7,base-3,13,3);
  }
  function drawRock(o){
    const x=Math.round(o.x),y=GROUND-o.h;ctx.fillStyle='#535353';
    ctx.fillRect(x+4,y+o.h*.45,o.w-7,o.h*.55);
    ctx.fillRect(x+9,y+o.h*.18,o.w-17,o.h*.35);
    ctx.fillRect(x+15,y+2,o.w-25,5);
  }
  function drawBird(o){
    const flap=Math.sin(elapsed*10)>0?1:0,x=Math.round(o.x),y=Math.round(o.y);
    ctx.fillStyle='#535353';
    // Pixel pterodactyl with alternating wing positions
    ctx.fillRect(x+13,y+8,19,5);ctx.fillRect(x+27,y+4,7,6);
    ctx.fillRect(x+32,y+6,10,2);ctx.fillRect(x+34,y+3,2,3);
    if(flap){ctx.fillRect(x+7,y+1,8,7);ctx.fillRect(x+2,y-5,7,8);ctx.fillRect(x+17,y+2,5,7);}
    else{ctx.fillRect(x+7,y+12,8,7);ctx.fillRect(x+2,y+17,7,7);ctx.fillRect(x+17,y+12,5,7);}
    ctx.fillRect(x+15,y+13,3,6);ctx.fillRect(x+23,y+13,3,6);
  }
  function drawObstacle(o){if(o.type==='cactus')drawCactus(o);else if(o.type==='rock')drawRock(o);else drawBird(o);}
  function collision(o){const px=PLAYER_X+7,py=GROUND-43+playerY+5,pw=43,ph=37;let ox=o.x+4,oy,ow=o.w-8,oh;if(o.type==='bird'){oy=o.y-9;oh=18;ox=o.x-13;ow=30;}else{oy=GROUND-o.h+5;oh=o.h-5;}return px<ox+ow&&px+pw>ox&&py<oy+oh&&py+ph>oy;}
  function spawnObstacle(){const roll=Math.random();if(roll<.76){const count=Math.random()<.28?2:1,h=31+Math.random()*13,w=count===2?43:25;obstacles.push({type:'cactus',x:W+10,w,h});}else{obstacles.push({type:'bird',x:W+10,w:42,y:GROUND-(Math.random()<.5?57:82)});}}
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