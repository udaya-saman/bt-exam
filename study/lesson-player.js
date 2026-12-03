/* Pizza Arena Study — source-grounded lessons (offline-first, no ranking changes). */
(function(global){
 'use strict';
 const FILES=['training.json','values.json','handbook.json'];
 const BASE='./study/content/';
 const KEY='pizza-arena-study-done-v2';
 const categories={
   training:{title:'Operations & Training',label:'Key Standards & Information',icon:'🍕',description:'Service, food safety, products, times and procedures'},
   values:{title:'Gamma Values & Policies',label:'RIIT & Company Policies',icon:'🏅',description:'Values, ethics, teamwork and workplace policies'},
   handbook:{title:'Employee Handbook',label:'Workplace & Employee Guide',icon:'📘',description:'Employment, welfare, development and safety'}
 };
 let lessons=[],byId=new Map(),ready=false,loading=null,current=null,scope='all',term='';
 let translations={},lessonSinhala=false;
 let done={};
 try{done=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(_){done={};}
 const $=(id)=>document.getElementById(id);
 const make=(tag,className,text)=>{
   const node=document.createElement(tag);if(className)node.className=className;
   if(text!==undefined)node.textContent=String(text);return node;
 };
 function append(parent,...children){parent.append(...children);return parent;}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(done));}catch(_){}}
 function safeLesson(d,source){
   if(!d||d.schemaVersion!==1||d.verified!==true||d.sourceId!==source||
      !Array.isArray(d.lessons)||d.lessons.length===0)throw Error('Invalid curriculum for '+source);
   for(const lesson of d.lessons){
     if(lesson.sourceId!==source||typeof lesson.id!=='string'||!lesson.title||
        !lesson.pages||!Array.isArray(lesson.sections)||lesson.sections.length===0)throw Error('Incomplete lesson');
     for(const section of lesson.sections){
       if(!section.heading||!section.body||!Array.isArray(section.keyPoints))throw Error('Incomplete lesson section');
     }
   }
   return d.lessons;
 }
 async function load(){
   if(ready)return lessons;
   if(loading)return loading;
   loading=(async()=>{
     const files=await Promise.all(FILES.map(async(name)=>{
       const response=await fetch(BASE+name+(name==='training.json'?'?v=4.7.20':''),{cache:'default'});
       if(!response.ok)throw Error('Could not load '+name);
       return response.json();
     }));
     try{
       const response=await fetch(BASE+'si.json?v=4.7.20');
       if(response.ok)translations=await response.json();
     }catch(_){/* English lessons remain available if the translation file is offline. */}
     const combined=files.flatMap((file,i)=>safeLesson(file,FILES[i].replace('.json','')));
     const ids=new Set();
     for(const lesson of combined){if(ids.has(lesson.id))throw Error('Duplicate lesson');ids.add(lesson.id);}
     lessons=combined;byId=new Map(lessons.map(l=>[l.id,l]));ready=true;
     return lessons;
   })().catch(err=>{loading=null;throw err});
   return loading;
 }
 function sourceName(lesson){
   return lesson.sourceId==='training'?'Pizza Hut Training Booklet-2.pdf':
     lesson.sourceId==='values'?'Gamma Values and Policies.pdf':'Employee Handbook Final.pdf';
 }
 function iconFor(art){
   return {riit:'🤝',values:'⭐',policy:'🛡️',history:'🍕',service:'🏆',safety:'✅',
     temperature:'🌡️',time:'⏱️',food:'🍽️',training:'📖',handbook:'📘'}[art]||'📚';
 }
 function completion(){
   const count=lessons.filter(l=>done[l.id]===true).length;
   return {count,total:lessons.length,percent:lessons.length?Math.round(100*count/lessons.length):0};
 }
 function userSelection(){
   const main=$('study-app');if(!main)return null;
   $('study-select').scrollTop=0;main.replaceChildren();main.className='pa-study';
   return main;
 }
 function navBar(root, destination){
   const nav=make('nav','questions-library-nav');
   if(destination==='library')nav.classList.add('pa-lesson-nav');
   const back=make('button','questions-library-back pa-study-home','← Home');back.type='button';
   back.onclick=()=>global.showScreen('home');
   nav.append(back);
   if(destination){
     const lesson=destination==='lesson';
     const link=make('button','questions-library-back pa-study-back',lesson?'← Lesson':'All lessons');
     link.type='button';link.onclick=lesson?()=>openLesson(current):library;nav.append(link);
   }
   const brand=make('span','questions-nav-brand','PIZZA ARENA');
   const trophy=make('img');trophy.src='./images/arena/leaderboard-trophy.png';trophy.alt='';brand.prepend(trophy);
   nav.append(brand);root.append(nav);
 }
 function emptyState(root,msg){
   const block=make('div','pa-study-error');
   append(block,make('strong','', 'Lessons unavailable'),make('p','',msg),
     make('p','', 'Please reconnect and reopen Study. Existing quiz progress is unchanged.'));
   root.append(block);
 }
 function titleCard(root){
   const hero=make('section','pa-study-hero');
   const text=make('div','pa-study-hero-text');
   append(text,make('div','pa-study-eyebrow','GAMMA TRAINING ACADEMY'),
     make('h1','', 'Study Academy'),
     make('p','', 'Choose a lesson, study its picture, then test what you remember.'));
   const image=global.PizzaStudyArt?.image('Study and training','Learning','academy','pa-study-topic-cover')||make('div','pa-study-step-id','STUDY');
   append(hero,text,image);root.append(hero);
 }
 function controls(root){
   const bar=make('div','pa-study-controls');
   const search=make('input','pa-study-search');
   search.type='search';search.placeholder='Search topics, standards or policies…';search.autocomplete='off';
   search.setAttribute('aria-label','Search study lessons');
   search.value=term;search.addEventListener('input',()=>{term=search.value.trim().toLocaleLowerCase();renderCards();});
   const filters=make('div','pa-study-filters');
   for(const [key,label] of [['all','All lessons'],...Object.entries(categories).map(([id,c])=>[id,c.title])]){
     const button=make('button','pa-study-filter',label);button.type='button';
     button.dataset.scope=key;button.setAttribute('aria-pressed',String(scope===key));
     button.onclick=()=>{scope=key;for(const btn of filters.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn===button));renderCards();};
     filters.append(button);
   }
   append(bar,search,filters);root.append(bar);
 }
 function metric(root){
   const {count,total,percent}=completion();
   const card=make('div','pa-study-progress');
   const top=make('div','pa-study-progress-top');
   append(top,make('strong','',count+' of '+total+' lessons completed'),
     make('span','',percent+'%'));
   const track=make('div','pa-study-progress-track');
   const fill=make('span','pa-study-progress-fill');fill.style.width=percent+'%';
   track.append(fill);append(card,top,track);root.append(card);
 }
 let listNode=null;
 function renderCards(){
   if(!listNode)return;listNode.replaceChildren();
   const filtered=lessons.filter(lesson=>{
     if(scope!=='all'&&lesson.sourceId!==scope)return false;
     if(!term)return true;
     return [lesson.title,lesson.summary,sourceName(lesson),
       ...lesson.sections.flatMap(s=>[s.heading,s.body,...s.keyPoints])].join(' ').toLocaleLowerCase().includes(term);
   });
   if(!filtered.length){listNode.append(make('p','pa-study-noresults','No lessons matched your search.'));return;}
   for(const [group,cat] of Object.entries(categories)){
     const items=filtered.filter(l=>l.sourceId===group);
     if(!items.length)continue;
     const section=make('section','pa-study-group');
     const header=make('div','pa-study-group-head');
     const title=make('h2','',cat.icon+' '+cat.title);
     const description=make('p','',cat.description);
     append(header,title,description);section.append(header);
     const grid=make('div','pa-study-cards');
     for(const lesson of items){
       const card=make('button','pa-study-card');card.type='button';
       card.dataset.art=lesson.art||'training';
       const top=make('span','pa-study-card-top');
       append(top,global.PizzaStudyArt.image(lesson.title,'',lesson.id,'pa-study-card-picture'),
         make('span','pa-study-card-state',done[lesson.id]?'✓ Learned':'Start →'));
       const name=make('strong','pa-study-card-name',lesson.title);
       const summary=make('small','pa-study-card-desc',lesson.summary);
       append(card,top,name,summary);
       card.onclick=()=>openLesson(lesson.id);
       grid.append(card);
     }
     section.append(grid);listNode.append(section);
   }
 }
 function library(){
   global.ArenaNav?.visit('study:library',library);
   current=null;const root=userSelection();if(!root)return;
   navBar(root);titleCard(root);metric(root);controls(root);
   listNode=make('div','pa-study-library');root.append(listNode);renderCards();
   const review=make('button','pa-study-qa-link','Questions and answers');
   review.type='button';review.onclick=studyQuestions;root.append(review);

 }
 async function studyQuestions(){
   global.ArenaNav?.visit('study:questions-and-answers',studyQuestions);
   const root=userSelection();navBar(root,'library');
   const title=make('h1','pa-revision-title','Questions and answers');
   const list=make('section','pa-study-qa');
   list.append(make('p','pa-study-copy','Loading questions…'));root.append(title,list);
   try{
     const items=await global.BTAssessmentPractice.getStudyQuestions();
     if(!list.isConnected)return;
     function render(si){
       title.textContent=si?'ප්‍රශ්න සහ පිළිතුරු':'Questions and answers';
       const expanded=new Set([...list.querySelectorAll('details[open]')].map(el=>el.dataset.row));
       list.replaceChildren();list.lang=si?'si':'en';
       for(const item of items){
         const detail=make('details');detail.dataset.row=String(item.row);detail.open=expanded.has(detail.dataset.row);
         detail.append(make('summary','',si?item.siQ:item.q));
         const choices=si?item.siOpts:item.opts;
         if(choices.length){
           const options=make('ol');options.type='A';
           for(const choice of choices)options.append(make('li','',choice));
           detail.append(options);
         }
         detail.append(make('p','',si?item.answer.siSuggested:item.answer.suggested));
         if(item.answer.note){const note=make('small','',item.answer.note);note.lang='en';detail.append(note);}
         list.append(detail);
       }
     }
     const language=make('div','pa-study-language');language.append(languageButton(render));
     list.before(language);render(false);
   }catch{
     list.replaceChildren(make('p','pa-study-copy','Could not load questions and answers.'));
     const retry=make('button','pa-study-qa-link','Try again');retry.onclick=studyQuestions;list.append(retry);
   }
 }
 const illustratedSteps={
 "t04": [
  [
   "greet",
   "guide",
   "counter-pay",
   "seat",
   "drinks"
  ],
  [
   "starters",
   "main",
   "additions",
   "bill",
   "thanks"
  ]
 ],
 "t05": [
  [
   "greet",
   "seat",
   "order",
   "drinks",
   "starters",
   "main"
  ],
  [
   "follow",
   "additions",
   "dessert",
   "clear-pay"
  ]
 ],
 "t06": [
  [
   "greet",
   "counter-pay",
   "seat",
   "main",
   "satisfied",
   "thanks"
  ],
  [
   "greet",
   "guide",
   "counter-pay",
   "handover",
   "thanks"
  ]
 ],
 "t07": [
  null,
  [
   "believe",
   "listen",
   "apology",
   "solution",
   "thanks"
  ],
  [
   "apology",
   "solution",
   "manager",
   "satisfied"
  ]
 ],
 "t09": [
  [
   "wash",
   "sanitize",
   "rotate",
   "temperature",
   "sick"
  ]
 ],
 "t14": [
  null,
  [
   "rider-greet",
   "rider-intro",
   "rider-order",
   "rider-pay",
   "rider-thank"
  ]
 ],
 "t16": [
  [
   "small-pan",
   "regular-pan",
   "large-pan"
  ],
  [
   "proofer-out",
   "ready",
   "discard",
   "shelf-life"
  ]
 ],
 "t18": [
  null,
  null,
  [
   "pull",
   "aim",
   "squeeze",
   "sweep"
  ]
 ],
 "h22": [
  null,
  [
   "wet",
   "soap",
   "lather",
   "rinse",
   "dry",
   "hand-gel"
  ]
 ],
 "h24": [
  null,
  [
   "pull",
   "aim",
   "squeeze",
   "sweep"
  ]
 ]
};
 function mnemonic(section,id,sectionIndex){
   const box=make('div','pa-study-memory');
   const scenes=illustratedSteps[id]?.[sectionIndex];
   const kitchen=id==='h18'||id==='h19';
   const staged=!!scenes||kitchen;
   const flow=make('ol','pa-study-bullets'+(staged?' pa-study-stages':''));
   if(staged&&section.keyPoints.length<4)flow.classList.add('pa-study-short-sequence');
   for(const [i,point] of section.keyPoints.entries()){
     const item=make('li');
     if(scenes){
       const image=make('img','pa-study-illustration');
       image.src='./study/art/steps/'+scenes[i]+'.jpg';image.alt='';image.width=384;image.height=256;
       image.loading='lazy';image.decoding='async';item.append(image);
     }else if(kitchen)item.append(global.PizzaStudyArt.image(point,section.heading,id,'pa-study-illustration',i));
     if(staged){
       const prefix=point.match(/^(\d+)\.\s*/);
       if(prefix){item.value=Number(prefix[1]);item.dataset.number=prefix[1];}
     }
     item.append(make('span','',point.replace(/^\d+\.\s*/,'')));flow.append(item);
   }
   box.append(flow);return box;
 }
 function languageButton(onChange,active=false){
   const button=make('button','translate-btn',active?'English':'සිංහල');button.type='button';
   button.classList.toggle('active',active);
   button.setAttribute('aria-pressed',String(active));
   button.onclick=()=>{
     const active=button.classList.toggle('active');
     button.textContent=active?'English':'සිංහල';
     button.setAttribute('aria-pressed',String(active));onChange(active);
   };
   return button;
 }
 const refreshedMemoryArt=new Set(['h06-1','h06-2','h07-1','h08-3','h09-1','h09-2','h09-3','h24-3','v02-1']);
 function memoryImage(id,index,heading,className){
   const image=make('img',className);
   const key=id+'-'+(index+1);
   image.src='./study/art/memory/'+key+'.jpg'+(refreshedMemoryArt.has(key)?'?v=4.7.35':'');
   image.width=480;image.height=320;image.alt=heading;image.decoding='async';
   return image;
 }
 function setReaderNavigation(root,sinhala,revision){
   root.querySelector('.pa-study-home').textContent=sinhala?'← මුල් පිටුව':'← Home';
   root.querySelector('.pa-study-back').textContent=revision?(sinhala?'← පාඩම':'← Lesson'):(sinhala?'සියලු පාඩම්':'All lessons');
 }
 function renderSection(section,art,index,id,english){
   const block=make('section','pa-study-section');
   const header=make('div','pa-study-section-title');
   append(header,make('span','pa-study-step-id',(lessonSinhala?'පියවර ':'STEP ')+(index+1)),
     make('h3','',section.heading));block.append(header);
   block.append(make('p','pa-study-copy',section.body));
   if(section.keyPoints.length){
     const visual=mnemonic(section,id,index);if(visual)block.append(visual);
   }
   if(english.memoryTip){
     const tip=make('div','pa-study-tip');
     const button=make('button','pa-study-tip-toggle',lessonSinhala?'💡 මතක ඉඟිය':'💡 Memory trick');
     button.type='button';button.setAttribute('aria-expanded','false');
     const detail=make('div','pa-study-tip-detail');detail.hidden=true;
     const picture=memoryImage(id,index,section.heading,'pa-study-tip-picture');picture.loading='lazy';
     const value=make('p','pa-study-tip-value',section.memoryTip);value.lang=lessonSinhala?'si':'en';
     const row=make('div','pa-study-tip-header');row.append(button);
     const copy=translations[id]?.sections[index];
     let language;
     if(copy?.memoryTip){
       language=languageButton(active=>{
         value.textContent=active?copy.memoryTip:english.memoryTip;
         value.lang=active?'si':'en';
         picture.alt=active?copy.heading:english.heading;
       },lessonSinhala);
       language.hidden=true;row.append(language);
     }
     detail.id='memory-'+id+'-'+index;button.setAttribute('aria-controls',detail.id);
     append(detail,picture,value);
     button.onclick=()=>{
       detail.hidden=!detail.hidden;
       if(language)language.hidden=detail.hidden;
       button.setAttribute('aria-expanded',String(!detail.hidden));
     };
     append(tip,row,detail);block.append(tip);
   }
   return block;
 }
 function revision(id){
 lessonSinhala=false;
 const lesson=byId.get(id);if(!lesson)return;
 const cards=lesson.sections.flatMap((section,sectionIndex)=>section.keyPoints.map((_,i)=>({sectionIndex,i})));
 if(!cards.length)return;
 global.ArenaNav?.visit('study:revision:'+id,()=>revision(id));
 const root=userSelection();navBar(root,'lesson');
 const title=make('h1','pa-revision-title');
 const titleRow=make('div','pa-revision-header');titleRow.append(title);
 if(translations[id])titleRow.append(languageButton(active=>{lessonSinhala=active;render();},lessonSinhala));
 root.append(titleRow);
 const card=make('section','pa-study-section pa-revision-card');root.append(card);
 let index=0;
 function render(){
  card.replaceChildren();
  const {sectionIndex,i}=cards[index];
  const si=lessonSinhala&&translations[id];
  const copy=si||lesson,section=copy.sections[sectionIndex];
  setReaderNavigation(root,si,true);
  title.textContent=copy.title+' · '+(si?'ඉක්මන් පුනරීක්ෂණය':'Quick revision');
  title.lang=card.lang=si?'si':'en';
  const mascot=memoryImage(id,sectionIndex,section.heading,'pa-study-revision-art');
  const progress=make('small','pa-study-step-id',(index+1)+' / '+cards.length);
  const heading=make('h3','',section.heading);
  const point=section.keyPoints[i].replace(/^\d+\.\s*/,'');
  const split=point.match(/^(.{1,65}?)(?:\s+[—=]\s+|:\s+)(.+)$/);
  const words=point.split(/\s+/);
  const clue=split?split[1]+' …':words.length>=5?words.slice(0,3).join(' ')+' …':(si?'මෙම කොටසේ '+(i+1)+' වැනි කරුණ කුමක්ද?':'What is learning point '+(i+1)+' in this section?');
  const hint=make('p','pa-study-copy',clue);
  const answer=make('p','pa-study-copy',section.keyPoints[i]);answer.hidden=true;
  const reveal=make('button','pa-study-mark',si?'කරුණ පෙන්වන්න':'Reveal learning point');reveal.onclick=()=>{answer.hidden=false;reveal.hidden=true;};
  const next=make('button','pa-study-next',si?'ඊළඟ කාඩ්පත →':'Next card →');next.onclick=()=>{index=(index+1)%cards.length;render();};
  const actions=make('div','pa-study-lesson-footer pa-revision-actions');append(actions,reveal,next);
  append(card,mascot,progress,heading,hint,answer,actions);
 }
 render();
}

 function openLesson(id){
   lessonSinhala=false;
   const lesson=byId.get(id);if(!lesson)return;current=id;global.ArenaNav?.visit('study:'+id,()=>openLesson(id));
   const root=userSelection();if(!root)return;
   navBar(root,'library');
   const hero=make('div','pa-study-lesson-hero');
   const text=make('div','pa-study-lesson-intro');
   append(text,make('span','pa-study-tag',categories[lesson.sourceId].icon+' '+categories[lesson.sourceId].title),
     make('h1','',lesson.title),
     make('p','',lesson.summary));
   const art=make('div','pa-study-lesson-art');
   const cover=global.PizzaStudyArt?.image(lesson.title,lesson.sections[0]?.heading,lesson.id,'pa-study-topic-cover');if(cover)art.append(cover);
   const cue=make('p','pa-study-cue',global.PizzaStudyArt.cue(id));text.append(cue);append(hero,text,art);root.append(hero);
   const sections=make('div','pa-study-reader');
   function display(translated){
     lessonSinhala=translated;
     const copy=translated?translations[id]:lesson;
     const lang=translated?'si':'en';
     setReaderNavigation(root,translated,false);
     text.querySelector('h1').textContent=copy.title;
     text.querySelector('p').textContent=copy.summary;
     cue.textContent=translated?copy.cue:global.PizzaStudyArt.cue(id);
     text.lang=lang;sections.lang=lang;
     const category=categories[lesson.sourceId];
     const titles={training:'මෙහෙයුම් හා පුහුණුව',values:'Gamma සාරධර්ම හා ප්‍රතිපත්ති',handbook:'සේවක අත්පොත'};
     text.querySelector('.pa-study-tag').textContent=category.icon+' '+(translated?titles[lesson.sourceId]:category.title);
     if(mark)mark.textContent=translated?'✓ ඉගෙනගත් බව සලකුණු කරන්න':'✓ Mark as learned';
     prev.textContent=translated?'← පෙර පාඩම':'← Previous';
     next.textContent=translated?'ඊළඟ පාඩම →':'Next lesson →';
     revise.textContent=translated?'ඉක්මන් පුනරීක්ෂණය':'Quick revision';
     sections.replaceChildren(...lesson.sections.map((english,i)=>renderSection(copy.sections[i],lesson.art,i,id,english)));
   }
   const language=make('div','pa-study-language');if(translations[id])language.append(languageButton(display,lessonSinhala));
   root.append(language,sections);
   const footer=make('div','pa-study-lesson-footer');
   let mark=null;
   if(done[id])footer.classList.add('is-learned');
   else{
     mark=make('button','pa-study-mark','✓ Mark as learned');mark.type='button';
     mark.onclick=()=>{
       done[id]=true;save();footer.classList.add('is-learned');mark.remove();mark=null;
       (next.disabled?prev:next).focus({preventScroll:true});
     };
     footer.append(mark);
   }
   const index=lessons.findIndex(l=>l.id===id);
   const prev=make('button','pa-study-prev','← Previous');
   prev.type='button';prev.disabled=index<=0;prev.onclick=()=>openLesson(lessons[index-1].id);
   const next=make('button','pa-study-next','Next lesson →');
   next.type='button';next.disabled=index>=lessons.length-1;
   next.onclick=()=>openLesson(lessons[index+1].id);
   const revise=make('button','pa-study-next','Quick revision');revise.onclick=()=>revision(id);append(footer,prev,next,revise);root.append(footer);display(Boolean(lessonSinhala&&translations[id]));

   const screen=$('study-select');if(screen)screen.scrollTop=0;
   global.scrollTo?.({top:0,behavior:'instant'});
 }
 async function open(){
   const root=userSelection();if(!root)return;
   navBar(root);root.append(make('div','pa-study-loading','Opening the training academy…'));
   try{await load();if($('study-select')?.classList.contains('active'))library();}
   catch(err){const node=userSelection();navBar(node);emptyState(node,'The saved lesson files could not be loaded.');console.error('Study data:',err);}
 }
 global.PizzaStudyLessons={open,openLesson,getLessonCount:()=>lessons.length};
})(window);
