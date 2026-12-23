const assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const code = fs.readFileSync(require('node:path').join(__dirname,'../../assets/js/android-onboarding.js'),'utf8');
const ROOT='https://appassets.androidplatform.net/';
const storage=new Map();
const progress='epochlex-android-tour-progress-v3';
function launch(url=ROOT, android=true, missing=[]) {
  let destination, clickCount=0, exited=0;
  const doc={};
  function el(tag='DIV',rect={left:20,right:330,top:180,bottom:220,width:310,height:40}) {
    return {tagName:tag,hidden:false,inert:false,disabled:false,tabIndex:0,attrs:{},children:[],handlers:{},isConnected:true,offsetWidth:340,offsetHeight:155,dataset:{},
      classList:{add(){},remove(){}},style:{removeProperty(k){delete this[k]},setProperty(k,v){this[k]=v}},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]??null},removeAttribute(k){delete this.attrs[k]},
      addEventListener(k,v){this.handlers[k]=v},append(e){this.children.push(e)},prepend(e){this.children.unshift(e)},focus(){},click(){clickCount++},scrollIntoView(){},
      closest(){return null},getClientRects(){return this.hidden?[]:[rect]},getBoundingClientRect(){return rect},querySelector(s){return this.nodes?.[s]??null},querySelectorAll(){return []},innerHTML:''};
  }
  const header=el('HEADER'), body=el('BODY'), root=el('HTML'), dialog=el(), content=el(), heading=el('H2'), spot=el(), hit=el('BUTTON'), sheet=el(), more=el('BUTTON'), closer=el('BUTTON'), link=el('A');
  root.clientWidth=360; sheet.hidden=true; sheet.nodes={'.pwa-more-close':closer}; closer.click=()=>{sheet.hidden=true}; more.click=()=>{sheet.hidden=false};
  link.href=ROOT+'terms/4-bit-quantization/'; 
  body.append(header); content.nodes={'h2':heading};
  let overlay,help;
  const targets=new Map();
  Object.assign(doc,{body,documentElement:root,currentScript:{src:ROOT+'assets/js/android-onboarding.js'},activeElement:body,querySelector(s){
    if(missing.includes(s))return null;
    if(s==='.site-header .header-inner'||s==='.site-header')return header;
    if(s==='.pwa-more-sheet')return sheet;
    if(s==='.pwa-app-more')return more;
    if(s==='#dictionary .term-name a')return link;
    if(s==='.el-guide-help')return help;
    if(!targets.has(s))targets.set(s,el());
    return targets.get(s);
  },createElement(tag){const x=el(tag.toUpperCase());if(tag==='div'){overlay=x;x.nodes={'.el-guide-dialog':dialog,'.el-guide-content':content,'.el-tour-spot':spot,'.el-tour-hit':hit}}else{help=x}return x;},addEventListener(){}});
  const window={innerHeight:780, addEventListener(){},...(android?{EpochLexAndroid:{exitApp(){exited++}}}:{})};
  const env={window,document:doc,URL,location:{href:url,replace(x){destination=x}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},requestAnimationFrame:f=>f(),setTimeout,Date};
  vm.runInNewContext(code,env);
  const click=action=>overlay.handlers.click({target:{closest:()=>({dataset:{action}})}});
  return {click,window,content,spot,hit,overlay,sheet,help,exited:()=>exited, destination:()=>destination,clickCount:()=>clickCount, header};
}
const tick=()=>new Promise(r=>setImmediate(r));
const stop=(a,n,title)=>{
  assert.match(a.content.innerHTML,new RegExp('Guide · '+n+' of 8'));
  assert.match(a.content.innerHTML,title);
  assert.equal(a.spot.hidden,false);
};
(async()=>{
  let a=launch(); assert.match(a.content.innerHTML,/Welcome to EpochLex/);
  a.click('exit');assert.equal(a.exited(),1);a.click('accept');await tick(); stop(a,1,/Search EpochLex/);
  assert.equal(storage.get('epochlex-android-terms-v1'),'1');
  a.click('next');await tick();stop(a,2,/Filter by category/);
  a.click('next');await tick();stop(a,3,/Browse A–Z/);
  a.click('next');assert.equal(a.destination(),ROOT+'terms/4-bit-quantization/');
  a=launch(a.destination());await tick();stop(a,4,/Explore a dictionary entry/);a.click('try');assert.equal(a.clickCount(),1);
  a.click('previous');assert.equal(a.destination(),ROOT);
  a=launch(ROOT);await tick();stop(a,3,/Browse A–Z/);a.click('next');
  a=launch(a.destination());await tick();stop(a,4,/Explore a dictionary entry/);a.hit.handlers.click();assert.equal(a.clickCount(),1);
  a.click('next');assert.equal(a.destination(),ROOT+'categories.html');
  a=launch(a.destination());await tick();stop(a,5,/Explore Categories/);a.click('next');assert.equal(a.destination(),ROOT+'word-of-the-day/');
  a=launch(a.destination());await tick();stop(a,6,/Word of the Day/);a.click('try');assert.equal(a.clickCount(),1);a.click('next');
  assert.equal(a.destination(),ROOT+'about.html');
  a=launch(a.destination());await tick();stop(a,7,/About & More/);assert.equal(a.sheet.hidden,false);
  a.click('next');await tick();stop(a,8,/Make it yours/);assert.equal(a.sheet.hidden,true);a.click('try');assert.equal(a.clickCount(),1);
  a.click('next');assert.equal(a.destination(),ROOT);assert.equal(storage.has(progress),false);assert.equal(storage.get('epochlex-android-tour-v3'),'1');
  a=launch();await tick();assert.equal(a.overlay.hidden,true);a.help.handlers.click();a.click('tour');await tick();stop(a,1,/Search EpochLex/);
  a.click('skip');assert.equal(a.overlay.hidden,true);assert.equal(a.header.inert,false);
  // Upgrading from the previous, completed 20-stop tour preserves terms but
  // resets obsolete progress and offers the eight-stop version once.
  storage.delete('epochlex-android-tour-v3');
  storage.set('epochlex-android-tour-v2','1');
  storage.set('epochlex-android-tour-progress-v2',JSON.stringify({index:17,entry:null}));
  a=launch();await tick();stop(a,1,/Search EpochLex/);assert.equal(storage.has('epochlex-android-tour-progress-v2'),false);
  // Missing entry link: remain on Browse and use the pronunciation card fallback.
  a=launch(ROOT,true,['#dictionary .term-name a']);await tick();a.click('next');await tick();a.click('next');await tick();
  a.click('next');await tick();stop(a,4,/Explore a dictionary entry/);assert.equal(a.destination(),undefined);
  a.click('next');assert.equal(a.destination(),ROOT+'categories.html');
  assert.equal(launch(ROOT,false).overlay,undefined);
  console.log('PASS: exactly eight contextual stops, real page transitions, Back, optional actions, More sheet, finish, replay, skip, upgrade, missing entry fallback and Android guard.');
})().catch(e=>{console.error(e);process.exitCode=1});
