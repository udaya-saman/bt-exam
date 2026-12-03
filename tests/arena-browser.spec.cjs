const {test,expect}=require('@playwright/test');
// These UI fixtures supply account data locally. Keep live auth and background precaching out of their render cycle.
test.use({serviceWorkers:'block'});
test.beforeEach(async({page})=>{await page.route('https://www.gstatic.com/firebasejs/**',route=>route.abort());});
async function expectOutline(button){
 await expect(button).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(button).toHaveCSS('box-shadow','none');
 await expect(button).toHaveCSS('border-top-style','solid');
}
const widths=[320,375,430,768,1280];
async function dimensions(page,selector){
 return page.locator(selector).evaluateAll(elements=>elements.map(el=>{
  const r=el.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};
 }));
}
function noOverlap(rects,width,label){
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
  const a=rects[i],b=rects[j];
  const x=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
  const y=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
  expect(x>2&&y>2,label+' '+(i+1)+' / '+(j+1)+' overlap at '+width+'px').toBeFalsy();
 }
}
for(const width of widths){
 test('Home and question selection fit '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:820});
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
  // Firebase is intentionally blocked in these isolated visual tests. Dismiss its setup overlay.
  await page.locator('#bt-spark-root').waitFor({state:'visible',timeout:3500}).catch(()=>{});
  await page.evaluate(()=>{const overlay=document.getElementById('bt-spark-root');if(overlay)overlay.hidden=true;});
  await expect(page.locator('.arena-hero h1')).toBeVisible();
  const heroControls=page.locator('#home .arena-header-actions > button.arena-header-icon');
  await expect(heroControls).toHaveCount(2);
  await expect(heroControls.nth(0)).toHaveAttribute('aria-label','Notifications');
  await expect(heroControls.nth(1)).toHaveAttribute('aria-label','My Player Card');
  for(const control of await heroControls.all()){
    const d=await control.evaluate(el=>({w:el.offsetWidth,h:el.offsetHeight}));
    expect(d.w).toBe(d.h);await expect(control).toHaveCSS('border-top-left-radius','50%');
    await expect.poll(()=>control.locator('img').evaluate(el=>el.complete&&el.naturalWidth===96)).toBe(true);
  }
  noOverlap(await dimensions(page,'#home .arena-header-icon'),width,'Hero controls');

  const heroBefore=await page.locator('.arena-hero').evaluate(el=>el.getBoundingClientRect().height);
  await page.evaluate(()=>{document.getElementById('resume-banner').style.display='flex';});
  const heroAfter=await page.locator('.arena-hero').evaluate(el=>el.getBoundingClientRect().height);
  expect(Math.abs(heroBefore-heroAfter)).toBeLessThan(1);

  const modes=await dimensions(page,'#home .arena-path-card');
  const mascots=await dimensions(page,'#home .arena-path-mascot');
  expect(mascots).toHaveLength(2);
  for(const mascot of mascots){
   const expected=1.5*Math.min(84,Math.max(62,width*.09));
   expect(Math.abs(mascot.width-expected)).toBeLessThan(1);
   expect(Math.abs(mascot.height-expected)).toBeLessThan(1);
  }
  expect(modes).toHaveLength(2);
  noOverlap(modes,width,'Home mode cards');
  const source=await page.locator('.arena-hero-mascot img').evaluate(node=>({
   png:node.getAttribute('src')?.endsWith('.png'),width:node.naturalWidth,height:node.naturalHeight
  }));
  expect(source.png).toBe(true);
  expect(source.width).toBeGreaterThanOrEqual(200);
  await page.screenshot({path:'tests/screenshot-home-'+width+'.png',fullPage:true});
  await page.evaluate(()=>openQuestions());
  await expect(page.locator('#paper-select.active')).toBeVisible();
 await expect(page.locator('#bt-spark-dock')).toBeHidden();
  await expect(page.locator('#paper-select #questions-title')).toContainText('Your next challenge');
  await expect(page.locator('#paper-select .questions-quick-stats')).toHaveCount(0);
  await expect(page.locator('#paper-select .pa-assessment-entry')).toHaveCount(0);
  await expect(page.locator('#paper-select .questions-assessment-paper')).toHaveCount(1);
  await expect(page.locator('#paper-select.active .paper-card')).toHaveCount(7);
  await expect(page.locator('#paper-select .questions-paper')).toHaveCount(7);
  const ids=await page.locator('#paper-select [data-paper]').evaluateAll(cards=>cards.map(card=>card.dataset.paper));
  expect(ids).toEqual(['past2024','questions','paper1','paper2','paper3','assessment-practice']);
  await expect(page.locator('#paper-select .questions-paper-count, #paper-select .questions-paper-icon, #paper-select .questions-paper-action')).toHaveCount(0);
  await expect.poll(()=>page.locator('#paper-select .questions-hero-mascot').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  const columns=await page.locator('#all-question-papers').evaluate(grid=>getComputedStyle(grid).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(width<=680?1:2);
  const papers=await dimensions(page,'#paper-select .paper-card');
  noOverlap(papers,width,'Question paper cards');
  const overflow=await page.evaluate(()=>({
   document:document.documentElement.scrollWidth,viewport:innerWidth,
   selector:document.getElementById('paper-select').scrollWidth
  }));
  expect(overflow.document).toBeLessThanOrEqual(width+2);
  expect(overflow.selector).toBeLessThanOrEqual(width+2);
  await page.screenshot({path:'tests/screenshot-papers-'+width+'.png',fullPage:true});
  // Original quiz behavior remains accessible from the redesigned native buttons.
  const model=page.locator('#paper-select button[data-paper="paper1"]');
  await expect(model).toHaveAttribute('aria-label','Start Model Paper 1, 50 questions');
  await model.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#quiz.active')).toBeVisible();
  const quizLanguage=page.locator('#translate-btn');
  await expectOutline(quizLanguage);await quizLanguage.click();
  await expectOutline(quizLanguage);await quizLanguage.click();
  await expect(page.locator('#quiz-paper-label')).toContainText('Intermediate');
  await expect(page.locator('#quiz-q-info')).toHaveText('Question 1 of 50');
  await expect(page.locator('#quiz .opt-btn')).toHaveCount(4);
  await expect(page.locator('#quiz .questions-question-panel, #quiz .questions-answers-head, #quiz .questions-timer-hint')).toHaveCount(0);
  await expect(page.locator('#quiz .quiz-body > #q-text')).toBeVisible();
  await expect(page.locator('#quiz .quiz-body > .timer-row')).toBeVisible();
  await expect(page.locator('#quiz .quiz-body > #opts')).toBeVisible();
  const quizBounds=await page.locator('#quiz .quiz-body > #q-text').evaluate(el=>({
   left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right
  }));
  expect(quizBounds.left).toBeGreaterThanOrEqual(-1);
  expect(quizBounds.right).toBeLessThanOrEqual(width+1);
  noOverlap(await dimensions(page,'#quiz .opt-btn'),width,'Quiz answer choices');
  await page.locator('#quiz .opt-btn').first().click();
  await expect(page.locator('#quiz .opt-btn.correct')).toHaveCount(1);
  await expect(page.locator('#quiz #next-btn.show')).toBeVisible();
  await page.screenshot({path:'tests/screenshot-quiz-'+width+'.png',fullPage:true});
 });
}
test('Buttons visibly press and rebound on touch, keyboard and generated Study controls',async({page})=>{
 await page.setViewportSize({width:375,height:820});
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
 await page.locator('#bt-spark-root').waitFor({state:'visible',timeout:3500}).catch(()=>{});
 await page.evaluate(()=>{const root=document.getElementById('bt-spark-root');if(root)root.hidden=true;});
 const control=page.locator('#sound-toggle');
 await expect(control).toBeVisible();
 await control.evaluate(el=>el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,isPrimary:true})));
 await expect(control).toHaveClass(/arena-pressing/);
 const during=await control.evaluate(el=>({transform:getComputedStyle(el).transform,filter:getComputedStyle(el).filter}));
 expect(during.transform).not.toBe('none');
 expect(during.filter).toContain('brightness');
 await control.evaluate(el=>el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0,isPrimary:true})));
 await expect(control).toHaveClass(/arena-pressed/);
 await expect.poll(()=>control.evaluate(el=>el.classList.contains('arena-pressed'))).toBe(false);
 await control.focus();
 await page.keyboard.down('Space');
 await expect(control).toHaveClass(/arena-pressing/);
 await page.keyboard.up('Space');
 await expect(control).toHaveClass(/arena-pressed/);
 await expect.poll(()=>control.evaluate(el=>el.classList.contains('arena-pressed'))).toBe(false);
 await page.evaluate(()=>openStudy());
 await expect(page.locator('#bt-spark-dock')).toBeHidden();
 const studyButton=page.locator('.pa-study-filter').first();
 await expect(studyButton).toBeVisible();
 await studyButton.evaluate(el=>el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,isPrimary:true})));
 await expect(studyButton).toHaveClass(/arena-pressing/);
 await studyButton.evaluate(el=>el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0,isPrimary:true})));
 await expect(studyButton).toHaveClass(/arena-pressed/);
});
test('Study Academy loads 57 PDF-based lessons and saves progress',async({page})=>{
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
 await page.locator('#bt-spark-root').waitFor({state:'visible',timeout:3500}).catch(()=>{});
 await page.evaluate(()=>{const overlay=document.getElementById('bt-spark-root');if(overlay)overlay.hidden=true;openStudy();});
 await expect(page.locator('#study-select.active .pa-study-card')).toHaveCount(57,{timeout:12000});
 await expect(page.locator('#bt-spark-dock')).toBeHidden();
 await expect(page.locator('#study-select .pa-study-hero h1')).toContainText('Study Academy');
 await page.locator('.pa-study-card').first().click();
 await expect(page.locator('.pa-study-lesson-hero h1')).toContainText('Pizza Hut');
 await page.setViewportSize({width:320,height:740});
 const pinned=await page.locator('#study-select').evaluate(screen=>{
  screen.scrollTop=screen.scrollHeight;
  const nav=screen.querySelector('nav');
  return {top:nav.getBoundingClientRect().top,width:screen.scrollWidth,scroll:screen.scrollTop};
 });
 expect(pinned.scroll).toBeGreaterThan(0);expect(pinned.top).toBe(8);expect(pinned.width).toBeLessThanOrEqual(320);
 await expect(page.locator('.pa-study-source,.pa-edition-ref')).toHaveCount(0);
 const language=page.locator('#study-app > .pa-study-language button');
 for(const width of [320,1280,320]){
  await page.setViewportSize({width,height:740});
  const rightGap=await language.evaluate(el=>el.parentElement.getBoundingClientRect().right-el.getBoundingClientRect().right);
  expect(Math.abs(rightGap)).toBeLessThan(1);
 }
 await expectOutline(language);
 await language.click();await expect(page.locator('.pa-study-reader')).toHaveAttribute('lang','si');
 await expectOutline(language);
 await language.click();await expect(page.locator('.pa-study-reader')).toHaveAttribute('lang','en');
 const tip=page.locator('.pa-study-tip').first();await expect(tip.locator('.translate-btn')).toBeHidden();await tip.locator('.pa-study-tip-toggle').click();
 await expect(tip.locator('img')).toBeVisible();
 await expect(tip.locator('.pa-study-tip-header .translate-btn')).toBeVisible();
 await expect(tip.locator('.pa-study-tip-detail .translate-btn')).toHaveCount(0);
 const trickImage=await tip.locator('img').getAttribute('src');
 await expectOutline(tip.locator('.translate-btn'));
 await tip.locator('.translate-btn').click();await expect(tip.locator('.pa-study-tip-value')).toHaveAttribute('lang','si');
 await expectOutline(tip.locator('.translate-btn'));
 await expect(page.locator('.pa-study-memory')).not.toHaveCount(0);
 await expect(page.locator('.pa-study-lesson-art img').first()).toBeVisible();
 await expect.poll(()=>page.locator('.pa-study-lesson-art img').first().evaluate(el=>el.complete&&el.naturalWidth===256)).toBe(true);
 await language.click();await expect(page.locator('.pa-study-reader')).toHaveAttribute('lang','si');
 await page.locator('.pa-study-lesson-footer .pa-study-next').last().click();
 await expect(page.locator('.pa-revision-card')).toHaveAttribute('lang','en');
 await expect(page.locator('.pa-revision-card')).toBeVisible();
 await expect(page.locator('.pa-study-revision-art')).toHaveAttribute('src',trickImage);
 await page.getByRole('button',{name:'Reveal learning point'}).click();
 await expect(page.locator('.pa-revision-card p').last()).toBeVisible();
 await page.getByRole('button',{name:'← Lesson'}).click();
 await expect(page.locator('.pa-study-lesson-hero')).toBeVisible();
 await expect(page.locator('.pa-study-bullets li').first()).toBeVisible();
 await page.locator('.pa-study-mark').click();
 const footer=page.locator('.pa-study-lesson-footer.is-learned');
 await expect(page.locator('.pa-study-mark')).toHaveCount(0);
 await expect(footer.locator('button')).toHaveText(['← Previous','Next lesson →','Quick revision']);
 for(const width of [320,768,1280]){
  await page.setViewportSize({width,height:740});
  const [prev,next,revision]=await footer.locator('button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
  expect(prev.y).toBe(next.y);expect(next.x).toBeGreaterThan(prev.right);expect(revision.y).toBeGreaterThan(prev.bottom);
 }
 await expect(page.locator('.pa-lesson-nav')).toHaveCSS('background-image',/rgb\(8, 116, 59\)/);
 await footer.getByRole('button',{name:'Next lesson'}).click();
 await expect(page.locator('.pa-study-mark')).toBeVisible();
 await page.locator('.pa-study-prev').click();
 await expect(footer.locator('button')).toHaveCount(3);
 await expect(page.locator('.pa-study-mark')).toHaveCount(0);
 await page.setViewportSize({width:320,height:740});
 await page.screenshot({path:'tests/screenshot-study.png',fullPage:true});
 await page.locator('.pa-study-back').click();
 await expect(page.locator('.pa-study-progress')).toContainText('1 of 57');
 await page.locator('.pa-study-search').fill('temperature');
 await expect(page.locator('.pa-study-card').first()).toBeVisible();
 await page.locator('.pa-study-search').fill('Making a Pizza: Five Stages');
 await page.getByRole('button',{name:/Making a Pizza: Five Stages/}).click();
 const concepts=await page.locator('.pa-study-illustration').evaluateAll(nodes=>nodes.map(n=>n.dataset.concept));
 expect(concepts).toEqual(['sauce','cheese','toppings','oven','pizza']);
 await expect.poll(()=>page.locator('.pa-study-illustration').evaluateAll(nodes=>nodes.every(n=>n.complete&&n.naturalWidth===256&&n.src.includes('/study/art/')))).toBe(true);
});
test('Player Card and rewards fit narrow phones',async({page})=>{
 await page.setViewportSize({width:375,height:812});
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
 await page.locator('#bt-spark-root').waitFor({state:'visible',timeout:3500}).catch(()=>{});
 await page.waitForTimeout(250); // allow the account overlay's initial render to finish before the fixture
 await page.evaluate(()=>{
  let root=document.querySelector('#bt-spark-root');
  if(!root){root=document.createElement('div');root.id='bt-spark-root';document.body.append(root);}
  root.hidden=false;root.className='arena-profile-mode';
  root.innerHTML='<div class="panel"><div id="bt-spark-content"><section class="arena-card"><div class="arena-card-heading">MY PLAYER CARD</div><div class="arena-card-body"><div class="arena-profile-top"><img class="arena-avatar" src="./images/default-avatar.png"><div class="arena-person-info"><h3>Udaya</h3><span class="arena-outlet-pill">Other</span></div><div class="arena-level-wrap"><span class="arena-level-badge">Lv. 5</span><div class="arena-level-track" role="progressbar" aria-label="Progress to level 6" aria-valuemin="0" aria-valuemax="500" aria-valuenow="450"><span class="arena-level-fill" style="width:90%"></span></div><small>450 / 500 pts</small></div></div><div class="arena-stats-grid"><div class="arena-stat">2,450 Points</div><div class="arena-stat arena-stat-correct"><img class="arena-stat-art" src="./images/arena/stat-correct.png" alt=""><div><strong>87</strong><span>Correct</span></div></div><div class="arena-stat"><strong>72.5%</strong><span>Accuracy</span></div></div><div class="arena-personal-ranks"><div>Current all-time rank</div><div>Best observed rank</div></div><div class="arena-actions"><button class="pg-btn-green">Leaderboard</button><button class="arena-signout-action">Sign Out</button><button class="pg-btn-red">Close</button></div><button class="arena-outlet-row">Change your outlet?</button></div></section><div class="arena-sync-area"><div class="arena-status-card">Answers waiting · 2 saved</div><button class="arena-sync-action">Sync</button></div><section class="arena-achievements-card"><div class="arena-achievements-heading">Achievements</div><div class="arena-rewards-grid">'+Array.from({length:6},(_,i)=>'<div class="arena-reward-item">Badge '+(i+1)+'</div>').join('')+'</div></section></div></div>';
 });
 const styles=await page.evaluate(()=>{
  const root=document.getElementById('bt-spark-root');
  const signout=root.querySelector('.arena-signout-action');
  const correct=root.querySelector('.arena-stat-correct .arena-stat-art');
  return {topBar:root.querySelectorAll('.arena-page-top').length,
   charcoalBackground:getComputedStyle(signout).backgroundImage,
   correctFilter:getComputedStyle(correct).filter,
   cardBorder:getComputedStyle(root.querySelector('.arena-card')).borderColor};
 });
 expect(styles.topBar).toBe(0);
 const rowGap=await page.locator('.arena-personal-ranks').evaluate(el=>el.getBoundingClientRect().top-el.previousElementSibling.getBoundingClientRect().bottom);
 expect(rowGap).toBeGreaterThanOrEqual(0);expect(rowGap).toBeLessThanOrEqual(8);
 expect(styles.charcoalBackground).toContain('rgb(69, 72, 77)');
 expect(styles.correctFilter).toBe('none'); // Preserve the illustrated checkmark’s own green enamel.
 await expect(page.locator('#bt-spark-root .arena-level-wrap small')).toHaveText('450 / 500 pts');
 await expect(page.locator('#bt-spark-root .arena-level-track')).toHaveAttribute('aria-valuemax','500');
 await expect(page.locator('#bt-spark-root .arena-level-track')).toHaveAttribute('aria-valuenow','450');
 const badgeHeight=await page.locator('#bt-spark-root .arena-level-badge').evaluate(el=>el.getBoundingClientRect().height);
 expect(badgeHeight).toBeCloseTo(28.5);
 await expect(page.locator('#bt-spark-root .arena-stats-grid')).toContainText('72.5%');

 const palette=await page.evaluate(()=>{
  const root=document.getElementById('bt-spark-root'),sample=document.createElement('div');
  sample.id='bt-spark-root';sample.className='arena-board-mode';
  sample.style.cssText='visibility:hidden;pointer-events:none';
  sample.innerHTML='<div class="panel"><div class="pg-leader-card">Player</div><div class="pg-leader-card pg-you">You</div></div>';
  document.body.append(sample);
  const bg=el=>getComputedStyle(el).backgroundImage;
  const panel=bg(sample.querySelector('.panel')),row=bg(sample.querySelector('.pg-leader-card'));
  const sections=['.arena-card-heading','.arena-achievements-heading','.arena-stat','.arena-outlet-row','.arena-reward-item','.arena-status-card'];
  const result={panelMatch:bg(root.querySelector('.panel'))===panel,cardsMatch:['.arena-card','.arena-achievements-card','.arena-sync-area'].every(x=>bg(root.querySelector(x))===panel),sectionsMatch:sections.every(x=>bg(root.querySelector(x))===row),levelFill:bg(root.querySelector('.arena-level-fill'))};
  sample.remove();return result;
 });
 expect(palette.panelMatch).toBe(true);expect(palette.cardsMatch).toBe(true);expect(palette.sectionsMatch).toBe(true);
 await expect(page.locator('.arena-level-wrap')).toHaveCSS('background-image','none');
 expect(palette.levelFill).toContain('rgb(47, 219, 83)');
 const polish=await page.evaluate(()=>{
  const q=s=>document.querySelector('#bt-spark-root '+s),c=s=>getComputedStyle(q(s));
  return {header:q('.arena-card-heading').getBoundingClientRect().height, radius:c('.arena-card').borderTopLeftRadius,
   ornament:getComputedStyle(q('.arena-card'),'::before').display,track:q('.arena-level-track').getBoundingClientRect().height,
   statShadow:c('.arena-stat').boxShadow};
 });
 expect(polish.header).toBeLessThanOrEqual(56);expect(polish.radius).toBe('19px');
 expect(polish.ornament).toBe('none');expect(polish.track).toBeLessThanOrEqual(12);
 expect(polish.statShadow).toContain('inset');
 expect(await page.locator('.arena-reward-item').count()).toBe(6);
 for(const width of [320,375,430,768]){
  await page.setViewportSize({width,height:812});
  const overflow=await page.evaluate(()=>({root:document.querySelector('#bt-spark-root').scrollWidth,viewport:innerWidth,body:document.body.scrollWidth}));
  expect(overflow.root).toBeLessThanOrEqual(width+2);
  expect(overflow.body).toBeLessThanOrEqual(width+2);
 }
 await page.setViewportSize({width:375,height:812});
 await page.evaluate(()=>{
  const actions=document.createElement('div');actions.className='arena-actions';
  actions.innerHTML='<button class="pg-btn-green">Account</button><button class="arena-manage-action">Manage</button>';
  document.getElementById('bt-spark-content').append(actions);
 });
 const adminButtons=await page.evaluate(()=>{
  const actions=document.querySelector('#bt-spark-content>.arena-actions');
  return {manage:getComputedStyle(actions.querySelector('.arena-manage-action')).backgroundImage,
    account:getComputedStyle(actions.querySelector('.pg-btn-green')).backgroundImage};
 });
 expect(adminButtons.manage).toContain('rgb(255, 226, 154)');
 expect(adminButtons.account).not.toBe(adminButtons.manage);
 await page.screenshot({path:'tests/screenshot-player-card.png',fullPage:true});
});

for(const width of [320,375,430,768]){
 test('Assessment workbook bilingual practice at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:820});
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
  await page.evaluate(()=>{const root=document.getElementById('bt-spark-root');if(root)root.hidden=true;openQuestions();});
  await page.locator('#paper-select .questions-assessment-paper').click();
  const practice=page.locator('#assessment-practice');
  await expect(practice).toHaveClass(/active/);
  await expect(page.locator('#bt-spark-dock')).toBeHidden();
  await expect(practice.locator('#aq-quiz-q-info')).toHaveText('Question 1 of 76',{timeout:12000});
  await expect(practice.locator('#aq-timer-val')).toHaveText(/^0:5[0-9]$|^1:00$/);
  const first=await page.evaluate(()=>BTAssessmentPractice.getQuestions()[0]);
  await expect(practice.locator('#aq-q-text')).toHaveText(first.q);
  await expectOutline(practice.locator('#aq-translate-btn'));
  await practice.locator('#aq-translate-btn').click();
  await expectOutline(practice.locator('#aq-translate-btn'));
  await expect(practice.locator('#aq-q-text')).toHaveText(first.siQ);
  if(first.opts.length)await expect(practice.locator('.opt-text').first()).toHaveText(first.siOpts[0]);
  await practice.locator('#aq-translate-btn').click();
  await expect(practice.locator('#aq-q-text')).toHaveText(first.q);
  await expect(practice.locator('.opt-btn')).toHaveCount(first.opts.length);
  // Compare shared visual properties, including type and dimensions, against an original quiz.
  const visual=await page.evaluate(()=>{
   const s=document.querySelector('#assessment-practice');
   const q=document.querySelector('#quiz');
   const classes=['quiz-bar','quiz-body','q-text','timer-val','translate-btn','score-pill','prog-bar','bottom-bar','home-btn','reset-btn','next-btn'];
   return classes.every(c=>['fontSize','fontFamily','fontWeight','color','backgroundColor','borderRadius','padding'].every(p=>getComputedStyle(s.querySelector('.'+c))[p]===getComputedStyle(q.querySelector('.'+c))[p]));
  });
  expect(visual).toBe(true);
  if(first.answer.correct.length)await practice.locator('.opt-btn').nth(first.answer.correct[0]-1).click();else await practice.locator('.aq-action').click();
  if(first.answer.correct.length>1){
   for(const n of first.answer.correct.slice(1))await practice.locator('.opt-btn').nth(n-1).click();
   await practice.locator('.aq-action').click();
  }
  await expect(practice.locator('.opt-btn.correct')).toHaveCount(first.answer.correct.length);
  await expect(practice.locator('#aq-score-display')).toHaveText(first.answer.correct.length?'100%':'0%');
  await expect(practice.locator('#aq-next-btn')).toBeVisible();
  await practice.locator('#aq-next-btn').click();
  await expect(practice.locator('#aq-quiz-q-info')).toHaveText('Question 2 of 76');
  await expect(practice.locator('#aq-prog-fill')).not.toHaveAttribute('style','width: 0%;');
  const overflow=await page.evaluate(()=>({viewport:innerWidth,body:document.documentElement.scrollWidth,screen:document.getElementById('assessment-practice').scrollWidth}));
  expect(overflow.body).toBeLessThanOrEqual(width+2);
  expect(overflow.screen).toBeLessThanOrEqual(width+2);
  await practice.locator('.reset-btn').click();
  await page.locator('.modal-btn-confirm').click();
  await expect(practice.locator('#aq-quiz-q-info')).toHaveText('Question 1 of 76');
  await expect(practice.locator('#aq-score-display')).toHaveText('0%');
  await practice.locator('.home-btn').click();
  await page.locator('.modal-btn-confirm').click();
  await expect(page.locator('#home.active')).toBeVisible();
 });
}
test('Assessment practice all 76 questions: mixed formats, score isolation, timeout and completion',async({page})=>{
 await page.setViewportSize({width:375,height:820});
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
 await page.evaluate(()=>{const root=document.getElementById('bt-spark-root');if(root)root.hidden=true;openQuestions();});
 await page.locator('.questions-assessment-paper').click();
 await expect(page.locator('#aq-quiz-q-info')).toHaveText('Question 1 of 76');
 const result=await page.evaluate(()=>{
  const qs=BTAssessmentPractice.getQuestions(),s=document.getElementById('assessment-practice');
  const get=id=>document.getElementById('aq-'+id);
  const before=JSON.stringify(Object.entries(localStorage).sort());
  let valid=0,written=0,invalid=0,multi=0,errors=0;
  for(const [i,q] of qs.entries()){
   if(get('q-text').textContent!==q.q||get('quiz-q-info').textContent!=='Question '+(i+1)+' of 76')errors++;
   const buttons=[...s.querySelectorAll('.opt-btn')];
   if(buttons.length!==q.opts.length)errors++;
   if(q.opts.length&&q.answer.correct.length){
    valid++;if(q.answer.correct.length>1)multi++;
    for(const n of q.answer.correct)buttons[n-1].click();
    if(q.answer.correct.length>1)s.querySelector('.aq-action').click();
    if(s.querySelectorAll('.opt-btn.correct').length!==q.answer.correct.length)errors++;
   }else{
    if(q.opts.length)invalid++;else written++;
    if(buttons.some(b=>!b.disabled))errors++;
    s.querySelector('.aq-action').click();
    if(get('result-area').querySelector('.rc-si')||!get('result-area').querySelector('.rc-eng')?.textContent)errors++;
    get('translate-btn').click();if(!get('result-area').querySelector('.rc-si')?.textContent)errors++;
   }
   get('next-btn').click();
  }
  return {valid,written,invalid,multi,errors,score:get('score-display').textContent,complete:get('q-text').textContent,storageUnchanged:before===JSON.stringify(Object.entries(localStorage).sort())};
 });
 expect(result).toEqual({valid:76,written:0,invalid:0,multi:5,errors:0,score:'100%',complete:'Practice complete!',storageUnchanged:true});
 await page.locator('#assessment-practice .reset-btn').click();
 await page.locator('.modal-btn-confirm').click();
 const q=await page.evaluate(()=>BTAssessmentPractice.getQuestions()[0]);
 const bad=q.opts.findIndex((_,i)=>!q.answer.correct.includes(i+1));
 if(bad>=0&&q.answer.correct.length){
  await page.locator('#assessment-practice .opt-btn').nth(bad).click();
  if(q.answer.correct.length>1)await page.locator('#assessment-practice .aq-action').click();
  await expect(page.locator('#assessment-practice .opt-btn.wrong')).toHaveCount(1);
  await expect(page.locator('#aq-score-display')).toHaveText('0%');
  await page.locator('#aq-next-btn').click();
 }
 await page.evaluate(()=>{const original=Date.now;Date.now=()=>original()+61000;});
 await expect(page.locator('#assessment-practice .timeout-card')).toBeVisible({timeout:4000});
 await expect(page.locator('#assessment-practice .timeout-card img')).toHaveAttribute('src','./images/mascot/pizza-timeout.png');
 await expect(page.locator('#aq-timer-val')).toHaveText('0:00');
 await expect(page.locator('#aq-next-btn')).toBeVisible();
});

test('Leaderboard keeps podium and equal-width actions fixed while #4+ rows scroll',async({page})=>{
 for(const width of [320,375,430,768]){
  await page.setViewportSize({width,height:740});
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
  await page.waitForTimeout(250);
  await page.evaluate(()=>{
   const root=document.getElementById('bt-spark-root');
   root.hidden=false;root.className='arena-board-mode arena-leaderboard-layout';
   root.innerHTML='<div class="panel"><h2>🏆 LEADERBOARD</h2><div id="bt-spark-content"><div class="pg-nav"><button>THIS WEEK</button><button>ALL TIME</button><button>OUTLETS</button></div><div class="pg-podium">'+[1,2,3].map(i=>'<div class="pg-podium-item arena-player-podium arena-rank-'+i+'">'+(i===1?'<span class="arena-podium-shine"></span>':'')+'<span class="arena-podium-medal">'+i+'</span><img src="./images/default-avatar.png" alt=""><strong>'+(i===1?'Sandamini Dilrukshi Jayasinghe':'Player '+i)+'</strong><small>100 PTS</small></div>').join('')+'</div><div class="pg-section">PLAYER STANDINGS</div><input type="text" class="pg-board-search" aria-label="Search username or outlet"><div class="pg-standings-scroll">'+Array.from({length:30},(_,i)=>'<div class="pg-leader-card arena-player-standing"><span class="pg-place">'+(i+4)+'</span><img class="pg-avatar" src="./images/default-avatar.png"><div class="pg-person"><strong>Player '+(i+4)+'</strong><small>Matara</small></div><span class="pg-score">20 PTS</span></div>').join('')+'</div><div class="pg-board-footer"><button class="pg-btn-green">👤 MY PROFILE</button><button class="pg-btn-red">CLOSE</button></div></div></div>';
  });
  await expect(page.locator('.pg-standings-scroll .pg-leader-card')).toHaveCount(30);
  const before=await page.evaluate(()=>{
   const panel=document.querySelector('#bt-spark-root .panel');
   const footer=document.querySelector('.pg-board-footer');
   const rows=document.querySelector('.pg-standings-scroll');
   const podium=document.querySelector('.pg-podium');
   const rect=x=>x.getBoundingClientRect().toJSON();
   return {footer:rect(footer),podium:rect(podium),rows:rect(rows),search:rect(document.querySelector('.pg-board-search')),
    panelOverflow:getComputedStyle(panel).overflowY,
    scrollOverflow:getComputedStyle(rows).overflowY,
    maxScroll:rows.scrollHeight-rows.clientHeight,
    panelClient:panel.clientWidth,panelScroll:panel.scrollWidth,
    buttons:[...footer.querySelectorAll('button')].map(rect),scrollbarWidth:getComputedStyle(rows).scrollbarWidth,webkitScrollbar:getComputedStyle(rows,'::-webkit-scrollbar').display,firstAnimation:getComputedStyle(document.querySelector('.pg-podium-item.arena-rank-1')).animationName,
    firstDuration:getComputedStyle(document.querySelector('.pg-podium-item.arena-rank-1')).animationDuration,
    sweepDuration:getComputedStyle(document.querySelector('.arena-podium-shine'),'::after').animationDuration,
    podiumGeometry:[...podium.querySelectorAll('.pg-podium-item')].map(rect),
    firstName:(()=>{
     const el=podium.querySelector('.arena-rank-1 strong'),style=getComputedStyle(el);
     return {text:el.textContent,whiteSpace:style.whiteSpace,overflow:style.overflow,
       scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,
       scrollHeight:el.scrollHeight,clientHeight:el.clientHeight};
    })()};
  });
  expect(before.panelOverflow).toBe('hidden');
  expect(before.scrollOverflow).toBe('auto');
  expect(before.maxScroll).toBeGreaterThan(0);
  expect(before.scrollbarWidth).toBe('none');
  expect(before.webkitScrollbar).toBe('none');
  expect(before.firstAnimation).toContain('arenaFirstGlow');
  expect(before.firstDuration).toBe('1.9s');
  expect(before.sweepDuration).toBe('2.7s');
  expect(before.firstName.text).toBe('Sandamini Dilrukshi Jayasinghe');
  expect(before.firstName.whiteSpace).toBe('normal');
  expect(before.firstName.overflow).toBe('visible');
  expect(before.firstName.scrollWidth).toBeLessThanOrEqual(before.firstName.clientWidth+2);
  expect(before.firstName.scrollHeight).toBeLessThanOrEqual(before.firstName.clientHeight+2);
  expect(before.podiumGeometry[0].width).toBeGreaterThanOrEqual(before.podiumGeometry[1].width);
  expect(before.podiumGeometry[0].width).toBeGreaterThanOrEqual(before.podiumGeometry[2].width);
  for(const runnerUp of before.podiumGeometry.slice(1)){
   expect(before.podiumGeometry[0].height-runnerUp.height).toBeGreaterThanOrEqual(8);
   expect(Math.abs(before.podiumGeometry[0].bottom-runnerUp.bottom)).toBeLessThanOrEqual(2);
  }
  await expect(page.locator('.pg-standings-scroll .pg-place').first()).toHaveText('4');
  expect(before.panelScroll).toBeLessThanOrEqual(before.panelClient+2);
  expect(before.footer.bottom).toBeLessThanOrEqual(740);
  expect(before.buttons).toHaveLength(2);
  for(const button of before.buttons){
   expect(button.width).toBeGreaterThanOrEqual(before.footer.width*.45);
   expect(button.width).toBeLessThanOrEqual(before.footer.width*.50);
  }
  await page.locator('.pg-standings-scroll').evaluate(el=>{el.scrollTop=el.scrollHeight;});
  const after=await page.evaluate(()=>({
   scrollTop:document.querySelector('.pg-standings-scroll').scrollTop,
   footerTop:document.querySelector('.pg-board-footer').getBoundingClientRect().top,
   searchTop:document.querySelector('.pg-board-search').getBoundingClientRect().top,
   podiumTop:document.querySelector('.pg-podium').getBoundingClientRect().top
  }));
  expect(after.scrollTop).toBeGreaterThan(0);
  expect(Math.abs(after.footerTop-before.footer.top)).toBeLessThan(1);
  expect(Math.abs(after.podiumTop-before.podium.top)).toBeLessThan(1);
  expect(Math.abs(after.searchTop-before.search.top)).toBeLessThan(1);
  expect(before.search.bottom).toBeLessThanOrEqual(before.rows.top+1);
 }
});

test('Player details have right-aligned return and invisible functional scrollbars',async({page})=>{
 for(const width of [320,375,430,768]){
  await page.setViewportSize({width,height:680});
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
  await page.waitForTimeout(250);
  await page.evaluate(()=>{
   const root=document.getElementById('bt-spark-root');
   root.hidden=false;root.className='arena-board-mode arena-player-details-mode';
   root.innerHTML='<div class="panel"><h2>PLAYER DETAILS</h2><div id="bt-spark-content"><div class="arena-player-detail"><div class="arena-detail-ribbon">✦ PIZZA ARENA PLAYER</div><img src="./images/default-avatar.png" alt=""><h3>Sample Player</h3><p>Matara</p><div class="arena-detail-stats">'+['Level','Points','Accuracy','Current weekly rank','Best all-time rank observed'].map((label,i)=>'<div'+(label==='Accuracy'?' class="arena-detail-accuracy"':'')+'><strong>'+[7,'1,200','87.5%',4,2][i]+'</strong><small>'+label+'</small></div>').join('')+'</div></div><div class="arena-detail-actions"><button class="arena-detail-back">Back to leaderboard</button></div></div></div>';
  });
  const geometry=await page.evaluate(()=>{
   const panel=document.querySelector('#bt-spark-root .panel'),button=document.querySelector('.arena-detail-back'),actions=document.querySelector('.arena-detail-actions');
   return {rightGap:actions.getBoundingClientRect().right-button.getBoundingClientRect().right,
    panelRight:panel.getBoundingClientRect().right,scrollbarWidth:getComputedStyle(panel).scrollbarWidth,
    scrollbarDisplay:getComputedStyle(panel,'::-webkit-scrollbar').display};
  });
  await expect(page.locator('.arena-detail-accuracy')).toContainText('87.5%');
  expect(geometry.rightGap).toBeLessThanOrEqual(2);
  expect(geometry.scrollbarWidth).toBe('none');
  expect(geometry.scrollbarDisplay).toBe('none');
  expect(geometry.panelRight).toBeLessThanOrEqual(width);
  await page.evaluate(()=>{const p=document.querySelector('#bt-spark-root .panel');p.style.maxHeight='300px';p.style.height='300px';});
  const scrolled=await page.evaluate(()=>{
   const p=document.querySelector('#bt-spark-root .panel');p.scrollTop=160;
   return {scrollTop:p.scrollTop,range:p.scrollHeight-p.clientHeight};
  });
  expect(scrolled.range).toBeGreaterThan(0);
  expect(scrolled.scrollTop).toBeGreaterThan(0);
 }
});

test('Manage Users search and all three equal-width actions stay fixed during list scroll',async({page})=>{
 for(const [width,height] of [[320,568],[375,740],[430,820],[768,740]]){
  await page.setViewportSize({width,height});
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
  await page.waitForTimeout(250);
  await page.evaluate(()=>{
   const root=document.getElementById('bt-spark-root');root.hidden=false;root.className='arena-manage-users-layout';
   root.innerHTML='<div class="panel"><h2>MANAGE USERS</h2><p>Create and manage player accounts.</p><div id="bt-spark-content"><p class="pg-muted pg-users-status">Showing up to 250 users. Administrator accounts are protected.</p><input type="search" class="pg-users-search" aria-label="Search username or outlet"><div class="pg-users-scroll">'+Array.from({length:60},(_,i)=>'<div class="pg-review-item"><div><strong>Player '+i+' · Matara</strong></div><div class="pg-user-actions"><button>Change outlet</button><button>Reset scores</button><button>DELETE</button></div></div>').join('')+'</div><div class="pg-users-footer"><button class="pg-btn-green">Create User</button><button class="alt">Back</button><button class="pg-btn-red">Close</button></div></div></div>';
  });
  const bounds=()=>page.evaluate(()=>{
   const panel=document.querySelector('#bt-spark-root .panel'),list=document.querySelector('.pg-users-scroll'),footer=document.querySelector('.pg-users-footer'),search=document.querySelector('.pg-users-search');
   const rect=x=>x.getBoundingClientRect().toJSON();
   return {panel:rect(panel),search:rect(search),list:rect(list),footer:rect(footer),buttons:[...footer.children].map(rect),overflow:getComputedStyle(list).overflowY,panelOverflow:getComputedStyle(panel).overflowY,range:list.scrollHeight-list.clientHeight,top:list.scrollTop,horizontal:panel.scrollWidth-panel.clientWidth};
  });
  const row=await page.locator('.pg-review-item').first().evaluate(el=>({overflow:el.scrollWidth-el.clientWidth,label:el.firstElementChild.offsetWidth}));
  expect(row.overflow).toBeLessThanOrEqual(2);expect(row.label).toBeGreaterThan(50);
  const before=await bounds();
  expect(before.overflow).toBe('auto');expect(before.panelOverflow).toBe('hidden');
  expect(before.range).toBeGreaterThan(0);expect(before.list.height).toBeGreaterThan(100);
  expect(before.horizontal).toBeLessThanOrEqual(2);
  expect(before.search.bottom).toBeLessThanOrEqual(before.list.top+1);
  expect(before.footer.top).toBeGreaterThanOrEqual(before.list.bottom-1);
  expect(before.footer.bottom).toBeLessThanOrEqual(height);
  expect(before.buttons).toHaveLength(3);
  for(const b of before.buttons){expect(Math.abs(b.top-before.buttons[0].top)).toBeLessThan(1);expect(Math.abs(b.width-before.buttons[0].width)).toBeLessThan(1);expect(b.height).toBeGreaterThanOrEqual(44);}
  expect(Math.abs(before.buttons[0].left-before.footer.left)).toBeLessThan(2);
  expect(Math.abs(before.buttons[2].right-before.footer.right)).toBeLessThan(2);
  await page.locator('.pg-users-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
  const after=await bounds();expect(after.top).toBeGreaterThan(0);
  expect(Math.abs(after.search.top-before.search.top)).toBeLessThan(1);
  expect(Math.abs(after.footer.top-before.footer.top)).toBeLessThan(1);
  await page.locator('.pg-users-search').fill('Matara');
  await expect(page.locator('.pg-users-search')).toBeFocused();
 }
});

test('Rank mascot stays visible for five seconds after a slow image download',async({page})=>{
 const code=require('node:fs').readFileSync('js/bt-spark.js','utf8');
 const display=code.slice(code.indexOf('async function showRankMascot('),code.indexOf('function monthly()'));
 await page.route('**/images/mascot/pizza-crown.png',async route=>{
  await new Promise(resolve=>setTimeout(resolve,3500));await route.continue();
 });
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
 await page.evaluate(source=>{
  const show=new Function('let rankMoment=0;'+source+';return showRankMascot;')();
  window.playArenaWin=()=>{};
  return show(window.ArenaRankHistory.change(2,1));
 },display);
 const moment=page.locator('.arena-rank-moment');
 await expect(moment).toBeVisible();
 await expect(moment.locator('img')).toHaveCSS('animation-name','arenaChampionPop');
 expect(await moment.locator('img').evaluate(image=>image.naturalWidth)).toBeGreaterThan(0);
 await page.waitForTimeout(4400);await expect(moment).toBeVisible();
 await expect(moment).toHaveCount(0,{timeout:1400});
});

test('Illustrated lesson layouts and revision image sizes match at phone and desktop widths',async({page})=>{
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
 await page.evaluate(()=>openStudy());
 await page.locator('.pa-study-card').first().waitFor();
 for(const width of [320,390,600,1024]){
  await page.setViewportSize({width,height:820});
  for(const id of ['t04','t05','t16','h18'])for(const language of ['en','si']){
   const state=await page.evaluate(async({id,language})=>{
    PizzaStudyLessons.openLesson(id);
    const root=document.querySelector('#study-app');
    if(root.querySelector('.pa-study-reader').lang!==language)root.querySelector(':scope > .pa-study-language button').click();
    await Promise.all([...root.querySelectorAll('.pa-study-stages img')].map(img=>{img.loading='eager';return img.decode();}));
    const checks=[];
    const rect=el=>el.getBoundingClientRect();
    for(const list of document.querySelectorAll('.pa-study-stages')){
     const entries=[...list.children];
     for(const [i,li] of entries.entries()){
      const image=rect(li.querySelector('img')),label=rect(li.querySelector('span'));
      const side=entries.length<4||(entries.length%2&&i===entries.length-1);
      const near=(a,b)=>Math.abs(a-b)<1;
      checks.push(side?label.left>=image.right&&near(image.y+image.height/2,label.y+label.height/2):label.top>=image.bottom);
      if(i){
       const last=rect(entries[i-1].querySelector('img'));
       checks.push(!side&&i%2===1?image.left>=last.right&&near(image.top,last.top):image.top>=last.bottom);
      }
     }
    }
    root.querySelector('.pa-study-tip-toggle').click();
    const memory=rect(root.querySelector('.pa-study-tip-picture'));
    root.querySelector('.pa-study-lesson-footer button:last-child').click();
    const revision=rect(root.querySelector('.pa-study-revision-art'));
    return {checks,mem:[memory.width,memory.height],rev:[revision.width,revision.height]};
   },{id,language});
   expect(state.checks.every(Boolean),id+' at '+width+'px').toBe(true);
   expect(state.rev).toEqual(state.mem);
   expect(state.mem[0]).toBeGreaterThan(128);
  }
 }
});

test('Player card contact is round and gold at the bottom and absent from standings',async({page})=>{
 const app=require('node:fs').readFileSync('js/bt-spark.js','utf8');
 const fixture=app.slice(0,app.indexOf('if(!config||!config.apiKey'))+`
  finishLoading();
  user={uid:'m1'};profile={uid:'m1',outlet:'Matara',username:'Player 1'};
  unsubscribe=()=>{};users=Array.from({length:26},(_,i)=>({uid:'m'+i,name:'Player '+i,outlet:'Matara',totalPoints:100-i,weeklyPoints:{[week()]:100-i}}));
  board();
 })();`;
 await page.route('**/js/bt-spark.js',route=>route.fulfill({contentType:'text/javascript',body:fixture}));
 for(const width of [320,390,1024]){
  await page.setViewportSize({width,height:760});
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
  const list=page.locator('.pg-standings-scroll'),trigger=page.getByRole('button',{name:'Contact Udaya Saman'});
  await expect(list).toBeVisible();await expect(trigger).toBeHidden();
  const podium=page.locator('.pg-podium');
  await expect(podium.locator('.arena-first-rank')).toHaveCount(0);
  const sizes=await podium.locator('.arena-player-podium').evaluateAll(cells=>cells.map(cell=>{
   const tile=cell.getBoundingClientRect(),medal=cell.querySelector('.arena-podium-medal').getBoundingClientRect();
   return {cx:Math.abs(tile.x+tile.width/2-medal.x-medal.width/2),cy:Math.abs(tile.y-medal.y-medal.height/2),avatar:cell.querySelector('img').getBoundingClientRect().width};
  }));
  expect(sizes).toHaveLength(3);
  for(const item of sizes){expect(item.cx).toBeLessThan(2);expect(item.cy).toBeLessThan(2);expect(item.avatar).toBeGreaterThan(42);}
  expect(sizes[0].avatar).toBeGreaterThan(sizes[1].avatar);expect(sizes[1].avatar).toBe(sizes[2].avatar);
  await page.getByRole('button',{name:'ALL TIME',exact:true}).click();
  const filter=page.getByPlaceholder('Search username or outlet');await filter.fill('Player 14');
  await list.locator('.pg-leader-card').first().click();
  await page.getByRole('button',{name:'Back to leaderboard'}).click();
  await expect(filter).toHaveValue('Player 14');await expect(list.locator('.pg-leader-card')).toHaveCount(1);
  await expect(page.getByRole('button',{name:'ALL TIME',exact:true})).not.toHaveClass(/alt/);
  await filter.fill('');
  await list.evaluate(el=>el.scrollTop=el.scrollHeight);await expect(page.locator('.arena-contact-trigger')).toHaveCount(0);
  await page.getByRole('button',{name:/MY PROFILE/}).click();
  const profile=page.locator('#bt-spark-root.arena-profile-mode');await expect(profile).toBeVisible();
  await expect(trigger).toBeHidden();await profile.evaluate(el=>el.scrollTop=el.scrollHeight);await expect(trigger).toBeVisible();
  const box=await trigger.boundingBox(),close=await profile.locator('.arena-sync-action').boundingBox();
  await expect(trigger).toHaveCSS('border-radius','50%');
  await expect(trigger).toHaveCSS('box-shadow',/rgb\(255, 223, 133\).*34px/);
  expect(width-box.x-box.width).toBeCloseTo(16);expect(760-box.y-box.height).toBeCloseTo(16);
  expect(box.width).toBe(box.height);expect(box.width).toBe(Math.max(78,Math.min(100,width*.16)));
  expect(box.x).toBeGreaterThanOrEqual(close.x+close.width);await expect(trigger).toHaveCSS('border-top-width','2px');
  await profile.evaluate(el=>el.scrollTop-=12);await expect(trigger).toBeHidden();
  await profile.evaluate(el=>el.scrollTop=el.scrollHeight);await trigger.click();
  const dialog=page.getByRole('dialog',{name:'Udaya Saman'});await expect(dialog).toBeVisible();
  await expect(dialog.locator('.arena-contact-photo')).toHaveCSS('margin-top','45px');
  const name=dialog.getByRole('heading',{name:'Udaya Saman'});await expect(name).toBeVisible();await expect(name).toHaveCSS('color','rgb(51, 51, 51)');
  await expect(dialog.getByText('BSc (Hons) in Information Technology and Management')).toBeVisible();
  await expect(dialog.getByText('University of Moratuwa, Sri Lanka.')).toBeVisible();
  const call=dialog.getByRole('link',{name:/Call Udaya/}),chat=dialog.getByRole('link',{name:/WhatsApp Udaya/});
  await expect(call).toHaveAttribute('href','tel:+94778745098');await expect(chat).toHaveAttribute('href','https://wa.me/94719698799');
  const a=await call.boundingBox(),b=await chat.boundingBox();expect(a.y).toBe(b.y);expect(b.x).toBeGreaterThanOrEqual(a.x+a.width);
  expect(await dialog.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth;})).toBe(480);
  await dialog.getByRole('button',{name:'Close'}).click();await expect(dialog).toBeHidden();await expect(trigger).toBeFocused();
 }
});

test('Outlet crown uses the selected period, a square medal, and the complete league',async({page})=>{
 const app=require('node:fs').readFileSync('js/bt-spark.js','utf8');
 const fixture=app.slice(0,app.indexOf('if(!config||!config.apiKey'))+`
  finishLoading();
  user={uid:'one'};profile={uid:'one',outlet:'Matara',username:'One'};unsubscribe=()=>{};
  users=[['Matara',30,75],['Matara',50,85],['Galle',90,95],['Galle',10,25],['Tangalle',200,300]].map(([outlet,w,a],i)=>({
   uid:'p'+i,name:'P'+i,outlet,outletPoints:{[outlet]:a},outletAnswers:{[outlet]:1},outletWeeklyAnswers:{[week()+'__'+outlet]:1},outletWeeklyPoints:{[week()+'__'+outlet]:w}
  }));board();
 })();`;
 await page.route('**/js/bt-spark.js',r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 for(const width of [320,390,768,1024]){
  await page.setViewportSize({width,height:760});
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'load'});
  await page.getByRole('button',{name:'OUTLETS',exact:true}).click();
  const crown=page.locator('.arena-outlet-winner'),tile=crown.locator('.arena-outlet-medal'),copy=crown.locator('.arena-crown-copy'),rows=page.locator('.pg-standings-scroll .pg-leader-card');
  for(const [period,name,score] of [['THIS WEEK','Galle',50],['ALL TIME','Matara',80]]){
   await page.getByRole('button',{name:period,exact:true}).click();
   await expect(crown).toHaveCount(1);await expect(tile).toHaveText('🥇');
   await expect(copy.locator('strong')).toHaveText('👑 Crown Leader');
   await expect(copy.locator('span')).toHaveText(name);await expect(copy.locator('small')).toHaveText(score+' PTS');
   await expect(rows).toHaveCount(14);await expect(rows.first()).toContainText(name);await expect(rows.nth(2)).toContainText('Tangalle');
   const left=await tile.boundingBox(),right=await copy.boundingBox();
   expect(Math.abs(left.height-left.width)).toBeLessThan(1);
   expect(right.x-left.x-left.width).toBeGreaterThanOrEqual(21);
   expect(Math.abs(left.y+left.height/2-right.y-right.height/2)).toBeLessThan(1);
   expect(await copy.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   await expect(tile.locator('span')).toHaveCSS('animation-name','crownMedalPulse');
  }
  const search=page.getByRole('textbox',{name:'Search outlet'});await search.fill('Tangalle');await expect(crown).toBeHidden();await expect(rows).toHaveCount(1);
  await search.fill('');await crown.click();await expect(page.getByText('OUTLET DETAILS',{exact:true})).toBeVisible();
  const stats=page.locator('.arena-detail-stats');
  expect(await stats.locator('small').allTextContents()).toEqual(['Rank','Average accuracy','Total points','Average points','Active players','Outlet Hero']);
  await expect(stats.locator('strong').last()).toHaveText('P1');
  await page.goBack();await expect(crown).toBeVisible();await expect(copy.locator('span')).toHaveText('Matara');
  await crown.click();
  await page.evaluate(()=>window.BTExamUI.openBoard());await expect(page.getByRole('button',{name:'OUTLETS',exact:true})).toBeVisible();
  await expect(crown).toHaveCount(0);
 }
});

test('Loading, sign-in actions and notification scroll boundaries on a phone',async({page})=>{
 const app=require('node:fs').readFileSync('js/bt-spark.js','utf8');
 const fixture=app.slice(0,app.indexOf('if(!config||!config.apiKey'))+`
  gate();
  window.readyForTest=finishLoading;
  window.notificationsForTest=()=>{
   user={uid:'me'};profile={uid:'me',username:'Me',outlet:'Matara'};
   inbox=window.ArenaInbox.open(user.uid,localStorage);
   for(let i=0;i<50;i++)inbox.add(String(i),'Update '+i,'pizza-correct.png',1700000000000+i);
   paintInbox();close();
  };
 })();`;
 await page.setViewportSize({width:320,height:660});
 await page.route('**/js/bt-spark.js',r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 await page.goto('http://127.0.0.1:8765/index.html');
 const loading=page.getByRole('dialog',{name:'Loading Pizza Arena…'});
 await expect(loading).toBeVisible();
 await expect(loading.locator('img')).toHaveCSS('animation-name','arenaPizzaDance');
 await page.evaluate(()=>readyForTest());await expect(loading).toHaveCount(0);
 const create=page.getByRole('button',{name:'Create account',exact:true}),login=page.getByRole('button',{name:'SIGN IN',exact:true});
 const a=await create.boundingBox(),b=await login.boundingBox();expect(a.y).toBe(b.y);expect(a.x+a.width).toBeLessThan(b.x);
 await create.click();await expect(page.getByRole('button',{name:'REGISTER',exact:true})).toBeVisible();
 const [left,right]=await page.locator('.arena-signin-actions button').all();
 expect(await left.textContent()).toBe('Already registered? Sign in');expect(await right.textContent()).toBe('REGISTER');
 expect((await left.boundingBox()).y).toBe((await right.boundingBox()).y);
 const password=page.getByLabel('Password (6 or more characters)',{exact:true});
 await password.fill('abcdef');expect(await password.evaluate(el=>el.checkValidity())).toBe(true);
 const eye=page.getByRole('button',{name:'Show password',exact:true});
 await eye.click();await expect(password).toHaveAttribute('type','text');await expect(password).toHaveValue('abcdef');
 await eye.click();await expect(password).toHaveAttribute('type','password');
 await page.evaluate(()=>notificationsForTest());
 const bell=page.locator('#arena-inbox-bell');await expect(bell).toHaveClass(/has-unread/);
 await bell.click();await expect(bell).not.toHaveClass(/has-unread/);
 const feed=page.locator('.arena-inbox'),heading=page.getByText('Your latest updates.'),actions=page.locator('.arena-inbox-actions');
 const bounds=async()=>[(await heading.boundingBox()).y,(await actions.boundingBox()).y];
 const before=await bounds();
 await feed.evaluate(el=>el.scrollTop=el.scrollHeight);expect(await feed.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
 expect(await bounds()).toEqual(before);expect(before[1]+(await actions.boundingBox()).height).toBeLessThanOrEqual(660);
 await expect(feed.locator('li').last()).toBeInViewport();
});

test('Each timed mode sounds one tick per displayed second from 15 through 1',async({page})=>{
 await page.goto('http://127.0.0.1:8765/index.html');
 await page.locator('#arena-loading').waitFor({state:'detached'});
 await page.evaluate(()=>{
  document.getElementById('bt-spark-root').hidden=true;
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
  window.tickCount=0;
  audioCtx={state:'running',currentTime:0,createOscillator:()=>({frequency:param,connect(){},disconnect(){},start(){if(this.type==='triangle')window.tickCount++;},stop(){}}),createGain:()=>({gain:param,connect(){},disconnect(){}})};
  soundEnabled=true;
 });
 await page.clock.install();
 await page.evaluate(()=>startPaper('paper1'));
 await page.clock.runFor(44000);expect(await page.evaluate(()=>tickCount)).toBe(0);
 await page.clock.runFor(1000);await expect(page.locator('#quiz .bt-timer-warning')).toBeVisible();
 await page.clock.runFor(14000);await expect(page.locator('#quiz .bt-timer-warning')).toBeVisible();
 expect(await page.evaluate(()=>tickCount)).toBe(15);
 await page.clock.runFor(2000);expect(await page.evaluate(()=>tickCount)).toBe(15);
 await page.evaluate(async()=>{showScreen('home');await BTAssessmentPractice.open();});
 await page.clock.runFor(45000);expect(await page.evaluate(()=>tickCount)).toBe(16);
 await page.evaluate(()=>toggleSound());await page.clock.runFor(1000);expect(await page.evaluate(()=>tickCount)).toBe(16);
 await page.evaluate(()=>toggleSound());await page.clock.runFor(14000);expect(await page.evaluate(()=>tickCount)).toBe(29);
});

test('Signed-in daily decks skip displayed questions and assessment choices queue ranked points',async({page})=>{
 const src=require('node:fs').readFileSync('js/bt-spark.js','utf8');
 const app=src.slice(0,src.indexOf('if(!config||!config.apiKey'))+`
  user={uid:'daily-player'};profile={uid:user.uid,username:'Player',outlet:'Matara'};
  F={doc:()=>null,arrayUnion:k=>[k],setDoc:async()=>{}};sync=()=>{};
  window.pendingForTest=getQueue;finishLoading();
 })();`;
 await page.route('**/js/bt-spark.js',r=>r.fulfill({contentType:'text/javascript',body:app}));
 await page.goto('http://127.0.0.1:8765/index.html');
 await page.evaluate(()=>startPaper('paper1'));
 const paper=await page.locator('#q-text').textContent();
 await page.reload();await page.evaluate(()=>startPaper('paper1'));
 expect(await page.locator('#q-text').textContent()).not.toBe(paper);
 await page.evaluate(async()=>{goHome();confirmModal();await BTAssessmentPractice.open();});
 const seen=await page.evaluate(()=>{
  const bank=BTAssessmentPractice.getQuestions(),visited=[];
  for(const q of bank){
   visited.push(q.q);
   const card=document.querySelector('#assessment-practice');
   if(!q.answer.correct.length){card.querySelector('.aq-action').click();card.querySelector('.next-btn#aq-next-btn').click();continue;}
   for(const n of q.answer.correct)card.querySelectorAll('.opt-btn')[n-1].click();
   if(q.answer.correct.length>1)card.querySelector('.aq-action').click();
   const [event]=pendingForTest();return {visited,event,key:BTAssessmentPractice.scoringKey(q.row-1).ans};
  }
 });
 expect(seen.event.paper).toBe('assessment');expect(seen.event.selected).toBe(seen.key);
 expect(seen.event.points).toBe(10+seen.event.remaining);
 await page.reload();await page.evaluate(()=>BTAssessmentPractice.open());
 const deck=await page.evaluate(()=>BTAssessmentPractice.getQuestions().map(q=>q.q));
 expect(deck).toHaveLength(76-seen.visited.length);expect(deck.some(q=>seen.visited.includes(q))).toBe(false);
});

test('Outlet review shows the player and route, preserves pending work on Back and returns after the last decision',async({page})=>{
 const app=require('node:fs').readFileSync('js/bt-spark.js','utf8');
 const fixture=app.slice(0,app.indexOf('if(!config||!config.apiKey'))+`
  user={uid:'admin'};admins=true;profile={uid:'admin',username:'Manager',outlet:'Other'};
  const docs={
   'users/a':{username:'Amali',outlet:'Matara'},'users/b':{username:'Ravi',outlet:'Galle'},
   'outletRequests/one':{uid:'a',from:'Matara',to:'Galle',status:'pending'},
   'outletRequests/two':{uid:'b',from:'Galle',to:'Matara',status:'pending'}
  };
  const read=async key=>({exists:()=>!!docs[key],data:()=>docs[key]});
  F={doc:(_,collection,id)=>collection+'/'+id,getDoc:read,serverTimestamp:()=>1,
   Timestamp:{fromMillis:()=>({seconds:0,nanoseconds:0,toMillis:()=>0})},
   runTransaction:async(_,write)=>write({get:read,update:(ref,changes)=>Object.assign(docs[ref],changes)})};
  window.sendRequests=()=>receiveOutletRequests({docs:Object.entries(docs).filter(([k,v])=>k.startsWith('outletRequests/')&&v.status==='pending').map(([key,data])=>({id:key.split('/')[1],data:()=>data}))});
  window.fixtureDocs=docs;finishLoading();profilePanel();
 })();`;
 await page.route('**/js/bt-spark.js',route=>route.fulfill({contentType:'text/javascript',body:fixture}));
 await page.setViewportSize({width:320,height:660});
 await page.goto('http://127.0.0.1:8765/index.html');
 await expect(page.locator('.arena-outlet-pill')).toHaveText('No outlet selected');
 await page.evaluate(()=>sendRequests());
 const rows=page.locator('.arena-outlet-requests article');
 await expect(rows).toHaveCount(2);
 await expect(rows.first()).toContainText('Amali');await expect(rows.first()).toContainText('From Matara to Galle');
 await page.getByRole('button',{name:'Back to Manage'}).click();
 await page.evaluate(()=>sendRequests());
 await page.getByRole('button',{name:'Outlet change requests (2)',exact:true}).click();
 await rows.first().getByRole('button',{name:'Approve'}).click();
 await expect(rows).toHaveCount(1);await expect(rows.first()).toContainText('Ravi');
 await rows.first().getByRole('button',{name:'Reject'}).click();
 await expect(page.getByRole('heading',{name:'Manage',exact:true})).toBeVisible();
 const saved=await page.evaluate(()=>fixtureDocs);
 expect(saved['outletRequests/one'].status).toBe('approved');expect(saved['users/a'].outlet).toBe('Galle');
 expect(saved['outletRequests/two'].status).toBe('rejected');expect(saved['users/b'].outlet).toBe('Galle');
});

test('Answer feedback crosses the original top-right border and its points toast stays compact',async({page})=>{
 const app=require('node:fs').readFileSync('js/bt-spark.js','utf8');
 const fixture=app.slice(0,app.indexOf('if(!config||!config.apiKey'))+'window.awardForTest=award;finishLoading();})();';
 await page.route('**/js/bt-spark.js',route=>route.fulfill({contentType:'text/javascript',body:fixture}));
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('http://127.0.0.1:8765/index.html');
 await page.evaluate(()=>startPaper('paper1'));
 for(const width of [320,390,391,768,1280]){
  await page.setViewportSize({width,height:800});
  for(const correct of [true,false,null]){
   await page.evaluate(correct=>{
    showExplanation(correct,correct===null,{exp:'Read the explanation carefully. '.repeat(10),si:''});
    awardForTest(correct?20:0,correct,false,correct===null);
   },correct);
   const card=page.locator('#quiz .result-card');
   await card.evaluate(node=>Promise.all(node.getAnimations().map(a=>a.finished)));
   const geometry=await card.evaluate(node=>{
    const art=node.querySelector('img').getBoundingClientRect(),box=node.getBoundingClientRect();
    const text=document.createRange();text.selectNodeContents(node.querySelector('.rc-eng'));
    const overlap=[...text.getClientRects()].some(line=>line.bottom>art.top&&line.top<art.bottom&&line.right>art.left&&line.left<art.right);
    return [art.top-box.top,box.right-art.right,art.width,art.height,overlap];
   });
   expect(geometry).toEqual(width<=390?[-15,9,75.25,92.75,false]:[-20,9,96.25,113.75,false]);
   const toast=page.locator('.pg-earned-toast img');
   await expect(toast).toHaveCSS('width','48px');await expect(toast).toHaveCSS('height','55px');
   await expect(toast).toHaveCSS('object-fit','contain');
  }
 }
});

test('The final Questions card lists all ten review-only questions with their original bilingual answers',async({page})=>{
 await page.goto('http://127.0.0.1:8765/index.html');
 await page.evaluate(()=>{document.getElementById('bt-spark-root').hidden=true;openQuestions();});
 const bg=await page.locator('#paper-select').evaluate(el=>getComputedStyle(el).backgroundImage);
 expect(bg).toContain('chalk-food-v45.png');expect(bg).toContain('0.75');
 await page.evaluate(()=>openStudy());await page.locator('.pa-study-card').first().waitFor();
 await expect(page.locator('#study-app .pa-study-qa-link')).toHaveCount(0);
 await page.evaluate(()=>openQuestions());
 const link=page.getByRole('button',{name:'Questions and answers',exact:true});
 await expect(link).toBeVisible();expect(await link.evaluate(el=>el===el.parentElement.lastElementChild)).toBe(true);
 await expect(link).toHaveCSS('border-left-color','rgb(22, 132, 71)');
 await expect(link.locator('.pc-title')).toHaveCSS('color','rgb(32, 53, 43)');
 await expect(link.locator('.pc-desc')).toHaveCSS('color','rgb(68, 84, 75)');
 await link.click();
 for(const id of ['questions-answers','quiz','assessment-practice','review']){
  const background=await page.locator('#'+id).evaluate(el=>getComputedStyle(el).backgroundImage);
  expect(background).toContain('36, 39, 39, 0.85');expect(background).toContain('chalk-food-v45.png');
 }
 for(const scheme of ['dark','light']){
  await page.emulateMedia({colorScheme:scheme});
  await expect(page.locator('#q-text')).toHaveCSS('color','rgb(255, 253, 250)');
  await expect(page.locator('#aq-q-text')).toHaveCSS('background-color','rgb(38, 41, 41)');
  await expect(page.locator('#qa-reader-content details').first()).toHaveCSS('background-color','rgb(255, 253, 250)');
 }
 const rows=page.locator('.pa-study-qa details');
 await expect(rows).toHaveCount(10);
 const records=await page.evaluate(()=>BTAssessmentPractice.getStudyQuestions());
 for(const si of [false,true]){
  if(si)await page.locator('#qa-reader-content .translate-btn').click();
  for(const [i,q] of records.entries()){
   const row=rows.nth(i);await expect(row.locator('summary')).toHaveText(si?q.siQ:q.q);
   await row.evaluate(el=>el.open=true);
   expect(await row.locator('p').textContent()).toBe(si?q.answer.siSuggested:q.answer.suggested);
   expect(await row.locator('li').allTextContents()).toEqual(si?q.siOpts:q.opts);
  }
 }
 await page.getByRole('button',{name:'Back to Questions',exact:true}).click();
 await link.click();await expect(page.locator('.pa-study-qa')).toHaveAttribute('lang','en');
});
