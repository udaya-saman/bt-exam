/* BT Exam Prep Spark-only integration. Firebase SDK 13.2.0. */
(async()=>{
'use strict';
const config=window.BT_FIREBASE_CONFIG,VERSION='13.2.0';
const APP_VERSION='4.7.38-arena';let latestUpdate=null;
const OUTLETS=['Akuressa','Aluthgama','Ambalangoda','Embilipitiya','Galle','Karapitiya','Matara','Matara 02','Megalle','Monaragala','Tangalle','Unawatuna','Welipenna A','Welipenna B','Other'];
const RESERVED=new Set(['indika','udaya']);
const rankEligible=p=>p&&p.outlet!=='Other'&&!RESERVED.has(String(p.username||p.name||'').toLowerCase())&&!p.isAdmin;
const rand=()=>crypto.randomUUID().replace(/-/g,'');
const day=(date=new Date())=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);const g=t=>p.find(v=>v.type===t).value;return g('year')+'-'+g('month')+'-'+g('day');};
const week=(date=new Date())=>{const d=new Date(day(date)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10)};
const norm=name=>String(name||'').trim().toLowerCase();
const LAST_USERNAME_KEY='bt_spark_last_username_v1';
const OFFLINE_SYNC_MESSAGE='Turn on mobile data or connect to Wi-Fi, then tap Sync again. Your saved answers are safe on this device.';
function savedUsername(){try{const value=localStorage.getItem(LAST_USERNAME_KEY)||'';return valid(value)?value:'';}catch(_){return '';}}
function rememberUsername(value){if(!valid(value))return;try{localStorage.setItem(LAST_USERNAME_KEY,value);}catch(_){}}
async function readSessionDoc(ref,optional=false){
 const cached=async()=>{try{return await F.getDocFromCache(ref);}catch(e){if(optional)return null;throw e;}};
 if(!navigator.onLine)return cached();
 try{return await F.getDoc(ref);}
 catch(e){
  if(/unavailable|network|deadline-exceeded|offline/i.test(String(e?.code||'')+' '+String(e?.message||'')))return cached();
  throw e;
 }
}
const valid=name=>/^[A-Za-z0-9._-]{3,24}$/.test(name);
const $=selector=>document.querySelector(selector);
const clean=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let A,F,auth,db,user=null,profile=null,admins=false,active=null,users=[],requests=[],unsubscribe=null,unsubscribeAdmin=null,unsubscribeProfile=null,syncTask=null,syncTaskUid=null,syncIssue='',boardOpen=false,showAllPlayers=false;
let stopContactWatch=null;
const root=document.createElement('div');root.id='bt-spark-root';root.hidden=true;document.body.append(root);
const style=document.createElement('style');style.textContent='#bt-spark-root{position:fixed;inset:0;z-index:2147483000;background:#0a163ab8;display:grid;place-items:center;padding:12px;box-sizing:border-box;font:15px Arial,sans-serif;color:#26344a}#bt-spark-root[hidden]{display:none}#bt-spark-root .panel{background:white;border-radius:17px;width:min(100%,540px);max-height:calc(100dvh - 24px);overflow:auto;padding:20px;box-sizing:border-box;box-shadow:0 15px 50px #0003}#bt-spark-root h2{font-size:22px;color:#21306b;margin:0 0 8px}#bt-spark-root p{font-size:13px;color:#63748b;line-height:1.45}#bt-spark-root label{display:block;font-weight:700;margin:12px 0 4px;font-size:12px}#bt-spark-root input,#bt-spark-root select{display:block;padding:11px;border-radius:10px;border:1px solid #cbd6e3;width:100%;box-sizing:border-box;font:inherit}#bt-spark-root button{padding:10px 13px;margin:6px 4px 4px 0;background:#0b71b4;color:white;border:0;border-radius:9px;font-weight:750;cursor:pointer}#bt-spark-root button.alt{background:#e8f0f9;color:#21306b}#bt-spark-root .err{color:#c00}#bt-spark-root .entry{padding:11px 0;border-bottom:1px solid #e5eaf0;display:flex;justify-content:space-between;gap:12px}#bt-spark-dock{position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:2147482000;background:#21306b;color:white;border:0;border-radius:30px;padding:11px 14px;font-weight:800}';document.head.append(style);
const dock=document.createElement('button');dock.id='bt-spark-dock';dock.textContent='🏆 Leaderboard';dock.onclick=()=>show('board');document.body.append(dock);
function note(msg){console.info('[BT Spark]',msg);const n=document.createElement('div');n.textContent=msg;n.className='pg-toast';document.body.append(n);setTimeout(()=>n.remove(),3200);}
function award(points,correct,practice=false,timeout=false){
 const old=document.querySelector('.pg-earned-toast');if(old)old.remove();
 const pill=document.createElement('div');pill.className='pg-earned-toast';pill.setAttribute('aria-live','polite');
 const mascot=document.createElement('img');mascot.alt='';mascot.src=timeout?'./images/mascot/pizza-timeout.png':correct?'./images/mascot/pizza-correct.png':'./images/mascot/pizza-wrong.png';
 const count=document.createElement('strong');count.textContent=(points>0?'+':'')+points+' PTS';
 pill.append(mascot,count);document.body.append(pill);setTimeout(()=>pill.remove(),4000);
}
function statTotals(){
 const pending=uniquePending(getQueue().filter(q=>q.uid===user?.uid&&q.earnedAt>(profile?.scoreResetAt?.toMillis?.()||0)));
 return{points:Number(profile?.totalPoints||0)+pending.reduce((a,e)=>a+Number(e.points||0),0),
 answered:Number(profile?.totalAnswers||0)+pending.length,
 correct:Number(profile?.correctAnswers||0)+pending.filter(e=>e.points>0).length,
 syncCount:pending.length};
}
const RULES_REQUIRED_MESSAGE='Saving is blocked until the admin updates the scoring setup. Please contact admin.';
const KEY_REQUIRED_MESSAGE='The answer key for this question needs updating. Please contact admin.';
const ANSWER_REJECTED_MESSAGE='This answer needs checking. Please contact admin.';
const OLD_ANSWER_MESSAGE='An unsaved answer is more than 72 hours old and needs admin review.';
const CLOCK_MESSAGE='Check the date and time on your device, then tap Sync again.';
const OUTLET_MESSAGE='An answer was saved before your outlet changed. Please contact admin.';
const ACCOUNT_SYNC_MESSAGE='Your player information needs refreshing. Reopen the app and try Sync.';
function syncErrorType(err){
 const detail=String(err?.code||'')+' '+String(err?.message||'');
 if(/permission-denied|insufficient permissions/i.test(detail))return 'permission';
 if(/resource-exhausted|quota/i.test(detail))return 'quota';
 if(/unauthenticated/i.test(detail))return 'auth';
 if(/unavailable|network|deadline-exceeded|offline/i.test(detail))return 'offline';
 if(/OUTLET_CHANGED/.test(detail))return 'outlet';
 if(/ACCOUNT_CHANGED/.test(detail))return 'account';
 return 'other';
}
function syncDetail(err){
 switch(syncErrorType(err)){
  case 'permission':return ANSWER_REJECTED_MESSAGE;
  case 'offline':return OFFLINE_SYNC_MESSAGE;
  case 'quota':return 'Saving is temporarily busy. Try again later. Your answers are safe.';
  case 'auth':return 'Please sign in again to save your answers.';
  case 'outlet':return OUTLET_MESSAGE;
  default:return 'Could not save this answer. Please contact admin.';
 }
}
// These read-only probes do not disclose answers, modify data or require
// a stored document. Old rules deny the first path; a missing key denies only
// the second path. Probe only after a real score transaction is rejected.
async function diagnoseSyncFailure(err,e){
 const type=syncErrorType(err);
 if(type!=='permission')return {message:syncDetail(err),stop:['offline','quota','auth','account'].includes(type)};
 try{await F.getDocFromServer(F.doc(db,'syncChecks','daily-v4714'));}
 catch(probe){return {message:syncErrorType(probe)==='permission'?RULES_REQUIRED_MESSAGE:syncDetail(probe),stop:true};}
 if(e.paper==='assessment')return {message:RULES_REQUIRED_MESSAGE,stop:false};
 try{await F.getDocFromServer(F.doc(db,'syncKeyChecks',e.paper+'_'+e.index));}
 catch(probe){
  return {message:syncErrorType(probe)==='permission'?KEY_REQUIRED_MESSAGE:syncDetail(probe),stop:syncErrorType(probe)!=='permission'};
 }
 return {message:ANSWER_REJECTED_MESSAGE,stop:false};
}
function playerSyncStatus(pending,answered,busy,online,issue){
 const local=pending+' '+(pending===1?'answer is':'answers are')+' saved on this device.';
 if(!pending)return answered
  ? {title:'All caught up',detail:'Your latest answers are saved.',art:'pizza-sync-saved.png',icon:'✓'}
  : {title:'Ready to play',detail:'Your player card is ready.',art:'pizza-welcome.png',icon:'✓'};
 if(!online)return {title:'Connect to sync',detail:local+' '+OFFLINE_SYNC_MESSAGE,art:'pizza-sync-paused.png',icon:'!'};
 if(busy)return {title:'Saving answers…',detail:local,art:'pizza-sync-saving.png',icon:'…'};
 if(issue)return {title:'Sync paused',detail:local+' '+issue,art:'pizza-sync-paused.png',icon:'!'};
 return {title:'Answers waiting',detail:local+' Tap Sync to save '+(pending===1?'it.':'them.'),art:'pizza-sync-paused.png',icon:'Ⅱ'};
}
function refreshVisiblePlayerCard(){
 // Updating the actual open card avoids a stale "Sync paused" display after
 // a background save. Do not navigate, reset scroll or close other screens.
 if(typeof root==='undefined'||root.hidden||!root.classList.contains('arena-profile-mode')||!profile)return;
 const totals=statTotals(),pending=totals.syncCount,busy=!!syncTask&&syncTaskUid===user?.uid;
 const status=root.querySelector('.arena-status-card');
 if(status){
  const state=playerSyncStatus(pending,totals.answered,busy,navigator.onLine,syncIssue);
  status.classList.toggle('has-pending',pending>0);
  status.classList.toggle('is-synced',!pending);
  status.classList.toggle('is-syncing',busy&&pending>0&&navigator.onLine);
  status.querySelector('.arena-status-icon').textContent=state.icon;
  status.querySelector('.arena-status-copy strong').textContent=state.title;
  status.querySelector('.arena-status-copy small').textContent=state.detail;
  const art='./images/mascot/'+state.art,pic=status.querySelector('img');
  if(pic&&pic.getAttribute('src')!==art)pic.src=art;
 }
 const values={Points:totals.points.toLocaleString(),Correct:totals.correct.toLocaleString(),Accuracy:answerAccuracy(totals.correct,totals.answered)};
 for(const el of root.querySelectorAll('.arena-stat[data-player-stat] strong'))el.textContent=values[el.closest('.arena-stat').dataset.playerStat];
 const lvl=window.BTRewards?.level(Number(totals.points||0));
 if(lvl){
  const badge=root.querySelector('.arena-level-badge'),track=root.querySelector('.arena-level-track'),fill=root.querySelector('.arena-level-fill'),goal=root.querySelector('.arena-level-wrap small');
  if(badge&&track&&fill&&goal){badge.textContent='Lv. '+lvl.number;track.setAttribute('aria-label','Progress to level '+(lvl.number+1));track.setAttribute('aria-valuemax',String(lvl.required));track.setAttribute('aria-valuenow',String(lvl.current));fill.style.width=lvl.percent+'%';goal.textContent=lvl.current.toLocaleString()+' / '+lvl.required.toLocaleString()+' pts';goal.title=lvl.remaining.toLocaleString()+' points remaining to level '+(lvl.number+1);}
 }
 const button=root.querySelector('.arena-sync-action');if(button){button.disabled=busy;button.textContent=busy?'Saving…':'⟳ Sync';}
 const footer=root.querySelector('.arena-last-updated'),last=lastSyncTime();if(footer&&last)footer.textContent='Last updated: '+new Date(last).toLocaleString();
}
function open(title,sub,restore){stopContactWatch?.();stopContactWatch=null;boardOpen=false;root.classList.remove('arena-profile-mode','arena-account-mode','arena-board-mode','arena-leaderboard-layout','arena-player-details-mode','arena-manage-users-layout','arena-notifications-layout');if(restore)window.ArenaNav?.visit('panel:'+title,restore);root.hidden=false;root.innerHTML='<div class="panel"><h2>'+clean(title)+'</h2><p>'+clean(sub||'')+'</p><div id="bt-spark-content"></div></div>';return $('#bt-spark-content');}
function close(){stopContactWatch?.();stopContactWatch=null;window.ArenaNav?.removePanels();root.hidden=true;root.classList.remove('arena-profile-mode','arena-account-mode','arena-board-mode','arena-leaderboard-layout','arena-player-details-mode','arena-manage-users-layout','arena-notifications-layout');root.innerHTML='';boardOpen=false;}
function btn(label,handler,alt=false){const b=document.createElement('button');b.textContent=label;
 const low=String(label).toLowerCase();
 if(/sign out|close|cancel|delete|reject|later/.test(low))b.className='pg-btn-red';
 else if(/leaderboard|sync|my profile|player card|profile|back to users/.test(low))b.className='pg-btn-green';
 else if(alt)b.className='alt';
 b.onclick=handler;return b;}
function label(parent,text,input){const l=document.createElement('label');l.textContent=text;if(input.id)l.htmlFor=input.id;parent.append(l,input);return input;}
let nextFieldId=0;
function field(parent,text,type='text'){
 const input=document.createElement('input');input.type=type;input.required=true;input.id='arena-field-'+(++nextFieldId);
 label(parent,text,input);
 if(type==='password'){
  const wrap=document.createElement('div');wrap.className='arena-pass-wrap';input.before(wrap);wrap.append(input);
  const eye=document.createElement('button');eye.type='button';eye.className='arena-pass-eye';
  eye.setAttribute('aria-label','Show '+text.split(' (')[0].toLowerCase());eye.setAttribute('aria-pressed','false');
  eye.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="m3 3 18 18"/></svg>';
  eye.onclick=()=>{const visible=input.type==='password';input.type=visible?'text':'password';eye.setAttribute('aria-pressed',String(visible));};
  wrap.append(eye);
 }
 return input;
}
function sel(parent,text){const s=document.createElement('select');OUTLETS.forEach(n=>{const o=document.createElement('option');o.textContent=n;o.value=n;s.append(o)});return label(parent,text,s);}
function errorMessage(e){
 const code=String(e?.code||'').toLowerCase(),message=String(e?.message||e||'');
 if(/auth\/wrong-password|auth\/invalid-credential|auth\/invalid-email|auth\/user-not-found/.test(code))return 'Username or password is incorrect.';
 if(/auth\/email-already-in-use/.test(code))return 'This username is already registered.';
 if(/auth\/weak-password/.test(code))return 'The password does not meet this Firebase project’s password requirements.';
 if(/auth\/too-many-requests/.test(code))return 'Too many attempts. Please try again later.';
 if(/OFFLINE_SIGNIN_REQUIRED/.test(message))return 'Turn on mobile data or connect to Wi-Fi to sign in. If you stayed signed in on this device, you can reopen the app offline.';
 if(/auth\/network-request-failed|unavailable|network/i.test(code+' '+message))return 'No connection. Check your internet and try again.';
 if(/permission-denied|insufficient permissions/i.test(code+' '+message))return 'Access denied. Please ask an administrator for help.';
 if(/DAILY_QUESTION_REPEAT/.test(message))return 'This question has already been answered today.';
 if(/OUTLET_CHANGED/.test(message))return 'Your outlet has changed. Ask an administrator for help.';
 if(/Username already taken/i.test(message))return 'That username is taken. Please choose another.';
 if(/Image too large/i.test(message))return 'This picture is too large. Try a smaller PNG.';
 if(/Username registry mismatch/i.test(message))return 'Your username information needs refreshing. Reopen the app and try again.';
 if(/Please enter both passwords/i.test(message))return 'Enter your current password and a new password with at least 6 characters.';
 if(/Please choose a PNG image/i.test(message))return 'Please choose a PNG image.';
 if(/invalid-argument/i.test(message))return 'Some information is invalid. Please try again.';
 return 'Something went wrong. Please try again or ask an administrator for help.';
}
function gate(mode='login',message){
 boardOpen=false;if(unsubscribe){unsubscribe();unsubscribe=null;}
 const box=open(mode==='register'?'Create your account':mode==='setup'?'App setup needed':'Welcome back',mode==='setup'?message:'Sign in to keep track of your progress.');
 const welcome=document.createElement('img');welcome.className='pg-celebration';welcome.src=mode==='setup'?'./images/mascot/pizza-sync-paused.png':'./images/mascot/pizza-welcome.png';welcome.alt='';welcome.style.maxHeight='115px';box.append(welcome);
 if(mode==='setup')return;
 const form=document.createElement('form');const name=field(form,'Username');name.maxLength=24;name.autocomplete='username';
 if(mode==='login')name.value=savedUsername();
 const password=field(form,mode==='register'?'Password (6 or more characters)':'Password','password');password.minLength=mode==='register'?6:1;
 password.autocomplete=mode==='register'?'new-password':'current-password';
 const outlet=mode==='register'?sel(form,'Select outlet'):null;
 const err=document.createElement('p');err.className='err';const submit=document.createElement('button');submit.type='submit';submit.textContent=mode==='register'?'REGISTER':'SIGN IN';form.append(err);box.append(form);
 const switchMode=btn(mode==='register'?'Already registered? Sign in':'Create account',()=>gate(mode==='register'?'login':'register'),true);
 switchMode.type='button';
 const actions=document.createElement('div');actions.className='arena-signin-actions';actions.append(switchMode,submit);form.append(actions);
 form.onsubmit=async e=>{e.preventDefault();err.textContent='';submit.disabled=true;try{if(mode==='register')await register(name.value,password.value,outlet.value);else await login(name.value,password.value);}catch(ex){err.textContent=errorMessage(ex)}finally{submit.disabled=false}};
 const info=document.createElement('p');info.className='arena-auth-help';info.textContent='Keep your password safe. Password recovery is not available yet.';box.append(info);
}
async function register(name,password,outlet){
 const created=await provisionAccount(name,password,outlet,auth,db);await session(created);
}
async function membershipAvailable(targetDb){
 try{await F.getDocFromServer(F.doc(targetDb,'membershipEvents','capability'));return true;}
 catch(e){if(e.code==='permission-denied')return false;throw e;}
}
function writeMembership(tx,targetDb,uid,kind,name){
 tx.set(F.doc(targetDb,'membershipEvents',kind+'_'+uid),{uid,kind,name,at:F.serverTimestamp()});
}
async function provisionAccount(name,password,outlet,targetAuth,targetDb){
 if(!valid(name)||password.length<6||!OUTLETS.includes(outlet))throw Error('Username must have 3–24 letters, numbers, dots, dashes or underscores; password 6+ characters.');
 const authEmail='bt-'+rand()+'@users.bt-exam.example.com';
 const created=await A.createUserWithEmailAndPassword(targetAuth,authEmail,password);
 try{
  const publish=await membershipAvailable(targetDb);
  await F.runTransaction(targetDb,async tx=>{
   const reg=F.doc(targetDb,'usernames',norm(name)),u=F.doc(targetDb,'users',created.user.uid);
   if((await tx.get(reg)).exists())throw Error('Username already taken.');
   tx.set(reg,{uid:created.user.uid,authEmail});
   if(publish)writeMembership(tx,targetDb,created.user.uid,'joined',name);
   tx.set(u,{uid:created.user.uid,username:name,usernameLower:norm(name),outlet,avatar:'',totalPoints:0,totalAnswers:0,weeklyPoints:{},monthlyPoints:{},outletPoints:{},outletWeeklyPoints:{},outletMonthlyPoints:{},outletAnswers:{},outletWeeklyAnswers:{},outletMonthlyAnswers:{},correctAnswers:0,dailyActivity:{},rapidCorrectStreak:0,reviewSuggested:false,lastEventId:'',createdAt:F.serverTimestamp(),updatedAt:F.serverTimestamp()});
  });
 }catch(e){try{await A.deleteUser(created.user)}catch(_){}throw e;}
 return created.user;
}
async function login(name,password){
 if(!valid(name))throw Error('Invalid username.');
 // Signed-out users must be verified by Firebase online. Never accept passwords offline.
 if(!navigator.onLine)throw Error('OFFLINE_SIGNIN_REQUIRED');
 const r=await F.getDoc(F.doc(db,'usernames',norm(name)));
 if(!r.exists())throw Error('Incorrect username or password.');
 await A.signInWithEmailAndPassword(auth,r.data().authEmail,password);
}
const qkey=()=>user?'bt_spark_pending_'+user.uid:'';
const akey=()=>user?'bt_spark_attempt_'+user.uid:'';
const storageKey=()=>user?'bt_exam_state:'+user.uid:null;
function getQueue(){try{return JSON.parse(localStorage.getItem(qkey())||'[]')}catch(_){return []}}
function saveQueue(q){localStorage.setItem(qkey(),JSON.stringify(q))}
function lastSyncTime(){try{return Number(localStorage.getItem('bt_spark_last_sync_'+user?.uid)||0)}catch(_){return 0}}
function recordLastSync(){try{localStorage.setItem('bt_spark_last_sync_'+user.uid,String(Date.now()))}catch(_){}}
function uniquePending(queue){const seen=new Set();return [...queue].sort((a,b)=>a.earnedAt-b.earnedAt).filter(e=>{const id=dailyEventId(e.uid,eventDay(e),e.paper,e.index);if(seen.has(id))return false;seen.add(id);return true;});}
function pendingDescription(){
 const count=getQueue().filter(e=>e.uid===user?.uid).length;
 return count?count+' '+(count===1?'answer is':'answers are')+' waiting to be saved.':'All answers are saved.';
}
// Stable identities are independent of shuffled answer order, attempts and paper resets.
// The two identical stems shared across papers use one identity each.
function questionKey(paper,index){
 const key=paper+'_'+index;
 return key==='questions_14'?'past2024_22':key==='paper1_9'?'questions_7':key;
}
function dailyEventId(uid,answerDay,paper,index){return uid+'_q_'+answerDay+'_'+questionKey(paper,index);}
function eventDay(e){return Number.isFinite(e.earnedAt)?day(new Date(e.earnedAt)):'invalid-'+String(e.id||'answer');}
function seenKey(uid,answerDay){return 'bt_spark_seen_questions_'+uid+'_'+answerDay;}
function seenQuestion(uid,answerDay,key){
 try{return JSON.parse(localStorage.getItem(seenKey(uid,answerDay))||'[]').includes(key);}catch(_){return false;}
}
function markQuestion(uid,answerDay,key){
 try{const id=seenKey(uid,answerDay),values=new Set(JSON.parse(localStorage.getItem(id)||'[]'));values.add(key);localStorage.setItem(id,JSON.stringify([...values]));}catch(_){}
}
function onStart(paper){
 if(!user)return;
 active={id:rand(),paper,dayKey:day(),startedAt:Date.now(),ranked:true};
 localStorage.setItem(akey(),JSON.stringify(active));
}
function onResume(paper,saved){
 if(!user)return;
 try{active=saved||JSON.parse(localStorage.getItem(akey())||'null')}catch(_){active=null}
 if(!active||active.paper!==paper)onStart(paper);
 else{active.ranked=true;localStorage.setItem(akey(),JSON.stringify(active));}
}
function onFinish(){clearTimeout(cloudTimer);cloudTimer=null;pendingCloudSnapshot=null;if(user){localStorage.removeItem(akey());F.deleteDoc(F.doc(db,'savedSessions',user.uid)).catch(()=>{});}active=null;}
async function onAnswer(a){
 const assessment=a.paperId==='assessment';
 if(!user||!profile||(!assessment&&(!active||active.paper!==a.paperId)))return;
 const index=Number(a.originalQuestionIndex),selected=Number(a.selectedOriginalIndex);
 const paper=a.paperId,question=assessment?window.BTAssessmentPractice?.scoringKey(index):window.BT_EXAM_PAPERS?.[paper]?.qs?.[index];
 if(!Number.isInteger(index)||index<0||!question||!Number.isInteger(selected)||selected<-1||selected>=(assessment?2**question.opts.length:question.opts.length))return;
 const uid=user.uid,earnedAt=Date.now(),earnedDate=new Date(earnedAt),answerDay=day(earnedDate),key=questionKey(paper,index);
 const id=dailyEventId(uid,answerDay,paper,index),q=getQueue();
 if(seenQuestion(uid,answerDay,key)||q.some(x=>x.uid===uid&&dailyEventId(uid,eventDay(x),x.paper,x.index)===id)){
  award(0,Boolean(a.correct),true,selected===-1);return;
 }
 const correct=selected===question.ans;
 const remaining=correct?Math.max(0,Math.min(60,Math.floor(Number(a.remainingSeconds)||0))):0;
 const entry={id,uid,paper,index,selected,remaining,points:correct?10+remaining:0,attemptId:assessment?a.attemptId:active.id,dayKey:answerDay,weekKey:week(earnedDate),monthKey:answerDay.slice(0,7),activityDay:answerDay,outlet:profile.outlet,earnedAt};
 q.push(entry);saveQueue(q);markQuestion(uid,answerDay,key);
 award(entry.points,entry.points>0,false,selected===-1);sync();
}
// Old clients stored attempt-scoped events. Preserve their queued answers and
// recognize an already committed legacy event during the migration.
function legacyAliases(paper,index){
 const key=questionKey(paper,index);
 if(key==='past2024_22')return [['past2024',22],['questions',14]];
 if(key==='questions_7')return [['questions',7],['paper1',9]];
 return [[paper,index]];
}
async function oldDailyEvent(tx,e){
 if(e.paper==='assessment')return false;
 for(const [paper,index] of legacyAliases(e.paper,e.index)){
  // Older versions reserved a paper at its start; a session could cross midnight.
  // Look back up to three days, but only count events actually earned on this day.
  for(let offset=0;offset<=3;offset++){
   const date=day(new Date(e.earnedAt-offset*86400000));
   const claim=await tx.get(F.doc(db,'rankedClaims',e.uid+'_'+date+'_'+paper));
   if(!claim.exists())continue;
   const oldId=e.uid+'_'+claim.data().attemptId+'_'+paper+'_'+index;
   const old=await tx.get(F.doc(db,'scoreEvents',oldId));
   if(old.exists()&&old.data().activityDay===e.activityDay)return true;
  }
 }
 return false;
}
function shownKey(uid,date){return 'bt-shown:'+uid+':'+date;}
function shown(uid,date){try{return JSON.parse(localStorage.getItem(shownKey(uid,date)))||[];}catch(_){return [];}}
function mergeShown(uid,date,items){localStorage.setItem(shownKey(uid,date),JSON.stringify([...new Set([...shown(uid,date),...items])]));}
function alreadyShown(paper,index){
 if(!user)return false;
 const date=day(),key=questionKey(paper,index);
 return shown(user.uid,date).includes(key)||seenQuestion(user.uid,date,key);
}
function present(paper,index){
 if(!user)return;
 const uid=user.uid,date=day(),key=questionKey(paper,index);
 mergeShown(uid,date,[key]);
 F.setDoc(F.doc(db,'users',uid,'questionDays',date),{seen:F.arrayUnion(key)},{merge:true}).catch(err=>console.info('Question order saved on this device.',err.code));
}
window.BTExamBridge={alreadyShown,present,practiceScope:()=>user?user.uid+'/'+day():'guest',storageKey,getPapers:()=>window.BT_EXAM_PAPERS,getAttempt:()=>active,onPaperStart:o=>onStart(o.paperId),onPaperResume:o=>onResume(o.paperId,o.attempt),onAnswer,onPaperComplete:onFinish,onProgress:state=>saveCloudSession(state),onScreenChange:()=>promptUpdate()};
let cloudTimer=null, pendingCloudSnapshot=null;
function saveCloudSession(snapshot){
 if(!user||!navigator.onLine)return;
 pendingCloudSnapshot=snapshot;
 if(cloudTimer)return; // Batch frequent question transitions into one cloud write.
 cloudTimer=setTimeout(()=>{
  cloudTimer=null;
  if(!user||!pendingCloudSnapshot)return;
  const current=pendingCloudSnapshot;
  pendingCloudSnapshot=null;
  F.setDoc(F.doc(db,'savedSessions',user.uid),{uid:user.uid,snapshot:current,updatedAt:F.serverTimestamp()})
    .catch(e=>console.warn('Session sync failed:',e.code||e));
 },12000);
}
async function restoreCloudSession(){
 if(!user||!navigator.onLine||localStorage.getItem(storageKey()))return;
 try{const snap=await F.getDoc(F.doc(db,'savedSessions',user.uid));
  if(snap.exists()&&snap.data().snapshot){localStorage.setItem(storageKey(),JSON.stringify(snap.data().snapshot));if(typeof checkSavedSession==='function')checkSavedSession();}
 }catch(e){console.warn('Resume restore unavailable:',e.code||e);}
}
async function requestSync(){
 const uid=user?.uid;
 if(!uid)return false;
 const hasPending=()=>getQueue().some(e=>e.uid===uid);
 if(!hasPending()){syncIssue='';note('All answers are saved.');return true;}
 if(!navigator.onLine){
  syncIssue=OFFLINE_SYNC_MESSAGE;
  note(OFFLINE_SYNC_MESSAGE);
  return false;
 }
 const joined=!!syncTask;
 await sync();
 if(user?.uid!==uid)return false;
 // A tap during an interrupted background save gets one fresh attempt once online.
 if(joined&&navigator.onLine&&syncIssue===OFFLINE_SYNC_MESSAGE&&hasPending())await sync();
 if(user?.uid!==uid)return false;
 const pending=hasPending();
 if(pending&&!syncIssue)syncIssue='Answers are still waiting. Tap Sync again.';
 if(syncIssue)note(syncIssue);
 else note('All answers are saved.');
 return !pending&&!syncIssue;
}
// A manual Sync waits for an already-running automatic save rather than
// immediately displaying the previous failure. Keep each user's queue isolated.
function sync(){
 if(!user||!profile||!navigator.onLine)return Promise.resolve();
 if(profile.uid!==user.uid){syncIssue=ACCOUNT_SYNC_MESSAGE;return Promise.resolve();}
 const uid=user.uid;
 if(syncTask)return syncTaskUid===uid?syncTask:syncTask.then(()=>user?.uid===uid?sync():undefined);
 syncTaskUid=uid;
 syncTask=syncPass(uid).finally(()=>{syncTask=null;syncTaskUid=null;refreshVisiblePlayerCard();});
 refreshVisiblePlayerCard();
 return syncTask;
}
async function syncPass(uid){
 try{
  if(user?.uid!==uid)return;
  syncIssue='';
  const queueKey=qkey(),done=[],maximum={past2024:29,questions:40,paper1:50,paper2:50,paper3:45,assessment:97};
  const readQueue=()=>{try{return JSON.parse(localStorage.getItem(queueKey)||'[]')}catch(_){return []}};
  const removeEntry=id=>localStorage.setItem(queueKey,JSON.stringify(readQueue().filter(item=>item.id!==id)));
  const handled=new Set(),repaired=new Set();
  let refreshedCount=0,stop=false,accuracySupported;
  do{
  while(user?.uid===uid){
   const queued=readQueue().filter(e=>e.uid===uid&&!handled.has(e.id)).sort((a,b)=>a.earnedAt-b.earnedAt)[0];if(!queued)break;
   handled.add(queued.id);
   // Do not silently discard expired or malformed results. Later valid
   // answers can still be saved independently.
   if(!Number.isFinite(queued.earnedAt)){syncIssue=ANSWER_REJECTED_MESSAGE;continue;}
   if(!maximum[queued.paper]||!Number.isInteger(queued.index)||queued.index<0||queued.index>=maximum[queued.paper]){syncIssue=ANSWER_REJECTED_MESSAGE;continue;}
   const answerDay=eventDay(queued),e={...queued,id:dailyEventId(uid,answerDay,queued.paper,queued.index),dayKey:answerDay,activityDay:answerDay,weekKey:week(new Date(queued.earnedAt)),monthKey:answerDay.slice(0,7)};
   const er=F.doc(db,'scoreEvents',e.id),ur=F.doc(db,'users',uid);
   try{
    let outcome;
    if(queued.earnedAt<=(profile.scoreResetAt?.toMillis?.()||0)){removeEntry(queued.id);continue;}
    const outsideWindow=queued.earnedAt>Date.now()+5*60000||Date.now()-queued.earnedAt>72*3600000;
    if(outsideWindow){
     // An interruption can leave the local queue entry behind after a successful
     // commit. Always reconcile an existing server receipt, even after expiry.
     // Never create an expired/future score or alter its original timestamp.
     const receipt=await F.getDocFromServer(er);
     const confirmed=receipt.exists()||await oldDailyEvent({get:ref=>F.getDocFromServer(ref)},e);
     if(user?.uid!==uid){stop=true;break;}
     if(!confirmed){syncIssue=queued.earnedAt>Date.now()+5*60000?CLOCK_MESSAGE:OLD_ANSWER_MESSAGE;continue;}
     outcome='duplicate';
    }else {
     if(accuracySupported===undefined){
       try{await F.getDocFromServer(F.doc(db,'syncChecks','arena-v4717'));accuracySupported=true;}
       catch(err){if(syncErrorType(err)!=='permission')throw err;accuracySupported=false;}
     }
     await prepareChampionships();
     outcome=await F.runTransaction(db,async tx=>{
     if(user?.uid!==uid)throw Error('ACCOUNT_CHANGED');
     const pr=F.doc(db,'publicRanks',uid),ad=F.doc(db,'admins',uid);
     const [event,u,liveRank,role]=await Promise.all([tx.get(er),tx.get(ur),tx.get(pr),tx.get(ad)]);
     if(event.exists())return 'duplicate';
     if(await oldDailyEvent(tx,e))return 'duplicate';
     if(user?.uid!==uid)throw Error('ACCOUNT_CHANGED');
     if(!u.exists())throw Error('ACCOUNT_CHANGED');
     const p=u.data();if(e.earnedAt<=(p.scoreResetAt?.toMillis?.()||0))return 'reset';
     let assignment={};
     e.outlet=p.outlet;
     if(p.outletSince&&e.earnedAt<p.outletSince.toMillis()){
       const period=Object.entries(p.outletHistory||{}).find(([,entry])=>entry.since.toMillis()<=e.earnedAt&&e.earnedAt<entry.until.toMillis());
       if(!period)throw Error('OUTLET_CHANGED');
       e.outlet=period[1].outlet;assignment={outletPeriod:period[0]};
     }else if(!p.outletSince&&queued.outlet!==p.outlet)throw Error('OUTLET_CHANGED');
     const outletCredit=e.earnedAt<(p.outletResetTimes?.[e.outlet]?.toMillis()||0)?0:e.points;
     if(outletCredit!==e.points)assignment.outletCredit=outletCredit;
     const publish=e.outlet!=='Other'&&!RESERVED.has(String(p.username||'').toLowerCase())&&!(role.exists()&&role.data().enabled===true);
     const archived=publish&&p.outlet==='Other';
     const rankRef=archived?F.doc(db,'outletRankArchives',uid):pr;
     const publicScore=archived?await tx.get(rankRef):liveRank;
     const change=(m,k,v)=>Object.assign({},m||{},{[k]:Number((m||{})[k]||0)+v}),wk=e.weekKey+'__'+e.outlet;
     const rapid=e.points>=68?Number(p.rapidCorrectStreak||0)+1:0;
     const review=Boolean(p.reviewSuggested)||rapid>=7;
     tx.set(er,{...assignment,uid:e.uid,paper:e.paper,index:e.index,selected:e.selected,remaining:e.remaining,points:e.points,attemptId:e.attemptId,dayKey:e.dayKey,weekKey:e.weekKey,monthKey:e.monthKey,outlet:e.outlet,outletWeekKey:wk,outletMonthKey:e.monthKey+'__'+e.outlet,activityDay:e.activityDay||day(new Date(e.earnedAt)),earnedAt:F.Timestamp.fromMillis(e.earnedAt)});
     tx.update(ur,{lastEventId:e.id,totalPoints:Number(p.totalPoints||0)+e.points,totalAnswers:Number(p.totalAnswers||0)+1,
      correctAnswers:Number(p.correctAnswers||0)+(e.points>0?1:0),dailyActivity:change(p.dailyActivity,e.activityDay||day(new Date(e.earnedAt)),1),
      rapidCorrectStreak:rapid,reviewSuggested:review,
      weeklyPoints:change(p.weeklyPoints,e.weekKey,e.points),monthlyPoints:change(p.monthlyPoints,e.monthKey,e.points),
      outletPoints:change(p.outletPoints,e.outlet,outletCredit),outletWeeklyPoints:change(p.outletWeeklyPoints,wk,outletCredit),
      outletMonthlyPoints:change(p.outletMonthlyPoints,e.monthKey+'__'+e.outlet,outletCredit),
      outletMonthlyAnswers:change(p.outletMonthlyAnswers,e.monthKey+'__'+e.outlet,1),
      outletAnswers:change(p.outletAnswers,e.outlet,1),outletWeeklyAnswers:change(p.outletWeeklyAnswers,wk,1),updatedAt:F.serverTimestamp()});
     if(publish){
       const b=publicScore.exists()?publicScore.data():{},mk=e.monthKey+'__'+e.outlet;
       const accuracyMap=(previous,key)=>{
         const base=previous?.[key]||{answered:0,correct:0};
         return {...previous,[key]:{answered:base.answered+1,correct:base.correct+(e.points>0?1:0)}};
       };
       const updated={...(accuracySupported?{...(p.scoreResetAt?{scoreResetAt:p.scoreResetAt}:{}),outletAccuracy:accuracyMap(b.outletAccuracy,e.outlet),weeklyAccuracy:accuracyMap(b.weeklyAccuracy,wk)}:{}),uid,name:p.username,outlet:p.outlet,avatar:p.avatar||'',lastEventId:e.id,totalPoints:Number(b.totalPoints||0)+e.points,
        correctAnswers:Number(b.correctAnswers||0)+(e.points>0?1:0),dailyActivity:change(b.dailyActivity,e.activityDay||day(new Date(e.earnedAt)),1),
        weeklyPoints:change(b.weeklyPoints,e.weekKey,e.points),monthlyPoints:change(b.monthlyPoints,e.monthKey,e.points),
        outletPoints:change(b.outletPoints,e.outlet,outletCredit),outletWeeklyPoints:change(b.outletWeeklyPoints,wk,outletCredit),
        outletMonthlyPoints:change(b.outletMonthlyPoints,mk,outletCredit),outletAnswers:change(b.outletAnswers,e.outlet,1),
        outletWeeklyAnswers:change(b.outletWeeklyAnswers,wk,1),outletMonthlyAnswers:change(b.outletMonthlyAnswers,mk,1),updatedAt:F.serverTimestamp()};
       tx.set(rankRef,updated);
       if(!archived)championshipEntry(tx,uid,liveRank.data(),updated);
     }
     return {ordinal:Number(p.totalAnswers||0)+1,reset:p.scoreResetAt?.toMillis?.()||0};
    });
    }
    if(outcome?.ordinal)window.BTRewards?.recordConfirmedAnswer(localStorage,uid,outcome.reset,outcome.ordinal,e);
    done.push(queued.id);removeEntry(queued.id);markQuestion(uid,e.activityDay,questionKey(e.paper,e.index));
    if(outcome==='duplicate'&&user?.uid===uid&&active?.id===e.attemptId)note('This question has already been answered today. No extra points were added.');
   }catch(err){
    if(user?.uid!==uid)break;
    const failure=await diagnoseSyncFailure(err,e);
    if(user?.uid!==uid)break;
    syncIssue=failure.message;
    console.warn('Sync retained an answer:',e.id,err?.code||'',syncErrorType(err));
    // Only the existing, authorized key administrator can repair a missing
    // key. Firebase enforces that permission; never grant access to players.
    const key=e.paper+'_'+e.index;
    if(failure.message===KEY_REQUIRED_MESSAGE&&!repaired.has(key)&&admins&&String(profile?.username||'').toLowerCase()==='udaya'&&user?.uid===uid){
     repaired.add(key);
     const answer=window.BT_EXAM_PAPERS?.[e.paper]?.qs?.[e.index]?.ans;
     if(Number.isInteger(answer)&&answer>=0&&answer<=5){
      try{
       await F.setDoc(F.doc(db,'answerKeys',key),{paper:e.paper,index:e.index,answer});
       if(user?.uid===uid){handled.delete(queued.id);syncIssue='';continue;}
      }catch(repairError){syncIssue=syncDetail(repairError);}
     }
    }
    if(failure.stop){stop=true;break;}
   }
  }
  if(done.length>refreshedCount&&user?.uid===uid){
    refreshedCount=done.length;recordLastSync();
    try{
      const refreshed=await F.getDoc(F.doc(db,'users',uid));
      if(user?.uid===uid&&refreshed.exists())profile={...refreshed.data(),uid};
    }catch(e){console.info('Updated player totals will appear after reconnecting.');}
  }
  // A new answer can arrive during the final profile read. Drain it before
  // resolving a manual Sync, but do not loop endlessly over rejected entries.
  }while(!stop&&user?.uid===uid&&readQueue().some(e=>e.uid===uid&&!handled.has(e.id)));
  if(user?.uid===uid&&!readQueue().some(e=>e.uid===uid))syncIssue='';
 }catch(err){
  if(user?.uid===uid)syncIssue=syncDetail(err);
  console.warn('Could not complete sync pass:',err?.code||syncErrorType(err));
 }
}
function ranked(period='weekly',outletView=false){
 let list=[];const w=week();
 if(!outletView)list=users.filter(rankEligible).map(u=>({name:u.name,outlet:u.outlet,avatar:u.avatar,uid:u.uid,rankEpoch:u.scoreResetAt?.toMillis?.()||0,correctAnswers:Number(u.correctAnswers||0),totalAnswers:publicAnswerCount(u),dailyActivity:u.dailyActivity||{},lifetimePoints:Number(u.totalPoints||0),score:period==='weekly'?Number(u.weeklyPoints?.[w]||0):Number(u.totalPoints||0)}));
 else list=OUTLETS.filter(name=>name!=='Other').map(name=>{
  let sum=0,people=0;for(const u of users.filter(rankEligible)){const key=period==='weekly'?w+'__'+name:name;const ans=period==='weekly'?Number(u.outletWeeklyAnswers?.[key]||0):Number(u.outletAnswers?.[key]||0);sum+=period==='weekly'?Number(u.outletWeeklyPoints?.[key]||0):Number(u.outletPoints?.[key]||0);if(ans>0)people++;}
  return{name,totalPoints:sum,score:people?Math.round(sum/people):0,people};
 });
 const tier=r=>outletView?Math.min(2,r.people):0;
 const points=r=>outletView&&r.people?r.totalPoints/r.people:r.score;
 list.sort((a,b)=>tier(b)-tier(a)||points(b)-points(a)||a.name.localeCompare(b.name));
 let position=0,last=-1;return list.map((entry,i)=>{const key=tier(entry)+'/'+points(entry);if(key!==last)position=i+1;last=key;return{...entry,rank:position}});
}
// Use the same numerator/denominator scope and rounding for every accuracy tile.
function publicAnswerCount(record){
 const counts=record?.outletAnswers;
 const source=counts&&Object.keys(counts).length?counts:(record?.dailyActivity||{});
 return Object.values(source).reduce((sum,n)=>sum+(Number.isFinite(Number(n))?Math.max(0,Number(n)):0),0);
}
function answerAccuracy(correct,answered){
 const c=Number(correct),a=Number(answered);
 if(!Number.isFinite(c)||!Number.isFinite(a)||a<=0||c<=0)return '0%';
 const pct=Math.round(Math.min(1,c/a)*1000)/10;
 return pct.toLocaleString('en-US',{maximumFractionDigits:1})+'%';
}
function playerAccuracy(r){
 if(user?.uid===r.uid&&profile){const t=statTotals();return answerAccuracy(t.correct,t.answered);}
 return answerAccuracy(r.correctAnswers,r.totalAnswers);
}
// Rank history is a client-observed personal record; never used to award points.
let cloudRank=new Map(),rankWrites=new Set(),rankReads=new Map(),rankCloudUnavailable=false,rankSnapshotReady=false;
function rankEpoch(uid){return (user?.uid===uid?profile?.scoreResetAt:users.find(p=>p.uid===uid)?.scoreResetAt)?.toMillis?.()||0;}
function readBest(uid){return [window.ArenaRankHistory?.get(uid,rankEpoch(uid)),cloudRank.get(uid+':'+rankEpoch(uid))].filter(n=>Number.isInteger(n)&&n>0).sort((a,b)=>a-b)[0]||null;}
async function loadBest(uid){
 if(!uid||!user||!navigator.onLine||rankCloudUnavailable)return;
 if(rankReads.has(uid))return rankReads.get(uid);
 const promise=F.getDoc(F.doc(db,'rankHistory',uid)).then(doc=>{
  if(doc.exists()){const n=doc.data().bestRank;if(Number.isInteger(n)&&n>0)cloudRank.set(uid+':'+rankEpoch(uid),n);}
 }).catch(e=>{if(e.code==='permission-denied')rankCloudUnavailable=true;}).finally(()=>rankReads.delete(uid));
 rankReads.set(uid,promise);return promise;
}
async function rememberOwnRank(){
 if(!user||!profile||!rankSnapshotReady||!navigator.onLine||rankCloudUnavailable||!rankEligible({...profile,isAdmin:admins}))return;
 const uid=user.uid,currentRank=ranked('alltime').find(r=>r.uid===uid)?.rank;if(!currentRank||rankWrites.has(uid))return;
 const observed=window.ArenaRankHistory?.get(uid,rankEpoch(uid));const rank=Number.isInteger(observed)&&observed>0?Math.min(currentRank,observed):currentRank;
 const old=cloudRank.get(uid+':'+rankEpoch(uid));if(old&&old<=rank)return;
 rankWrites.add(uid);let committed=false;
 try{
  const best=await F.runTransaction(db,async tx=>{
   const ref=F.doc(db,'rankHistory',uid),snap=await tx.get(ref);
   const before=snap.exists()?snap.data().bestRank:null;
   if(Number.isInteger(before)&&before<=rank)return before;
   tx.set(ref,{uid,bestRank:rank,updatedAt:F.serverTimestamp()});return rank;
  });
  if(user?.uid===uid){cloudRank.set(uid+':'+rankEpoch(uid),best);committed=true;}
 }catch(e){if(e.code==='permission-denied')rankCloudUnavailable=true;}
 finally{rankWrites.delete(uid);if(committed&&user?.uid===uid&&!rankCloudUnavailable&&navigator.onLine){const observed=window.ArenaRankHistory?.get(uid,rankEpoch(uid));if(observed&&cloudRank.has(uid+':'+rankEpoch(uid))&&observed<cloudRank.get(uid+':'+rankEpoch(uid)))rememberOwnRank();}}
}
function mascotToast(title,caption,file){
 const old=document.querySelector('.arena-event-toast');if(old)old.remove();
 const el=document.createElement('div');el.className='arena-event-toast';el.setAttribute('role','status');
 const img=document.createElement('img');img.src='./images/mascot/'+file;img.alt='';img.decoding='async';
 const copy=document.createElement('div'),h=document.createElement('strong'),p=document.createElement('span');h.textContent=title;p.textContent=caption;copy.append(h,p);el.append(img,copy);document.body.append(el);setTimeout(()=>el.remove(),4000);
}
function celebrateAchievements(p,crown=false){
 if(!user||!p||!window.BTRewards)return;
 // A new threshold set needs a fresh celebration record; all earned points remain untouched.
  const key='bt_achievement_seen_v2:'+user.uid+(p.scoreResetAt?'_'+p.scoreResetAt.toMillis():'');
 const entries=window.BTRewards.achievements(rewardProfile(p),day(),week(),crown).filter(a=>a.unlocked);
 try{
  const raw=localStorage.getItem(key);const seen=new Set(raw?JSON.parse(raw):[]);
  const newly=entries.filter(a=>!seen.has(a.id));
  entries.forEach(a=>seen.add(a.id));localStorage.setItem(key,JSON.stringify([...seen]));
  if(raw&&newly.length){
   for(const a of newly)inbox?.add(key+':'+a.id,'Achievement earned: '+a.label+'.','pizza-champ.png');
   paintInbox();mascotToast('ACHIEVEMENT UNLOCKED',newly.map(a=>a.label).join(' · '),'pizza-champ.png');
  }
 }catch(_){}
}

let period='weekly',outletView=false;
function addProfileContact(box){
 const photo='./images/udaya-saman.jpg';
 const trigger=document.createElement('button');
 trigger.type='button';trigger.className='arena-contact-trigger';trigger.hidden=true;
 trigger.setAttribute('aria-label','Contact Udaya Saman');trigger.setAttribute('aria-haspopup','dialog');
 const portrait=document.createElement('img');portrait.src=photo;portrait.alt='';portrait.draggable=false;
 trigger.append(portrait);box.append(trigger);
 const update=()=>{
  const atBottom=root.clientHeight>0&&root.scrollHeight-root.clientHeight-root.scrollTop<=1;
  trigger.hidden=!atBottom;
 };
 const observer=new ResizeObserver(update);observer.observe(root);observer.observe(box);
 root.addEventListener('scroll',update,{passive:true});
 stopContactWatch=()=>{observer.disconnect();root.removeEventListener('scroll',update);};
 update();
 trigger.onclick=()=>{
  const dialog=document.createElement('dialog');dialog.className='arena-contact-dialog';
  dialog.setAttribute('aria-labelledby','arena-contact-name');
  dialog.innerHTML=`<img class="arena-contact-photo" src="./images/udaya-saman.jpg" alt="Udaya Saman">
   <h2 id="arena-contact-name">Udaya Saman</h2>
   <p>BSc (Hons) in Information Technology and Management</p>
   <p>University of Moratuwa, Sri Lanka.</p>
   <div class="arena-contact-links">
    <a href="tel:+94778745098" aria-label="Call Udaya Saman on 077 8745098"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.24c1.1.36 2.3.54 3.6.54a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.24.18 2.45.54 3.57a1 1 0 0 1-.25 1.02z"/></svg>077 8745098</a>
    <a href="https://wa.me/94719698799" aria-label="WhatsApp Udaya Saman on 0719698799"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M21.5 11.7a9.5 9.5 0 0 1-14 8.4L2 21.5l1.5-5.2a9.5 9.5 0 1 1 18-4.6Z"/><path d="M8.4 6.6c-.7 0-1.6.9-1.6 2.2 0 2.9 4.5 7.6 7.9 7.6 1.2 0 2.2-.8 2.4-1.9l-2.7-1.4-.9 1c-1.3-.4-3-1.8-3.7-3.2l.8-1.1-1.2-3.1z"/></svg>0719698799</a>
   </div>`;
  const dismiss=btn('Close',()=>dialog.close(),true);dialog.append(dismiss);box.append(dialog);
  dialog.addEventListener('close',()=>{
   dialog.remove();
   if(trigger.isConnected){root.scrollTop=root.scrollHeight;update();trigger.focus({preventScroll:true});}
  },{once:true});
  dialog.showModal();
 };
}

function board(keepScroll=false,restore=null){
 if(restore){period=restore.period;outletView=restore.outletView;showAllPlayers=restore.showAllPlayers;}
 else if(!root.classList.contains('arena-leaderboard-layout')||root.hidden){period='weekly';outletView=false;showAllPlayers=false;}
 const previousLayout=keepScroll&&root.classList.contains('arena-leaderboard-layout');
 const previousScroll=restore?.scroll??(previousLayout?(root.querySelector('.pg-standings-scroll')?.scrollTop||0):0);
 const previousSearch=previousLayout?root.querySelector('.pg-board-search'):null;
 const searchValue=restore?.query??previousSearch?.value??'';
 const searchFocused=!!previousSearch&&document.activeElement===previousSearch;
 const selection=searchFocused?[previousSearch.selectionStart,previousSearch.selectionEnd]:null;
 boardOpen=true;
 if(!unsubscribe)listen();
 const state=restore||{period,outletView,showAllPlayers,query:searchValue,scroll:previousScroll};
 const returnToBoard=()=>board(false,root.classList.contains('arena-player-details-mode')?state:null);
 const box=open(outletView?'👑 OUTLET ARENA':'🏆 LEADERBOARD','',returnToBoard);boardOpen=true;root.classList.add('arena-board-mode','arena-leaderboard-layout');
 root.querySelector('.panel>p')?.remove();
 if(window.BTRewards){const season=window.BTRewards.season(day());if(season){const chip=document.createElement('div');chip.className='pg-season-chip';const crown=document.createElement('span');crown.className='pg-crown-icon';crown.textContent='👑';const label=document.createTextNode('');chip.append(crown,label);box.append(chip);
 const tick=()=>{if(!chip.isConnected)return;const current=window.BTRewards.season(day());if(current.start!==season.start){board(true);return;}
 const remaining=Date.parse(current.end+'T00:00:00+05:30')+86400000-Date.now();
 const minutes=Math.ceil(remaining/60000);
 const time=remaining<86400000?Math.floor(minutes/60)+'h '+minutes%60+'m':current.daysRemaining+' DAYS';
 label.textContent=' WEEKLY SEASON · '+time+' LEFT · Ends '+current.end;setTimeout(tick,Math.max(1,remaining%60000||60000));};tick();}}
 const buttons=document.createElement('div');buttons.className='pg-nav';
 buttons.append(btn('THIS WEEK',()=>{period='weekly';board()},period!=='weekly'),btn('ALL TIME',()=>{period='alltime';board()},period!=='alltime'),btn(outletView?'PLAYERS':'OUTLETS',()=>{outletView=!outletView;board()},true));box.append(buttons);
 
 const search=document.createElement('input');search.type='text';search.inputMode='search';search.className='pg-board-search';search.value=searchValue;
 search.placeholder=outletView?'Search outlet':'Search username or outlet';
 search.setAttribute('aria-label',search.placeholder);search.autocomplete='off';box.append(search);
 const records=ranked(period,outletView);const places=new Map(records.map((entry,index)=>[entry,index+1]));const winners=outletView?records.filter(v=>v.people>=2).slice(0,1):records.slice(0,3);
 let podium=null;
 if(outletView&&winners.length){
  const winner=winners[0];
  podium=document.createElement('div');podium.className='arena-outlet-winner';attachPlayerDetails(podium,winner);
  const tile=document.createElement('div');tile.className='arena-outlet-medal';tile.classList.add('arena-outlet-champion');
  const medal=document.createElement('span');medal.textContent='🥇';medal.setAttribute('aria-hidden','true');tile.append(medal);
  const copy=document.createElement('div');copy.className='arena-crown-copy';
  const label=document.createElement('strong');label.textContent='👑 Crown Leader';
  const who=document.createElement('span');who.textContent=winner.name;
  const points=document.createElement('small');points.textContent=winner.score+' PTS';
  copy.append(label,who,points);podium.append(tile,copy);box.append(podium);
 }else if(winners.length){const group=document.createElement('div');podium=group;group.className='pg-podium';for(const [i,r] of winners.entries()){
  const cell=document.createElement('div');cell.className='pg-podium-item arena-rank-'+(i+1)+' arena-player-podium';attachPlayerDetails(cell,r);
  cell.setAttribute('aria-label',(i+1)+'. View '+r.name+' player details');
  if(i===0){const shine=document.createElement('span');shine.className='arena-podium-shine';shine.setAttribute('aria-hidden','true');cell.append(shine);}
  const medal=document.createElement('span');medal.className='arena-podium-medal';medal.setAttribute('aria-hidden','true');medal.textContent=String(i+1);cell.append(medal);
  {const picture=document.createElement('img');picture.src=(typeof r.avatar==='string'&&r.avatar.startsWith('data:image/png')?r.avatar:'./images/default-avatar.png');picture.alt='';picture.onerror=()=>picture.src='./images/default-avatar.png';cell.append(picture);}
  const who=document.createElement('strong');who.textContent=r.name;const points=document.createElement('small');points.textContent=r.score+' PTS';cell.append(who,points);group.append(cell);
 }box.append(group);}
 const section=document.createElement('div');section.className='pg-section';section.textContent=outletView?'OUTLET LEAGUE':'PLAYER STANDINGS';box.append(section);

 const standings=document.createElement('div');standings.className='pg-standings-scroll';
 standings.setAttribute('role','region');standings.setAttribute('aria-label',outletView?'Outlet standings':'Player standings, fourth place onwards');box.append(standings);
 const renderStandings=()=>{
 const query=norm(search.value);
 standings.replaceChildren();
 if(podium)podium.hidden=!!query;
 standings.setAttribute('aria-label',outletView?'Outlet standings':query?'Matching player standings':'Player standings, fourth place onwards');
 if(!records.length){const empty=document.createElement('div');empty.className='pg-empty';empty.textContent='🍕 The first ranked scores will appear here.';standings.append(empty);}
 const remaining=outletView?records:records.filter(r=>!winners.includes(r));
 const shown=query?records.filter(r=>norm(r.name).includes(query)||norm(r.outlet).includes(query)):(outletView||showAllPlayers)?remaining:remaining.slice(0,Math.max(0,20-winners.length));
 const own=records.find(r=>r.uid===user?.uid);
 if(!query&&!outletView&&!showAllPlayers&&own&&!winners.includes(own)&&!shown.some(r=>r.uid===own.uid))shown.push(own);
 for(const r of shown){
  const card=document.createElement('div');card.className='pg-leader-card '+(outletView?'arena-rank-'+r.rank:'arena-player-standing');attachPlayerDetails(card,r);if(outletView&&r===winners[0])card.classList.add('arena-outlet-champion');if(!outletView&&r.rank>3&&r.uid===user?.uid)card.classList.add('pg-you');
  const place=document.createElement('span');place.className='pg-place';place.textContent=String(outletView?r.rank:places.get(r));card.append(place);
  if(!outletView){const pic=document.createElement('img');pic.className='pg-avatar';pic.src=(typeof r.avatar==='string'&&r.avatar.startsWith('data:image/png')?r.avatar:'./images/default-avatar.png');pic.alt='';pic.onerror=()=>pic.src='./images/default-avatar.png';card.append(pic);}
  const who=document.createElement('div');who.className='pg-person';const title=document.createElement('strong');title.textContent=r.name+(!outletView&&r.rank>3&&r.uid===user?.uid?' · YOU':'');const caption=document.createElement('small');caption.textContent=outletView?r.people+' active players':r.outlet;who.append(title,caption);card.append(who);
  if(!outletView&&window.BTRewards){
   const badges=window.BTRewards.achievements({totalPoints:r.lifetimePoints,correctAnswers:r.correctAnswers,dailyActivity:r.dailyActivity},day(),week());
   const priority=['centurion','streak-14','legend','streak-7','super-student','rising-star','sharp-mind'];
   const earned=priority.map(id=>badges.find(b=>b.id===id&&b.unlocked)).find(Boolean);
   if(earned){const tiny=document.createElement('small');tiny.className='pg-mini-badge';tiny.textContent=earned.icon+' '+earned.label;who.append(tiny);}
  }
  const score=document.createElement('span');score.className='pg-score';score.textContent=r.score+' PTS';card.append(score);standings.append(card);
 }
 if(!query&&!outletView&&records.length>20){standings.append(btn(showAllPlayers?'SHOW TOP 20':'VIEW ALL '+records.length+' PLAYERS',()=>{showAllPlayers=!showAllPlayers;board(true);},true));}
 if(query&&records.length&&!shown.length){const empty=document.createElement('div');empty.className='pg-empty';empty.textContent='No matching '+(outletView?'outlets':'players')+'.';standings.append(empty);}
 else if(!query&&records.length>0&&!remaining.length){const empty=document.createElement('div');empty.className='pg-empty';empty.textContent='More players will appear here as they earn points.';standings.append(empty);}
 };
 search.addEventListener('input',()=>{state.query=search.value;state.scroll=0;renderStandings();standings.scrollTop=0;});
 standings.addEventListener('scroll',()=>{state.scroll=standings.scrollTop;},{passive:true});
 renderStandings();
 const footer=document.createElement('div');footer.className='pg-board-footer';
 const profileButton=btn('MY PROFILE',()=>show('profile'),true);profileButton.classList.add('arena-profile-link');footer.append(profileButton,btn('CLOSE',close,true));box.append(footer);
 if(keepScroll||restore)standings.scrollTop=previousScroll;
 if(searchFocused){search.focus({preventScroll:true});if(selection?.every(Number.isInteger))search.setSelectionRange(...selection);}
}
function attachPlayerDetails(node,r){
 node.setAttribute('role','button');node.tabIndex=0;
 node.setAttribute('aria-label','View '+r.name+(r.uid?' player details':' outlet details'));
 node.onclick=r.uid?()=>playerDetails(r.uid):()=>outletDetails(r.name);
 node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();node.click();}};
}
function playerDetails(uid){
 const r=ranked('alltime').find(x=>x.uid===uid);if(!r)return;
 const selected=ranked(period).find(x=>x.uid===uid);boardOpen=false;
 const box=open('PLAYER DETAILS','',()=>playerDetails(uid));root.classList.add('arena-board-mode','arena-player-details-mode');root.querySelector('.panel>p')?.remove();
 const panel=document.createElement('div');panel.className='arena-player-detail';const ribbon=document.createElement('div');ribbon.className='arena-detail-ribbon';const weeklyWinner=ranked('weekly').some(p=>p.uid===uid&&p.rank===1&&p.score>0);
 const lifetimeWinner=r.rank===1&&r.score>0;
 const championPeriod=weeklyWinner&&lifetimeWinner?period:weeklyWinner?'weekly':lifetimeWinner?'alltime':null;
 ribbon.textContent=championPeriod?(championPeriod==='weekly'?'This week':'All time')+' PIZZA ARENA CHAMPION':'✦ PIZZA ARENA PLAYER';
 const avatar=document.createElement('img');avatar.src=r.avatar?.startsWith('data:image/png')?r.avatar:'./images/default-avatar.png';avatar.alt='';const accuracyOf=p=>p.totalAnswers?p.correctAnswers/p.totalAnswers:-1;
 const bestAccuracy=ranked('alltime').reduce((best,p)=>Math.max(best,accuracyOf(p)),-1);
 if(r.totalAnswers&&accuracyOf(r)===bestAccuracy)avatar.classList.add('arena-accuracy-frame');
 if(championPeriod)avatar.classList.add('arena-weekly-champion');avatar.onerror=()=>{avatar.onerror=null;avatar.src='./images/default-avatar.png';};
 const name=document.createElement('h3');name.textContent=r.name;
 const outlet=document.createElement('p');outlet.textContent=r.outlet;
 const stats=document.createElement('div');stats.className='arena-detail-stats';
 const best=readBest(uid);
 for(const [label,value] of [['Level',window.BTRewards?.level(r.lifetimePoints)?.number||1],['Points',r.lifetimePoints.toLocaleString()],['Accuracy',playerAccuracy(r)],[period==='weekly'?'Current weekly rank':'Current all-time rank',selected?String(selected.rank):'Not available'],['Best all-time rank observed',best?String(best):'Not recorded']]){
 const tile=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');if(label==='Accuracy'){tile.className='arena-detail-accuracy';tile.title=user?.uid===r.uid?'Correct answers out of all recorded answers':'Correct answers out of published ranked answers';}strong.textContent=value;small.textContent=label;tile.append(strong,small);stats.append(tile);}
 panel.append(ribbon,avatar,name,outlet,stats);const actions=document.createElement('div');actions.className='arena-detail-actions';const back=btn('Back to leaderboard',()=>window.ArenaNav?.back(),true);back.classList.add('arena-detail-back');actions.append(back);box.append(panel,actions);
 loadBest(uid).then(()=>{if(panel.isConnected){const n=readBest(uid);stats.lastElementChild.firstElementChild.textContent=n?String(n):'Not recorded';}});
}
function outletDetails(name){
 const records=ranked(period,true);
 const entry=records.find(r=>r.name===name);if(!entry)return;
 const box=open('OUTLET DETAILS','',()=>outletDetails(name));root.classList.add('arena-board-mode','arena-player-details-mode');root.querySelector('.panel>p')?.remove();
 const panel=document.createElement('div');panel.className='arena-player-detail';
 const ribbon=document.createElement('div');ribbon.className='arena-detail-ribbon';ribbon.textContent=period==='weekly'?'THIS WEEK':'ALL TIME';
 const title=document.createElement('h3');title.textContent=name;
 if(entry===records[0]&&entry.people>=2){
  panel.classList.add('arena-outlet-champion');
  const trophy=document.createElement('img');trophy.className='arena-outlet-trophy arena-weekly-champion';
  trophy.src='./images/arena/leaderboard-trophy.png';trophy.alt='First-place outlet';title.prepend(trophy);
 }
 const stats=document.createElement('div');stats.className='arena-detail-stats';
 const weekly=period==='weekly',key=weekly?week()+'__'+name:name;
 const rates=[],heroes=[];let heroPoints=0;
 for(const u of users.filter(rankEligible)){
   const n=(weekly?u.outletWeeklyAnswers:u.outletAnswers)?.[key]||0;if(!n)continue;
   const points=Number((weekly?u.outletWeeklyPoints:u.outletPoints)?.[key]||0);
   if(points>heroPoints){heroPoints=points;heroes.length=0;}
   if(points>0&&points===heroPoints)heroes.push(u.name);
   const counts=(weekly?u.weeklyAccuracy:u.outletAccuracy)?.[key];
   if(counts?.answered===n)rates.push(counts.correct/n);
   else if(n===publicAnswerCount(u))rates.push((u.correctAnswers||0)/n);
 }
 const accuracy=!entry.people?'—':rates.length===entry.people?answerAccuracy(rates.reduce((sum,n)=>sum+n,0),rates.length):'History incomplete';
 for(const [label,value] of [['Rank',entry.rank],['Average accuracy',accuracy],['Total points',entry.totalPoints],['Average points',entry.score],['Active players',entry.people],['Outlet Hero',heroes.sort((a,b)=>a.localeCompare(b)).join(', ')||'—']]){
   const tile=document.createElement('div'),num=document.createElement('strong'),caption=document.createElement('small');num.textContent=value;caption.textContent=label;tile.append(num,caption);stats.append(tile);
 }
 const actions=document.createElement('div');actions.className='arena-detail-actions';const back=btn('Back to leaderboard',()=>window.ArenaNav?.back(),true);back.classList.add('arena-detail-back');actions.append(back);panel.append(ribbon,title,stats);box.append(panel,actions);
}
// Launch of the three streak medals in 4.7.28, in the game's Colombo time zone.
const STREAK_LAUNCH=window.BTRewards.streakLaunch;
let streakEvents=[],streakFromCache=true,confirmedRun=null,refreshCachedRun=null,refreshRewards=null;
// Public score history contains standings only. An entry shares the transaction
// that changes a rank, including eligibility changes, resets and deletions.
let championshipStart=0, championshipClockOffset=0, championshipSetup=null, championshipRetryAt=0;
async function prepareChampionships(){
 if(championshipStart)return true;
 if(Date.now()<championshipRetryAt)return false;
 if(championshipSetup)return championshipSetup;
 championshipSetup=(async()=>{
  const ref=F.doc(db,'championship','seasonHistory');
  try{
   await F.runTransaction(db,async tx=>{
    if(!(await tx.get(ref)).exists())tx.set(ref,{at:F.serverTimestamp()});
   });
   championshipStart=(await F.getDocFromServer(ref)).data().at.toMillis();
   return true;
  }catch(err){
   if(err.code==='permission-denied'){championshipRetryAt=Date.now()+30000;return false;} // Previous rules.
   throw err;
  }finally{championshipSetup=null;}
 })();
 return championshipSetup;
}
async function hideAdminRank(uid){
 await prepareChampionships();
 await F.runTransaction(db,async tx=>{
  const ref=F.doc(db,'publicRanks',uid),rank=await tx.get(ref);
  if(rank.exists()){championshipEntry(tx,uid,rank.data(),null);tx.delete(ref);}
 });
}
function championshipEntry(tx,uid,before,after){
 if(!championshipStart)return;
 const clock=new Date(Date.now()+championshipClockOffset);
 const opening=week(new Date(championshipStart)),current=week(clock);
 const projection=p=>p?{total:Number(p.totalPoints||0),opening:Number(p.weeklyPoints?.[opening]||0),weekly:Number(p.weeklyPoints?.[current]||0)}:null;
 const previous=projection(before),next=projection(after);
 if(JSON.stringify(previous)===JSON.stringify(next))return;
 const id=rand(),at=F.serverTimestamp();
 tx.set(F.doc(db,'championDays',uid+'_'+day(clock)),{uid,at,last:id,events:{[id]:{at,previous,next}}},{merge:true});
}
function historyValue(value){
 if('mapValue' in value)return Object.fromEntries(Object.entries(value.mapValue.fields||{}).map(([k,v])=>[k,historyValue(v)]));
 if('integerValue' in value)return Number(value.integerValue);
 if('timestampValue' in value){
  const iso=value.timestampValue,frac=(iso.split('.')[1]||'').replace(/Z$/,'');
  return Date.parse(iso)+Number('0.'+(frac.slice(3)||'0'));
 }
 if('nullValue' in value)return null;
 return value.stringValue;
}
// Read both collections at the same server timestamp. After the first read only
// day documents changed since the previous checkpoint need to be downloaded.
function startChampionshipFeed(uid,onChange){
 let stopped=false,busy=false,pending=false,timer=null,lastRead=null,baseline=null,delay=60000;
 const days=new Map();
 const root='projects/'+config.projectId+'/databases/(default)/documents';
 async function refresh(){
  if(stopped||!navigator.onLine)return;
  if(busy){pending=true;return;}
  busy=true;
  try{
   if(!await prepareChampionships())return;
   const token=await user.getIdToken();
   async function post(method,body){
    const response=await fetch('https://firestore.googleapis.com/v1/'+root+':'+method,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!response.ok)throw Error('Championship standings HTTP '+response.status);
    return response.json();
   }
   const [clock]=await post('batchGet',{documents:[root+'/championship/seasonHistory']});
   const readTime=clock.readTime,now=Date.parse(readTime);
   async function rows(collection,where,fields){
    const structuredQuery={from:[{collectionId:collection}]};
    if(where)structuredQuery.where=where;
    if(fields)structuredQuery.select={fields:fields.map(fieldPath=>({fieldPath}))};
    return (await post('runQuery',{structuredQuery,readTime})).filter(r=>r.document).map(r=>historyValue({mapValue:r.document}));
   }
   const changed=lastRead?{fieldFilter:{field:{fieldPath:'at'},op:'GREATER_THAN',value:{timestampValue:lastRead}}}:null;
   const [updates,ranks]=await Promise.all([rows('championDays',changed),baseline?null:rows('publicRanks',null,['uid','name','outlet','totalPoints','weeklyPoints'])]);
   if(stopped||user?.uid!==uid)return;
   championshipClockOffset=now-Date.now();
   if(!baseline)baseline=new Map(ranks.filter(rankEligible).map(p=>[p.uid,p]));
   for(const row of updates)days.set(row.uid+'_'+day(new Date(row.at)),row);
   const events=[];
   for(const row of days.values())for(const e of Object.values(row.events))events.push({...e,uid:row.uid});
   events.sort((a,b)=>a.at-b.at);
   const seed=new Map(baseline),seen=new Set(),opening=week(new Date(championshipStart));
   for(const e of events){
    if(!seen.has(e.uid)){
     if(e.previous)seed.set(e.uid,{totalPoints:e.previous.total,weeklyPoints:{[opening]:e.previous.opening}});
     else seed.delete(e.uid);
     seen.add(e.uid);
    }
    if(e.next)e.next={totalPoints:e.next.total,weeklyPoints:{[week(new Date(e.at))]:e.next.weekly}};
   }
   championshipProof={uid,reset:profile?.scoreResetAt?.toMillis?.()||0,...window.BTRewards.championshipRecord(uid,seed,events,championshipStart,now,profile?.scoreResetAt?.toMillis?.()||0)};
   lastRead=readTime;
   delay=Math.max(1000,Math.min(7*86400000,championshipProof.nextCheck-now+1000));
   onChange();
  }catch(err){if(!stopped)console.info('Championship history unavailable:',err.code||err.message);}
  finally{
   busy=false;
   if(!stopped){
    clearTimeout(timer);
    timer=setTimeout(refresh,pending?500:delay);
    pending=false;
   }
  }
 }
 function wake(){if(!document.hidden)refresh();}
 wakeChampionshipFeed=()=>{clearTimeout(timer);timer=setTimeout(wake,1500);};
 document.addEventListener('visibilitychange',wake);window.addEventListener('online',refresh);
 refresh();
 return ()=>{stopped=true;wakeChampionshipFeed=null;clearTimeout(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',refresh);};
}
let championshipProof=null,wakeChampionshipFeed=null;

function rewardProfile(p){
 const reset=p.scoreResetAt?.toMillis?.()||0;
 const observed=confirmedRun?.uid===p.uid&&confirmedRun.reset===reset?confirmedRun.best:0;
 const local=streakFromCache?window.BTRewards.deviceRun(localStorage,p.uid,reset).best||0:0;
 return {...p,...(championshipProof?.uid===p.uid && championshipProof.reset===reset?championshipProof:{}),bestCorrectRun:Math.max(local,observed)};
}
function updateCorrectRun(){
 if(!profile||!window.BTRewards)return;
 const reset=profile.scoreResetAt?.toMillis?.()||0;
 const start=Math.max(STREAK_LAUNCH,reset+1);
 const best=window.BTRewards.scopedCorrectRun(streakEvents,profile.dailyActivity||{},start,day(new Date(start)),reset,streakFromCache);
 confirmedRun={uid:profile.uid,reset,best};
 celebrateAchievements(profile);refreshRewards?.();
}
let inbox=null,rankGap=true,feedStops=[],feedNode=null,rankMoment=0;
function stopInbox(){
 for(const stop of feedStops)stop();
 streakEvents=[];confirmedRun=null;streakFromCache=true;refreshCachedRun=null;refreshRewards=null;feedStops=[];feedNode=null;inbox=null;rankGap=true;rankMoment++;paintInbox();
 document.querySelector('.arena-rank-moment')?.remove();
}
function startInbox(uid){
 if(inbox?.uid===uid)return;
 stopInbox();inbox=window.ArenaInbox.open(uid,localStorage);
 inbox.version(APP_VERSION,latestUpdate);paintInbox();
 const owner=inbox;
 feedStops.push(startChampionshipFeed(uid,()=>{if(owner===inbox){celebrateAchievements(profile);refreshRewards?.();}}));
 function subscribe(query,read){
  feedStops.push(F.onSnapshot(query,snapshot=>{
   if(owner!==inbox||snapshot.metadata?.hasPendingWrites)return;
   for(const doc of snapshot.docs)read(doc.id,doc.data());
   paintInbox();
  },error=>console.info('Notification feed unavailable:',error.code)));
 }
 const firstDay=day(new Date(Math.max(STREAK_LAUNCH,profile.scoreResetAt?.toMillis?.()||0)));
 const receipts=F.query(F.collection(db,'scoreEvents'),F.where('uid','==',uid),F.where(F.documentId(),'>=',uid+'_q_'+firstDay+'_'));
 function readReceipts(snapshot){
  if(owner!==inbox||snapshot.metadata?.hasPendingWrites)return;
  streakFromCache=!!snapshot.metadata?.fromCache;
  streakEvents=snapshot.docs.map(doc=>{
   const data=doc.data();return {id:doc.id,at:data.earnedAt?.toMillis?.()||0,day:data.activityDay||data.dayKey,points:data.points};
  });
  updateCorrectRun();
 }
 feedStops.push(F.onSnapshot(receipts,readReceipts,error=>{
  if(owner!==inbox)return;
  console.info('Using cached streak progress:',error.code);
  refreshCachedRun=()=>F.getDocsFromCache(receipts).then(readReceipts).catch(()=>{});
  refreshCachedRun();
 }));
 const joined=profile.createdAt;
 const feed=F.collection(db,'membershipEvents');
 subscribe(joined?F.query(feed,F.where('at','>=',joined),F.orderBy('at','desc'),F.limit(50)):F.query(feed,F.orderBy('at','desc'),F.limit(50)),(id,item)=>{
  owner.add('member:'+id,item.name+(item.kind==='joined'?' joined Pizza Arena.':' was removed from Pizza Arena.'),item.kind==='joined'?'pizza-welcome.png':'pizza-private.png',item.at.toMillis());
 });
 subscribe(F.query(F.collection(db,'outletRequests'),F.where('uid','==',uid)),(id,item)=>{
  if(item.status==='approved'||item.status==='rejected')owner.add('decision:'+id,'Your outlet-change request from '+item.from+' to '+item.to+' was '+(item.status==='approved'?'approved.':'declined.'),item.status==='approved'?'pizza-correct.png':'pizza-private.png',item.reviewedAt?.toMillis?.()||item.createdAt.toMillis());
 });
}
function paintInbox(){
 if(feedNode?.isConnected&&!document.hidden)inbox?.markRead?.();
 const unread=!!inbox?.items().some(item=>item.unread);
 const bell=document.getElementById('arena-inbox-bell');
 if(bell){bell.classList.toggle('has-unread',unread);bell.setAttribute('aria-label',unread?'Notifications, unread updates':'Notifications');}
 if(!feedNode?.isConnected||!inbox)return;
 feedNode.replaceChildren();
 for(const item of inbox.items()){
  const row=document.createElement('li'),image=document.createElement('img'),copy=document.createElement('div'),message=document.createElement('strong'),time=document.createElement('time');
  image.src='./images/mascot/'+item.mascot;image.alt='';image.width=42;image.height=42;
  message.textContent=item.text;time.dateTime=new Date(item.at).toISOString();time.textContent=new Date(item.at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  copy.append(message,time);row.append(image,copy);feedNode.append(row);
 }
 if(!feedNode.children.length){const empty=document.createElement('li');empty.textContent='No new notifications.';feedNode.append(empty);}
}
function observeStandings(){
 if(!inbox||inbox.uid!==user?.uid)return;
 const leaders={},ranks={};
 for(const boardPeriod of ['weekly','alltime']){
  const label=boardPeriod==='weekly'?'Weekly':'All-time';
  const players=ranked(boardPeriod),outlets=ranked(boardPeriod,true);
  leaders[label+' player leaderboard']=players.filter(p=>p.rank===1&&p.score>0).map(p=>({id:p.uid,name:p.name}));
  const champion=outlets.find(o=>o.people>=2);
  leaders[label+' outlet leaderboard']=(champion?[champion]:[]).map(o=>({id:o.name,name:o.name}));
  ranks[boardPeriod]=players.find(p=>p.uid===user.uid&&p.score>0)?.rank||null;
 }
 const event=inbox.observe({week:week(),epoch:rankEpoch(user.uid),ranks,leaders},rankGap||!navigator.onLine,window.ArenaRankHistory.change);
 rankGap=false;
 if(event&&!document.hidden)showRankMascot(event);
 paintInbox();
}
async function showRankMascot(event){
 const sequence=++rankMoment;
 document.querySelector('.arena-rank-moment')?.remove();
 const overlay=document.createElement('div');overlay.className='arena-rank-moment';overlay.setAttribute('role','status');
 const image=document.createElement('img');image.src='./images/mascot/'+event.mascot;image.alt=event.title+' '+event.text;
 if(event.kind==='champion')overlay.classList.add('arena-champion-pop');
 overlay.append(image);
 if(event.kind==='up'||event.kind==='down'){
  const caption=document.createElement('span');caption.className='arena-rank-caption';
  caption.textContent=(event.period==='alltime'?'All time':'This week')+' · '+event.text;overlay.append(caption);
 }
 try{await image.decode();}
 catch(_){image.remove();if(!overlay.textContent)overlay.append(document.createTextNode(event.title));}
 if(sequence!==rankMoment||document.hidden)return;
 document.body.append(overlay);
 if(event.kind==='champion')window.playArenaWin?.();
 setTimeout(()=>overlay.remove(),5000);
}

function monthly(){
 const d=Number(day().slice(8)),p=day().slice(0,7),previous=new Date(Date.UTC(Number(p.slice(0,4)),Number(p.slice(5,7))-2,1)).toISOString().slice(0,7);
 if(d<4||!user||!users.length)return;
 const key='bt_spark_champion_'+user.uid+'_'+previous;if(localStorage.getItem(key))return;
 const top=users.filter(rankEligible).map(u=>{const outlets=Object.entries(u.outletMonthlyPoints||{}).filter(([k])=>k.startsWith(previous+'__')).sort((a,b)=>b[1]-a[1]);return{name:u.name,outlet:outlets[0]?.[0].slice(previous.length+2)||u.outlet,score:Number(u.monthlyPoints?.[previous]||0)};}).sort((a,b)=>b.score-a.score);
 if(top[0]?.score>0){localStorage.setItem(key,'1');const champions=top.filter(p=>p.score===top[0].score);const box=open(champions.length>1?'🏆 Joint monthly champions':'🏆 Monthly champion','Congratulations to '+champions.map(p=>p.name+' of '+p.outlet).join(' & ')+' · '+top[0].score+' points');const image=document.createElement('img');image.src='./images/mascot/pizza-monthly.png';image.alt='Pizza mascot celebrating';image.className='pg-celebration';box.prepend(image);box.append(btn('Continue',close));}
}
function listen(){
 if(unsubscribe)return;
 const uid=user?.uid;
 unsubscribe=F.onSnapshot(F.collection(db,'publicRanks'),{includeMetadataChanges:true},snap=>{
  if(user?.uid!==uid)return;
  users=snap.docs.map(d=>d.data()).filter(rankEligible);
  if(!snap.metadata?.fromCache&&!snap.metadata?.hasPendingWrites){rankSnapshotReady=true;wakeChampionshipFeed?.();window.ArenaRankHistory?.observe(ranked('alltime'));rememberOwnRank();const leader=ranked('weekly',true).find(x=>x.people>=2);celebrateAchievements(profile,!!(rankEligible({...profile,isAdmin:admins})&&leader?.name===profile?.outlet));observeStandings();}
  else if(snap.metadata?.fromCache&&!snap.metadata.hasPendingWrites)rankGap=true;
  if(boardOpen&&!root.hidden)board(true);
  if(root.hidden&&!$('#quiz')?.classList.contains('active')&&!$('#assessment-practice')?.classList.contains('active'))monthly();
 },err=>console.warn('Leaderboard listener',err));
}
async function profilePanel(){
 if(!user||!profile){gate();return;}
 boardOpen=false;
 const box=open('MY PLAYER CARD','',profilePanel);
 root.classList.add('arena-profile-mode');
 const totals=statTotals(),pending=totals.syncCount;
 const status=document.createElement('div');status.className='arena-status-card';status.setAttribute('role','status');
 const symbol=document.createElement('span');symbol.className='arena-status-icon';
 const statusCopy=document.createElement('div');statusCopy.className='arena-status-copy';
 const state=playerSyncStatus(pending,totals.answered,!!syncTask&&syncTaskUid===user.uid,navigator.onLine,syncIssue);
 symbol.textContent=state.icon;
 const heading=document.createElement('strong');heading.textContent=state.title;
 const explanation=document.createElement('small');
 explanation.textContent=state.detail;
 status.classList.add(pending?'has-pending':'is-synced');
 statusCopy.append(heading,explanation);
 const statusMascot=document.createElement('img');statusMascot.src='./images/mascot/'+state.art;statusMascot.decoding='async';statusMascot.alt='';
 status.append(symbol,statusCopy,statusMascot);
 const card=document.createElement('section');card.className='arena-card';
 const cardHeader=document.createElement('div');cardHeader.className='arena-card-heading';cardHeader.textContent='MY PLAYER CARD';card.append(cardHeader);
 const body=document.createElement('div');body.className='arena-card-body';
 const profileRow=document.createElement('div');profileRow.className='arena-profile-top';
 const avatar=document.createElement('img');avatar.className='arena-avatar';
 avatar.src=(typeof profile.avatar==='string'&&profile.avatar.startsWith('data:image/png'))?profile.avatar:'./images/arena/mascot-avatar.png';
 avatar.alt='Player picture';avatar.onerror=()=>{avatar.onerror=null;avatar.src='./images/arena/mascot-avatar.png';};
 const person=document.createElement('div');person.className='arena-person-info';
 const personName=document.createElement('h3');personName.textContent=profile.username;
 const outletLabel=document.createElement('span');outletLabel.className='arena-outlet-pill';outletLabel.textContent=profile.outlet==='Other'?'No outlet selected':profile.outlet;
 person.append(personName,outletLabel);
 const levels=document.createElement('div');levels.className='arena-level-wrap';
 const lvl=window.BTRewards?.level(Number(totals.points||0))||{number:1,percent:0,next:500,points:0,current:0,required:500,remaining:500};
 const levelBadge=document.createElement('span');levelBadge.className='arena-level-badge';levelBadge.textContent='Lv. '+lvl.number;
 const progress=document.createElement('div');progress.className='arena-level-track';
 progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Progress to level '+(lvl.number+1));
 progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax',String(lvl.required));progress.setAttribute('aria-valuenow',String(lvl.current));
 const progressFill=document.createElement('span');progressFill.className='arena-level-fill';progressFill.style.width=lvl.percent+'%';progress.append(progressFill);
 const nextGoal=document.createElement('small');nextGoal.textContent=lvl.current.toLocaleString()+' / '+lvl.required.toLocaleString()+' pts';
 nextGoal.title=lvl.remaining.toLocaleString()+' points remaining to level '+(lvl.number+1);
 levels.append(levelBadge,progress,nextGoal);profileRow.append(avatar,person,levels);body.append(profileRow);
 const stats=document.createElement('div');stats.className='arena-stats-grid';
 for(const [count,word,asset] of [[totals.points,'Points','points'],[totals.correct,'Correct','correct'],[answerAccuracy(totals.correct,totals.answered),'Accuracy','answered']]){
   const item=document.createElement('div');item.className='arena-stat';item.dataset.playerStat=word;if(word==='Correct')item.classList.add('arena-stat-correct');if(word==='Accuracy'){item.classList.add('arena-stat-accuracy');item.title=totals.correct+' correct out of '+totals.answered+' recorded answers';}
   const icon=document.createElement('img');icon.className='arena-stat-art';icon.src='./images/arena/stat-'+asset+'.png?v=4.7.35';icon.alt='';icon.decoding='async';
   const detail=document.createElement('div');const number=document.createElement('strong');number.textContent=typeof count==='string'?count:Number(count).toLocaleString();
   const label=document.createElement('span');label.textContent=word;detail.append(number,label);item.append(icon,detail);stats.append(item);
 }body.append(stats);
 const actions=document.createElement('div');actions.className='arena-actions';
 const boardButton=btn('Leaderboard',board);const trophy=document.createElement('img');trophy.className='arena-board-trophy';trophy.src='./images/arena/leaderboard-trophy.png';trophy.alt='';boardButton.prepend(trophy);boardButton.classList.add('pg-btn-green','arena-gold-board');
 const signoutButton=btn('Sign Out',async()=>{await A.signOut(auth);});signoutButton.classList.remove('pg-btn-red');signoutButton.classList.add('arena-signout-action');
 const closeAction=btn('Close',close);closeAction.classList.add('pg-btn-red');
 actions.append(boardButton,signoutButton,closeAction);
 card.append(body);box.append(card,actions);actions.classList.add('arena-player-controls');
 const syncStatus=document.createElement('div');syncStatus.className='arena-sync-area';
 const syncButton=btn('⟳ Sync',async()=>{syncButton.disabled=true;try{await requestSync();}finally{refreshVisiblePlayerCard();}});syncButton.classList.add('pg-btn-green','arena-sync-action');
 syncStatus.append(status,syncButton);
 // Load a ranking snapshot when the card opens before the leaderboard has been visited.
 // Use the existing shared listener whenever it is available.
 if(!rankSnapshotReady&&!unsubscribe&&navigator.onLine){
   try{
     const snapshot=await F.getDocs(F.collection(db,'publicRanks'));
     users=snapshot.docs.map(doc=>doc.data()).filter(rankEligible);if(!snapshot.metadata?.fromCache&&!snapshot.metadata?.hasPendingWrites){rankSnapshotReady=true;window.ArenaRankHistory?.observe(ranked('alltime'));rememberOwnRank();}
   }catch(e){console.info('Outlet crown information will refresh when the leaderboard opens.');}
 }
 if(!box.isConnected||!user||!profile)return;
 const rankRow=document.createElement('div');rankRow.className='arena-personal-ranks';
 const currentRank=rankEligible({...profile,isAdmin:admins})?ranked('alltime').find(r=>r.uid===user.uid)?.rank:null;
 const bestRank=currentRank?readBest(user.uid):null;
 for(const [label,value] of [['Current all-time rank',currentRank?String(currentRank):rankSnapshotReady?'Unranked':'Not available'],['Best observed rank',bestRank?String(bestRank):'Not recorded']]){const tile=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');strong.textContent=value;small.textContent=label;tile.append(strong,small);rankRow.append(tile);}body.append(rankRow);if(currentRank){const uid=user.uid;loadBest(uid).then(()=>{if(rankRow.isConnected){const n=readBest(uid);rankRow.lastElementChild.firstElementChild.textContent=n?String(n):'Not recorded';}});}
 const rewards=window.BTRewards;
 if(rewards){
   const eligible=rankEligible({...profile,isAdmin:admins});
   const leader=users.length?ranked('weekly',true).find(x=>x.people>=2):null;
   const crown=!!(eligible&&leader&&leader.name===profile.outlet);
   celebrateAchievements(profile,crown);
   const priority=['rising-star','legend','sharp-mind','super-student','weekly-50','outlet-drive'];

   const achievements=document.createElement('section');achievements.className='arena-achievements-card';
   const awardHead=document.createElement('div');awardHead.className='arena-achievements-heading';
   const awardTitle=document.createElement('strong');awardTitle.textContent='ACHIEVEMENTS';
   const viewAll=btn('View All ›',()=>renderRewards(!showAll));
   awardHead.append(awardTitle,viewAll);achievements.append(awardHead);
   const grid=document.createElement('div');grid.className='arena-rewards-grid';achievements.append(grid);box.append(achievements);
   let showAll=false;
   function renderRewards(expand){
     showAll=expand;grid.replaceChildren();viewAll.textContent=showAll?'Show Less':'View All ›';
     const progressProfile=rewardProfile(profile);
     const entries=rewards.achievements(progressProfile,day(),week(),crown);
     const sorted=[...entries].sort((a,b)=>priority.indexOf(a.id)===-1?(priority.indexOf(b.id)===-1?0:1):(priority.indexOf(b.id)===-1?-1:priority.indexOf(a.id)-priority.indexOf(b.id)));
     const display=showAll?sorted:sorted.slice(0,6);
     for(const item of display){
       const tile=document.createElement('div');tile.className='arena-reward-item'+(item.unlocked?' is-earned':' is-locked');
       const icon=document.createElement('img');icon.className='arena-medal';icon.src='./images/achievements/'+item.id+'.png';icon.alt='';
       const name=document.createElement('strong');name.textContent=item.label;
       const requirement=document.createElement('small');
       const suffix=['master-scorer','rising-star','legend','first-slice'].includes(item.id)?' pts':['sharp-mind','super-student','centurion','scholar','precision'].includes(item.id)?' correct':['weekly-50','weekly-elite'].includes(item.id)?' weekly pts':['outlet-drive','outlet-elite'].includes(item.id)?' answers':'';
       requirement.textContent=Math.max(0,Number(item.current)||0).toLocaleString()+' / '+item.target.toLocaleString()+suffix;
       if(item.id.startsWith('correct-streak-'))requirement.textContent=Math.min(item.current,item.target)+' / '+item.target+' answers';
       if(['season-champion','five-time-champion'].includes(item.id))requirement.textContent=Math.min(item.current,item.target)+' / '+item.target+' weekly titles';
       if(item.id==='daylong-reign')requirement.textContent='Hold all-time first for more than 24 hours';
       const track=document.createElement('div');track.className='arena-reward-track';
       const progress=document.createElement('span');progress.style.width=item.percent+'%';track.append(progress);
       tile.append(icon,name,requirement,track);grid.append(tile);
     }
   }
   refreshRewards=()=>{if(grid.isConnected)renderRewards(showAll);};
   renderRewards(false);
 }
 const utilities=document.createElement('div');utilities.className='arena-actions'+(admins?'':' arena-account-only');
 utilities.append(btn('Account',accountSettings));
 if(admins){const manageButton=btn('Manage',adminPanel);manageButton.classList.add('arena-manage-action');utilities.append(manageButton);}
 utilities.querySelectorAll('button').forEach(b=>{if(!b.classList.contains('arena-manage-action'))b.classList.add('pg-btn-green');});
 box.append(utilities);
 const last=lastSyncTime();
 const footer=document.createElement('p');footer.className='arena-last-updated';footer.style.cssText='text-align:center;color:#826964;font-size:11px;margin:13px 0 8px';
 footer.textContent=last?'Last updated: '+new Date(last).toLocaleString():'Your answers are stored safely on this device until they can be saved.';
 box.append(footer);
 refreshVisiblePlayerCard();
 // Sync information belongs at the bottom, after achievements and account controls.
 box.append(syncStatus);
 addProfileContact(box);
 refreshVisiblePlayerCard();
}
function changeOutlet(){
 if(!profile)return;
 const box=open('CHANGE OUTLET','Choose your new outlet.',changeOutlet);
 const fieldSelect=sel(box,'Outlet');fieldSelect.value=profile.outlet;
 const controls=document.createElement('div');controls.className='arena-actions';
 const back=btn('Close',accountSettings);
 const request=btn('Request Change',async()=>{
  if(fieldSelect.value===profile.outlet){accountSettings();return;}
  const target=fieldSelect.value;
  if(!confirm('Ask to change your outlet to '+target+'?'))return;
  request.disabled=true;
  try{await F.addDoc(F.collection(db,'outletRequests'),{uid:user.uid,from:profile.outlet,to:target,status:'pending',createdAt:F.serverTimestamp()});
    note('Your request was sent.');accountSettings();
  }catch(e){note(errorMessage(e));request.disabled=false;}
 });
 request.className='pg-btn-green';request.disabled=true;
 fieldSelect.addEventListener('change',()=>{request.disabled=fieldSelect.value===profile.outlet;});
 controls.append(request,back);box.append(controls);
}
async function accountSettings(){
 if(!user||!profile)return;
 const box=open('ACCOUNT SETTINGS','Update your player picture, username or password.',accountSettings);
 box.classList.add('arena-settings-dialog');
 root.classList.add('arena-account-mode');
 const msg=document.createElement('p');msg.className='arena-account-feedback';msg.setAttribute('role','alert');msg.setAttribute('aria-live','polite');box.append(msg);
 const photoSection=document.createElement('div');photoSection.className='arena-account-photo';
 const preview=document.createElement('img');preview.className='arena-photo-preview';
 const fallback='./images/arena/mascot-avatar.png';
 preview.src=typeof profile.avatar==='string'&&profile.avatar.startsWith('data:image/png')?profile.avatar:fallback;
 preview.alt='Current player picture';preview.width=120;preview.height=120;
 const photoControls=document.createElement('div');photoControls.className='arena-photo-controls';
 const image=field(photoControls,'Profile picture (PNG)','file');image.accept='image/png';image.required=false;
 const removeImage=btn('Remove picture',()=>{
   pendingAvatar='';preview.src=fallback;image.value='';msg.textContent='Tap Save to confirm this change.';
 },true);
 photoControls.append(removeImage);photoSection.append(preview,photoControls);box.append(photoSection);
 const newname=field(box,'Username');newname.value=profile.username;newname.maxLength=24;newname.autocomplete='username';
 let pendingAvatar=typeof profile.avatar==='string'?profile.avatar:'',avatarBusy=false;
 // A preview appears immediately; the upload is resized to fit Firestore safely.
 image.onchange=async()=>{
  const file=image.files?.[0];if(!file)return;
  msg.textContent='';
  if(file.type!=='image/png'){msg.textContent='Please choose a PNG image.';image.value='';return;}
  avatarBusy=true;save.disabled=true;
  try{
   const src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
   const img=await new Promise((resolve,reject)=>{const picture=new Image();picture.onload=()=>resolve(picture);picture.onerror=reject;picture.src=src;});
   let avatar='';
   for(const size of [160,144,128,112,96,80]){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Unable to process picture.');
    ctx.clearRect(0,0,size,size);
    const scale=Math.max(size/img.width,size/img.height);
    ctx.drawImage(img,(size-img.width*scale)/2,(size-img.height*scale)/2,img.width*scale,img.height*scale);
    avatar=canvas.toDataURL('image/png');
    if(avatar.length<=24000)break;
   }
   if(avatar.length>24000)throw Error('Image too large');
   pendingAvatar=avatar;preview.src=src;preview.alt='Selected player picture';
  }catch(e){msg.textContent=errorMessage(e);image.value='';}
  finally{avatarBusy=false;save.disabled=false;}
 };
 const outletAction=btn('Change your outlet?',changeOutlet,true);outletAction.className='arena-password-toggle';box.append(outletAction);
 const passwordToggle=btn('Change Password',()=>{
   passwordFields.hidden=!passwordFields.hidden;
   passwordToggle.setAttribute('aria-expanded',String(!passwordFields.hidden));
   if(passwordFields.hidden){oldpass.value='';newpass.value='';}
   else oldpass.focus();
 });
 passwordToggle.className='arena-password-toggle';passwordToggle.type='button';passwordToggle.setAttribute('aria-expanded','false');box.append(passwordToggle);
 const passwordFields=document.createElement('div');passwordFields.className='arena-password-fields';passwordFields.hidden=true;
 const oldpass=field(passwordFields,'Current password','password');oldpass.autocomplete='current-password';oldpass.required=false;
 const newpass=field(passwordFields,'New password (6 or more characters)','password');newpass.autocomplete='new-password';newpass.required=false;
 const securityHelp=document.createElement('p');securityHelp.className='arena-password-help';securityHelp.textContent='Enter both passwords, then tap the main Save button below.';
 passwordFields.append(securityHelp);box.append(passwordFields);
 const controls=document.createElement('div');controls.className='arena-dialog-footer arena-account-footer';
 const save=btn('Save',async()=>{
  if(avatarBusy){msg.textContent='Please finish selecting your picture first.';return;}
  const name=newname.value.trim();
  const changePassword=!passwordFields.hidden;
  save.disabled=true;save.textContent='Saving…';msg.textContent='Saving your changes…';msg.classList.remove('is-success');
  try{
   const result=await window.BTProfileSave.save({
     F,A,db,user,profile,admins,reserved:RESERVED,name,avatar:pendingAvatar,prepareChampionships,championshipEntry,
     changePassword,currentPassword:oldpass.value,newPassword:newpass.value
   });
   if(result.detailsSaved)profile=result.profile;
   msg.textContent=result.changed?'Your account changes have been saved.':'There are no changes to save.';
   msg.classList.add('is-success');
   note(result.changed?'Account saved successfully.':'No changes to save.');
   if(result.passwordSaved){
     oldpass.value='';newpass.value='';passwordFields.hidden=true;
     passwordToggle.setAttribute('aria-expanded','false');
   }
  }catch(e){
   if(e.detailsSaved){
     profile=e.savedProfile;
     msg.textContent='Username and picture saved, but the password could not be updated. '+errorMessage(e);
   }else{
     msg.textContent=e?.message&&/Use 3|Enter your current|Choose a new password|Connect to the internet|account was changed|username information needs|Account information could not/i.test(e.message)?e.message:errorMessage(e);
   }
  }finally{
   save.disabled=false;save.textContent='Save';
  }
 });save.type='button';save.classList.add('pg-btn-green','arena-account-save');
 const closeButton=btn('Close',profilePanel);closeButton.classList.add('pg-btn-red');
 controls.append(save,closeButton);box.append(controls);
}
function viewSyncHealth(){
 if(!admins){profilePanel();return;}
 const box=open('CHECK SAVED ANSWERS','Check answers saved on this phone.',viewSyncHealth);
 const pending=getQueue().filter(e=>e.uid===user?.uid);
 const rows=[
  ['Answers waiting',String(pending.length)],
  ['Oldest waiting answer',pending.length?new Date(Math.min(...pending.map(e=>e.earnedAt))).toLocaleString():'None'],
  ['App version',APP_VERSION],
  ['Internet',navigator.onLine?'Connected':'Not connected'],
  ['Last updated',lastSyncTime()?new Date(lastSyncTime()).toLocaleString():'Not yet'],
  ['Next step',syncIssue||(pending.length?'Try saving your answers again.':'All answers are saved.')]
 ];
 for(const [name,value] of rows){
  const row=document.createElement('div');row.className='pg-leader-card';
  const key=document.createElement('strong');key.textContent=name;
  const val=document.createElement('small');val.textContent=value;
  row.append(key,val);box.append(row);
 }
 if(norm(profile?.username)==='udaya')box.append(btn('Repair answer keys',async()=>{await seedKeys();viewSyncHealth();},true));
 box.append(btn('Try Sync',async()=>{await requestSync();viewSyncHealth();}),
            btn('Manage',adminPanel),
            btn('Close',close));
}
function openNotifications(){
 if(!user||!profile){gate();return;}
 const box=open('NOTIFICATIONS','Your latest updates.',openNotifications);
 root.classList.add('arena-notifications-layout');
 feedNode=document.createElement('ul');feedNode.className='arena-inbox';box.append(feedNode);paintInbox();
 const actions=document.createElement('div');actions.className='arena-inbox-actions';actions.append(btn('My Player Card',profilePanel),btn('Close',close));box.append(actions);
}
window.BTExamUI={
 openProfile:()=>show('profile'),
 openBoard:()=>show('board'),
 openNotifications,
 dismissForNavigation:()=>{if(user&&profile)close();}
};
function adminPanel(){
 if(!admins||!user)return;
 const box=open('Manage','Review outlet changes and manage accounts.',adminPanel);box.classList.add('arena-admin-panel');
 const review=btn('Outlet change requests ('+requests.length+')',outletRequestPanel,true);
 review.disabled=!requests.length;box.append(review);
 box.append(btn('Manage users',manageUsers,true));
 box.append(btn('Check saved answers',viewSyncHealth,true));
 box.append(btn('Review activity flags',reviewActivityFlags,true),btn('Close',close,true));
}
function outletRequestPanel(){
 if(!admins||!user)return;
 if(!requests.length){adminPanel();return;}
 const box=open('Outlet change requests','Review each player’s requested transfer.',outletRequestPanel);
 const list=document.createElement('div');list.className='arena-outlet-requests';
 box.append(list,btn('Back to Manage',adminPanel,true));
 renderOutletRequests(list);
}
function renderOutletRequests(list){
 const pendingIds=new Set(requests.map(req=>req.id));
 for(const row of [...list.children])if(!pendingIds.has(row.dataset.id))row.remove();
 const displayed=new Set([...list.children].map(row=>row.dataset.id));
 for(const req of requests){
  if(displayed.has(req.id))continue;
  const row=document.createElement('article');row.dataset.id=req.id;
  const name=document.createElement('strong');name.textContent='Loading player…';
  const route=document.createElement('p');route.textContent='From '+req.from+' to '+req.to;
  const actions=document.createElement('div');actions.className='arena-actions';
  const message=document.createElement('small');message.setAttribute('role','status');
  async function review(yes){
   const reviewer=user.uid;
   approve.disabled=reject.disabled=true;message.textContent='Saving decision…';
   try{
    await decide(req,yes);
    if(user?.uid!==reviewer)return;
    requests=requests.filter(item=>item.id!==req.id);
    if(list.isConnected)refreshOutletReview(false);
   }catch(err){
    message.textContent=errorMessage(err);approve.disabled=reject.disabled=false;
   }
  }
  const approve=btn('Approve',()=>review(true));approve.classList.add('pg-btn-green');
  const reject=btn('Reject',()=>review(false));
  actions.append(approve,reject);row.append(name,route,actions,message);list.append(row);
  F.getDoc(F.doc(db,'users',req.uid)).then(snap=>{
   name.textContent=snap.exists()?snap.data().username:'Deleted account';
  }).catch(()=>{name.textContent=users.find(player=>player.uid===req.uid)?.name||'Player name unavailable';});
 }
}
function refreshOutletReview(arrived){
 const list=root.querySelector('.arena-outlet-requests');
 if(list){
  if(requests.length)renderOutletRequests(list);else adminPanel();
 }else if(arrived)outletRequestPanel();
 else if(root.querySelector('.arena-admin-panel'))adminPanel();
}
function receiveOutletRequests(snapshot){
 const previous=new Set(requests.map(req=>req.id));
 requests=snapshot.docs.map(doc=>({...doc.data(),id:doc.id}));
 refreshOutletReview(requests.some(req=>!previous.has(req.id)));
}
async function adminCreateUser(){
 if(!admins||!user)return;
 const box=open('CREATE USER','Create a regular player without signing out of your administrator account.',adminCreateUser);
 const form=document.createElement('form'),name=field(form,'Username'),password=field(form,'Temporary password','password'),outlet=sel(form,'Outlet');
 name.maxLength=24;name.autocomplete='off';password.minLength=6;password.autocomplete='new-password';
 const message=document.createElement('p');message.setAttribute('role','status');
 const submit=document.createElement('button');submit.type='submit';submit.className='pg-btn-green';submit.textContent='Create Users';
 const actions=document.createElement('div');actions.className='arena-create-actions';
 const back=btn('Back to users',manageUsers,true);back.type='button';actions.append(back,submit);form.append(message,actions);box.append(form);
 form.onsubmit=async e=>{
  e.preventDefault();if(!admins||!user||submit.disabled)return;
  const n=name.value.trim(),p=password.value,o=outlet.value,adminUid=user.uid;
  if(!valid(n)||RESERVED.has(norm(n))||p.length<6||!OUTLETS.includes(o)){message.textContent='Choose a valid, non-reserved username, outlet and password of at least 6 characters.';return;}
  submit.disabled=true;let isolated;
  try{
   const role=await F.getDocFromServer(F.doc(db,'admins',adminUid));
   if(user?.uid!==adminUid||!admins||!role.exists()||role.data().enabled!==true)throw Error('Administrator access required.');
   if((await F.getDocFromServer(F.doc(db,'usernames',norm(n)))).exists())throw Error('Username already taken.');
   const module=await import('https://www.gstatic.com/firebasejs/'+VERSION+'/firebase-app.js');
   isolated=module.initializeApp(config,'admin-create-'+rand());
   const secondary=A.initializeAuth(isolated,{persistence:A.inMemoryPersistence});
   await provisionAccount(n,p,o,secondary,F.getFirestore(isolated));
   password.value='';name.value='';message.textContent='Player created successfully. Share the temporary password privately and ask the player to change it.';
   await A.signOut(secondary).catch(()=>{});
  }catch(err){message.textContent=errorMessage(err);}
  finally{if(isolated){const module=await import('https://www.gstatic.com/firebasejs/'+VERSION+'/firebase-app.js');await module.deleteApp(isolated).catch(()=>{});}submit.disabled=false;}
 };
}

async function manageUsers(){
 if(!admins)return;
 const box=open('MANAGE USERS','Create and manage player accounts.',manageUsers);
 root.classList.add('arena-manage-users-layout');
 const status=document.createElement('p');status.className='pg-muted pg-users-status';status.textContent='Loading users…';status.setAttribute('role','status');box.append(status);
 const search=document.createElement('input');search.type='search';search.className='pg-users-search';search.placeholder='Search username or outlet';search.setAttribute('aria-label',search.placeholder);search.autocomplete='off';box.append(search);
 const list=document.createElement('div');list.className='pg-users-scroll';list.setAttribute('role','region');list.setAttribute('aria-label','User accounts');box.append(list);
 const footer=document.createElement('div');footer.className='pg-users-footer';
 const create=btn('Create User',adminCreateUser);create.classList.add('pg-btn-green');
 footer.append(btn('Back',adminPanel,true),create,btn('Close',close,true));box.append(footer);
 const draw=(entries)=>{
   list.replaceChildren();
   if(!entries.length){const empty=document.createElement('div');empty.className='pg-empty';empty.textContent='No matching users.';list.append(empty);return;}
   entries.forEach(item=>{
    const line=document.createElement('div');line.className='pg-review-item';
    const detail=document.createElement('div');const label=document.createElement('strong');label.textContent=item.username+' · '+item.outlet;
    detail.append(label);line.append(detail);
    const reserved=RESERVED.has(norm(item.username));
    const blocked=item.uid===user.uid||reserved||item.isAdmin;
    const actions=document.createElement('div');actions.className='pg-user-actions';
    actions.append(btn('Change outlet',()=>adminChangeOutlet(item),true));
    actions.append(btn('Reset scores',()=>resetScores(item),true));
    const remove=btn(blocked?'PROTECTED':'DELETE',()=>confirmUserRemoval(item),blocked);
    remove.disabled=blocked;actions.append(remove);line.append(actions);
    list.append(line);
   });
 };
 try{
  const snap=await F.getDocs(F.collection(db,'users'));
  const records=snap.docs.map(doc=>({...doc.data(),uid:doc.id})).sort((a,b)=>String(a.username||'').localeCompare(String(b.username||''),'en',{sensitivity:'base',numeric:true}));
  const roleDocs=await Promise.all(records.map(p=>F.getDoc(F.doc(db,'admins',p.uid)).catch(()=>null)));
  const recordsWithRoles=records.map((p,i)=>({...p,isAdmin:roleDocs[i]?.exists()===true}));
  if(!box.isConnected)return;
  status.textContent='Administrator accounts are protected from deletion.';
  const render=()=>{const q=norm(search.value);draw(recordsWithRoles.filter(p=>!q||norm(p.username).includes(q)||norm(p.outlet).includes(q)));list.scrollTop=0;};
  search.addEventListener('input',render);render();
 }catch(err){if(box.isConnected)status.textContent='Could not load users: '+errorMessage(err);}
}
// Point resets affect only the departing outlet's credit. Answer history and personal scores stay intact.
function outletPointReset(record, from){
 const reset={};
 for(const field of ['outletPoints','outletWeeklyPoints','outletMonthlyPoints']){
  if(!record[field])continue;
  const balances={...record[field]};
  for(const key of Object.keys(balances)){
   if(field==='outletPoints'?key===from:key.endsWith('__'+from))balances[key]=0;
  }
  reset[field]=balances;
 }
 return reset;
}
async function transferOutlet(tx,uid,from,to,zero){
 if(!OUTLETS.includes(to)||from===to)throw Error('Choose a different outlet.');
 const accountRef=F.doc(db,'users',uid),rankRef=F.doc(db,'publicRanks',uid);
 const archiveRef=F.doc(db,'outletRankArchives',uid);
 const [account,rank]=await Promise.all([tx.get(accountRef),tx.get(rankRef)]);
 if(!account.exists()||account.data().outlet!==from)throw Error('The outlet changed. Reopen Manage Users and try again.');
 const player=account.data();
 const since=player.outletSince||F.Timestamp.fromMillis(0);
 // Retain every assignment that could contain a receipt in the 72-hour sync window.
 const history=Object.fromEntries(Object.entries(player.outletHistory||{}).filter(([,entry])=>entry.until.toMillis()>=since.toMillis()-72*3600000));
 const key=since.seconds+'_'+since.nanoseconds;
 history[key]={outlet:from,since,until:F.serverTimestamp()};
 let restore;
 if(from==='Other'){
  const [archive,role]=await Promise.all([tx.get(archiveRef),tx.get(F.doc(db,'admins',uid))]);
  const saved=archive.data();
  if(saved&&!role.data()?.enabled&&!RESERVED.has(norm(player.username))&&
     (saved.scoreResetAt?.toMillis()||0)===(player.scoreResetAt?.toMillis()||0))restore=saved;
 }
 if(restore || (rank.exists()&&to==='Other'))await prepareChampionships();
 const assignment={outlet:to,outletSince:F.serverTimestamp(),outletHistory:history,updatedAt:F.serverTimestamp()};
 if(zero){
  Object.assign(assignment,outletPointReset(player,from));
  assignment.outletResetTimes={...player.outletResetTimes,[from]:F.serverTimestamp()};
 }
 tx.update(accountRef,assignment);
 if(from==='Other'){
  if(restore)championshipEntry(tx,uid,null,restore);
  if(restore)tx.set(rankRef,{...restore,name:player.username,avatar:player.avatar||'',outlet:to,updatedAt:F.serverTimestamp()});
  tx.delete(archiveRef);
 }else if(rank.exists()){
  const balances=zero?outletPointReset(rank.data(),from):{};
  if(to==='Other'){
   championshipEntry(tx,uid,rank.data(),null);
   tx.set(archiveRef,{...rank.data(),...balances});
   tx.delete(rankRef);
  }else tx.update(rankRef,{outlet:to,...balances});
 }
}
function adminChangeOutlet(person){
 if(!admins)return;
 const box=open('CHANGE OUTLET',person.username+' · '+person.outlet,()=>adminChangeOutlet(person));
 const target=sel(box,'New outlet');target.setAttribute('aria-label','New outlet');
 target.querySelectorAll('option').forEach(option=>{if(option.value===person.outlet)option.remove();});
 target.selectedIndex=-1;
 const balances=document.createElement('select');balances.setAttribute('aria-label','Points earned for '+person.outlet);
 balances.add(new Option('Keep outlet points','keep'));
 balances.add(new Option('Reset outlet points to zero','zero'));
 label(box,'Points earned for '+person.outlet,balances);
 const help=document.createElement('p');help.textContent='Personal scores, answers and credit earned for other outlets are preserved.';
 const status=document.createElement('p');status.setAttribute('role','status');box.append(help,status);
 const save=btn('Change outlet',async()=>{
  const to=target.value,zero=balances.value==='zero';
  if(!to){status.textContent='Choose a new outlet.';return;}
  if(zero&&!confirm('Move '+person.username+' to '+to+' and permanently reset their points for '+person.outlet+' to zero?'))return;
  save.disabled=true;target.disabled=true;balances.disabled=true;
  try{
   await F.runTransaction(db,tx=>transferOutlet(tx,person.uid,person.outlet,to,zero));
   note('Outlet changed to '+to+'.');await manageUsers();
  }catch(err){status.textContent=err.code?errorMessage(err):err.message;}
  finally{save.disabled=false;target.disabled=false;balances.disabled=false;}
 });
 box.append(btn('Back to users',manageUsers,true),save);
}

async function resetScores(person){
 if(!admins||!confirm('Reset all points, answers, accuracy, achievements and ranking history for '+person.username+'? This cannot be undone.'))return;
 try{
   const uid=person.uid;
   await prepareChampionships();
   await F.runTransaction(db,async batch=>{
   const old=await batch.get(F.doc(db,'publicRanks',uid));
   championshipEntry(batch,uid,old.data(),null);
   batch.update(F.doc(db,'users',uid),{totalPoints:0,totalAnswers:0,correctAnswers:0,lastEventId:'',dailyActivity:{},rapidCorrectStreak:0,reviewSuggested:false,weeklyPoints:{},monthlyPoints:{},outletPoints:{},outletWeeklyPoints:{},outletMonthlyPoints:{},outletAnswers:{},outletWeeklyAnswers:{},outletMonthlyAnswers:{},scoreResetAt:F.serverTimestamp(),updatedAt:F.serverTimestamp()});
   batch.delete(F.doc(db,'publicRanks',uid));batch.delete(F.doc(db,'rankHistory',uid));batch.delete(F.doc(db,'outletRankArchives',uid));
   });note('Scores reset for '+person.username+'.');manageUsers();
 }catch(e){note(errorMessage(e));}
}
async function confirmUserRemoval(person){
 if(!admins||!user||person.uid===user.uid||RESERVED.has(norm(person.username))||person.isAdmin){
  note('Protected accounts cannot be deleted.');return;
 }
 const text='Remove '+person.username+' from the app?\n\nThey will no longer be able to use this account. Their player card and ranking will be removed. The owner must finish deleting their login separately.';
 if(!confirm(text))return; // First independent confirmation.
 const box=open('VERIFY USER DELETION','Second verification. This cannot be undone from this screen.');
 const warning=document.createElement('div');warning.className='pg-private';
 warning.textContent='You are removing '+person.username+' ('+person.outlet+'). To proceed, type DELETE '+person.username+' exactly and enter YOUR administrator password. No other user will be affected.';box.append(warning);
 const phrase=field(box,'Confirmation phrase');phrase.autocomplete='off';phrase.placeholder='DELETE '+person.username;
 const password=field(box,'Your current administrator password','password');password.autocomplete='current-password';
 const failure=document.createElement('p');failure.className='err';box.append(failure);
 const confirmButton=btn('CONFIRM DELETION',async()=>{
  if(!navigator.onLine){failure.textContent='You must be online to remove an account.';return;}
  if(phrase.value.trim()!=='DELETE '+person.username){failure.textContent='Confirmation phrase does not match. No changes were made.';return;}
  if(!password.value){failure.textContent='Administrator password is required.';return;}
  confirmButton.disabled=true;failure.textContent='';
  try{
   const credential=A.EmailAuthProvider.credential(user.email,password.value);
   await A.reauthenticateWithCredential(user,credential);
   const publish=await membershipAvailable(db);
   await prepareChampionships();
   await F.runTransaction(db,async tx=>{
    const personRef=F.doc(db,'users',person.uid),rankRef=F.doc(db,'publicRanks',person.uid),
      regRef=F.doc(db,'usernames',norm(person.username)),blockRef=F.doc(db,'accountBlocks',person.uid),
      roleRef=F.doc(db,'admins',person.uid);
    const [account,rank,registry,blocked,role]=await Promise.all([
      tx.get(personRef),tx.get(rankRef),tx.get(regRef),tx.get(blockRef),tx.get(roleRef)
    ]);
    if(!account.exists()||blocked.exists()||role.exists()||RESERVED.has(norm(account.data().username))||person.uid===user.uid)
       throw Error('User is already removed or protected.');
    if(!registry.exists()||registry.data().uid!==person.uid)throw Error('Username registry mismatch. Nothing was removed.');
    tx.set(blockRef,{uid:person.uid,username:account.data().username,blockedBy:user.uid,blockedAt:F.serverTimestamp(),reason:'admin_removed'});
    if(publish)writeMembership(tx,db,person.uid,'removed',account.data().username);
    championshipEntry(tx,person.uid,rank.data(),null);
    tx.delete(personRef);tx.delete(regRef);if(rank.exists())tx.delete(rankRef);tx.delete(F.doc(db,'outletRankArchives',person.uid));
   });
   box.replaceChildren();
   const ok=document.createElement('div');ok.className='pg-private';
   ok.textContent=person.username+' can no longer access this app. Their player card and ranking were removed. The owner must finish deleting their login in the account dashboard. User code: '+person.uid;
   box.append(ok,btn('BACK TO USERS',manageUsers,true),btn('CLOSE',close,true));
   note('The user was removed from the app. The owner must finish deleting their login.');
  }catch(err){failure.textContent='Account was not removed: '+errorMessage(err);}
  finally{confirmButton.disabled=false;password.value='';}
 });
 box.append(confirmButton,btn('CANCEL',manageUsers,true));
}
async function reviewActivityFlags(){
 if(!admins)return;
 const box=open('REVIEW ACTIVITY','These results may need a closer look. Scores will not change.');
 const loading=document.createElement('p');loading.textContent='Loading accounts suggested for review…';box.append(loading);
 try{
  const results=await F.getDocs(F.query(F.collection(db,'users'),F.where('reviewSuggested','==',true),F.limit(30)));
  loading.remove();
  if(results.empty){const empty=document.createElement('div');empty.className='pg-empty';empty.textContent='✅ No accounts currently need review.';box.append(empty);}
  for(const doc of results.docs){
   const p=doc.data();const line=document.createElement('div');line.className='pg-review-item';
   const info=document.createElement('div');const name=document.createElement('strong');name.textContent=p.username+' · '+p.outlet;
   const stats=document.createElement('small');stats.textContent=(p.rapidCorrectStreak||0)+' consecutive near-instant correct · '+(p.correctAnswers||0)+' confirmed correct';info.append(name,stats);line.append(info);
   line.append(btn('Mark reviewed',async()=>{
    if(!confirm('Clear the review flag for '+p.username+'? This will NOT change scores.'))return;
    try{await F.updateDoc(F.doc(db,'users',doc.id),{reviewSuggested:false,updatedAt:F.serverTimestamp()});line.remove();note('Review flag cleared; scores unchanged.');}
    catch(e){note(errorMessage(e));}
   },true));box.append(line);
  }
 }catch(e){loading.textContent='Unable to load review flags: '+errorMessage(e);}
 box.append(btn('BACK TO ADMIN',adminPanel,true),btn('CLOSE',close,true));
}
async function decide(req,yes){
 await F.runTransaction(db,async tx=>{
  const ref=F.doc(db,'outletRequests',req.id),snapshot=await tx.get(ref);
  if(!snapshot.exists()||snapshot.data().status!=='pending')return;
  const pending=snapshot.data();
  if(yes)await transferOutlet(tx,pending.uid,pending.from,pending.to,false);
  tx.update(ref,{status:yes?'approved':'rejected',reviewedBy:user.uid,reviewedAt:F.serverTimestamp()});
 });
}
async function seedKeys(){
 if(!admins||norm(profile?.username)!=='udaya'){note('Only Udaya can set up answer keys.');return;}
 try{
  const bank=window.BTExamBridge.getPapers(),items=[];
  for(const [paper,p] of Object.entries(bank)){
    if(!Array.isArray(p.qs))throw Error('Invalid paper: '+paper);
    for(let i=0;i<p.qs.length;i++){
      const ans=p.qs[i].ans;
      if(!Number.isInteger(ans)||ans<0||ans>5)throw Error('Invalid answer key: '+paper+' #'+(i+1));
      items.push({paper,index:i,answer:ans});
    }
  }
  // Small batches reduce Spark plan spikes and rule-access pressure.
  for(let start=0;start<items.length;start+=15){
    const batch=F.writeBatch(db);
    for(const x of items.slice(start,start+15)){
      batch.set(F.doc(db,'answerKeys',x.paper+'_'+x.index),x);
    }
    await batch.commit();
  }
  note('Saved '+items.length+' answer keys. Previously retained results will now retry.');
  await sync();
 }catch(e){note('Could not seed answer keys: '+errorMessage(e));}
}
function show(view){if(!user||!profile){gate();return;}if(view==='board')board();else if(view==='admin'&&admins)adminPanel();else profilePanel();}
async function session(u){
 if(user?.uid!==u?.uid){
  requests=[];
  syncIssue='';stopInbox();
  if(unsubscribe){unsubscribe();unsubscribe=null;}
  if(unsubscribeAdmin){unsubscribeAdmin();unsubscribeAdmin=null;}
  if(unsubscribeProfile){unsubscribeProfile();unsubscribeProfile=null;}
  rankSnapshotReady=false;
 }
 user=u; if(!u){if(unsubscribe){unsubscribe();unsubscribe=null;}if(unsubscribeAdmin){unsubscribeAdmin();unsubscribeAdmin=null;}if(unsubscribeProfile){unsubscribeProfile();unsubscribeProfile=null;}profile=null;active=null;users=[];requests=[];admins=false;rankSnapshotReady=false;cloudRank.clear();rankCloudUnavailable=false;gate();return;}
 try{
  // Offline access is only for the authenticated Firebase user restored by persistence.
  if(auth?.currentUser?.uid!==u.uid)return;
  const blocked=await readSessionDoc(F.doc(db,'accountBlocks',u.uid),true);
  if(blocked?.exists()){await A.signOut(auth);note('This account is no longer available. Please ask for help.');return;}
  let snap=await readSessionDoc(F.doc(db,'users',u.uid));
  // New online registrations can precede the user profile being written.
  for(let retry=0;navigator.onLine&&retry<6&&!snap.exists();retry++){
    await new Promise(resolve=>setTimeout(resolve,500));
    snap=await readSessionDoc(F.doc(db,'users',u.uid));
  }
  if(!snap.exists()){gate('setup',navigator.onLine?'We could not open your account. Please reopen the app or ask for help.':'Turn on mobile data or connect to Wi-Fi once to load your player card on this device.');return;}
  if(auth?.currentUser?.uid!==u.uid)return;
  const today=day();
  try{const exposure=await readSessionDoc(F.doc(db,'users',u.uid,'questionDays',today),true);
   if(exposure?.exists())mergeShown(u.uid,today,exposure.data().seen||[]);
  }catch(err){console.info('Using local question order.',err.code);}
  if(auth?.currentUser?.uid!==u.uid)return;
  profile={...snap.data(),uid:u.uid};rememberUsername(profile.username);
  const adminDocument=await readSessionDoc(F.doc(db,'admins',u.uid),true);
  admins=!!(adminDocument?.exists()&&adminDocument.data().enabled===true);
  if(admins)hideAdminRank(u.uid).catch(err=>console.warn('Could not hide previous public ranking:',err.code||err));
  try{active=JSON.parse(localStorage.getItem(akey())||'null')}catch(_){active=null}
  if(unsubscribeProfile)unsubscribeProfile();unsubscribeProfile=F.onSnapshot(F.doc(db,'users',u.uid),d=>{if(d.exists()&&auth?.currentUser?.uid===u.uid){const resetChanged=(profile?.scoreResetAt?.toMillis?.()||0)!==(d.data().scoreResetAt?.toMillis?.()||0);profile={...d.data(),uid:u.uid};updateCorrectRun();refreshCachedRun?.();if(resetChanged&&!root.hidden&&root.classList.contains('arena-profile-mode'))profilePanel();rememberUsername(profile.username);if(!d.metadata?.hasPendingWrites&&!d.metadata?.fromCache)celebrateAchievements(profile);}});
  startInbox(u.uid);close();celebrateAchievements(profile);if(typeof checkSavedSession==='function')checkSavedSession();restoreCloudSession();sync();if(!unsubscribe)listen();
  if(admins){
   unsubscribeAdmin?.();
   unsubscribeAdmin=F.onSnapshot(F.query(F.collection(db,'outletRequests'),F.where('status','==','pending')),snapshot=>{
    if(admins&&user?.uid===u.uid)receiveOutletRequests(snapshot);
   });
  }
 }catch(e){gate('setup',!navigator.onLine?'Turn on mobile data or connect to Wi-Fi once to load your player card on this device.':errorMessage(e));}
}
async function checkForUpdates(){
 if(!navigator.onLine)return;
 try{const r=await fetch('./version.json?check='+Date.now(),{cache:'no-store'});if(!r.ok)return;
 const v=String((await r.json()).version||'');
 const newer=(version,current)=>{
   const a=version.match(/^(\d+)\.(\d+)\.(\d+)/),b=current.match(/^(\d+)\.(\d+)\.(\d+)/);
   if(!a||!b)return Boolean(version&&version!==current);
   for(let i=1;i<=3;i++){if(Number(a[i])!==Number(b[i]))return Number(a[i])>Number(b[i]);}
   return false;
 };
 latestUpdate=newer(v,APP_VERSION)?v:null;inbox?.version(APP_VERSION,latestUpdate);paintInbox();promptUpdate();
 }catch(e){console.info('Update check unavailable:',e.message);}
}
function promptUpdate(){
 if(!latestUpdate||!root.hidden||$('#quiz')?.classList.contains('active')||$('#assessment-practice')?.classList.contains('active'))return;
 const v=latestUpdate;const box=open('Update available','BT Exam Prep version '+v+' is available. Updating will reload the application.');
 const picture=document.createElement('img');picture.className='pg-celebration';picture.src='./images/mascot/pizza-update.png';picture.alt='Pizza mascot with refresh symbol';box.prepend(picture);
 const updateNow=btn('Update Now',async()=>{
  updateNow.disabled=true;
  try{
    const workerHost=navigator.serviceWorker;
    const reg=await workerHost?.getRegistration();
    if(reg){
      await reg.update();
      if(reg.installing){
        await Promise.race([
          new Promise(resolve=>{
            const worker=reg.installing;
            const onChange=()=>{if(['installed','activated','redundant'].includes(worker.state)){worker.removeEventListener('statechange',onChange);resolve();}};
            worker.addEventListener('statechange',onChange);onChange();
          }),
          new Promise(resolve=>setTimeout(resolve,6000))
        ]);
      }
      if(reg.waiting){
        const changing=new Promise(resolve=>{
          const finish=()=>{workerHost.removeEventListener('controllerchange',finish);resolve();};
          workerHost.addEventListener('controllerchange',finish,{once:true});
          setTimeout(finish,6000);
        });
        reg.waiting.postMessage({type:'SKIP_WAITING'});
        await changing;
      }
    }
    location.reload();
  }catch(e){
    updateNow.disabled=false;
    note('The update could not be installed. Check your connection and try again.');
  }
});updateNow.classList.add('pg-btn-green','arena-update-now');box.append(updateNow,btn('Later',close,true));
}
window.addEventListener('online',async()=>{
 // Check with Firebase when the connection returns; do not trust cached access forever.
 if(auth?.currentUser&&profile){
  try{
   const uid=auth.currentUser.uid;
   const blocked=await F.getDocFromServer(F.doc(db,'accountBlocks',uid));
   const account=await F.getDocFromServer(F.doc(db,'users',uid));
   if(auth?.currentUser?.uid!==uid)return;
   if(blocked.exists()||!account.exists()){
    await A.signOut(auth);note('This account is no longer available. Please ask for help.');return;
   }
   profile={...account.data(),uid};updateCorrectRun();rememberUsername(profile.username);
  }catch(e){console.info('Account access will be checked when the connection is available.',e?.code||e);}
 }
 sync();checkForUpdates();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)paintInbox();});
window.addEventListener('storage',event=>{if(inbox&&event.key==='bt-arena-inbox-v1:'+inbox.uid)paintInbox();});
window.addEventListener('offline',()=>{rankGap=true;refreshVisiblePlayerCard();});
setInterval(sync,60000);setInterval(checkForUpdates,1800000);setTimeout(checkForUpdates,20000);
function finishLoading(){
 const splash=document.getElementById('arena-loading');if(!splash)return;
 const dismiss=()=>{splash.close();splash.remove();};
 if(document.readyState==='complete')dismiss();else window.addEventListener('load',dismiss,{once:true});
}
if(!config||!config.apiKey||config.apiKey.startsWith('REPLACE_')){dock.onclick=()=>gate('setup','The leaderboard is not ready yet. Please try again later.');dock.textContent='🏆 Leaderboard (setup)';finishLoading();return;}
try{
 const [appModule,authModule,firestoreModule]=await Promise.all([
 import('https://www.gstatic.com/firebasejs/'+VERSION+'/firebase-app.js'),
 import('https://www.gstatic.com/firebasejs/'+VERSION+'/firebase-auth.js'),
 import('https://www.gstatic.com/firebasejs/'+VERSION+'/firebase-firestore.js')]);
 A=authModule;F=firestoreModule;const app=appModule.initializeApp(config);auth=A.getAuth(app);
 try{await A.setPersistence(auth,A.browserLocalPersistence);}
 catch(e){
  console.warn('Long-term login persistence unavailable:',e);
  try{await A.setPersistence(auth,A.browserSessionPersistence);}
  catch(_){await A.setPersistence(auth,A.inMemoryPersistence);}
 }
 try{db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})});}catch(storageError){console.warn('Persistent offline database unavailable:',storageError);db=F.getFirestore(app);note('Offline storage is limited on this browser.');}
 A.onAuthStateChanged(auth,async u=>{await session(u);if(auth.currentUser?.uid===u?.uid)finishLoading();},()=>{gate('setup','Could not restore your session. Please reopen the app.');finishLoading();});
}catch(e){gate('setup','The app could not start. Please check your internet and try again.');finishLoading();}
})();
