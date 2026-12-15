/* BT Exam Prep — versioned offline shell; PNGs cached without altering image pixels. */
const CACHE = 'bt-exam-board-v4738-20261203-rounded-bt-icons';
const CORE = ["./images/mascot/pizza-dance.png","./images/flags/lk.png","./images/flags/england.png","./images/mascot/home-study.png","./images/mascot/home-questions.png","./study/content/si.json?v=4.7.20","./","./index.html","./manifest.json","./firebase-config.js","./js/bt-spark.js","./js/bt-rewards.js?v=4.7.38","./js/pizza-reference.js?v=4.7.18","./css/pizza-reference.css?v=3.9","./css/pizza-arena-v40.css?v=4.0.1","./css/player-card-v42.css?v=4.2.0","./js/account-profile-save.js?v=4.7.38","./study/lesson-player.css?v=4.7.31","./study/lesson-art.js?v=4.7.17","./study/lesson-player.js?v=4.7.37","./js/arena-inbox.js?v=4.7.32","./js/arena-navigation-ranks.js?v=4.7.17","./css/arena-polish-v43.css?v=4.7.38","./study/content/training.json?v=4.7.20","./study/content/values.json","./study/content/handbook.json","./js/assessment-practice.js?v=4.7.36","./css/assessment-practice.css?v=4.7.10","./assessments/si-part-1.json","./assessments/si-part-2.json","./assessments/si-part-3.json","./assessments/si-part-4.json","./assessments/proposed-answers.json","./css/questions-v477.css?v=4.7.38","./css/press-feedback-v477.css?v=4.7.16","./js/press-feedback-v477.js?v=4.7.7","./assessments/bt-oct-2025.json","./assessments/las-2025.json","./assessments/las-jan-2026.json","./css/pizza-game.css?v=4.7.36","./css/pizza-v34.css","./css/pizza-v36.css","./version.json","./images/arena/mascot-champion.png","./images/arena/atlas.png","./images/arena/chalk-food-v45.png?v=4.7.35","./images/arena/stat-points.png?v=4.7.35","./images/arena/stat-correct.png?v=4.7.35","./images/arena/stat-answered.png?v=4.7.35","./images/arena/leaderboard-trophy.png","./images/arena/header-bell.png","./images/arena/header-user.png","./images/arena/mascot-avatar.png","./images/default-avatar.png","./images/udaya-saman.jpg","./images/mascot/pizza-sync-paused.png","./images/mascot/pizza-sync-saving.png","./images/mascot/pizza-sync-saved.png","./images/mascot/pizza-timeout.png","./images/mascot/pizza-rank-down.png","./images/mascot/pizza-chasing-crown.png","./images/mascot/pizza-correct.png","./images/mascot/pizza-wrong.png","./images/mascot/pizza-timer.png","./icons/icon-192.png"];
// Pre-cache the authentication and Firestore modules for reopening a saved session offline.
const SDK = [
 "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js",
 "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js",
 "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js"
];
const EXTRA = ["./images/mascot/pizza-champ.png","./images/mascot/pizza-challenge.png","./images/mascot/pizza-crown.png","./images/mascot/pizza-monthly.png","./images/mascot/pizza-overtaken.png","./images/mascot/pizza-private.png","./images/mascot/pizza-rank-up.png","./images/mascot/pizza-update.png","./images/mascot/pizza-welcome.png","./icons/icon-512.png"];
async function fill(cache,urls,previous){
  // Prioritize essential files and limit concurrent downloads.
  let next=0;
  await Promise.all(Array.from({length:3},async()=>{while(next<urls.length){
    const path=urls[next++];
    try{
      const req=new Request(new URL(path,self.registration.scope),{cache:'reload'});
      const res=await fetch(req);
      if(res.ok)await cache.put(req,res);
      else throw Error('HTTP '+res.status);
    }catch(e){
      // Only recover the exact URL from a prior offline cache on network failure.
      for(const old of previous){const copy=await old.match(new URL(path,self.registration.scope));if(copy){await cache.put(new URL(path,self.registration.scope),copy);break}}
    }
  }}));
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 const names=(await caches.keys()).filter(n=>n.startsWith('bt-exam-')&&n!==CACHE);
 const previous=await Promise.all(names.map(n=>caches.open(n)));
 await fill(cache,CORE,previous);
 await fill(cache,SDK,previous);
 // Carry forward immutable Firebase SDK responses so an upgrade does not
 // discard a previously working offline login/runtime cache.
 for(const old of previous){
   for(const request of await old.keys()){
     const url=new URL(request.url);
     if(url.origin==='https://www.gstatic.com'&&url.pathname.startsWith('/firebasejs/13.2.0/')&&!(await cache.match(request))){
       const response=await old.match(request);
       if(response){try{await cache.put(request,response)}catch(e){/* Storage quota may be limited. */}}
     }
   }
 }
 // Secondary artwork loads after the shell, with a bounded connection count.
 await fill(cache,EXTRA.concat([
 "./study/art/steps/additions.jpg",
 "./study/art/steps/aim.jpg",
 "./study/art/steps/apology.jpg",
 "./study/art/steps/believe.jpg",
 "./study/art/steps/bill.jpg",
 "./study/art/steps/clear-pay.jpg",
 "./study/art/steps/counter-pay.jpg",
 "./study/art/steps/dessert.jpg",
 "./study/art/steps/discard.jpg",
 "./study/art/steps/drinks.jpg",
 "./study/art/steps/dry.jpg",
 "./study/art/steps/follow.jpg",
 "./study/art/steps/greet.jpg",
 "./study/art/steps/guide.jpg",
 "./study/art/steps/hand-gel.jpg",
 "./study/art/steps/handover.jpg",
 "./study/art/steps/large-pan.jpg",
 "./study/art/steps/lather.jpg",
 "./study/art/steps/listen.jpg",
 "./study/art/steps/main.jpg",
 "./study/art/steps/manager.jpg",
 "./study/art/steps/order.jpg",
 "./study/art/steps/proofer-out.jpg",
 "./study/art/steps/pull.jpg",
 "./study/art/steps/ready.jpg",
 "./study/art/steps/regular-pan.jpg",
 "./study/art/steps/rider-greet.jpg",
 "./study/art/steps/rider-intro.jpg",
 "./study/art/steps/rider-order.jpg",
 "./study/art/steps/rider-pay.jpg",
 "./study/art/steps/rider-thank.jpg",
 "./study/art/steps/rinse.jpg",
 "./study/art/steps/rotate.jpg",
 "./study/art/steps/sanitize.jpg",
 "./study/art/steps/satisfied.jpg",
 "./study/art/steps/seat.jpg",
 "./study/art/steps/shelf-life.jpg",
 "./study/art/steps/sick.jpg",
 "./study/art/steps/small-pan.jpg",
 "./study/art/steps/soap.jpg",
 "./study/art/steps/solution.jpg",
 "./study/art/steps/squeeze.jpg",
 "./study/art/steps/starters.jpg",
 "./study/art/steps/sweep.jpg",
 "./study/art/steps/temperature.jpg",
 "./study/art/steps/thanks.jpg",
 "./study/art/steps/wash.jpg",
 "./study/art/steps/wet.jpg",
 "./study/art/memory/h01-1.jpg",
 "./study/art/memory/h02-1.jpg",
 "./study/art/memory/h02-2.jpg",
 "./study/art/memory/h03-1.jpg",
 "./study/art/memory/h03-2.jpg",
 "./study/art/memory/h04-1.jpg",
 "./study/art/memory/h04-2.jpg",
 "./study/art/memory/h05-1.jpg",
 "./study/art/memory/h05-2.jpg",
 "./study/art/memory/h05-3.jpg",
 "./study/art/memory/h06-1.jpg?v=4.7.35",
 "./study/art/memory/h06-2.jpg?v=4.7.35",
 "./study/art/memory/h07-1.jpg?v=4.7.35",
 "./study/art/memory/h07-2.jpg",
 "./study/art/memory/h08-1.jpg",
 "./study/art/memory/h08-2.jpg",
 "./study/art/memory/h08-3.jpg?v=4.7.35",
 "./study/art/memory/h09-1.jpg?v=4.7.35",
 "./study/art/memory/h09-2.jpg?v=4.7.35",
 "./study/art/memory/h09-3.jpg?v=4.7.35",
 "./study/art/memory/h10-1.jpg",
 "./study/art/memory/h10-2.jpg",
 "./study/art/memory/h11-1.jpg",
 "./study/art/memory/h12-1.jpg",
 "./study/art/memory/h12-2.jpg",
 "./study/art/memory/h13-1.jpg",
 "./study/art/memory/h13-2.jpg",
 "./study/art/memory/h14-1.jpg",
 "./study/art/memory/h14-2.jpg",
 "./study/art/memory/h15-1.jpg",
 "./study/art/memory/h15-2.jpg",
 "./study/art/memory/h16-1.jpg",
 "./study/art/memory/h16-2.jpg",
 "./study/art/memory/h17-1.jpg",
 "./study/art/memory/h17-2.jpg",
 "./study/art/memory/h18-1.jpg",
 "./study/art/memory/h19-1.jpg",
 "./study/art/memory/h20-1.jpg",
 "./study/art/memory/h20-2.jpg",
 "./study/art/memory/h20-3.jpg",
 "./study/art/memory/h21-1.jpg",
 "./study/art/memory/h22-1.jpg",
 "./study/art/memory/h22-2.jpg",
 "./study/art/memory/h22-3.jpg",
 "./study/art/memory/h23-1.jpg",
 "./study/art/memory/h23-2.jpg",
 "./study/art/memory/h24-1.jpg",
 "./study/art/memory/h24-2.jpg",
 "./study/art/memory/h24-3.jpg?v=4.7.35",
 "./study/art/memory/h25-1.jpg",
 "./study/art/memory/t01-1.jpg",
 "./study/art/memory/t01-2.jpg",
 "./study/art/memory/t02-1.jpg",
 "./study/art/memory/t02-2.jpg",
 "./study/art/memory/t03-1.jpg",
 "./study/art/memory/t03-2.jpg",
 "./study/art/memory/t04-1.jpg",
 "./study/art/memory/t04-2.jpg",
 "./study/art/memory/t05-1.jpg",
 "./study/art/memory/t05-2.jpg",
 "./study/art/memory/t06-1.jpg",
 "./study/art/memory/t06-2.jpg",
 "./study/art/memory/t07-1.jpg",
 "./study/art/memory/t07-2.jpg",
 "./study/art/memory/t07-3.jpg",
 "./study/art/memory/t08-1.jpg",
 "./study/art/memory/t08-2.jpg",
 "./study/art/memory/t09-1.jpg",
 "./study/art/memory/t09-2.jpg",
 "./study/art/memory/t10-1.jpg",
 "./study/art/memory/t11-1.jpg",
 "./study/art/memory/t11-2.jpg",
 "./study/art/memory/t12-1.jpg",
 "./study/art/memory/t12-2.jpg",
 "./study/art/memory/t13-1.jpg",
 "./study/art/memory/t13-2.jpg",
 "./study/art/memory/t13-3.jpg",
 "./study/art/memory/t14-1.jpg",
 "./study/art/memory/t14-2.jpg",
 "./study/art/memory/t15-1.jpg",
 "./study/art/memory/t15-2.jpg",
 "./study/art/memory/t16-1.jpg",
 "./study/art/memory/t16-2.jpg",
 "./study/art/memory/t16-3.jpg",
 "./study/art/memory/t17-1.jpg",
 "./study/art/memory/t17-2.jpg",
 "./study/art/memory/t18-1.jpg",
 "./study/art/memory/t18-2.jpg",
 "./study/art/memory/t18-3.jpg",
 "./study/art/memory/t18-4.jpg",
 "./study/art/memory/t19-1.jpg",
 "./study/art/memory/t19-2.jpg",
 "./study/art/memory/t20-1.jpg",
 "./study/art/memory/t20-2.jpg",
 "./study/art/memory/t20-3.jpg",
 "./study/art/memory/v01-1.jpg",
 "./study/art/memory/v02-1.jpg?v=4.7.35",
 "./study/art/memory/v02-2.jpg",
 "./study/art/memory/v03-1.jpg",
 "./study/art/memory/v03-2.jpg",
 "./study/art/memory/v04-1.jpg",
 "./study/art/memory/v04-2.jpg",
 "./study/art/memory/v05-1.jpg",
 "./study/art/memory/v05-2.jpg",
 "./study/art/memory/v06-1.jpg",
 "./study/art/memory/v06-2.jpg",
 "./study/art/memory/v07-1.jpg",
 "./study/art/memory/v08-1.jpg",
 "./study/art/memory/v08-2.jpg",
 "./study/art/memory/v09-1.jpg",
 "./study/art/memory/v10-1.jpg",
 "./study/art/memory/v11-1.jpg",
 "./study/art/memory/v11-2.jpg",
 "./study/art/memory/v12-1.jpg",
 "./study/art/academy.jpg",
 "./study/art/cheese.jpg",
 "./study/art/cold-filling.jpg",
 "./study/art/h01.jpg",
 "./study/art/h02.jpg",
 "./study/art/h03.jpg",
 "./study/art/h04.jpg",
 "./study/art/h05.jpg",
 "./study/art/h06.jpg",
 "./study/art/h07.jpg",
 "./study/art/h08.jpg",
 "./study/art/h09.jpg",
 "./study/art/h10.jpg",
 "./study/art/h11.jpg",
 "./study/art/h12.jpg",
 "./study/art/h13.jpg",
 "./study/art/h14.jpg",
 "./study/art/h15.jpg",
 "./study/art/h16.jpg",
 "./study/art/h17.jpg",
 "./study/art/h18.jpg",
 "./study/art/h19.jpg",
 "./study/art/h20.jpg",
 "./study/art/h21.jpg",
 "./study/art/h22.jpg",
 "./study/art/h23.jpg",
 "./study/art/h24.jpg",
 "./study/art/h25.jpg",
 "./study/art/oven.jpg",
 "./study/art/pizza.jpg",
 "./study/art/protein.jpg",
 "./study/art/sauce.jpg",
 "./study/art/shell.jpg",
 "./study/art/t01.jpg",
 "./study/art/t02.jpg",
 "./study/art/t03.jpg",
 "./study/art/t04.jpg",
 "./study/art/t05.jpg",
 "./study/art/t06.jpg",
 "./study/art/t07.jpg",
 "./study/art/t08.jpg",
 "./study/art/t09.jpg",
 "./study/art/t10.jpg",
 "./study/art/t11.jpg",
 "./study/art/t12.jpg",
 "./study/art/t13.jpg",
 "./study/art/t14.jpg",
 "./study/art/t15.jpg",
 "./study/art/t16.jpg",
 "./study/art/t17.jpg",
 "./study/art/t18.jpg",
 "./study/art/t19.jpg",
 "./study/art/t20.jpg",
 "./study/art/taco-sauce.jpg",
 "./study/art/taco.jpg",
 "./study/art/toppings.jpg",
 "./study/art/v01.jpg",
 "./study/art/v02.jpg",
 "./study/art/v03.jpg",
 "./study/art/v04.jpg",
 "./study/art/v05.jpg",
 "./study/art/v06.jpg",
 "./study/art/v07.jpg",
 "./study/art/v08.jpg",
 "./study/art/v09.jpg",
 "./study/art/v10.jpg",
 "./study/art/v11.jpg",
 "./study/art/v12.jpg",
 "./images/achievements/correct-streak-10.png",
 "./images/achievements/correct-streak-25.png",
 "./images/achievements/correct-streak-50.png",
 "./images/achievements/centurion.png",
 "./images/achievements/first-slice.png",
 "./images/achievements/legend.png",
 "./images/achievements/master-scorer.png",
 "./images/achievements/outlet-crown.png",
 "./images/achievements/outlet-drive.png",
 "./images/achievements/outlet-elite.png",
 "./images/achievements/precision.png",
 "./images/achievements/rising-star.png",
 "./images/achievements/scholar.png",
 "./images/achievements/sharp-mind.png",
 "./images/achievements/streak-14.png",
 "./images/achievements/streak-21.png",
 "./images/achievements/streak-3.png",
 "./images/achievements/streak-7.png",
 "./images/achievements/super-student.png",
 "./images/achievements/weekly-50.png",
 "./images/achievements/weekly-elite.png",
 "./images/achievements/season-champion.png",
 "./images/achievements/daylong-reign.png",
 "./images/achievements/five-time-champion.png"
]),previous);
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();await Promise.all(names.filter(n=>n.startsWith('bt-exam-')&&n!==CACHE).map(n=>caches.delete(n)));
 await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);
 const same=url.origin===self.location.origin;
 const isSDK=url.origin==='https://www.gstatic.com'&&url.pathname.startsWith('/firebasejs/13.2.0/');
 if(!same&&!isSDK)return;
 // Do not intercept other apps hosted on this GitHub Pages origin.
 if(same&&!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 const isVersion=same&&url.pathname.endsWith('/version.json');
 const networkFirst=same&&(req.mode==='navigate'||/(index\.html|firebase-config\.js|bt-spark\.js|version\.json)$/.test(url.pathname));
 const key=isVersion?new Request(new URL('./version.json',self.registration.scope)):req;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(!networkFirst){const copy=await cache.match(key);if(copy)return copy}
  try{
    const res=await fetch(req,networkFirst?{cache:'no-store'}:undefined);
    if(res.ok){try{await cache.put(key,res.clone())}catch(e){/* Storage limits must not block an online response. */}}
    return res;
  }catch(e){return await cache.match(key)||(req.mode==='navigate'?await cache.match(new URL('./index.html',self.registration.scope)):null)||Response.error()}
 })());
});
