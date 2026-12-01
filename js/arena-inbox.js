/* Device-local inbox and last confirmed standings for the signed-in player. */
(function(global){
 'use strict';
 function open(uid,storage){
  const key='bt-arena-inbox-v1:'+uid;
  let state={items:[]};
  function refresh(){try{const saved=JSON.parse(storage.getItem(key));if(Array.isArray(saved?.items)){state=saved;state.items=state.items.slice(0,50);}}catch(_){}}
  refresh();
  function save(){try{storage.setItem(key,JSON.stringify(state));}catch(_){}}
  function add(id,text,mascot,at=Date.now()){
   refresh();
   if(state.items.some(item=>item.id===id))return;
   state.items.push({id,text,mascot,at,unread:true});
   state.items.sort((a,b)=>b.at-a.at);state.items.length=Math.min(state.items.length,50);save();
  }
  function observe(next,away,change){
   refresh();
   const old=state.standings;
   let personal=null;
   if(old){
    for(const [group,leaders] of Object.entries(next.leaders)){
     const weekly=group.startsWith('Weekly');
     if(weekly&&old.week!==next.week)continue;
     const before=old.leaders[group]||[];
     const identity=entries=>JSON.stringify(entries.map(v=>v.id).sort());
     if(identity(before)!==identity(leaders)){
      const message=leaders.length?group+' first place: '+leaders.map(v=>v.name).join(' & ')+'.':group+' now has no scoring leader.';
      add(crypto.randomUUID(),message,'pizza-crown.png');
     }
    }
    const changes=[];
    if(old.epoch===next.epoch){
     for(const period of ['weekly','alltime']){
      if(period==='weekly'&&old.week!==next.week)continue;
      const before=old.ranks[period],after=next.ranks[period];
      if(!after)continue;
      const event=before?change(before,after):after===1?change(2,1):null;
      if(event)changes.push({...event,period});
     }
    }
    if(away){
     for(const event of changes)add(crypto.randomUUID(),(event.period==='weekly'?'Weekly':'All-time')+' leaderboard: '+event.text,event.mascot);
    }else{
     personal=changes.find(e=>e.kind==='champion')||changes.find(e=>e.kind==='dethroned')||changes[0]||null;
    }
   }
   state.standings=next;save();return personal;
  }
  function version(current,available){
   refresh();
   if(available)add('release:'+available,'BT Exam '+available+' is available.','pizza-update.png');
   else if(state.version&&current!==state.version)add('release:'+current,'BT Exam was updated to '+current+'.','pizza-update.png');
   state.version=current;save();
  }
  function markRead(){
   refresh();if(!state.items.some(item=>item.unread))return;
   for(const item of state.items)delete item.unread;
   save();
  }
  return {uid,markRead,items:()=>{refresh();return state.items;},add,observe,version};
 }
 global.ArenaInbox={open};
})(window);
