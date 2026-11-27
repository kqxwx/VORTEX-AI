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
let toastTimer;
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2500)}
const titles={home:'Обзор',assistant:'AI Ассистент',study:'Обучение',planner:'Планировщик',translate:'Переводчик',documents:'Документы',play:'Развлечения',settings:'Настройки'};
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
})();