import assert from 'node:assert/strict';
import test from 'node:test';
import { Campaign } from '../src/game/campaign.js';
import { CHAPTERS, MISSIONS } from '../src/missions/index.js';

const KEY = 'petalwake.campaign.v1';
function fixture(t) {
  const calls = { seeds: 0, strip: 0, abort: 0, focus: 0 };
  const progress = { version: 1, unlocked: ['prologue'], missions: { '0-1': { stars: 3, bestTime: 10, bestScore: 99 } }, challenges: { C1: { stars: 2 } }, completed: false };
  const data = new Map([[KEY, JSON.stringify(progress)], ['petalwake.treasures.v1','["treasure"]'], ['petalwake.free.v1','{"x":42}'], ['petalwake.kickflip.v1','true']]);
  const focus = { focus: () => calls.focus++ };
  for (const [name,value] of Object.entries({ localStorage: { getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,v) }, document: { activeElement: focus } })) {
    const old = Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{ configurable:true, value });
    t.after(()=>{ if(old)Object.defineProperty(globalThis,name,old); else delete globalThis[name]; });
  }
  const pads = Object.values(MISSIONS).map(m=>({ id:`${m.start.town}/${m.start.building}`, townId:m.start.town, building:m.start.building, pos:{x:10,z:20,y:3},yaw:0.2 }));
  const game = {
    mode:'campaign',state:'play',paused:false,
    input:{ pressed:new Set() }, flight:{ pos:{x:562,z:1699},vel:{x:0,z:0} },
    seeds:{ reset:()=>calls.seeds++ },strip:{ clear:()=>calls.strip++ },
    gameplay:{ landing:{ busy:true,abort(){calls.abort++;this.busy=false;} },hush:5,playing:false,intro:0,pads,open:pads,hud:{ job:()=>{} },courier:{setPads:()=>{}} },
    toast:()=>{},
  };
  const c=Object.create(Campaign.prototype);
  Object.assign(c,{ game,progress,unlocked:new Set(['prologue']),active:false,mission:null,run:null,results:null,checkpoint:null,finishT:0,uiOpen:false,_briefMission:null,windWarn:0 });
  for(const name of ['routeBook','brief','resultsEl','pauseEl']) c[name]={hidden:true};
  c.resetDialog={open:false,showModal(){this.open=true;},close(){this.open=false;}};
  c.resetCancel=focus;
  c._pause=on=>{game.paused=on;};
  c._dimHud=()=>{};c._requestLock=()=>{};c._setTarget=()=>{};c._updateStrip=()=>{};
  c._refreshTitleInfo=()=>{};
  c._placeAbove=pad=>{calls.placed=pad;};
  c._placeAtChapterStart=()=>{calls.chapterStart=true;};
  c.openBrief=id=>{c._briefMission=id;c.uiOpen=true;game.paused=true;};
  return {c,game,calls,data};
}

test('all 12 main missions and 5 challenges can start without completed predecessors',t=>{
  const {c}=fixture(t);
  assert.equal(Object.keys(MISSIONS).length,17);
  for(const id of Object.keys(MISSIONS)) assert.equal(c.missionUnlocked(id),true,id);
  assert.equal(c.missionUnlocked('missing'),false);
  assert.equal(c.startMission('C5'),true);
  assert.equal(c.mission.id,'C5');
});

test('late mission airspace and courier pads are accessible on a fresh save',t=>{
  const {c,game}=fixture(t);
  const position={...game.flight.pos};
  c._wind(1);
  assert.deepEqual(game.flight.pos,position);
  const pads=[{pos:{x:-70,z:1057}},{pos:{x:176,z:-1181}},{pos:{x:562,z:1699}}];
  assert.deepEqual(c.courierPads(pads),pads);
});

test('restarting clears the run and pending completion, restores the start checkpoint and keeps best scores',t=>{
  const {c,game,calls,data}=fixture(t), saved=data.get(KEY);
  c.mission=MISSIONS['1-2'];c.active=true;c.run={time:100,done:new Set([0])};
  c.checkpoint={x:999,z:999};c.finishT=0.4;c.results={old:true};
  assert.equal(c.restartMission(),true);
  assert.equal(c.mission.id,'1-2');assert.equal(c.run.time,0);assert.equal(c.run.done.size,0);
  assert.equal(c.run.seeds,0);assert.equal(c.finishT,0);assert.equal(c.results,null);
  assert.deepEqual(c.checkpoint,{x:10,z:20,yaw:0.2});
  assert.equal(calls.seeds,1);assert.equal(calls.abort,1);assert.equal(game.paused,false);
  assert.equal(data.get(KEY),saved);assert.equal(c.progress.missions['0-1'].stars,3);
});

test('restart from results uses that mission; no current mission is a safe no-op',t=>{
  const {c}=fixture(t);
  assert.equal(c.restartMission(),false);
  c.results={mission:MISSIONS.C2};
  assert.equal(c.restartMission(),true);assert.equal(c.mission.id,'C2');
});

test('asking for progress reset and cancelling preserves storage and the active run',t=>{
  const {c,game,data,calls}=fixture(t),before=[...data];
  c.active=true;c.mission=MISSIONS['0-1'];const run=c.run={time:123};
  assert.equal(c.requestProgressReset(),true);assert.equal(c.resetDialog.open,true);
  assert.equal(game.paused,true);assert.deepEqual([...data],before);
  c.cancelProgressReset();
  assert.equal(c.resetDialog.open,false);assert.equal(game.paused,false);
  assert.equal(c.uiOpen,false);assert.equal(c.run,run);assert.deepEqual([...data],before);
  assert.ok(calls.focus>=2);
});

test('cancelling reset from the selector preserves its pause state and overlay',t=>{
  const {c,game}=fixture(t);
  c.uiOpen=true;game.paused=true;c.routeBook.hidden=false;
  c.requestProgressReset();c.cancelProgressReset();
  assert.equal(game.paused,true);assert.equal(c.uiOpen,true);assert.equal(c.routeBook.hidden,false);
});

test('full reset cannot run without confirmation and only replaces the campaign save',t=>{
  const {c,game,calls,data}=fixture(t),before=[...data];
  assert.equal(c.confirmProgressReset(),false);assert.deepEqual([...data],before);
  c.mission=MISSIONS.C5;c.active=true;c.run={time:123};c.results={old:true};c.finishT=0.5;c.checkpoint={x:999};
  c.requestProgressReset();assert.equal(c.confirmProgressReset(),true);
  const saved=JSON.parse(data.get(KEY));
  assert.deepEqual(saved,{version:1,unlocked:['prologue'],missions:{},challenges:{},completed:false});
  for(const [key,value]of before)if(key!==KEY)assert.equal(data.get(key),value);
  assert.equal(c.active,false);assert.equal(c.mission,null);assert.equal(c.run,null);assert.equal(c.results,null);
  assert.equal(c.finishT,0);assert.equal(c.checkpoint,null);assert.equal(c._briefMission,'0-1');
  assert.equal(game.paused,true);assert.equal(calls.seeds,1);assert.equal(c.resetDialog.open,false);
});

test('returning from the selector resumes the original mission without clearing it',t=>{
  const {c,game}=fixture(t);
  const run=c.run={time:55};c.active=true;c.mission=MISSIONS['3-1'];
  c.routeBook.hidden=false;c.uiOpen=true;game.paused=true;
  c._resume();
  assert.equal(c.routeBook.hidden,true);assert.equal(game.paused,false);assert.equal(c.run,run);
});

test('route book keeps a requested late chapter and enables its challenge card',t=>{
  const {c}=fixture(t);
  c.rbTabs={innerHTML:''};c.rbList={innerHTML:''};c.rbTitle={textContent:''};c.rbSub={textContent:''};
  c.rbFree={textContent:''};
  c._routeLine=()=> 'test route';
  c.openRouteBook(true,'ch5');
  assert.equal(c._routeChapter,'ch5');assert.ok(c.rbList.innerHTML.includes('data-mission="C5"'));
  assert.equal(c.rbList.innerHTML.includes('disabled'),false);
  assert.equal(c.rbTabs.innerHTML.includes('disabled'),false);
  assert.equal(CHAPTERS.filter(ch=>ch.ready).length,6);
});

test('starting a selected mission from free flight saves its location and enters campaign mode',t=>{
  const {c,game,data}=fixture(t);
  game.mode='free';game.flight.pos={x:42,z:43};game.flight.agl=8;game.flight.yaw=Math.PI/4;
  assert.equal(c.startMission('5-1'),true);
  assert.equal(game.mode,'campaign');
  assert.deepEqual(JSON.parse(data.get('petalwake.free.v1')),{x:42,z:43,agl:8,yaw:45});
});

test('an open reset confirmation prevents starting or restarting a mission',t=>{
  const {c,data}=fixture(t),before=[...data];
  c.mission=MISSIONS['0-1'];c.active=true;const run=c.run={time:7};
  c.requestProgressReset();
  assert.equal(c.startMission('C5'),false);assert.equal(c.restartMission(),false);
  assert.equal(c.run,run);assert.equal(c.mission.id,'0-1');assert.deepEqual([...data],before);
});
