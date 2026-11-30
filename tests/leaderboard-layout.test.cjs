'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('js/bt-spark.js','utf8');
const css=fs.readFileSync('css/arena-polish-v43.css','utf8');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('sw.js','utf8');
const start=app.indexOf('function board(keepScroll=false,restore=null){');
const end=app.indexOf('\nfunction attachPlayerDetails',start);
assert.ok(start>=0&&end>start,'leaderboard renderer exists');
const src=app.slice(start,end);
assert.doesNotMatch(src,/Pizza Hut competition|className='pg-hero'/,'intro and hero banner gone');
assert.match(src,/panel>p'\)\?\.remove\(\)/,'subtitle removed');
assert.match(src,/remaining=outletView\?records:records\.filter\(r=>!winners\.includes\(r\)\)/,'top 3 not repeated');
assert.match(src,/place\.textContent=String\(outletView\?r.rank:places\.get\(r\)\)/);
assert.match(css,/\.pg-standings-scroll\{[^}]*overflow-y:auto/);
assert.match(css,/\.pg-board-footer\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(css,/\.panel\{[^}]*overflow:hidden!important/);
assert.ok(html.includes('arena-polish-v43.css?v=4.7.30'));
assert.ok(sw.includes('arena-polish-v43.css?v=4.7.30'));
assert.doesNotMatch(src,/The crown is waiting!/,'The empty crown waiting panel is removed');
assert.ok(app.includes('if(boardOpen&&!root.hidden)board(true);'));
function el(tag='div'){
 const classes=new Set();
 return {tag,children:[],className:'',style:{},classList:{add:(...n)=>n.forEach(x=>classes.add(x)),remove:(...n)=>n.forEach(x=>classes.delete(x)),contains:n=>classes.has(n)},
  append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},addEventListener(k,fn){this[k]=fn},setAttribute(k,v){this[k]=v},scrollTop:0};
}
const root=el();root.hidden=false;
let box,profileOpened=0,closed=0;
const records=Array.from({length:25},(_,i)=>({name:'Player '+(i+1),outlet:'Matara',uid:'u'+(i+1),score:500-i,totalPoints:(500-i)*3,lifetimePoints:500-i,rank:i+1,people:3,correctAnswers:7,totalAnswers:8}));
const ctx={root,document:{createElement:el,createTextNode:x=>x},window:{},period:'weekly',outletView:false,
 showAllPlayers:false,profile:{outlet:'Matara'},user:{uid:'u25'},admins:false,boardOpen:false,unsubscribe:()=>{},
 ranked:()=>records,norm:x=>String(x||'').trim().toLowerCase(),rankEligible:()=>false,listen:()=>{},attachPlayerDetails:()=>{},day:()=>'',week:()=>'',close:()=>closed++,
 show:()=>profileOpened++,open:()=>{box=el();return box},
 btn:(title,action)=>{const b=el('button');b.textContent=title;b.click=action;return b;}};
root.querySelector=s=>s==='.panel>p'?{remove(){}}:s==='.pg-standings-scroll'||s==='.pg-board-search'?box?.children.find(x=>x.className===s.slice(1)):null;
vm.createContext(ctx);vm.runInContext(src+'\nboard();',ctx);
const find=n=>box.children.find(x=>x.className===n);
const rows=()=>find('pg-standings-scroll').children.filter(x=>x.className.startsWith('pg-leader-card'));
assert.equal(find('pg-podium').children.length,3);
assert.equal(rows().length,18);
assert.deepEqual(Array.from(rows().slice(0,3),x=>x.children[0].textContent),['4','5','6']);
assert.equal(rows().at(-1).children[0].textContent,'25');
assert.ok(!rows().some(x=>['1','2','3'].includes(x.children[0].textContent)));
assert.deepEqual(Array.from(find('pg-board-footer').children,x=>x.textContent),['MY PROFILE','CLOSE']);
find('pg-board-footer').children[0].click();find('pg-board-footer').children[1].click();
assert.equal(profileOpened,1);assert.equal(closed,1);
find('pg-standings-scroll').scrollTop=123;
vm.runInContext('board(true);',ctx);
assert.equal(find('pg-standings-scroll').scrollTop,123);
find('pg-standings-scroll').children.find(x=>x.tag==='button').click();
assert.equal(rows().length,22);
assert.equal(rows()[0].children[0].textContent,'4');
assert.equal(rows().at(-1).children[0].textContent,'25');
const search=find('pg-board-search');
search.value='Player 1';search.input();
assert.equal(find('pg-podium').hidden,true);
assert.equal(rows()[0].children[0].textContent,'1');
assert.equal(rows().length,11);
vm.runInContext('board(true);',ctx);
assert.equal(find('pg-board-search').value,'Player 1');
assert.equal(rows().length,11);
find('pg-board-search').value='no such player';find('pg-board-search').input();
assert.equal(rows().length,0);
find('pg-board-search').value='';find('pg-board-search').input();
assert.equal(find('pg-podium').hidden,false);
assert.equal(rows()[0].children[0].textContent,'4');
assert.match(css,/\.pg-users-footer\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
assert.match(css,/\.pg-users-scroll\{[^}]*overflow-y:auto/);
assert.match(app,/footer\.append\(btn\('Back',adminPanel,true\),create,btn\('Close',close,true\)\)/);
vm.runInContext('outletView=true;board();',ctx);
assert.equal(rows()[0].children[0].textContent,'1');assert.equal(rows().length,records.length);
assert.equal(find('pg-board-footer').children.length,2);
assert(!find('pg-private'));assert.equal(find('arena-outlet-winner').children[1].children[0].textContent,'👑 Crown Leader');
assert(find('arena-outlet-winner').children[0].classList.contains('arena-outlet-champion'));
assert(!find('pg-podium'));
ctx.ranked=(period,isOutlet)=>isOutlet?records.map(x=>({...x,people:1})):records;
vm.runInContext('board();',ctx);
assert.ok(!find('pg-private'),'No crown-waiting panel shown when no outlet qualifies');
assert(!find('arena-outlet-winner'));assert(!rows()[0].classList.contains('arena-outlet-champion'),'Solo outlets cannot hold the crown');
assert(!rows()[1].classList.contains('arena-outlet-champion'));
assert.equal(find('pg-board-footer').children.length,2,'Outlet Arena navigation retained without a crown');

ctx.ranked=()=>records;
for(const rank of [1,2,3,4]){
 ctx.user={uid:'u'+rank};vm.runInContext('outletView=false;board();',ctx);
 for(const cell of find('pg-podium').children)assert(!cell.classList.contains('pg-you'));
 const search=find('pg-board-search');search.value='Player '+rank;search.input();
 const mine=rows()[0];assert.equal(mine.classList.contains('pg-you'),rank>3);
 assert.equal(mine.children[2].children[0].textContent.endsWith(' · YOU'),rank>3);
}
const nav=fs.readFileSync('js/arena-navigation-ranks.js','utf8');
assert.ok(css.includes('scrollbar-width:none!important'),'scrollbar chrome concealed');
assert.ok(css.includes('*::-webkit-scrollbar{'),'WebKit scrollbar concealed');
assert.match(css,/arenaFirstGlow/,'first-place glow');
assert.match(css,/arenaFirstSweep/,'first-place shimmer');
assert.match(css,/prefers-reduced-motion:reduce/,'animation accessible');
assert.doesNotMatch(src,/arena-first-rank/);assert.match(src,/className='arena-podium-medal'/);
assert.ok(!nav.includes("#'+"),'celebration rank labels contain no number sign');
assert.ok(!app.includes("'#'+"),'displayed ranks contain no number sign');
const detailStart=app.indexOf('function playerDetails(uid){'),detailEnd=app.indexOf('async function showRankMascot',detailStart);
assert.ok(detailStart>=0&&detailEnd>detailStart);
const detailSrc=app.slice(detailStart,detailEnd);
assert.match(detailSrc,/className='arena-detail-actions'/);
let detailsBox,returned=0;
const detailsCtx={root,user:{uid:'u25'},profile:{},statTotals:()=>({correct:3,answered:4}),document:{createElement:el},window:{BTRewards:{level:()=>({number:7})},ArenaNav:{back:()=>returned++}},period:'weekly',
 ranked:()=>records,readBest:()=>2,loadBest:()=>Promise.resolve(),
 btn:(title,action)=>{const b=el('button');b.textContent=title;b.click=action;return b;},
 open:()=>{detailsBox=el();return detailsBox;}};
vm.createContext(detailsCtx);vm.runInContext(app.slice(app.indexOf('function publicAnswerCount('),app.indexOf('// Rank history is a client-observed'))+'\n'+detailSrc+'\nplayerDetails("u4");',detailsCtx);
const detail=detailsBox.children[0],stats=detail.children.at(-1),actions=detailsBox.children[1];
assert.equal(detail.className,'arena-player-detail');
assert.equal(actions.className,'arena-detail-actions');
assert.equal(stats.children[2].children[0].textContent,'87.5%');
assert.equal(stats.children[2].children[1].textContent,'Accuracy');
assert.equal(stats.children[3].children[0].textContent,'4');
assert.equal(stats.children[4].children[0].textContent,'2');
assert.equal(detailsCtx.playerAccuracy(records.at(-1)),'75%','Own card includes personal totals');
assert.equal(detailsCtx.answerAccuracy(0,0),'0%');
assert.equal(detailsCtx.answerAccuracy(2,3),'66.7%');
assert.equal(detailsCtx.answerAccuracy(3,3),'100%');
assert.equal(detailsCtx.answerAccuracy(0,5),'0%');
assert.equal(detailsCtx.answerAccuracy(12,10),'100%');
assert.equal(detailsCtx.publicAnswerCount({outletAnswers:{Matara:4,Galle:6}}),10);
assert.equal(detailsCtx.publicAnswerCount({dailyActivity:{'2026-11-25':2}}),2);
assert.ok(app.includes("answerAccuracy(totals.correct,totals.answered),'Accuracy','answered'"));
assert.ok(app.includes('Please contact admin.'));
assert.ok(!app.includes('Please contact Udaya.'));
assert.match(css,/\.arena-level-badge\{[^}]*height:19px!important/);
actions.children[0].click();assert.equal(returned,1);
assert.match(css,/justify-content:flex-end/);

assert.ok(css.includes('arenaFirstGlow 1.9s ease-in-out'),'first-place glow is exactly 1.9s');
assert.ok(css.includes('arenaFirstSweep 2.7s ease-in-out'),'first-place sweep is exactly 2.7s');
assert.ok(css.includes('.pg-podium>.pg-podium-item strong{'),'podium name rule exists');
assert.ok(css.includes('white-space:normal!important;overflow:visible!important'),'podium names wrap rather than clip');
assert.ok(css.includes('minmax(0,1fr) minmax(0,1.09fr) minmax(0,1fr)'),'first-place card is slightly wider');
assert.ok(css.includes('#d41420'),'Player Card uses Pizza Hut red');
assert.doesNotMatch(css.split('4.7.4 — Pizza Hut red')[1].split('4.7.12 —')[0],/#761d30|#81283b|#632030/,'no maroon in new Player Card override');
assert.ok(app.includes("manageButton.classList.add('arena-manage-action')"),'Manage gets its own class');
assert.ok(app.includes('if(admins){const manageButton='),'Manage remains admin-only');
assert.ok(css.includes('button.arena-manage-action{'),'gold Manage style exists');
assert.ok(css.includes('#efbd54'),'Manage has gold gradient');
console.log('Podium name wrapping, quicker animation, Pizza Hut red, admin-only gold Manage and prior leaderboard behavior validated.');

(async()=>{
 const manageStart=app.indexOf('async function manageUsers(){'),manageEnd=app.indexOf('async function confirmUserRemoval',manageStart);
 assert.ok(manageStart>=0&&manageEnd>manageStart);
 const manageSrc=app.slice(manageStart,manageEnd);
 let usersBox,created=0,backed=0,closed=0,removed=[];
 function node(tag='div'){
  const n=el(tag);n.isConnected=true;
  Object.defineProperty(n,'lastChild',{get:()=>n.children.at(-1)});
  return n;
 }
 const managerRoot=node(),data=[
  {uid:'u-admin',username:'Manager',outlet:'Matara',totalPoints:99},
  {uid:'u-reserved',username:'Udaya',outlet:'Tangalle',totalPoints:88},
  {uid:'u-player',username:'Player One',outlet:'Matara',totalPoints:77},
  {uid:'u-otheradmin',username:'Other Admin',outlet:'Galle',totalPoints:66},
  {uid:'u-player2',username:'Player Two',outlet:'Tangalle',totalPoints:55}
 ];
 const ctx={admins:true,user:{uid:'u-admin'},root:managerRoot,db:{},document:{createElement:node},
  RESERVED:new Set(['udaya','indika']),norm:x=>String(x||'').trim().toLowerCase(),
  open:()=>{usersBox=node();return usersBox},adminCreateUser:()=>created++,adminPanel:()=>backed++,close:()=>closed++,
  confirmUserRemoval:p=>removed.push(p.uid),errorMessage:()=> 'error',
  btn:(title,handler)=>{const b=node('button');b.textContent=title;b.click=handler;return b;},
  F:{collection:()=>({}),query:()=>({}),limit:()=>250,doc:(_db,_collection,uid)=>uid,
   getDocs:async()=>({docs:data.map(({uid,...d})=>({id:uid,data:()=>d}))}),
   getDoc:async uid=>({exists:()=>uid==='u-admin'||uid==='u-otheradmin'})}
 };
 vm.createContext(ctx);await vm.runInContext(manageSrc+'\nmanageUsers();',ctx);
 const find=n=>usersBox.children.find(x=>x.className===n);
 const footer=find('pg-users-footer'),search=find('pg-users-search'),list=find('pg-users-scroll');
 assert.equal(managerRoot.classList.contains('arena-manage-users-layout'),true);
 assert.equal(usersBox.children.at(-1),footer);
 assert.deepEqual(Array.from(footer.children,b=>b.textContent),['Back','Create User','Close']);
 footer.children.forEach(b=>b.click());assert.deepEqual([created,backed,closed],[1,1,1]);
 assert.equal(list.children.length,5);
 for(const row of list.children)assert.equal(row.children[0].children.length,1,'Each account shows only its username and outlet');
 assert.deepEqual(Array.from(list.children[0].lastChild.children,b=>b.textContent),['Change outlet','Reset scores','PROTECTED']);
 assert.deepEqual(Array.from(list.children,r=>!!r.lastChild.lastChild.disabled),[true,true,false,true,false]);
 search.value='  MATARA ';search.input();
 assert.equal(list.children.length,2);assert.equal(list.children[0].lastChild.lastChild.textContent,'PROTECTED');
 assert.equal(list.children[1].lastChild.lastChild.textContent,'DELETE');list.children[1].lastChild.lastChild.click();
 assert.deepEqual(removed,['u-player']);
 search.value='player two';search.input();assert.equal(list.children.length,1);assert.match(list.children[0].children[0].children[0].textContent,/Player Two/);
 search.value='nothing matches';search.input();assert.equal(list.children[0].className,'pg-empty');
 search.value='';search.input();assert.equal(list.children.length,5);
 console.log('Manage Users: fixed footer actions, search by username/outlet, and existing protection rules verified.');
})().catch(err=>{console.error(err);process.exitCode=1;});

assert.ok(css.includes('4.7.12 — share the actual leaderboard'));
assert.ok(css.includes('linear-gradient(180deg,#21191b 0%,#181416 100%)'));
assert.ok(css.includes('linear-gradient(90deg,#493034,#322629)'));
assert.ok(css.includes('linear-gradient(90deg,#0b8f32,#2fdb53,#b1ff54)'));
