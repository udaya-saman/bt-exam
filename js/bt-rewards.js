/* BT Exam Prep: rewards derived from Firestore-validated progress fields. */
(function (root) {
  'use strict';
  const toDay = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value||'')) ? String(value) : null;
  const shiftDay = (date,offset) => {
    const d = new Date(date+'T00:00:00Z');
    d.setUTCDate(d.getUTCDate()+offset);
    return d.toISOString().slice(0,10);
  };
  function streak(activity, today) {
    const days=activity||{}, date=toDay(today);
    if(!date)return 0;
    let current=Number(days[date]||0)>0?date:shiftDay(date,-1);
    let count=0;
    for(let i=0;i<3650 && Number(days[current]||0)>0;i++){
      count++;current=shiftDay(current,-1);
    }
    return count;
  }
  function bestCorrectRun(events,resetAt=0){
    const ordered=events.filter(e=>e.at>resetAt).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
    let best=0,run=0;
    for(const event of ordered){
      run=event.points>0?run+1:0;
      best=Math.max(best,run);
    }
    return best;
  }
  const streakLaunch=Date.parse('2026-11-29T20:57:39+05:30');
  function streakKey(uid,reset){return 'bt-confirmed-run:'+uid+':'+reset;}
  function deviceRun(storage,uid,reset){
    try{return JSON.parse(storage.getItem(streakKey(uid,reset)))||{};}catch(_){return {};}
  }
  // Older production rules may only allow individual receipts. Track newly committed
  // answers on this device too. A gap in the transaction sequence breaks the local run.
  function recordConfirmedAnswer(storage,uid,reset,ordinal,event){
    if(event.earnedAt<streakLaunch||event.earnedAt<=reset)return;
    const old=deviceRun(storage,uid,reset);
    if(ordinal<=(old.ordinal||0))return;
    const consecutive=ordinal===old.ordinal+1&&event.earnedAt>=old.at;
    const run=event.points>0?(consecutive?old.run+1:1):0;
    const value={ordinal,at:event.earnedAt,run,best:Math.max(old.best||0,run)};
    try{storage.setItem(streakKey(uid,reset),JSON.stringify(value));}catch(_){}
  }
  function scopedCorrectRun(events,activity,start,firstDay,reset,fromCache){
    if(!fromCache)return bestCorrectRun(events,start-1);
    // A partial offline day can omit an incorrect answer. Join only complete days.
    const byDay=new Map();
    for(const event of events){
      if(event.at<=reset||event.day<firstDay)continue;
      if(!byDay.has(event.day))byDay.set(event.day,[]);
      byDay.get(event.day).push(event);
    }
    let run=0,best=0;
    for(const date of Object.keys(activity).filter(d=>d>=firstDay).sort()){
      const batch=byDay.get(date)||[];
      if(batch.length!==activity[date]){run=0;continue;}
      batch.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
      for(const event of batch){
        if(event.at<start)continue;
        run=event.points>0?run+1:0;best=Math.max(run,best);
      }
    }
    return best;
  }
/* Replay confirmed leaderboard changes at their commit times. Calendar weeks
   close at Monday 00:00 in Colombo. Ties follow the player leaderboard. */
function championshipRecord(uid, baseline, changes, start, now, reset = 0) {
  const day = 86400000, offset = 330 * 60000;
  const result = { weeklyWins: 0, daylongReign: false };
  if (!uid || !start || now < start || now <= reset) return result;
  const standings = new Map(baseline);
  const events = [...changes].sort((a, b) => a.at - b.at);
  const monday = new Date(start + offset);
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  let boundary = monday.getTime() - offset + 7 * day;
  let since = null, i = 0;

  function leads(score) {
    const own = score(standings.get(uid));
    if (!(own > 0)) return false;
    for (const row of standings.values()) if (score(row) > own) return false;
    return true;
  }
  function updateLeader(at) {
    if (leads(row => row?.totalPoints || 0)) {
      if (since === null) since = Math.max(at, reset);
    } else since = null;
  }
  function advance(to) {
    if (since !== null && to - since > day) result.daylongReign = true;
    while (boundary <= to) {
      const key = new Date(boundary - 7 * day + offset).toISOString().slice(0, 10);
      if (boundary > reset && leads(row => row?.weeklyPoints?.[key] || 0)) result.weeklyWins++;
      boundary += 7 * day;
    }
  }
  updateLeader(start);
  while (i < events.length && events[i].at <= now) {
    const time = events[i].at;
    advance(time);
    do {
      const change = events[i++];
      if (change.next) standings.set(change.uid, change.next);
      else standings.delete(change.uid);
    } while (i < events.length && events[i].at === time);
    updateLeader(time);
  }
  advance(now);
  result.nextCheck=since!==null&&!result.daylongReign?Math.min(boundary,since+day+1):boundary;
  return result;
}

  function achievements(profile,today,weekKey,outletCrown=false){
    const p=profile||{},points=Math.max(0,Number(p.totalPoints||0)),correct=Math.max(0,Number(p.correctAnswers||0));
    const currentStreak=streak(p.dailyActivity||{},today);
    const weeklyPoints=Math.max(0,Number(p.weeklyPoints?.[weekKey]||0));
    const outletAnswers=(p.outlet && p.outlet!=='Other') ? Math.max(0,Number(p.outletWeeklyAnswers?.[weekKey+'__'+p.outlet]||0)) : 0;
    const a=[
      ['first-slice','🍕','First Slice',100,points],
      ['rising-star','🌟','Rising Star',1500,points],
      ['legend','🏆','Pizza Legend',10000,points],
      ['sharp-mind','🎯','Sharp Mind',50,correct],
      ['super-student','📘','Super Student',500,correct],
      ['centurion','💯','100 Correct Club',100,correct],
      ['streak-3','🔥','3-Day Streak',3,currentStreak],
      ['streak-7','⚡','7-Day Streak',7,currentStreak],
      ['streak-14','👑','14-Day Streak',14,currentStreak],
      ['weekly-50','🚀','Weekly Warrior',2000,weeklyPoints],
      ['outlet-drive','🍕','Outlet Challenger',25,outletAnswers],
      ['outlet-crown','👑','Crown Squad',1,outletCrown?1:0],
      ['master-scorer','🏆','Master Scorer',15000,points],
      ['scholar','🎓','Arena Scholar',750,correct],
      ['streak-21','🔥','21-Day Streak',21,currentStreak],
      ['weekly-elite','🚀','Weekly Elite',3000,weeklyPoints],
      ['outlet-elite','🏁','Outlet Captain',40,outletAnswers],
      ['precision','🎯','Precision Club',1000,correct],
      ...[10,25,50].map(n=>['correct-streak-'+n,'🎯',n+' Correct in a Row',n,Number(p.bestCorrectRun||0)]),
      ['season-champion','🏆','Season Champion',1,p.weeklyWins||0],
      ['daylong-reign','⌛','Daylong Reign',1,p.daylongReign?1:0],
      ['five-time-champion','👑','Five-Crown Legend',5,p.weeklyWins||0]
    ];
    return a.map(([id,icon,label,target,current])=>{
      const unlocked=current>=target;
      // Rounded progress must never look completed while the target is still locked.
      return {id,icon,label,target,current,unlocked,
        percent:unlocked?100:Math.min(99,Math.max(0,Math.round(100*current/target)))};
    });
  }
  // Each requirement applies to the transition FROM the current level.
  // 1–9: 500; 10–24: 1,000; 25–49: 1,500; 50–99: 2,000.
  // From 100: fifty-level bands, starting at 2,500 and increasing 500 per band.
  // Levels are derived from lifetime points; no stored scores or records are changed.
  function level(points){
    const raw=Number(points);
    const score=Number.isFinite(raw)?Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Math.floor(raw))):0;
    let number=1, start=0;

    function result(required){
      const current=score-start;
      const next=start+required;
      // Rounded display cannot report 100% before crossing the next level.
      const percent=Math.min(99,Math.max(0,Math.round(current/required*100)));
      return {number,points:score,next,current,percent,required,remaining:required-current,start};
    }

    for(const [end,required] of [[10,500],[25,1000],[50,1500],[100,2000]]){
      const bandCost=(end-number)*required;
      if(score-start<bandCost){
        const completed=Math.floor((score-start)/required);
        number+=completed;start+=completed*required;
        return result(required);
      }
      start+=bandCost;number=end;
    }

    let end=150,required=2500;
    // Whole-band arithmetic avoids looping through individual levels.
    while(score-start>=(end-number)*required){
      start+=(end-number)*required;number=end;
      end+=50;required+=500;
    }
    const completed=Math.floor((score-start)/required);
    number+=completed;start+=completed*required;
    return result(required);
  }
  function season(date){
    const iso=toDay(date);if(!iso)return null;
    const current=new Date(iso+'T00:00:00Z');
    const weekday=(current.getUTCDay()+6)%7;
    const start=shiftDay(iso,-weekday),end=shiftDay(start,6);
    return {start,end,daysRemaining:7-weekday};
  }
  root.BTRewards={championshipRecord,streakLaunch,deviceRun,recordConfirmedAnswer,bestCorrectRun,scopedCorrectRun,achievements,streak,level,season,shiftDay};
})(typeof window!=='undefined'?window:globalThis);
