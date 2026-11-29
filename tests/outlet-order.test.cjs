const fs=require('fs'),assert=require('assert/strict');
const source=fs.readFileSync('js/bt-spark.js','utf8');
const users=[['Solo',300],['Team',40],['Team',60],['Duo',80],['Duo',60]].map(([outlet,n])=>({outlet,outletPoints:{[outlet]:n},outletAnswers:{[outlet]:1},outletWeeklyPoints:{['W__'+outlet]:n},outletWeeklyAnswers:{['W__'+outlet]:1}}));
const ranked=new Function('users','OUTLETS','rankEligible','week',source.slice(source.indexOf('function ranked('),source.indexOf('// Use the same numerator'))+';return ranked')(users,['Solo','Team','Duo','Empty'],()=>true,()=>'W');
for(const period of ['weekly','alltime'])assert.deepEqual(ranked(period,true).map(x=>x.name),['Duo','Team','Solo','Empty']);
