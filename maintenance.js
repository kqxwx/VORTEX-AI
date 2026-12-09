(() => {
  'use strict';
  const STATUS_URL='/api/status';
  let busy=false,overlay,messageEl,active=false;

  function build(){
    if(overlay)return;
    const style=document.createElement('style');
    style.textContent=`
      #vortexMaintenance{position:fixed;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;overflow:auto;box-sizing:border-box;padding:24px 16px calc(24px + env(safe-area-inset-bottom));background:radial-gradient(ellipse at 50% -15%,rgba(70,118,180,.32),transparent 48%),radial-gradient(ellipse at 100% 100%,rgba(27,174,157,.12),transparent 40%),#070d18;color:#f4f7ff;font-family:system-ui,-apple-system,sans-serif}
      #vortexMaintenance.active{display:flex}
      #vortexMaintenance:before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.16;background-image:linear-gradient(rgba(155,190,224,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(155,190,224,.08) 1px,transparent 1px);background-size:42px 42px;mask-image:linear-gradient(to bottom,black,transparent 90%)}
      #vortexMaintenance *{box-sizing:border-box}
      #vortexMaintenance .vm-wrap{position:relative;width:min(620px,100%);padding:clamp(24px,5vw,44px);border:1px solid rgba(166,197,231,.18);border-radius:30px;background:linear-gradient(145deg,rgba(24,39,61,.96),rgba(10,20,34,.98));box-shadow:0 32px 100px rgba(0,0,0,.52),inset 0 1px rgba(255,255,255,.07);backdrop-filter:blur(22px)}
      #vortexMaintenance .vm-head{display:flex;align-items:center;gap:12px;margin-bottom:clamp(42px,8vh,70px)}
      #vortexMaintenance .vm-logo{width:44px;height:44px;flex:none;display:grid;place-items:center;border-radius:15px;background:linear-gradient(145deg,#8de8d1,#4d9dc3);box-shadow:0 8px 26px rgba(73,190,177,.2);color:#092131}
      #vortexMaintenance .vm-brand{font-size:13px;font-weight:850;letter-spacing:2px;color:#f2f7ff}
      #vortexMaintenance .vm-brand small{display:block;margin-top:3px;font-size:9px;letter-spacing:2.1px;color:#829ab8;font-weight:700}
      #vortexMaintenance .vm-tag{margin-left:auto;display:inline-flex;align-items:center;gap:8px;padding:8px 11px;border:1px solid rgba(242,184,100,.23);border-radius:999px;background:rgba(220,154,70,.08);color:#f3c98d;font-size:9px;letter-spacing:1.15px;font-weight:800;white-space:nowrap}
      #vortexMaintenance .vm-tag:before{content:"";width:6px;height:6px;border-radius:50%;background:#efb76d;box-shadow:0 0 12px #efb76d}
      #vortexMaintenance h1{max-width:530px;font-size:clamp(34px,7vw,52px);line-height:1.04;letter-spacing:-2px;margin:0 0 18px;font-weight:800;background:linear-gradient(100deg,#fff 15%,#b8d5f3 72%,#8fe0d1);-webkit-background-clip:text;background-clip:text;color:transparent}
      #vortexMaintenance .vm-message{font-size:14px;line-height:1.8;color:#a9bad0;margin:0;max-width:490px;white-space:pre-wrap;overflow-wrap:anywhere}
      #vortexMaintenance .vm-foot{display:flex;justify-content:space-between;gap:12px;margin-top:clamp(42px,8vh,68px);color:#7187a1;font-size:10px}
      #vortexMaintenance .vm-foot span:last-child{color:#8ba8bf}
      body.vm-locked{overflow:hidden!important}
      body.vm-locked #appShell{visibility:hidden!important}
      @media(max-width:520px){#vortexMaintenance{padding:14px 10px calc(14px + env(safe-area-inset-bottom))}#vortexMaintenance .vm-wrap{padding:23px 17px;border-radius:24px}#vortexMaintenance .vm-head{margin-bottom:48px}#vortexMaintenance .vm-logo{width:39px;height:39px}#vortexMaintenance .vm-tag{font-size:8px;padding:7px 8px;letter-spacing:.55px}#vortexMaintenance h1{font-size:37px}#vortexMaintenance .vm-message{font-size:13px}#vortexMaintenance .vm-foot{font-size:9px;margin-top:48px}}
    `;
    document.head.append(style);
    overlay=document.createElement('section');
    overlay.id='vortexMaintenance';
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.innerHTML='<div class="vm-wrap"><div class="vm-head"><div class="vm-logo"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 7.2v9.6L12 21l7.5-4.2V7.2L12 3Z"/><path d="m8 13 2.4 2.4L16.5 9"/></svg></div><div class="vm-brand">VORTEX AI<small>PERSONAL AI SPACE</small></div><span class="vm-tag">ТЕХНИЧЕСКИЕ РАБОТЫ</span></div><h1>Скоро снова<br>будем на связи.</h1><p class="vm-message" id="vmMessage">Мы временно обновляем приложение, чтобы оно работало ещё лучше. Спасибо за терпение — скоро вернёмся.</p><div class="vm-foot"><span>VORTEX AI · ОБНОВЛЕНИЕ СИСТЕМЫ</span><span>Спасибо за терпение ✦</span></div></div>';
    document.body.append(overlay);
    messageEl=overlay.querySelector('#vmMessage');
  }

  async function checkStatus(){
    if(busy)return;
    busy=true;
    try{
      const initData=window.Telegram?.WebApp?.initData||'';
      const response=await fetch(STATUS_URL,{method:'GET',cache:'no-store',credentials:'same-origin',headers:{'Accept':'application/json','X-Telegram-Init-Data':initData}});
      if(!response.ok)throw new Error('HTTP '+response.status);
      const data=await response.json();
      if(data.maintenance===true){
        build();
        messageEl.textContent=typeof data.message==='string'&&data.message.trim()?data.message:'Мини-приложение временно закрыто на технические работы. Мы скоро вернёмся.';
        if(!active){active=true;overlay.classList.add('active');document.body.classList.add('vm-locked');}
      }else{
        active=false;
        if(overlay)overlay.classList.remove('active');
        document.body.classList.remove('vm-locked');
      }
    }catch(error){console.warn('[VORTEX maintenance] Не удалось получить статус:',error);}
    finally{busy=false;document.documentElement.classList.remove('vortex-status-pending');}
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',checkStatus,{once:true});else checkStatus();
  window.addEventListener('pageshow',checkStatus);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkStatus();});
  window.setInterval(checkStatus,5000);
})();
