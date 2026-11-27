(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const tg=window.Telegram?.WebApp;
if(tg){tg.ready();tg.expand();try{tg.setHeaderColor('#070914');tg.setBackgroundColor('#070914')}catch(e){}}
const user=tg?.initDataUnsafe?.user;
const savedName=localStorage.getItem('vortex-name')||user?.first_name||'';
const displayName=savedName||'Пользователь VORTEX';
const initial=(displayName[0]||'V').toUpperCase();
['#sideName','#profileName'].forEach(s=>$(s).textContent=displayName);
$('#welcomeName').textContent=savedName?'с возвращением, '+savedName:'в VORTEX AI';
['#sideAvatar','#topAvatar','#profileAvatar'].forEach(s=>$(s).textContent=initial);
$('#nameInput').value=savedName;
$('#platformValue').textContent=tg?'Telegram Mini App':'Web preview';
$('#todayLabel').textContent=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(new Date());
const modelSelector=$('#modelSelector');
const savedModel=localStorage.getItem('vortex-model')||'gemini-3.8-flash';
if(modelSelector){
  modelSelector.value=[...modelSelector.options].some(o=>o.value===savedModel)?savedModel:'gemini-3.8-flash';
  modelSelector.addEventListener('change',()=>{
    localStorage.setItem('vortex-model',modelSelector.value);
    const option=modelSelector.selectedOptions[0];
    toast('Выбран движок: '+option.textContent.trim()+' · подключение появится после настройки API');
  });
}
let toastTimer;
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2500)}
const titles={home:'Обзор',assistant:'AI Ассистент',study:'Обучение',planner:'Планировщик',translate:'Переводчик',documents:'Документы',play:'Развлечения',settings:'Настройки',images:'AI Изображения'};
function navigate(view){if(!titles[view])return;$$('.view').forEach(el=>el.classList.toggle('active',el.id==='view-'+view));$$('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));$('#crumbCurrent').textContent=titles[view];window.scrollTo({top:0,behavior:'smooth'});if(tg)tg.BackButton[view==='home'?'hide':'show']()}
document.addEventListener('click',e=>{const target=e.target.closest('[data-view]');if(target){e.preventDefault();navigate(target.dataset.view)}});
tg?.BackButton?.onClick(()=>navigate('home'));
$$('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{$('#chatInput').value=b.dataset.prompt;$('#chatInput').focus()}));
$('#chatForm').addEventListener('submit',e=>{e.preventDefault();if(!$('#chatInput').value.trim())return;toast('AI-модель ещё не подключена. Интерфейс готов к интеграции.');});
const tasks=JSON.parse(localStorage.getItem('vortex-tasks')||'[]');
function renderTasks(){const list=$('#taskList');list.innerHTML='';if(!tasks.length){list.innerHTML='<div class="empty-task">Пока задач нет. Добавь первую ✦</div>';return}tasks.forEach((t,i)=>{const row=document.createElement('label');row.className='task-item'+(t.done?' done':'');const check=document.createElement('input');check.type='checkbox';check.checked=t.done;check.addEventListener('change',()=>{tasks[i].done=check.checked;saveTasks()});const text=document.createElement('span');text.textContent=t.text;const del=document.createElement('button');del.type='button';del.textContent='✕';del.setAttribute('aria-label','Удалить задачу');del.addEventListener('click',()=>{tasks.splice(i,1);saveTasks()});row.append(check,text,del);list.append(row)})}
function saveTasks(){localStorage.setItem('vortex-tasks',JSON.stringify(tasks));renderTasks()}
$('#taskForm').addEventListener('submit',e=>{e.preventDefault();const input=$('#taskInput');const text=input.value.trim();if(!text)return;tasks.unshift({text,done:false});input.value='';saveTasks()});renderTasks();
$('#translateCopy').addEventListener('click',async()=>{const text=$('#translateInput').value;if(!text){toast('Сначала введи текст');return}try{await navigator.clipboard.writeText(text);toast('Исходный текст скопирован')}catch(e){toast('Не удалось скопировать текст')}});
$('#fileInput').addEventListener('change',e=>{$('#fileResult').textContent=e.target.files[0]?.name||'Файл не выбран'});
$('#saveProfile').addEventListener('click',()=>{const name=$('#nameInput').value.trim().slice(0,24);localStorage.setItem('vortex-name',name);const label=name||'Пользователь VORTEX';['#sideName','#profileName'].forEach(s=>$(s).textContent=label);$('#welcomeName').textContent=name?'с возвращением, '+name:'в VORTEX AI';['#sideAvatar','#topAvatar','#profileAvatar'].forEach(s=>$(s).textContent=(name[0]||'V').toUpperCase());toast('Настройки сохранены')});
$('#notificationBtn').addEventListener('click',()=>toast('Новых уведомлений пока нет'));
const ideas=['Попробуй посмотреть на привычную задачу под новым углом.','Запиши одну идею, которую давно откладывал.','Сделай маленький шаг к большому проекту.','Устрой себе 10 минут полного фокуса.','Изучи сегодня что-нибудь совершенно новое.','Преврати одну мысль в конкретный план.'];$('#ideaBtn').addEventListener('click',()=>$('#ideaText').textContent=ideas[Math.floor(Math.random()*ideas.length)]);
let timer=1500,interval=null;function showTimer(){const m=String(Math.floor(timer/60)).padStart(2,'0'),s=String(timer%60).padStart(2,'0');$('#timerText').textContent=m+':'+s+' · '+(interval?'сессия идёт':'время сосредоточиться')}
$('#timerBtn').addEventListener('click',()=>{if(interval){clearInterval(interval);interval=null;$('#timerBtn').textContent='Продолжить';showTimer();return}if(timer===0)timer=1500;interval=setInterval(()=>{timer--;showTimer();if(timer<=0){clearInterval(interval);interval=null;$('#timerBtn').textContent='Начать заново';toast('Фокус-сессия завершена!')}},1000);$('#timerBtn').textContent='Пауза';showTimer()});

const themePresets={vortex:{accent:'#9b7bff',secondary:'#5be3f5',background:'#070914'},ocean:{accent:'#168dff',secondary:'#4df2d2',background:'#06111b'},matrix:{accent:'#52d66b',secondary:'#c1ff55',background:'#07120c'},sunset:{accent:'#ff6eaa',secondary:'#ffb05e',background:'#160b17'},crimson:{accent:'#ff526f',secondary:'#ff9b73',background:'#16090e'},mono:{accent:'#c4c9d8',secondary:'#f4f5ff',background:'#0b0d12'}};
const themeDefaults={theme:'vortex',accent:'#9b7bff',secondary:'#5be3f5',background:'#070914',glow:35,scale:100,motion:true};
function readTheme(){try{return {...themeDefaults,...JSON.parse(localStorage.getItem('vortex-theme')||'{}')}}catch(e){return {...themeDefaults}}}
let themeState=readTheme();
function applyTheme(s){const root=document.documentElement;root.style.setProperty('--accent',s.accent);root.style.setProperty('--accent-2',s.secondary);root.style.setProperty('--bg',s.background);root.style.setProperty('--glow',s.glow);root.style.setProperty('--ui-scale',String(s.scale/100));document.body.classList.toggle('no-motion',!s.motion);$('#accentColor').value=s.accent;$('#secondaryColor').value=s.secondary;$('#backgroundColor').value=s.background;$('#glowRange').value=s.glow;$('#glowValue').textContent=s.glow+'%';$('#scaleRange').value=s.scale;$('#scaleValue').textContent=s.scale+'%';$('#motionToggle').checked=s.motion;$$('.theme-preset').forEach(b=>b.classList.toggle('selected',b.dataset.theme===s.theme));if(tg){try{tg.setHeaderColor(s.background);tg.setBackgroundColor(s.background)}catch(e){}}}
function collectTheme(){return {theme:themeState.theme,accent:$('#accentColor').value,secondary:$('#secondaryColor').value,background:$('#backgroundColor').value,glow:Number($('#glowRange').value),scale:Number($('#scaleRange').value),motion:$('#motionToggle').checked}}
function previewTheme(){themeState=collectTheme();applyTheme(themeState)}
$$('.theme-preset').forEach(b=>b.addEventListener('click',()=>{themeState={...themeState,...themePresets[b.dataset.theme],theme:b.dataset.theme};applyTheme(themeState);localStorage.setItem('vortex-theme',JSON.stringify(themeState))}));
['#accentColor','#secondaryColor','#backgroundColor','#glowRange','#scaleRange','#motionToggle'].forEach(sel=>$(sel).addEventListener('input',()=>{themeState={...collectTheme(),theme:'custom'};applyTheme(themeState);$$('.theme-preset').forEach(b=>b.classList.remove('selected'))}));
$('#saveTheme').addEventListener('click',()=>{themeState={...collectTheme(),theme:'custom'};localStorage.setItem('vortex-theme',JSON.stringify(themeState));toast('Твоя палитра сохранена')});
$('#resetTheme').addEventListener('click',()=>{themeState={...themeDefaults};localStorage.setItem('vortex-theme',JSON.stringify(themeState));applyTheme(themeState);toast('Стандартная тема восстановлена')});
applyTheme(themeState);


/* Image Studio: Pollinations API key is kept in tab memory only. */
const imageKeyInput=$('#imageApiKey');let imageSessionKey='';
imageKeyInput.addEventListener('input',()=>{imageSessionKey=imageKeyInput.value.trim()});
let lastImageBlob=null,lastImageUrl=null;
const imageHistory=[];
function renderImageGallery(){const gallery=$('#imageGallery');gallery.innerHTML='';if(!imageHistory.length){gallery.innerHTML='<div class="gallery-empty">Пока изображений нет — создай первое ✦</div>';return}imageHistory.forEach((item)=>{const b=document.createElement('button');b.className='gallery-thumb';b.type='button';b.title=item.prompt;const im=document.createElement('img');im.src=item.url;im.alt=item.prompt;b.append(im);b.addEventListener('click',()=>showImage(item.blob,item.prompt));gallery.prepend(b)})}
function showImage(blob,prompt){if(lastImageUrl)URL.revokeObjectURL(lastImageUrl);lastImageBlob=blob;lastImageUrl=URL.createObjectURL(blob);const img=document.createElement('img');img.src=lastImageUrl;img.alt=prompt;$('#imageResult').replaceChildren(img);$('#downloadImage').href=lastImageUrl;$('#imageResultActions').hidden=false}
$('#generateImageBtn').addEventListener('click',async()=>{const prompt=$('#imagePrompt').value.trim();const key=imageSessionKey;if(!prompt){toast('Сначала опиши изображение');return}if(!key){toast('Добавь Pollinations API key');$('#imageApiKey').focus();return}const [width,height]=$('#imageRatio').value.split('x').map(Number);const model=$('#imageModel').value;const fullPrompt=[prompt,$('#imageStyle').value].filter(Boolean).join(', ');const btn=$('#generateImageBtn');btn.disabled=true;btn.textContent='Создаю изображение…';$('#imageStatus').textContent='Модель генерирует изображение. Это может занять некоторое время.';try{const endpoint='https://gen.pollinations.ai/image/'+encodeURIComponent(fullPrompt)+'?model='+encodeURIComponent(model)+'&width='+width+'&height='+height+'&nologo=true';const response=await fetch(endpoint,{headers:{Authorization:'Bearer '+key}});if(!response.ok){let detail='HTTP '+response.status;try{const body=await response.json();detail=body.error?.message||body.message||detail}catch(e){}throw new Error(detail)}const blob=await response.blob();if(!blob.type.startsWith('image/'))throw new Error('Сервис вернул не изображение');showImage(blob,fullPrompt);const url=URL.createObjectURL(blob);imageHistory.unshift({blob,url,prompt:fullPrompt});while(imageHistory.length>8){const old=imageHistory.pop();URL.revokeObjectURL(old.url)}renderImageGallery();$('#imageStatus').textContent='Готово! Изображение создано. Сохрани его на устройство.';toast('Изображение готово ✦')}catch(error){$('#imageStatus').textContent='Не удалось создать изображение: '+error.message+'. Проверь ключ, баланс и доступность модели.';toast('Ошибка генерации')}finally{btn.disabled=false;btn.innerHTML='<span>✦</span> Создать изображение'}});
$('#regenerateImage').addEventListener('click',()=>$('#generateImageBtn').click());
renderImageGallery();

/* Personal dashboard layout: reorder and hide cards per device. */
const dashboardGrid=$('.tool-grid');const dashboardCards=dashboardGrid?[...dashboardGrid.querySelectorAll('.tool-card')]:[];
const dashboardDefaults=dashboardCards.map((el,i)=>({id:el.querySelector('.tool-title')?.textContent||String(i),hidden:false}));
function readDashboard(){try{return JSON.parse(localStorage.getItem('vortex-dashboard')||'null')||dashboardDefaults}catch(e){return dashboardDefaults}}
let dashboardState=readDashboard();
function applyDashboard(){if(!dashboardGrid)return;dashboardState.forEach(item=>{const card=dashboardCards.find(el=>(el.querySelector('.tool-title')?.textContent||'')===item.id);if(card)card.hidden=!!item.hidden});dashboardState.forEach(item=>{const card=dashboardCards.find(el=>(el.querySelector('.tool-title')?.textContent||'')===item.id);if(card)dashboardGrid.append(card)})}
function renderDashboardEditor(){const editor=$('#dashboardEditor');if(!editor)return;editor.innerHTML='';dashboardState.forEach((item,index)=>{const row=document.createElement('div');row.className='dashboard-row';const check=document.createElement('input');check.type='checkbox';check.checked=!item.hidden;check.setAttribute('aria-label','Показывать '+item.id);check.addEventListener('change',()=>{item.hidden=!check.checked;saveDashboard()});const name=document.createElement('b');name.textContent=item.id;const up=document.createElement('button');up.textContent='↑';up.disabled=index===0;up.addEventListener('click',()=>{[dashboardState[index-1],dashboardState[index]]=[dashboardState[index],dashboardState[index-1]];saveDashboard()});const down=document.createElement('button');down.textContent='↓';down.disabled=index===dashboardState.length-1;down.addEventListener('click',()=>{[dashboardState[index+1],dashboardState[index]]=[dashboardState[index],dashboardState[index+1]];saveDashboard()});const label=document.createElement('small');label.textContent=item.hidden?'Скрыта':'Видна';row.append(check,name,label,up,down);editor.append(row)})}
function saveDashboard(){localStorage.setItem('vortex-dashboard',JSON.stringify(dashboardState));applyDashboard();renderDashboardEditor()}
applyDashboard();renderDashboardEditor();

})();