export function createAppearanceFeature({ $, $$, read, write }) {
const appearanceDefaults={theme:'winter',snow:true,snowStyle:'flakes',snowCount:48,snowSpeed:1.4,snowSize:1,device:'auto',font:'normal',reduceMotion:false,accentColor:'',ambientGlow:true};
const savedAppearance=read('vortex-appearance',{});
let appearance={...appearanceDefaults,...(savedAppearance&&typeof savedAppearance==='object'?savedAppearance:{})};
if(!['aurora','winter','midnight','light','classic'].includes(appearance.theme))appearance.theme='winter';
if(!['auto','compact','comfortable'].includes(appearance.device))appearance.device='auto';
if(!['small','normal','large'].includes(appearance.font))appearance.font='normal';
appearance.snow=!!appearance.snow;appearance.reduceMotion=!!appearance.reduceMotion;appearance.ambientGlow=appearance.ambientGlow!==false;appearance.accentColor=/^#[0-9a-f]{6}$/i.test(appearance.accentColor||'')?appearance.accentColor:'';appearance.snowCount=Math.max(8,Math.min(140,Number(appearance.snowCount)||48));appearance.snowSpeed=Math.max(.5,Math.min(3,Number(appearance.snowSpeed)||1.4));appearance.snowSize=Math.max(.5,Math.min(2,Number(appearance.snowSize)||1));if(appearance.snowSize>1.5)appearance.snowSize=Number((appearance.snowSize/2).toFixed(2));appearance.snowStyle='flakes';
function buildSnowfall(){
 const layer=$('#snowfall');if(!layer)return;layer.replaceChildren();
 const count=Math.max(8,Math.min(140,Number(appearance.snowCount)||48));
 const speed=Math.max(.5,Math.min(3,Number(appearance.snowSpeed)||1.4));
 const size=Math.max(.5,Math.min(2,Number(appearance.snowSize)||1));
 const symbols=['❄','❅','❆','❄','❅'];
 for(let i=0;i<count;i++){
  const flake=document.createElement('span');flake.className='snowflake';flake.textContent=symbols[i%symbols.length];
  flake.style.setProperty('--flake-left',(Math.random()*100).toFixed(2)+'%');
  flake.style.setProperty('--flake-duration',((16+Math.random()*18)/speed).toFixed(2)+'s');
  flake.style.setProperty('--flake-delay',(-Math.random()*30).toFixed(2)+'s');
  flake.style.setProperty('--flake-size',((9+Math.random()*9)*size).toFixed(1)+'px');
  flake.style.setProperty('--flake-drift',((Math.random()-.5)*100).toFixed(1)+'px');
  flake.style.setProperty('--flake-opacity',(0.55+Math.random()*.4).toFixed(2));
  layer.append(flake);
 }
}
function applyAppearance(){
 document.body.dataset.theme=appearance.theme;
 if(appearance.accentColor){document.body.style.setProperty('--purple',appearance.accentColor);document.body.style.setProperty('--purple-2','color-mix(in srgb, '+appearance.accentColor+' 72%, #161326)')}else{document.body.style.removeProperty('--purple');document.body.style.removeProperty('--purple-2')}
 document.body.classList.toggle('no-ambient',!appearance.ambientGlow);
 document.body.dataset.snowStyle=appearance.snowStyle||'flakes';
 document.body.dataset.device=appearance.device;
 document.body.dataset.font=appearance.font;
 document.body.classList.toggle('snow-enabled',!!appearance.snow);
 document.body.classList.toggle('reduce-motion',!!appearance.reduceMotion);
 const layer=$('#snowfall');if(layer)layer.setAttribute('aria-hidden',String(!appearance.snow));
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.content=appearance.theme==='winter'?'#0b1b2b':appearance.theme==='light'?'#eef3fa':appearance.theme==='midnight'?'#07070b':'#090a10';
}
function saveAppearance(message='Внешний вид сохранён'){
 write('vortex-appearance',appearance);applyAppearance();buildSnowfall();syncAppearanceUI();
 const status=$('#appearanceStatus');if(status)status.textContent=message;
}
function syncAppearanceUI(){
 $$('[data-theme-choice]').forEach(b=>{const active=b.dataset.themeChoice===appearance.theme;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active))});
 if($('#snowToggle'))$('#snowToggle').checked=!!appearance.snow;
 if($('#deviceLayout'))$('#deviceLayout').value=appearance.device;
 if($('#fontScale'))$('#fontScale').value=appearance.font;
 if($('#reduceMotion'))$('#reduceMotion').checked=!!appearance.reduceMotion;
 if($('#accentColor'))$('#accentColor').value=appearance.accentColor||(appearance.theme==='winter'?'#a9e3ff':appearance.theme==='aurora'?'#79e5d5':'#9b7bff');
 if($('#ambientGlow'))$('#ambientGlow').checked=!!appearance.ambientGlow;
 if($('#snowDensity'))$('#snowDensity').value=String(appearance.snowCount);
 if($('#snowSpeed'))$('#snowSpeed').value=String(appearance.snowSpeed);
 if($('#snowSize'))$('#snowSize').value=String(appearance.snowSize);
 if($('#snowStyle'))$('#snowStyle').value=appearance.snowStyle||'flakes';
 if($('#snowDensityValue'))$('#snowDensityValue').textContent=String(appearance.snowCount);
 if($('#snowSpeedValue'))$('#snowSpeedValue').textContent=String(appearance.snowSpeed)+'×';
 if($('#snowSizeValue'))$('#snowSizeValue').textContent=String(appearance.snowSize)+'×';
}
buildSnowfall();
applyAppearance();
  return { appearance, buildSnowfall, applyAppearance, saveAppearance, syncAppearanceUI };
}
