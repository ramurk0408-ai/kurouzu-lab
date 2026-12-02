// Run the actual game in a small DOM/canvas harness; no browser state is modified.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const noop=()=>{};
const gradient={addColorStop:noop};
const ctx=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient,createConicGradient:()=>gradient,createPattern:()=>({})},{get:(o,k)=>o[k]||noop});
function element(){const classes=new Set(),listeners={};return {listeners,children:[],style:{setProperty:noop},dataset:{},textContent:'',innerHTML:'',open:false,classList:{add:(x)=>classes.add(x),remove:(x)=>classes.delete(x),contains:x=>classes.has(x)},getContext:()=>ctx,toDataURL:()=>'',getBoundingClientRect:()=>({width:900,height:550,left:0,top:0}),addEventListener:(name,fn)=>listeners[name]=fn,setAttribute:noop,showModal(){this.open=true},close(){this.open=false}}}
const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id)};
const document={getElementById:get,createElement:element,addEventListener:noop,body:{dataset:{view:'lab'}},querySelectorAll:()=>[],fonts:{ready:new Promise(()=>{})}};
let code=fs.readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
code=code.slice(0,code.lastIndexOf('}'))+`globalThis.game={SP,R,MS,unlocked,make,react,checkMis,paused,renderMis,renderRail,renderDex,view,setEventMode,touchImpact,draw,act,findGrab,reactionTarget,loop,getScale:()=>SC,getWaves:()=>touchWaves,getPointers:()=>ptrs,getState:()=>S,setState:x=>{S=x;found=new Set(x.found||[])},setBodies:x=>bodies=x,getBodies:()=>bodies,step};}`;
const sandbox={document,window:{devicePixelRatio:1,addEventListener:noop},matchMedia:()=>({matches:true}),ResizeObserver:class{observe(){}},localStorage:{getItem:()=>null,setItem:noop},performance:{now:()=>0},requestAnimationFrame:noop,setTimeout:noop,setInterval:noop,clearInterval:noop,console,Math,Set,Map};
vm.createContext(sandbox);vm.runInContext(code,sandbox);const g=sandbox.game;
assert.equal(g.MS.length,12);assert(!g.MS.some(m=>m.t==='chain'));
g.setState({m:0,cnt:0,found:[],score:0,best:0,snd:0});assert.deepEqual([...g.unlocked()],['H']);
let added=[];assert(g.react(g.make('H',100,100),g.make('H',100,100),added));assert.equal(added[0].s,'H2');assert.equal(g.getState().cnt,1);g.checkMis();assert.equal(g.getState().m,1);assert(g.paused(),'Result should pause physics');assert(get('ban').innerHTML.includes('わかった！'));assert(g.unlocked().has('O'));assert(g.unlocked().has('spark'));
get('ban').classList.remove('on');assert(!g.paused());get('story').classList.add('on');assert(g.paused());get('story').classList.remove('on');get('notebook').showModal();assert(g.paused());get('notebook').close();document.body.dataset.view='dex';assert(g.paused());document.body.dataset.view='lab';
// Verify all mission products are reachable with currently unlocked elements and reaction rules.
for(let i=0;i<12;i++){g.setState({m:i,cnt:0,found:[],score:0,best:0,snd:0});const available=new Set([...g.unlocked()].filter(x=>g.SP[x]));let changed=true;while(changed){changed=false;for(const [pair,r] of Object.entries(g.R)){if(pair.split('|').every(x=>available.has(x))&&(!r.heat||g.unlocked().has('spark'))){for(const x of r.out)if(!available.has(x)){available.add(x);changed=true}}}}if(g.MS[i].t==='make')assert(available.has(g.MS[i].s),'Unreachable mission '+i);else assert.equal([...available].filter(x=>g.SP[x].need).length,15)}
// Chemistry model must conserve atom counts, even when reactions are simplified.
function atoms(formula){const r={};for(const m of formula.matchAll(/([A-Z][a-z]?)(\d*)/g))r[m[1]]=(r[m[1]]||0)+Number(m[2]||1);return r}
function total(list){const out={};for(const f of list)for(const [a,n] of Object.entries(atoms(f)))out[a]=(out[a]||0)+n;return Object.fromEntries(Object.entries(out).sort())}
for(const [pair,r] of Object.entries(g.R))assert.deepEqual(total(pair.split('|')),total(r.out),pair);
for(const path of ['lab.css','event.css','assets/cosmii-purple.webp'])assert(fs.existsSync(path));
g.setEventMode(false);const standardScale=g.getScale();g.setEventMode(true);assert(g.getScale()>standardScale*2);assert.equal(document.body.dataset.event,'true');
for(let i=0;i<30;i++)g.touchImpact(200,200,'H');assert.equal(g.getWaves().length,16);g.draw();
g.setBodies([]);for(let i=0;i<150;i++)g.act(250,250,'H');assert.equal(g.getBodies().length,110);g.setEventMode(false);assert.equal(g.getWaves().length,0);assert.equal(document.body.dataset.event,'false');g.draw();
console.log('PASS: event size toggle; bounded touch effects; draw paths; event particle cap; mode cleanup.');
g.setState({m:0,cnt:0,found:[],score:0,best:0,snd:0});const held=g.make('H',300,250),other=g.make('H',360,250);g.setBodies([held,other]);assert.equal(g.findGrab(300,250),held);assert.equal(g.reactionTarget(held).other,other);
const input=get('cv').listeners;const event=(type,x,y,id=1)=>({type,clientX:x,clientY:y,pointerId:id,preventDefault:noop});
input.pointerdown(event('pointerdown',300,250));assert.equal(g.getPointers().get(1).body,held);input.pointermove(event('pointermove',200,150));g.step(.016);assert(held.x<300&&held.y<250,'Dragging should move the existing body');assert.equal(g.getBodies().length,2);g.draw();input.pointerup(event('pointerup',200,150));assert.equal(g.getPointers().size,0);assert(held.vx<0&&held.vy<0,'Release should retain bounded momentum');
g.setBodies([g.make('H',300,250)]);input.pointerdown(event('pointerdown',300,250));input.pointerup(event('pointerup',300,250));assert.equal(g.getBodies().length,2,'Tap without dragging still places material');
g.setBodies([g.make('H',300,250)]);input.pointerdown(event('pointerdown',300,250));input.pointercancel(event('pointercancel',300,250));assert.equal(g.getBodies().length,1,'Cancelled touch must not spawn');assert.equal(g.getPointers().size,0);
g.setBodies([g.make('H',300,250)]);input.pointerdown(event('pointerdown',300,250,1));input.pointerdown(event('pointerdown',300,250,2));assert.equal(g.getPointers().get(2).body,null,'Two hands cannot grab the same body');input.pointercancel(event('pointercancel',300,250,1));input.pointercancel(event('pointercancel',300,250,2));
console.log('PASS: drag movement; fling; tap-to-spawn; cancelled touch; exclusive multi-touch grabs; reaction guidance.');
g.setState({m:0,cnt:0,found:[],score:0,best:0,snd:0});g.setBodies([]);g.react(g.make('H',200,200),g.make('H',200,200),[]);g.loop(1000);assert.equal(g.getState().m,0,'Show the product before the result screen');g.loop(1451);assert.equal(g.getState().m,1);assert(g.paused());
console.log('PASS: result screen waits for the reaction reveal, then advances and pauses.');
console.log('PASS: first mission reaction and progression; modal pause; all 12 mission paths; all reaction atom counts; local assets.');
