const paths = {
  heart:'<path d="M20.8 8.5c0 4.4-5.2 8.5-8.8 11.1-3.6-2.6-8.8-6.7-8.8-11.1a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"/>',
  loop:'<path d="M12 17.5C8 14.5 3 11.5 3 7.7c0-4.8 6.3-5.8 9-1.3 2.7-4.5 9-3.5 9 1.3 0 3.8-5 6.8-9 9.8Z"/><path d="M5 17.5c2.2 4.3 11 4.3 14 0"/>',
  home:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  spark:'<path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3Z"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/>',
  palette:'<path d="M12 3a9 9 0 1 0 .2 18c1.1 0 1.8-.9 1.8-1.9 0-.6-.3-1.1-.3-1.6 0-.7.6-1.3 1.3-1.3H17a4 4 0 0 0 4-4.1A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="10" r="1.1"/><circle cx="12" cy="7.6" r="1.1"/><circle cx="16.2" cy="10" r="1.1"/><circle cx="8.4" cy="14.3" r="1.1"/>',
  settings:'<circle cx="12" cy="12" r="4"/><path d="m9 3-.6 2.3-2 .9-2.1-.7-2 3.5 1.7 1.6v2.8L2.3 15l2 3.5 2.1-.7 2 1L9 21h4l.6-2.3 2-.9 2.1.7 2-3.5-1.7-1.6v-2.8L19.7 9l-2-3.5-2.1.7-2-.9L13 3Z"/>',
  gift:'<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8M12 9v12m0-12C5 9 5 3 8 3c3 0 4 6 4 6Zm0 0c7 0 7-6 4-6-3 0-4 6-4 6Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  trophy:'<path d="M8 3h8v7a4 4 0 0 1-8 0Zm0 2H3v2a5 5 0 0 0 5 5m8-7h5v2a5 5 0 0 1-5 5m-4 2v5m-4 2h8"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  logout:'<path d="M10 4H5v16h5m5-13 5 5-5 5m-7-5h12"/>'
};
const icon = n => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(paths[n] || paths.heart)+'</svg>';
const brand = () => '<div class="brand"><img class="brandmark" src="/logo.png" alt=""><span class="wordmark"><span class="luv">Luv</span><span class="loop">Loop</span></span></div>';
const art = () => '<svg class="art" viewBox="0 0 440 310" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(-11 200 145)"><path d="M200 243C159 213 88 169 88 111c0-53 69-67 112-15 43-52 112-38 112 15 0 58-71 102-112 132Z" fill="#f7b7cb" stroke="#8d2456" stroke-width="2.5"/><path d="M200 230c-38-29-100-69-100-118 0-43 58-52 100-2 42-50 100-41 100 2 0 49-62 89-100 118Z" fill="none" stroke="#ee3a78" stroke-width="1.2"/></g><g transform="rotate(15 265 175)"><path d="M265 263c-32-24-91-59-91-103 0-40 54-51 91-9 37-42 91-31 91 9 0 44-59 79-91 103Z" fill="#f3c4de" fill-opacity=".9" stroke="#8d3d78" stroke-width="2.5"/><path d="M265 251c-29-22-79-53-79-91 0-31 45-39 79 3 34-42 79-34 79-3 0 38-50 69-79 91Z" fill="none" stroke="#c46aa0" stroke-width="1.2"/></g><g fill="none" stroke="#d43774" stroke-width="1.8" stroke-linecap="round"><path d="M55 88v18m-9-9h18M360 58v22m-11-11h22M382 197v13m-6-6h12"/><path d="M64 220c-16 8-23 20-14 31 12 16 49 13 78 3" stroke-dasharray="3 6"/></g><circle cx="80" cy="61" r="3" fill="#ee3a78"/><circle cx="378" cy="111" r="3" fill="#c46aa0"/></svg>';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state = {user:null}, page = 'dashboard', authMode = 'login', historyMonth = '', historyData = null;
const app = document.querySelector('#app'), overlay = document.querySelector('#overlay');
async function checkAndroidRelease() {
  const agent = navigator.userAgent;
  if (!agent.includes('LuvLoopAndroid/')) return;
  const installed = Number(agent.match(/LuvLoopVersion\/(\d+)/)?.[1] || 0);
  try {
    const response = await fetch('/android-release.json', {cache:'no-store'});
    if (!response.ok) return;
    const release = await response.json();
    if (!Number.isSafeInteger(release.versionCode) || release.versionCode <= installed) return;
    const banner = document.querySelector('#app-update');
    const title = document.createElement('strong');
    title.textContent = '💗 LuvLoop ' + String(release.versionName || '') + ' is available';
    const message = document.createElement('span');
    message.textContent = ' A newer Android app is ready for you.';
    banner.append(title, message);
    try {
      const url = new URL(release.releaseUrl);
      if (url.protocol === 'https:') {
        const link = document.createElement('a');
        link.href = url.href; link.textContent = 'View update';
        banner.append(link);
      }
    } catch { /* Release link has not been published yet. */ }
    banner.hidden = false;
  } catch { /* The app can still be used when the release check is offline. */ }
}
void checkAndroidRelease();
async function api(route, data) {
  const response = await fetch('/api/'+route, data === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  let result;
  try { result = await response.json(); }
  catch {
    throw Object.assign(new Error('The LuvLoop API did not return a valid response.'), { status: response.status });
  }
  if (!response.ok) throw Object.assign(new Error(result.error || 'Something went wrong.'), { status: response.status });
  return result;
}
function toast(message) {
  const el = document.querySelector('#toast'); el.textContent = message; el.style.display = 'block';
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.style.display = 'none', 3200);
}
function sharedNotification(previous, next) {
  if (!previous.user || !next.user || previous.user.id !== next.user.id) return '';
  const oldPartnerIds=new Set((previous.partners||[]).map(person=>String(person.id)));
  const joined=(next.partners||[]).find(person=>String(person.id)!==String(next.user.id)&&!oldPartnerIds.has(String(person.id)));
  if(joined) return joined.name+' joined your LuvLoop space 💕';
  const oldAwardIds=new Set((previous.awards||[]).map(award=>String(award.id)));
  const award=(next.awards||[]).find(item=>!oldAwardIds.has(String(item.id))&&String(item.receiver_id)===String(next.user.id));
  if(award) return award.giver+' gave you '+award.points+' points for '+award.activity+' 💗';
  const oldRewards=new Map((previous.rewards||[]).map(reward=>[String(reward.id),reward]));
  const reward=(next.rewards||[]).find(item=>!oldRewards.has(String(item.id))&&String(item.proposer_id)!==String(next.user.id));
  if(reward) return 'Your partner suggested a reward 💝';
  const response=(next.rewards||[]).find(item=>oldRewards.has(String(item.id))&&oldRewards.get(String(item.id)).status!==item.status&&String(item.proposer_id)===String(next.user.id));
  if(response) return response.status==='accepted'?'Your partner accepted the reward suggestion 💞':'Your partner declined the reward suggestion';
  return '';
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
    '<label class="check"><input type="checkbox" name="remember" checked> Remember me on this device</label>'+
    '<button class="primary" type="submit">'+(reg?'Create account':'Sign in')+' '+icon('heart')+'</button></form><div class="switch">'+(reg?'Already have an account?':'New to LuvLoop?')+' <button class="link" data-action="auth-switch">'+(reg?'Sign in':'Create account')+'</button></div><div class="divider">or</div><button class="secondary" data-action="demo">'+icon('spark')+' Explore a demo</button></section></div></div>';
}
const partner = () => state.partners?.find(p=>p.id!==state.user.id);
const monthLabel = m => new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T12:00:00Z'));
const dateLabel = d => new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d));
const score = (id,m) => m===state.month ? Number(state.scores?.find(row=>row.receiver_id===id)?.current||0) : historyData?.month===m ? Number(historyData.totals.find(row=>row.receiver_id===id)?.total||0) : 0;
function avatar(p,alt=false) { return '<div class="avatar '+(alt?'alt':'')+'">'+esc(p?.name?.slice(0,1).toUpperCase() || '?')+'</div>'; }
function scoreCard(p,alt=false) {
  const n=score(p.id,state.month), other=state.partners.find(x=>x.id!==p.id);
  const total=n+(other?score(other.id,state.month):0);
  const lifetime=Number(state.scores?.find(row=>row.receiver_id===p.id)?.lifetime||0);
  return '<article class="score-card '+(alt?'alt':'')+'"><div class="row">'+avatar(p,alt)+'<h3>'+esc(p.name)+(p.id===state.user.id?' · You':'')+'</h3></div><div class="points">'+n+'</div><small>points this month</small><div class="track"><i style="width:'+(total?100*n/total:0)+'%"></i></div><small>'+lifetime+' lifetime points</small></article>';
}
function entries(items, manage=false) {
  if(!items.length) return '<div class="empty">No activity yet. Your thoughtful moments will appear here.</div>';
  return items.map((a,i)=>'<div class="entry"><div class="entry-icon '+(i%2?'lav':'')+'">'+icon(a.category==='Date'?'calendar':a.category==='Creative'?'gift':'heart')+'</div><div class="entry-body"><strong>'+esc(a.activity)+'</strong><p>'+esc(a.receiver)+' received points from '+esc(a.giver)+' · '+dateLabel(a.created)+'</p><p>'+esc(a.note)+'</p></div><div class="entry-actions"><span class="award-points">+'+a.points+'</span>'+(manage?'<button class="link" data-action="edit-award" data-id="'+a.id+'">Edit</button>':'')+'</div></div>').join('');
}
const navItems=[['dashboard','home','Home'],['activities','spark','Activities'],['history','history','History'],['customize','palette','Customize'],['settings','settings','Settings']];
const pageCopy={
  dashboard:['Your space','Your shared space for little moments.'],
  activities:['Activities','Shared activities, points, and categories.'],
  history:['Activity history','A record of your shared moments.'],
  customize:['Customize','A look you both share.'],
  settings:['Settings','Manage your private space.']
};
function shell() {
  const nav=navItems.map(([id,ic,label])=>'<button title="'+label+'" class="'+(page===id?'active':'')+'" data-page="'+id+'">'+icon(ic)+'<span>'+label+'</span></button>').join('');
  const actions=page==='dashboard'&&partner()?'<button class="primary" data-action="award">'+icon('plus')+' Give points</button>':page==='activities'?'<div class="actions"><button class="secondary" data-action="add-category">Add category</button><button class="primary" data-action="activity">'+icon('plus')+' Add activity</button></div>':'';
  return '<div class="shell"><aside class="sidebar">'+brand()+'<nav class="nav">'+nav+'</nav><div class="side-bottom"><div class="side-user">'+avatar(state.user)+'<span><strong>'+esc(state.user.name)+'</strong><br><small class="muted">Your account</small></span></div><button class="quiet" data-action="logout" title="Sign out">'+icon('logout')+'<span>Sign out</span></button></div></aside><main class="main"><div class="mobile-brand">'+brand()+'</div>'+
    (state.user.demo?'<div class="demo-bar"><span>Demo space · Viewing as <b>'+esc(state.user.name)+'</b></span><button class="link" data-action="demo-switch">Switch partner</button><button class="link" data-action="logout">Exit demo</button></div>':'')+
    '<header class="topbar"><div><h1>'+pageCopy[page][0]+'</h1><p>'+pageCopy[page][1]+'</p></div>'+actions+'</header>'+
    ({dashboard,activities,history,customize,settings}[page])()+'</main></div>';
}
function heroClass() { return 'hero'+(state.theme?.hero?' photo':''); }
function dashboard() {
  if(!partner()) return '<section class="'+heroClass()+'"><div class="hero-copy"><span class="pill">'+icon('heart')+' Your space</span><h2>Invite your partner</h2><p>Share your private code to connect your accounts.</p></div>'+art()+'</section><div class="panel"><div class="eyebrow">Invite code</div><h2>'+esc(state.invite)+'</h2><div class="toolbar"><button class="primary" data-action="copy">Copy code</button></div><p class="muted">Your partner can enter this code when creating their account on this same server.</p></div>';
  const a=score(state.user.id,state.month), b=score(partner().id,state.month);
  const leader=a===b?'It’s a tie!':esc(a>b?state.user.name:partner().name)+' is leading';
  return '<section class="'+heroClass()+'"><div class="hero-copy"><span class="pill">'+icon('calendar')+' '+monthLabel(state.month)+'</span><h2>'+leader+'</h2><p>Your scores for the current month.</p></div>'+art()+'</section><div class="section-head"><h2>Monthly scoreboard</h2></div><div class="score-grid">'+state.partners.map((p,i)=>scoreCard(p,!!i)).join('')+'</div><div class="section-head"><h2>Recent activity</h2><button class="link" data-page="history">View all →</button></div><section class="panel">'+entries(state.awards.slice(0,5))+'</section>';
}
function categoryField(selected='') {
  const cats=state.categories||[];
  const known=!!selected && cats.includes(selected);
  const forceNew=!cats.length || (!!selected && !known);
  return '<div class="field"><label for="category">Category</label><select id="category" name="category">'+
    cats.map(c=>'<option value="'+esc(c)+'"'+(c===selected?' selected':'')+'>'+esc(c)+'</option>').join('')+
    '<option value="__new"'+(forceNew?' selected':'')+'>New category</option></select></div>'+
    '<div id="new-category"'+(forceNew?'':' hidden')+'>'+field('New category name','newCategory','text','e.g. Date','maxlength="40"'+(forceNew&&selected?' required value="'+esc(selected)+'"':''))+'</div>';
}
function activities() {
  const cats=state.categories||[];
  if(!cats.length) return '<div class="panel"><div class="empty">No activities yet. Add a category, then add something you both want to celebrate.</div></div><p class="muted share-note">Adds, edits, and deletes are shared with your partner. Past awards keep their original story.</p>';
  return cats.map(cat=>{
    const rows=state.activities.filter(a=>a.category===cat);
    const body=rows.length?rows.map(a=>'<div class="activity-row"><div class="entry-icon">'+icon('spark')+'</div><div class="entry-body"><strong>'+esc(a.name)+'</strong><small>'+a.points+' suggested points</small></div><div class="row-actions"><button class="link" data-action="edit-activity" data-id="'+a.id+'">Edit</button><button class="link danger" data-action="delete-activity" data-id="'+a.id+'">Delete</button></div></div>').join(''):'<div class="empty">No activities in this category yet.</div>';
    return '<section class="panel cat-block"><div class="cat-head"><h2>'+esc(cat)+'</h2><div class="row-actions"><button class="link" data-action="rename-category" data-category="'+esc(cat)+'">Rename</button><button class="link danger" data-action="delete-category" data-category="'+esc(cat)+'">Delete</button></div></div>'+body+'</section>';
  }).join('')+'<p class="muted share-note">Adds, edits, and deletes are shared with your partner. Past awards keep their original story until you edit them in History.</p>';
}
function history() {
  const months=[...new Set([state.month,...(state.historyMonths||[])])].sort().reverse();
  if(!months.includes(historyMonth)) historyMonth=state.month;
  const loaded=historyData?.month===historyMonth;
  const items=loaded?historyData.items:[];
  const totals=state.partners.map(p=>({...p,total:loaded?Number(historyData.totals.find(row=>row.receiver_id===p.id)?.total||0):0}));
  const max=Math.max(0,...totals.map(p=>p.total)), winners=totals.filter(p=>p.total===max&&max>0);
  return '<div class="toolbar"><select class="filter" id="month-filter" aria-label="Filter by month">'+months.map(m=>'<option value="'+m+'" '+(m===historyMonth?'selected':'')+'>'+monthLabel(m)+'</option>').join('')+'</select></div>'+
    '<p class="muted share-note">Editing or deleting points updates the score for both of you.</p>'+
    (historyMonth<state.month&&winners.length?'<div class="result"><h3>'+icon('trophy')+' '+winners.map(p=>esc(p.name)).join(' & ')+' '+(winners.length>1?'won together':'won')+'</h3><p>Final scores · '+totals.map(p=>esc(p.name)+': '+p.total).join(' · ')+'</p>'+
      (winners.some(p=>p.id===state.user.id)&&!state.rewards.some(r=>r.month===historyMonth&&r.proposer_id===state.user.id)?'<div class="toolbar"><button class="secondary" data-action="reward">Suggest a reward</button></div>':'')+'</div>':'')+
    state.rewards.filter(r=>r.month===historyMonth).map(r=>'<div class="result"><h3>'+icon('gift')+' Reward suggestion</h3><p>'+esc(r.text)+' · '+esc(r.status)+'</p>'+
      (r.status==='pending'&&r.proposer_id!==state.user.id?'<div class="toolbar"><button class="secondary" data-action="accept" data-id="'+r.id+'">Accept</button><button class="quiet" data-action="decline" data-id="'+r.id+'">Decline</button></div>':'')+'</div>').join('')+
    '<div class="panel">'+(loaded?entries(items,true):'<div class="empty">Loading activity history…</div>')+(loaded&&historyData.hasMore?'<div class="toolbar"><button class="secondary" data-action="history-more">Load older activity</button></div>':'')+'</div>';
}
async function loadHistory(selectedMonth, append=false) {
  const offset=append&&historyData?.month===selectedMonth?historyData.items.length:0;
  const result=await api('history?month='+encodeURIComponent(selectedMonth)+'&offset='+offset);
  historyData={month:selectedMonth,items:append&&historyData?.month===selectedMonth?[...historyData.items,...result.items]:result.items,hasMore:result.hasMore,totals:result.totals};
}
function photoCard(slot, label, on) {
  const preview=on?'<div class="photo-preview" style="background-image:linear-gradient(color-mix(in srgb, var(--page) 30%, transparent), color-mix(in srgb, var(--page) 30%, transparent)), url(\'/api/theme-image/'+slot+'/'+state.theme.updated+'\')"></div>':'<div class="photo-preview empty-preview">No photo yet</div>';
  return '<section class="panel photo-card"><h3>'+label+'</h3>'+preview+'<div class="toolbar"><label class="secondary file-btn">Choose photo<input class="theme-file" data-slot="'+slot+'" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>'+(on?'<button class="quiet" type="button" data-action="clear-photo" data-slot="'+slot+'">Remove</button>':'')+'</div><p class="muted">Photos show through more clearly, with a soft color wash behind the text.</p></section>';
}
function customize() {
  const accent=state.theme?.accent||'rose';
  const swatch=(id,label,detail)=>'<button type="button" class="swatch '+id+(accent===id?' selected':'')+'" data-action="accent" data-accent="'+id+'" aria-pressed="'+(accent===id)+'"><span>'+label+'</span><small>'+detail+'</small></button>';
  return '<section class="panel prose"><h2>Make it yours</h2><p class="muted">Your palette and photos are shared with your partner. Each palette changes the page, navigation, cards, and score accents.</p></section><div class="section-head"><h2>Color palette</h2></div><div class="swatches">'+swatch('rose','Rose','Berry · blush')+swatch('magenta','Magenta','Raspberry · orchid')+swatch('plum','Plum','Dark · lilac')+swatch('sunset','Sunset','Amber · teal')+'</div><div class="section-head"><h2>Photos</h2></div><div class="photo-grid">'+photoCard('page','Page background',state.theme?.page)+photoCard('hero','Home highlight',state.theme?.hero)+'</div><div class="toolbar"><button class="quiet" data-action="theme-reset">Reset look</button></div>';
}
function settings() {
  const androidApp=navigator.userAgent.includes('LuvLoopAndroid/');
  const notificationCopy=androidApp?'Manage Android alerts for points, partner joins and rewards. Background checks follow Android’s schedule.':!state.push?.available?'Phone notifications need VAPID keys configured on the server. In-app alerts still appear while LuvLoop is open.':state.push.subscribed?'This device will receive alerts when your partner gives points, joins, or responds to a reward.':'Turn on this device to receive alerts when LuvLoop is closed.';
  const notificationAction=androidApp?'<button class="secondary" data-action="android-notifications">Manage Android notifications</button>':state.push?.available?(state.push.subscribed?'<button class="quiet" data-action="notifications-disable">Turn off on this device</button>':'<button class="secondary" data-action="notifications-enable">Turn on phone notifications</button>'):'';
  const widgetSettings=androidApp?'<div class="section-head"><h2>Home-screen widget</h2></div><section class="panel prose"><h3>LuvLoop score widget</h3><p class="muted">Add the monthly scoreboard to your home screen. Your shared palette and photos will follow the widget.</p><div class="toolbar"><button class="secondary" data-action="android-widget">Widget setup</button></div></section>':'';
  return '<div class="panel"><h2>Account</h2><p class="muted">'+esc(state.user.name)+' · '+(state.user.demo?'Demo account':'Private account')+'</p><div class="toolbar"><button class="secondary" data-action="logout">'+icon('logout')+' Sign out</button></div></div>'+widgetSettings+'<div class="section-head"><h2>Notifications</h2></div><section class="panel prose"><h3>Phone alerts</h3><p class="muted">'+notificationCopy+'</p><div class="toolbar">'+notificationAction+'</div></section><div class="section-head"><h2>Scoring rules</h2></div><div class="panel"><p>Only your partner can give you points. Each award is 2–60 points and requires an activity note. Tasks can repeat with no daily limit.</p><p class="muted">Scores reset each month in UTC. Ties with points make both partners winners. Reward suggestions are optional and require mutual agreement. Activity lists and the look of your space are shared.</p></div>';
}
function applyTheme() {
  const theme=state.user ? (state.theme||{}) : {};
  document.body.dataset.accent=theme.accent||'rose';
  document.body.classList.toggle('has-page-photo', !!theme.page);
  document.documentElement.style.setProperty('--page-photo', theme.page ? 'url("/api/theme-image/page/'+theme.updated+'")' : 'none');
  document.documentElement.style.setProperty('--hero-photo', theme.hero ? 'url("/api/theme-image/hero/'+theme.updated+'")' : 'none');
}
function render() { applyTheme(); app.innerHTML=state.user?shell():auth(); }
function showModal(kind, id) {
  let title, content, submit='Save';
  if(kind==='award') {
    title='Give points'; submit='Give points';
    const first=state.activities[0];
    content='<p class="muted" style="margin-bottom:14px">Recognize something '+esc(partner()?.name)+' did. You can change the points before sending.</p><div class="field"><label for="task">Activity</label><select id="task" name="task">'+state.activities.map(a=>'<option value="'+a.id+'">'+esc(a.name)+' · '+a.points+' pts</option>').join('')+'<option value="custom"'+(!state.activities.length?' selected':'')+'>Custom award</option></select></div><div id="custom-name"'+(state.activities.length?' hidden':'')+'>'+field('Custom activity','activity','text','What did they do?','maxlength="160"'+(state.activities.length?'':' required'))+'</div>'+
      field('Points','points','number','','required min="2" max="60" value="'+(first?.points||10)+'"')+
      '<div class="field"><label for="note">Activity details</label><textarea id="note" name="note" required maxlength="500" placeholder="What did you appreciate?"></textarea></div>';
  } else if(kind==='edit-activity') {
    const a=state.activities.find(x=>x.id===Number(id)); if(!a) return;
    title='Edit activity'; submit='Save activity';
    content='<input type="hidden" name="id" value="'+a.id+'">'+field('Activity name','name','text','','required maxlength="160" value="'+esc(a.name)+'"')+categoryField(a.category)+field('Suggested points','points','number','','required min="2" max="60" value="'+a.points+'"')+'<p class="muted" style="margin-bottom:12px">This updates the shared list. Past awards stay as they are until edited in History.</p><button class="quiet danger" type="button" data-action="delete-activity" data-id="'+a.id+'">Delete activity</button>';
  } else if(kind==='activity') {
    title='Add an activity'; submit='Save activity';
    content=field('Activity name','name','text','e.g. Plan a picnic','required maxlength="160"')+categoryField()+field('Suggested points','points','number','','required min="2" max="60" value="20"');
  } else if(kind==='add-category') {
    title='Add a category'; submit='Add category';
    content=field('Category name','name','text','e.g. Date','required maxlength="40"')+'<p class="muted">Your partner will see this category too.</p>';
  } else if(kind==='rename-category') {
    title='Rename category'; submit='Rename category';
    content='<input type="hidden" name="from" value="'+esc(id)+'">'+field('New name','to','text','','required maxlength="40" value="'+esc(id)+'"')+'<p class="muted">Activities in '+esc(id)+' will move with it for both of you.</p>';
  } else if(kind==='delete-activity') {
    const a=state.activities.find(x=>x.id===Number(id)); if(!a) return;
    title='Delete activity'; submit='Delete activity';
    content='<input type="hidden" name="id" value="'+a.id+'"><p>Remove <strong>'+esc(a.name)+'</strong> from the shared list? Past awards stay in your history.</p>';
  } else if(kind==='delete-category') {
    title='Delete category'; submit='Delete category';
    content='<input type="hidden" name="category" value="'+esc(id)+'"><p>Remove <strong>'+esc(id)+'</strong> and its activities for both of you? Past awards stay in your history.</p>';
  } else if(kind==='edit-award') {
    const a=state.awards.find(x=>x.id===Number(id))||historyData?.items.find(x=>x.id===Number(id)); if(!a) return;
    title='Edit points'; submit='Save points';
    content='<input type="hidden" name="id" value="'+a.id+'">'+field('Activity','activity','text','','required maxlength="160" value="'+esc(a.activity)+'"')+categoryField(a.category)+field('Points','points','number','','required min="2" max="60" value="'+a.points+'"')+'<div class="field"><label for="note">Activity details</label><textarea id="note" name="note" required maxlength="500">'+esc(a.note)+'</textarea></div><p class="muted" style="margin-bottom:12px">This changes the score for both of you.</p><button class="quiet danger" type="button" data-action="delete-award" data-id="'+a.id+'">Delete points</button>';
  } else if(kind==='delete-award') {
    const a=state.awards.find(x=>x.id===Number(id))||historyData?.items.find(x=>x.id===Number(id)); if(!a) return;
    title='Delete points'; submit='Delete points';
    content='<input type="hidden" name="id" value="'+a.id+'"><p>Remove the '+a.points+' points for <strong>'+esc(a.activity)+'</strong>? Both scores will update.</p>';
  } else {
    title='Suggest a reward'; submit='Send suggestion';
    content='<p class="muted" style="margin-bottom:14px">Your partner can accept or decline. Choose something you both feel comfortable with.</p><div class="field"><label for="text">Your suggestion</label><textarea id="text" name="text" required maxlength="300" placeholder="e.g. Choose our next movie"></textarea></div>';
  }
  overlay.innerHTML='<div class="modal-back"><section class="modal" role="dialog" aria-modal="true" aria-label="'+title+'"><div class="modal-head"><h2>'+title+'</h2><button class="close" data-action="close" aria-label="Close">×</button></div><form data-form="'+kind+'"><div class="error"></div>'+content+'<button class="primary" type="submit">'+submit+'</button></form></section></div>';
  overlay.querySelector('input,select,textarea')?.focus();
}
function closeModal() { overlay.innerHTML=''; }
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{ URL.revokeObjectURL(url); resolve(img); };
    img.onerror=()=>{ URL.revokeObjectURL(url); reject(new Error('Could not read that photo.')); };
    img.src=url;
  });
}
async function fileToJpeg(file) {
  if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) throw new Error('Choose a JPEG, PNG, WebP, or GIF photo.');
  if(file.size>20*1024*1024) throw new Error('Choose a photo smaller than 20 MB.');
  const img=await loadImage(file);
  if(!img.width||!img.height||img.width*img.height>40_000_000||Math.max(img.width,img.height)>12000) throw new Error('Choose a photo with smaller dimensions.');
  const scale=Math.min(1, 1200/Math.max(img.width, img.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1, Math.round(img.width*scale));
  canvas.height=Math.max(1, Math.round(img.height*scale));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff7fa';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const encode=quality=>new Promise(resolve=>canvas.toBlob(async blob=>{
    if(!blob) return resolve('');
    const bytes=new Uint8Array(await blob.arrayBuffer());
    let text='';
    for(let i=0;i<bytes.length;i+=8192) text+=String.fromCharCode(...bytes.subarray(i,i+8192));
    resolve(btoa(text));
  },'image/jpeg',quality));
  let data=await encode(0.72);
  if(data.length>1100000) data=await encode(0.5);
  if(!data || data.length>1100000) throw new Error('That photo is still too large. Try a smaller one.');
  return data;
}
async function saveTheme(patch, message) {
  state=await api('theme', patch);
  render();
  if(navigator.userAgent.includes('LuvLoopAndroid/')) location.href='luvloop-app://theme';
  toast(message);
}
function decodeApplicationKey(encoded) {
  const padded=encoded+'='.repeat((4-encoded.length%4)%4);
  const raw=atob(padded.replace(/-/g,'+').replace(/_/g,'/'));
  return Uint8Array.from(raw,char=>char.charCodeAt(0));
}
async function enablePhoneNotifications() {
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)) throw new Error('This browser does not support phone notifications.');
  if(Notification.permission==='denied') throw new Error('Notifications are blocked in this browser. Allow them in browser settings, then try again.');
  const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
  if(permission!=='granted') throw new Error('Allow notifications to turn them on for LuvLoop.');
  const registration=await navigator.serviceWorker.register('/sw.js',{scope:'/'});
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription) subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeApplicationKey(state.push.publicKey)});
  state=await api('push-subscribe',subscription.toJSON());
  render();
  toast('Phone notifications are on for this device 💗');
}
async function disablePhoneNotifications() {
  const registration=await navigator.serviceWorker.getRegistration('/');
  const subscription=await registration?.pushManager.getSubscription();
  if(subscription) {
    await api('push-unsubscribe',{endpoint:subscription.endpoint});
    await subscription.unsubscribe();
  }
  state=await api('state');
  render();
  toast('Phone notifications are off for this device.');
}
document.addEventListener('click',async e=>{
  const btn=e.target.closest('button'); if(!btn) return;
  if(btn.dataset.page) {
    page=btn.dataset.page;
    if(page==='history') { historyMonth=state.month; try { await loadHistory(historyMonth); } catch(err) { toast(err.message); } }
    render(); window.scrollTo(0,0); return;
  }
  const action=btn.dataset.action; if(!action) return;
  try {
    if(action==='retry-connect') { await connect(); }
    else if(action==='auth-switch') { authMode=authMode==='login'?'register':'login'; render(); }
    else if(action==='demo') { state=await api('demo',{}); page='dashboard'; render(); }
    else if(action==='logout') { state=await api('logout',{}); if(navigator.userAgent.includes('LuvLoopAndroid/')) location.href='luvloop-app://signout'; closeModal(); page='dashboard'; render(); }
    else if(action==='demo-switch') { state=await api('demo-switch',{}); render(); }
    else if(action==='history-more') { await loadHistory(historyMonth,true); render(); }
    else if(action==='notifications-enable') await enablePhoneNotifications();
    else if(action==='notifications-disable') await disablePhoneNotifications();
    else if(action==='android-widget') location.href='luvloop-app://widget';
    else if(action==='android-notifications') location.href='luvloop-app://notifications';
    else if(['award','activity','reward','add-category'].includes(action)) showModal(action);
    else if(['edit-activity','delete-activity','edit-award','delete-award'].includes(action)) showModal(action, btn.dataset.id);
    else if(action==='rename-category'||action==='delete-category') showModal(action, btn.dataset.category);
    else if(action==='close') closeModal();
    else if(action==='copy') { await navigator.clipboard.writeText(state.invite); toast('Invite code copied.'); }
    else if(action==='accept'||action==='decline') { state=await api('reward-response',{id:Number(btn.dataset.id),status:action==='accept'?'accepted':'declined'}); render(); toast('Response saved.'); }
    else if(action==='accent') { await saveTheme({accent:btn.dataset.accent}, 'Color saved for both of you.'); }
    else if(action==='clear-photo') { await saveTheme(btn.dataset.slot==='page'?{pageImage:null}:{heroImage:null}, 'Photo removed for both of you.'); }
    else if(action==='theme-reset') { await saveTheme({accent:'rose',pageImage:null,heroImage:null}, 'Look reset for both of you.'); }
  } catch(err) { toast(err.message); }
});
document.addEventListener('change',async e=>{
  if(e.target.id==='month-filter') { historyMonth=e.target.value; try { await loadHistory(historyMonth); } catch(err) { toast(err.message); } render(); }
  if(e.target.id==='task') {
    const custom=e.target.value==='custom', task=state.activities.find(a=>a.id===Number(e.target.value));
    const box=document.querySelector('#custom-name'), activity=document.querySelector('#activity');
    if(box) box.hidden=!custom;
    if(activity) activity.required=custom;
    if(task) document.querySelector('#points').value=task.points;
  }
  if(e.target.id==='category') {
    const fresh=e.target.value==='__new';
    const box=document.querySelector('#new-category'), input=document.querySelector('#newCategory');
    if(box) box.hidden=!fresh;
    if(input) input.required=fresh;
  }
  if(e.target.classList?.contains('theme-file')) {
    const file=e.target.files?.[0];
    if(!file) return;
    const slot=e.target.dataset.slot;
    try {
      toast('Saving your photo…');
      const image=await fileToJpeg(file);
      await saveTheme(slot==='page'?{pageImage:image}:{heroImage:image}, 'Photo saved for both of you.');
    } catch(err) { toast(err.message); }
  }
});
document.addEventListener('submit',async e=>{
  const form=e.target, kind=form.dataset.form; if(!kind) return;
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form)), error=form.querySelector('.error'), submit=form.querySelector('[type=submit]');
  if(data.category==='__new') data.category=(data.newCategory||'').trim();
  delete data.newCategory;
  if('points' in data) data.points=Number(data.points);
  if('id' in data) data.id=Number(data.id);
  error.textContent=''; submit.disabled=true;
  try {
    if(kind==='auth') state=await api(authMode==='register'?'register':'login',{...data,remember:!!form.querySelector('[name=remember]')?.checked});
    else if(kind==='award') {
      const task=state.activities.find(a=>a.id===Number(data.task));
      state=await api('award',{activity:task?.name||data.activity,category:task?.category||data.category||'Custom',points:Number(data.points),note:data.note});
    } else if(kind==='reward') state=await api('reward',{...data,month:historyMonth});
    else {
      const routes={activity:'activity','edit-activity':'activity-update','delete-activity':'activity-delete','add-category':'category','rename-category':'category-rename','delete-category':'category-delete','edit-award':'award-update','delete-award':'award-delete'};
      state=await api(routes[kind], data);
    }
    if(page==='history'&&['edit-award','delete-award'].includes(kind)) await loadHistory(historyMonth);
    closeModal(); render();
    if(kind!=='auth') {
      const saved={award:'Points sent 💗',activity:'Activity saved for both of you.','edit-activity':'Activity saved for both of you.','delete-activity':'Activity removed for both of you.','add-category':'Category added for both of you.','rename-category':'Category renamed for both of you.','delete-category':'Category removed for both of you.','edit-award':'Points updated for both of you.','delete-award':'Points removed for both of you.',reward:'Suggestion sent.'};
      toast(saved[kind]||'Saved.');
    }
  } catch(err) { error.textContent=err.message; }
  finally { submit.disabled=false; }
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeModal(); });
async function connect() {
  try {
    state=await api('state');
    render();
  } catch(err) {
    const detail = err.status === 503 ? 'The server database is not configured yet.' :
      err.status === 404 || err.message.includes('valid response') ? 'The API route is unavailable. Check the deployment configuration.' :
      err.status >= 500 ? 'The server could not complete the request. Check the deployment logs.' :
      'The server could not be reached.';
    state={user:null};
    applyTheme();
    app.innerHTML='<div class="landing"><header class="landing-nav">'+brand()+'</header><section class="panel"><h1>Unable to connect</h1><p>'+esc(detail)+'</p><div class="toolbar"><button class="primary" data-action="retry-connect">Try again</button></div></section></div>';
  }
}
await connect();
async function refreshSharedState() {
  if(!state.user || overlay.innerHTML || document.hidden || document.activeElement?.matches('input,textarea,select')) return;
  try {
    const next=await api('state');
    if(JSON.stringify(next)!==JSON.stringify(state)) {
      const alert=sharedNotification(state,next);
      state=next;
      if(page==='history') await loadHistory(historyMonth).catch(()=>{});
      render();
      if(alert) toast(alert);
    }
  } catch {}
}
setInterval(refreshSharedState,15000);
window.addEventListener('focus',refreshSharedState);
