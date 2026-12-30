const paths = {
  heart:'<path d="M20.8 8.5c0 4.4-5.2 8.5-8.8 11.1-3.6-2.6-8.8-6.7-8.8-11.1a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"/>',
  loop:'<path d="M12 17.5C8 14.5 3 11.5 3 7.7c0-4.8 6.3-5.8 9-1.3 2.7-4.5 9-3.5 9 1.3 0 3.8-5 6.8-9 9.8Z"/><path d="M5 17.5c2.2 4.3 11 4.3 14 0"/>',
  home:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  spark:'<path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3Z"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
  settings:'<circle cx="12" cy="12" r="4"/><path d="m9 3-.6 2.3-2 .9-2.1-.7-2 3.5 1.7 1.6v2.8L2.3 15l2 3.5 2.1-.7 2 1L9 21h4l.6-2.3 2-.9 2.1.7 2-3.5-1.7-1.6v-2.8L19.7 9l-2-3.5-2.1.7-2-.9L13 3Z"/>',
  gift:'<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8M12 9v12m0-12C5 9 5 3 8 3c3 0 4 6 4 6Zm0 0c7 0 7-6 4-6-3 0-4 6-4 6Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  trophy:'<path d="M8 3h8v7a4 4 0 0 1-8 0Zm0 2H3v2a5 5 0 0 0 5 5m8-7h5v2a5 5 0 0 1-5 5m-4 2v5m-4 2h8"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  logout:'<path d="M10 4H5v16h5m5-13 5 5-5 5m-7-5h12"/>'
};
const icon = n => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(paths[n] || paths.heart)+'</svg>';
const brand = () => '<div class="brand"><div class="brandmark">'+icon('loop')+'</div><span>LuvLoop</span></div>';
const art = () => '<svg class="art" viewBox="0 0 440 310" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(-11 200 145)"><path d="M200 243C159 213 88 169 88 111c0-53 69-67 112-15 43-52 112-38 112 15 0 58-71 102-112 132Z" fill="#f5cbd0" stroke="#8c344b" stroke-width="2.5"/><path d="M200 230c-38-29-100-69-100-118 0-43 58-52 100-2 42-50 100-41 100 2 0 49-62 89-100 118Z" fill="none" stroke="#b96578" stroke-width="1.2"/></g><g transform="rotate(15 265 175)"><path d="M265 263c-32-24-91-59-91-103 0-40 54-51 91-9 37-42 91-31 91 9 0 44-59 79-91 103Z" fill="#d9c9e8" fill-opacity=".82" stroke="#735384" stroke-width="2.5"/><path d="M265 251c-29-22-79-53-79-91 0-31 45-39 79 3 34-42 79-34 79-3 0 38-50 69-79 91Z" fill="none" stroke="#9877a9" stroke-width="1.2"/></g><g fill="none" stroke="#a34f65" stroke-width="1.8" stroke-linecap="round"><path d="M55 88v18m-9-9h18M360 58v22m-11-11h22M382 197v13m-6-6h12"/><path d="M64 220c-16 8-23 20-14 31 12 16 49 13 78 3" stroke-dasharray="3 6"/></g><circle cx="80" cy="61" r="3" fill="#b96578"/><circle cx="378" cy="111" r="3" fill="#9877a9"/></svg>';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state = {user:null}, page = 'dashboard', authMode = 'login', historyMonth = '';
const app = document.querySelector('#app'), overlay = document.querySelector('#overlay');
async function api(route, data) {
  const response = await fetch('/api/'+route, data === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Something went wrong.');
  return result;
}
function toast(message) {
  const el = document.querySelector('#toast'); el.textContent = message; el.style.display = 'block';
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.style.display = 'none', 3200);
}
function field(label,name,type='text',placeholder='',extra='') {
  return '<div class="field"><label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" type="'+type+'" placeholder="'+esc(placeholder)+'" '+extra+'></div>';
}
function auth() {
  const reg = authMode === 'register';
  return '<div class="landing"><header class="landing-nav">'+brand()+'<span class="tagline">A private space for two ♡</span></header><div class="landing-grid"><section class="welcome"><span class="eyebrow">The LuvLoop journal</span><h1>A little space<br>for <em>two.</em></h1><p>Keep track of thoughtful moments, share points, and see where your month takes you.</p>'+art()+'</section><section class="auth-card"><div class="eyebrow">Welcome to LuvLoop</div><h2>'+(reg?'Create your account':'Sign in')+'</h2><p class="muted">'+(reg?'Start your private space or join your partner.':'Sign in to your shared space.')+'</p><form data-form="auth"><div class="error"></div>'+
    (reg?field('Your name','name','text','Your name','required maxlength="40" autocomplete="nickname"'):'')+
    field('Email','email','email','you@example.com','required autocomplete="email"')+
    field('Password','password','password','At least 8 characters','required minlength="8" maxlength="128" autocomplete="'+(reg?'new-password':'current-password')+'"')+
    (reg?field('Invite code (optional)','invite','text','Enter your partner’s code','maxlength="12"'):'')+
    '<button class="primary" type="submit">'+(reg?'Create account':'Sign in')+' '+icon('heart')+'</button></form><div class="switch">'+(reg?'Already have an account?':'New to LuvLoop?')+' <button class="link" data-action="auth-switch">'+(reg?'Sign in':'Create account')+'</button></div><div class="divider">or</div><button class="secondary" data-action="demo">'+icon('spark')+' Explore a demo</button></section></div></div>';
}
const partner = () => state.partners?.find(p=>p.id!==state.user.id);
const monthLabel = m => new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T12:00:00Z'));
const dateLabel = d => new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d));
const score = (id,m) => state.awards.filter(a=>a.receiver_id===id && a.created.startsWith(m)).reduce((n,a)=>n+a.points,0);
function avatar(p,alt=false) { return '<div class="avatar '+(alt?'alt':'')+'">'+esc(p?.name?.slice(0,1).toUpperCase() || '?')+'</div>'; }
function scoreCard(p,alt=false) {
  const n=score(p.id,state.month), other=state.partners.find(x=>x.id!==p.id);
  const total=n+(other?score(other.id,state.month):0);
  return '<article class="score-card '+(alt?'alt':'')+'"><div class="row">'+avatar(p,alt)+'<h3>'+esc(p.name)+(p.id===state.user.id?' · You':'')+'</h3></div><div class="points">'+n+'</div><small>points this month</small><div class="track"><i style="width:'+(total?100*n/total:0)+'%"></i></div><small>'+state.awards.filter(a=>a.receiver_id===p.id).reduce((sum,a)=>sum+a.points,0)+' lifetime points</small></article>';
}
function entries(items) {
  if(!items.length) return '<div class="empty">No activity yet. Your thoughtful moments will appear here.</div>';
  return items.map((a,i)=>'<div class="entry"><div class="entry-icon '+(i%2?'lav':'')+'">'+icon(a.category==='Date'?'calendar':a.category==='Creative'?'gift':'heart')+'</div><div class="entry-body"><strong>'+esc(a.activity)+'</strong><p>'+esc(a.receiver)+' received points from '+esc(a.giver)+' · '+dateLabel(a.created)+'</p><p>'+esc(a.note)+'</p></div><span class="award-points">+'+a.points+'</span></div>').join('');
}
const navItems=[['dashboard','home','Home'],['activities','spark','Activities'],['history','history','History'],['settings','settings','Settings']];
function shell() {
  const nav=navItems.map(([id,ic,label])=>'<button title="'+label+'" class="'+(page===id?'active':'')+'" data-page="'+id+'">'+icon(ic)+'<span>'+label+'</span></button>').join('');
  const names={dashboard:'Your space',activities:'Activities',history:'Activity history',settings:'Settings'};
  return '<div class="shell"><aside class="sidebar">'+brand()+'<nav class="nav">'+nav+'</nav><div class="side-bottom"><div class="side-user">'+avatar(state.user)+'<span><strong>'+esc(state.user.name)+'</strong><br><small class="muted">Your account</small></span></div><button class="quiet" data-action="logout" title="Sign out">'+icon('logout')+'<span>Sign out</span></button></div></aside><main class="main"><div class="mobile-brand">'+brand()+'</div>'+
    (state.user.demo?'<div class="demo-bar"><span>Demo space · Viewing as <b>'+esc(state.user.name)+'</b></span><button class="link" data-action="demo-switch">Switch partner</button><button class="link" data-action="logout">Exit demo</button></div>':'')+
    '<header class="topbar"><div><h1>'+names[page]+'</h1><p>'+({dashboard:'Your shared space for little moments.',activities:'Your collection of thoughtful ideas.',history:'A record of your shared moments.',settings:'Manage your private space.'}[page])+'</p></div>'+
    (page==='dashboard'&&partner()?'<button class="primary" data-action="award">'+icon('plus')+' Give points</button>':page==='activities'?'<button class="primary" data-action="activity">'+icon('plus')+' Add</button>':'')+'</header>'+
    ({dashboard,activities,history,settings}[page])()+'</main></div>';
}
function dashboard() {
  if(!partner()) return '<section class="hero"><div class="hero-copy"><span class="pill">'+icon('heart')+' Your space</span><h2>Invite your partner</h2><p>Share your private code to connect your accounts.</p></div>'+art()+'</section><div class="panel"><div class="eyebrow">Invite code</div><h2>'+esc(state.invite)+'</h2><div class="toolbar"><button class="primary" data-action="copy">Copy code</button></div><p class="muted">Your partner can enter this code when creating their account on this same server.</p></div>';
  const a=score(state.user.id,state.month), b=score(partner().id,state.month);
  const leader=a===b?'It’s a tie!':esc(a>b?state.user.name:partner().name)+' is leading';
  return '<section class="hero"><div class="hero-copy"><span class="pill">'+icon('calendar')+' '+monthLabel(state.month)+'</span><h2>'+leader+'</h2><p>Your scores for the current month.</p></div>'+art()+'</section><div class="section-head"><h2>Monthly scoreboard</h2></div><div class="score-grid">'+state.partners.map((p,i)=>scoreCard(p,!!i)).join('')+'</div><div class="section-head"><h2>Recent activity</h2><button class="link" data-page="history">View all →</button></div><section class="panel">'+entries(state.awards.slice(0,5))+'</section>';
}
function activities() {
  return '<div class="panel">'+state.activities.map(a=>'<div class="activity-row"><div class="entry-icon">'+icon('spark')+'</div><div class="entry-body"><strong>'+esc(a.name)+'</strong><small>'+esc(a.category)+'</small></div><span class="award-points">'+a.points+' pts</span><button class="link" data-action="edit-activity" data-id="'+a.id+'">Edit</button></div>').join('')+'</div><p class="muted" style="margin-top:14px">Suggested values are starting points. Your partner chooses the actual award when giving points.</p>';
}
function history() {
  const months=[...new Set([state.month,...state.awards.map(a=>a.created.slice(0,7))])].sort().reverse();
  if(!months.includes(historyMonth)) historyMonth=state.month;
  const items=state.awards.filter(a=>a.created.startsWith(historyMonth));
  const totals=state.partners.map(p=>({...p,total:score(p.id,historyMonth)}));
  const max=Math.max(0,...totals.map(p=>p.total)), winners=totals.filter(p=>p.total===max&&max>0);
  return '<div class="toolbar"><select class="filter" id="month-filter" aria-label="Filter by month">'+months.map(m=>'<option value="'+m+'" '+(m===historyMonth?'selected':'')+'>'+monthLabel(m)+'</option>').join('')+'</select></div>'+
    (historyMonth<state.month&&winners.length?'<div class="result"><h3>'+icon('trophy')+' '+winners.map(p=>esc(p.name)).join(' & ')+' '+(winners.length>1?'won together':'won')+'</h3><p>Final scores · '+totals.map(p=>esc(p.name)+': '+p.total).join(' · ')+'</p>'+
      (winners.some(p=>p.id===state.user.id)&&!state.rewards.some(r=>r.month===historyMonth&&r.proposer_id===state.user.id)?'<div class="toolbar"><button class="secondary" data-action="reward">Suggest a reward</button></div>':'')+'</div>':'')+
    state.rewards.filter(r=>r.month===historyMonth).map(r=>'<div class="result"><h3>'+icon('gift')+' Reward suggestion</h3><p>'+esc(r.text)+' · '+esc(r.status)+'</p>'+
      (r.status==='pending'&&r.proposer_id!==state.user.id?'<div class="toolbar"><button class="secondary" data-action="accept" data-id="'+r.id+'">Accept</button><button class="quiet" data-action="decline" data-id="'+r.id+'">Decline</button></div>':'')+'</div>').join('')+
    '<div class="panel">'+entries(items)+'</div>';
}
function settings() {
  return '<div class="panel"><h2>Account</h2><p class="muted">'+esc(state.user.name)+' · '+(state.user.demo?'Demo account':'Private account')+'</p><div class="toolbar"><button class="secondary" data-action="logout">'+icon('logout')+' Sign out</button></div></div><div class="section-head"><h2>Scoring rules</h2></div><div class="panel"><p>Only your partner can give you points. Each award is 2–60 points and requires an activity note. Tasks can repeat with no daily limit.</p><p class="muted">Scores reset each month in UTC. Ties with points make both partners winners. Reward suggestions are optional and require mutual agreement.</p></div>';
}
function render() { app.innerHTML=state.user?shell():auth(); }
function showModal(kind, id) {
  let title, content;
  if(kind==='award') {
    title='Give points';
    content='<p class="muted" style="margin-bottom:14px">Recognize something '+esc(partner()?.name)+' did.</p><div class="field"><label for="task">Activity</label><select id="task" name="task">'+state.activities.map(a=>'<option value="'+a.id+'">'+esc(a.name)+' · '+a.points+' pts</option>').join('')+'<option value="custom">Custom award</option></select></div><div id="custom-name" hidden>'+field('Custom activity','activity','text','What did they do?','maxlength="160"')+'</div>'+
      field('Points','points','number','','required min="2" max="60" value="'+state.activities[0].points+'"')+
      '<div class="field"><label for="note">Activity details</label><textarea id="note" name="note" required maxlength="500" placeholder="What did you appreciate?"></textarea></div>';
  } else if(kind==='edit-activity') {
    const a=state.activities.find(x=>x.id===Number(id)); if(!a) return;
    title='Edit activity';
    content='<input type="hidden" name="id" value="'+a.id+'">'+field('Activity name','name','text','','required maxlength="160" value="'+esc(a.name)+'"')+field('Category','category','text','','required maxlength="40" value="'+esc(a.category)+'"')+field('Suggested points','points','number','','required min="2" max="60" value="'+a.points+'"')+'<p class="muted" style="margin-bottom:12px">Past awards keep their original points.</p>';
  } else if(kind==='activity') {
    title='Add an activity';
    content=field('Activity name','name','text','e.g. Plan a picnic','required maxlength="160"')+field('Category','category','text','e.g. Date','required maxlength="40"')+field('Suggested points','points','number','','required min="2" max="60" value="20"');
  } else {
    title='Suggest a reward';
    content='<p class="muted" style="margin-bottom:14px">Your partner can accept or decline. Choose something you both feel comfortable with.</p><div class="field"><label for="text">Your suggestion</label><textarea id="text" name="text" required maxlength="300" placeholder="e.g. Choose our next movie"></textarea></div>';
  }
  overlay.innerHTML='<div class="modal-back"><section class="modal" role="dialog" aria-modal="true" aria-label="'+title+'"><div class="modal-head"><h2>'+title+'</h2><button class="close" data-action="close" aria-label="Close">×</button></div><form data-form="'+kind+'"><div class="error"></div>'+content+'<button class="primary" type="submit">'+(kind==='award'?'Give points':kind==='activity'||kind==='edit-activity'?'Save activity':'Send suggestion')+'</button></form></section></div>';
  overlay.querySelector('input,select,textarea')?.focus();
}
function closeModal() { overlay.innerHTML=''; }
document.addEventListener('click',async e=>{
  const btn=e.target.closest('button'); if(!btn) return;
  if(btn.dataset.page) { page=btn.dataset.page; render(); window.scrollTo(0,0); return; }
  const action=btn.dataset.action; if(!action) return;
  try {
    if(action==='auth-switch') { authMode=authMode==='login'?'register':'login'; render(); }
    else if(action==='demo') { state=await api('demo',{}); page='dashboard'; render(); }
    else if(action==='logout') { state=await api('logout',{}); closeModal(); page='dashboard'; render(); }
    else if(action==='demo-switch') { state=await api('demo-switch',{}); render(); }
    else if(['award','activity','reward'].includes(action)) showModal(action);
    else if(action==='edit-activity') showModal(action,btn.dataset.id);
    else if(action==='close') closeModal();
    else if(action==='copy') { await navigator.clipboard.writeText(state.invite); toast('Invite code copied.'); }
    else if(action==='accept'||action==='decline') { state=await api('reward-response',{id:Number(btn.dataset.id),status:action==='accept'?'accepted':'declined'}); render(); toast('Response saved.'); }
  } catch(err) { toast(err.message); }
});
document.addEventListener('change',e=>{
  if(e.target.id==='month-filter') { historyMonth=e.target.value; render(); }
  if(e.target.id==='task') {
    const custom=e.target.value==='custom', task=state.activities.find(a=>a.id===Number(e.target.value));
    document.querySelector('#custom-name').hidden=!custom;
    document.querySelector('#activity').required=custom;
    if(task) document.querySelector('#points').value=task.points;
  }
});
document.addEventListener('submit',async e=>{
  const form=e.target, kind=form.dataset.form; if(!kind) return;
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form)), error=form.querySelector('.error'), submit=form.querySelector('[type=submit]');
  error.textContent=''; submit.disabled=true;
  try {
    if(kind==='auth') state=await api(authMode==='register'?'register':'login',data);
    else if(kind==='award') {
      const task=state.activities.find(a=>a.id===Number(data.task));
      state=await api('award',{activity:task?.name||data.activity,category:task?.category||'Custom',points:Number(data.points),note:data.note});
    } else if(kind==='activity'||kind==='edit-activity') state=await api(kind==='activity'?'activity':'activity-update',{...data,points:Number(data.points)});
    else if(kind==='reward') state=await api('reward',{...data,month:historyMonth});
    closeModal(); render();
    if(kind!=='auth') toast(kind==='award'?'Points sent 💗':kind==='activity'||kind==='edit-activity'?'Activity saved.':'Suggestion sent.');
  } catch(err) { error.textContent=err.message; }
  finally { submit.disabled=false; }
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeModal(); });
try { state=await api('state'); render(); } catch(err) { app.innerHTML='<div class="landing"><h1>Unable to connect</h1><p>Start the LuvLoop server and refresh this page.</p></div>'; }
async function refreshSharedState() {
  if(!state.user || overlay.innerHTML || document.hidden || document.activeElement?.matches('input,textarea,select')) return;
  try {
    const next=await api('state');
    if(JSON.stringify(next)!==JSON.stringify(state)) { state=next; render(); }
  } catch {}
}
setInterval(refreshSharedState,15000);
window.addEventListener('focus',refreshSharedState);
