import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { addXp, xpForWin, xpToNext, withBonus } from "../creatures/leveling.js";
import { sky } from "../world/sky.js";
import { BattleBackdrop } from "./backdrops.jsx";
import { lifeStage, speciesOf, creatureSprite, useSpritesLoaded, CreatureIcon, glowLevel, drawGlowing, groundShadow, liesFlat, flies, spriteImage } from "../creatures/species.jsx";
import { typeBg, typeEdge } from "../creatures/typeTint.js";
import { levelUpMoves, moveById, TYPE_COLORS } from "./moves.js";
import { moveEffectText, FIELDS } from "./movelist.js";
import { makeBattler, battleStats, executeBattleMove, endOfRound, aiPickMove, goesFirst, benchState, usableMoves, isPhysical, leechDrain, isTangled, fleeChance } from "./engine.js";
import { STATUS, toWorld, toBattle } from "./statuses.js";

// ─── Battle components ────────────────────────────────────────────────────────
// How much of its frame a stage's drawing fills, top to bottom (0–1; null until loaded)
const fillCache={};
function artFill(sp,stage){
  const key=sp.name+"/"+stage; if(fillCache[key]!=null) return fillCache[key];
  const img=spriteImage(sp,stage,"south"), W=img?.naturalWidth||img?.width, H=img?.naturalHeight||img?.height; if(!img||img.complete===false||!W) return null;
  const cv=document.createElement("canvas"); cv.width=W; cv.height=H; const g=cv.getContext("2d"); g.drawImage(img,0,0);
  const d=g.getImageData(0,0,cv.width,cv.height).data; let top=-1,bot=-1;
  for(let y=0;y<cv.height;y++){ let any=false; for(let x=0;x<cv.width;x++) if(d[(y*cv.width+x)*4+3]>20){any=true;break;} if(any){ if(top<0) top=y; bot=y; } }
  return (fillCache[key]=top<0?null:(bot-top+1)/cv.height);
}
export function BattleSprite({creature,size=90,flipped=false,shake=false,burst=0}){
  useSpritesLoaded();
  // Wild foe faces the player (front three-quarter); yours is seen from behind
  const st=lifeStage(creature), sp=speciesOf(creature);
  const img=creatureSprite(creature,st.id,flipped?"south-west":"north-east",true);
  // Young ones are drawn smaller (Dec 7): each stage's drawing fills its frame differently (a round
  // baby Scuffinch nearly fills it), so the size goes by how tall the creature itself is drawn,
  // and a baby stands about 60% as tall as its adult, an adolescent about 80% (as on the map)
  const fill=artFill(sp,st.id), adultFill=artFill(sp,"adult"), stageK=fill&&adultFill?Math.min(1.15,st.scale*adultFill/fill):(0.55+0.45*st.scale);
  const px=Math.round(size*Math.min(1.25,Math.max(0.75,creature.dna.size))*stageK);
  const style={imageRendering:"pixelated",position:"relative",filter:shake?"brightness(1.6) saturate(1.5)":"none",transition:"filter 0.08s"};
  // Its own silhouette as its shadow (flying ones: further down and fainter)
  const sh=img?groundShadow(img,liesFlat(creature)):null, k=px/96, fly=flies(creature);
  const shUrl=sh?(sh.url||(sh.url=sh.cv.toDataURL())):null;
  return <div style={{width:size,height:size,display:"flex",alignItems:"flex-end",justifyContent:"center",position:"relative"}}>
    {shUrl&&<img src={shUrl} alt="" style={{position:"absolute",imageRendering:"pixelated",pointerEvents:"none",left:(size-px)/2+sh.dx*k,top:size-px+(sh.dy+(fly?10:0))*k,width:sh.cv.width*k,height:sh.cv.height*k,opacity:fly?0.6:1}}/>}
    {img?(sp.glow?<GlowSprite img={img} creature={creature} stage={st.id} px={px} style={style} burst={burst}/>:<img src={img.src} alt={sp.name} width={px} height={px} style={style}/>):null}
  </div>;
}
// A glowing creature (Glimmerwick) in battle: its lantern blinks, drawn on a canvas every frame
function GlowSprite({img,creature,stage,px,style,burst}){
  const ref=useRef(null), live=useRef({img,creature,stage,burst});
  live.current={img,creature,stage,burst};
  useEffect(()=>{
    let raf=0; const cv=ref.current, g=cv.getContext("2d"), pad=0.35, W=cv.width;
    const draw=()=>{ const {img,creature,stage,burst}=live.current;
      g.clearRect(0,0,W,W); g.imageSmoothingEnabled=false;
      const s=W/(1+pad*2); drawGlowing(g,img,glowLevel(creature,stage,performance.now(),burst),W*pad/(1+pad*2),W*pad/(1+pad*2),s,s);
      raf=requestAnimationFrame(draw); };
    draw(); return ()=>cancelAnimationFrame(raf);
  },[]);
  // The canvas is a bit bigger than the sprite so the halo has room
  const big=Math.round(px*1.7);
  return <canvas ref={ref} width={163} height={163} aria-label={speciesOf(creature).name} style={{...style,width:big,height:big,margin:`0 ${-(big-px)/2}px ${-(big-px)/2}px`}}/>;
}

// ♀ pink, ♂ blue, next to the name
const SexMark=({sex})=>sex==="F"?<span style={{color:"#f9a8d4",marginLeft:4}} aria-label="female">♀</span>:sex==="M"?<span style={{color:"#93c5fd",marginLeft:4}} aria-label="male">♂</span>:null;
export function HpBar({current,max,label,level,sex=null,xp=null}){
  const pct=Math.max(0,Math.min(1,current/max)), over=current>max;
  const col=over?"#a3e635":pct>0.5?"#4ade80":pct>0.25?"#facc15":"#f87171";
  return(
    <div style={{position:"relative",overflow:"hidden",background:"#1a1a2e",border:"1px solid #2a2a4a",borderRadius:6,padding:xp?"6px 10px 8px":"6px 10px",minWidth:150}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
        <span style={{color:"#e2e8f0",fontSize:12,fontWeight:"bold"}}>{label}<SexMark sex={sex}/></span>
        <span style={{color:"#64748b",fontSize:10}}>Lv{level}</span>
      </div>
      <div style={{background:"#0f0f1e",borderRadius:3,height:8,overflow:"hidden",marginBottom:3}}>
        <div style={{width:`${pct*100}%`,height:"100%",background:col,borderRadius:3,transition:"width 0.3s"}}/>
      </div>
      <div style={{color:over?"#a3e635":"#64748b",fontSize:10,textAlign:"right"}}>{current}/{max}{over?" 🌿":""}</div>
      {xp&&<div title="Experience toward the next level" style={{position:"absolute",left:0,right:0,bottom:0,height:3,background:"#0f0f1e"}}>
        <div style={{width:`${Math.max(0,Math.min(1,xp.xp/xp.need))*100}%`,height:"100%",background:"#60a5fa",transition:"width 0.6s"}}/>
      </div>}
    </div>
  );
}

const BADGE_LEGACY={burn:["🔥","#f97316","burn"],poison:["☠️","#a855f7","poison"],paralyze:["⚡","#eab308","paralyzed"],freeze:["🧊","#38bdf8","frozen"]};
// Every status it has, with its level (copies running) and turns left
export function StatusBadges({b}){
  const by=new Map();
  for(const f of b.fx||[]){ const e=by.get(f.id)||{id:f.id,n:0,turns:0}; e.n++; e.turns=Math.max(e.turns,f.turns); by.set(f.id,e); }
  const items=[...by.values()].map(e=>{ const d=STATUS[e.id]||{}; return {key:e.id,icon:d.icon||"?",color:d.color||"#888",text:(d.name||e.id)+(e.n>1?" "+e.n:"")+(e.id==="knocked"?"":` · ${e.turns}`)}; });
  if(b.status&&BADGE_LEGACY[b.status]){ const[icon,color,text]=BADGE_LEGACY[b.status]; items.push({key:"legacy",icon,color,text}); }
  if(b.underground) items.push({key:"ug",icon:"🕳️",color:"#a8a29e",text:"Underground"});
  // Out of stamina: only light moves, 20% slower and weaker, until it rests
  if(b.fatigued) items.push({key:"fat",icon:"😩",color:"#fb923c",text:"Fatigued"});
  if(!items.length) return null;
  return <div style={{display:"flex",flexWrap:"wrap",gap:3,justifyContent:"flex-start",maxWidth:200}}>
    {items.map(i=><span key={i.key} style={{background:`linear-gradient(${i.color}30,${i.color}30),#111827`,border:`1px solid ${i.color}`,borderRadius:4,padding:"2px 6px",fontSize:11,color:i.color,whiteSpace:"nowrap",boxShadow:"0 1px 3px rgba(0,0,0,0.5)"}}>{i.icon} {i.text}</span>)}
  </div>;
}

const youngFoe=c=>{ const s=lifeStage(c).id; return s==="baby"||s==="adolescent"; };
export function BattleScreen({playerCreature,wildCreature:wildCreature0,foeBench=[],onCaughtMid=null,onEnd,onCapture,battleInventory,onSwapToFront,onSaveBattleHp,intro=null,canCatch=true,pods=[],onPodBroken=null,biome=null,joiners=[],onJoin=null}){
  const[showPods,setShowPods]=useState(false);
  const[levelUp,setLevelUp]=useState(null);
  const[phase,setPhase]=useState("player_turn");
  const[player,setPlayer]=useState(()=>makeBattler(playerCreature,biome));
  // The wild side can have more than one (part 8, Dec 7): a young one's parent, or the rest of a
  // Duskhowl pack, wait on its bench and come in one at a time, like a trainer's team
  const[wildCreature,setWildCreature]=useState(wildCreature0);
  const ranRef=useRef(false), fleeTriesRef=useRef(0), swapsRef=useRef({});
  const foesRef=useRef([wildCreature0,...foeBench]), foeIdxRef=useRef(0), beatenRef=useRef([]);
  // (Dec 20) others that were chasing you too: each catches up after a few rounds (the farther, the
  // later) and joins the wild side's bench, coming in after the ones before it
  const joinRef=useRef(joiners.map(j=>({...j})));
  const[foeIdx,setFoeIdx]=useState(0);
  const[enemy,setEnemy]=useState(()=>makeBattler({...wildCreature0,wild:true},biome));
  const[activeCreature,setActiveCreature]=useState(playerCreature); // tracks sprite
  const[log,setLog]=useState(()=>{
    const l=[intro||("A wild Lv"+(wildCreature.level||1)+" "+speciesOf(wildCreature).name+" appeared!")];
    if(enemy.habitatBonus) l.push(`The ${speciesOf(wildCreature).name} is on its home ground (+10%).`);
    if(player.habitatBonus) l.push(`${playerCreature.name||"Yours"} feels at home here (+10%).`);
    if(foeBench.length) l.push(youngFoe(wildCreature0)?`Its ${foeBench.length>1?"family is":"parent is"} close by, ready to defend it.`:`The rest of its pack is close by.`);
    if(joiners.length) l.push(joiners.length>1?`${joiners.length} more are chasing you too!`:`A wild ${speciesOf(joiners[0]).name} is chasing you too!`);
    return l;
  });
  const[shakeP,setShakeP]=useState(false);
  const[shakeE,setShakeE]=useState(false);
  // Flash Pattern sets off a burst of quick flashes on a glowing creature
  const[burstP,setBurstP]=useState(0), [burstE,setBurstE]=useState(0);
  const[pending,setPending]=useState(null);
  const[showSwap,setShowSwap]=useState(false);
  const[participantIds,setParticipantIds]=useState(new Set([playerCreature.id])); // for XP split
  const logRef=useRef(null);
  // The action panel keeps the height of the move buttons, so the log doesn't jump while the foe moves
  const actRef=useRef(null); const[actH,setActH]=useState(0);
  useLayoutEffect(()=>{ if(phase==="player_turn"&&!showSwap&&!showPods&&actRef.current){ const h=actRef.current.offsetHeight; if(h>actH) setActH(h); } });
  const playerRef=useRef(player);
  const busyRef=useRef(false);        // true from the moment you act until your next turn starts
  const afterQueueRef=useRef(null);   // runs once the current messages finish (e.g. the foe's turn)
  // Time in battle: each round is a turn (5 minutes) for every creature you carry
  const roundRef=useRef(0);
  // Creatures on the bench keep their stat stages, statuses and stamina (and their clocks keep running)
  const benchRef=useRef(new Map());
  // How often each of your creatures used each move (mastery)
  const usesRef=useRef({});
  // The battlefield (Blanket the Hills overgrows it for a few rounds)
  const fieldRef=useRef(null); const[field,setFieldState]=useState(null);
  const setField=f=>{ fieldRef.current=f; setFieldState(f); };
  // Statuses Dawn Chorus has cleared from the whole team
  const curedRef=useRef(new Set());
  // Pack Leader's Call: Attack stages for the whole team
  const boostRef=useRef(0);
  // Single gate for every player action: blocks double taps before React re-renders
  function claimTurn(){
    if(phase!=="player_turn"||busyRef.current) return false;
    busyRef.current=true; setPhase("message"); return true;
  }
  function giveTurnBack(){ busyRef.current=false; setPhase("player_turn"); }
  const enemyRef=useRef(enemy);
  useEffect(()=>{playerRef.current=player;},[player]);
  useEffect(()=>{enemyRef.current=enemy;},[enemy]);
  useEffect(()=>{if(logRef.current)logRef.current.scrollTop=logRef.current.scrollHeight;},[log]);

  // Message queue — items are { msg, applyState? }
  // applyState() fires when that message is displayed, syncing HP bar with log
  // Each message stays long enough to read (longer ones longer) before the next one shows
  const[kick,setKick]=useState(0); const skipRef=useRef(false), shownRef=useRef({msg:"",at:0});
  const readTime=m=>Math.min(1800,700+String(m||"").length*16);
  useEffect(()=>{
    if(!pending||!pending.length)return;
    const last=shownRef.current, wait=skipRef.current?0:Math.max(250,readTime(last.msg)-(Date.now()-last.at)); skipRef.current=false;
    const timer=setTimeout(()=>{
      const[item,...rest]=pending;
      shownRef.current={msg:String(item.msg||''),at:Date.now()};
      if(item.applyState) item.applyState();
      setLog(l=>[...l,String(item.msg||'')]);
      if(!rest.length){
        setPending(null);
        if(afterQueueRef.current){
          const next=afterQueueRef.current; afterQueueRef.current=null;
          setTimeout(next,300); return;
        }
        settleTurn();
      } else setPending(rest);
    },wait);
    return()=>clearTimeout(timer);
  },[pending,kick]);
  // Tapping the log shows the next message straight away
  const tapLog=()=>{ if(pending&&pending.length){ skipRef.current=true; setKick(k=>k+1); } };

  // After a turn's messages: someone fainted, or it's your turn again
  function settleTurn(){
    const p=playerRef.current, e=enemyRef.current;
    // Play Dead fooled the wild one, or a wild Possumbra slipped away
    if(p.foeLeaves||e.slipsAway){
      if(foeIdxRef.current<foesRef.current.length-1){ const q={...p,foeLeaves:false}; setPlayer(q); playerRef.current=q; nextFoe(); return; } // (the next one still comes in)
      if(beatenRef.current.length){ setTimeout(()=>endBattle("flee",p,null),1200); return; }
      setPhase("end"); setTimeout(()=>onEnd("flee",{...p,hp:Math.min(1,p.battleHp/p.maxHp)},null,0,battleResults(p)),2000); return; }
    // Tail Flip: choose who comes in (the foe doesn't get a free hit)
    if(p.flipOut&&p.battleHp>0){
      const others=(battleInventory||[]).filter((c,i)=>i>0&&c&&(c.hp||0)>0.05);
      const q={...p,flipOut:false}; setPlayer(q); playerRef.current=q;
      if(others.length){ setPhase("flip_swap"); return; }
      setLog(l=>[...l,"…but there's no one to swap in."]);
    }
    if(e.battleHp<=0){
      if(foeIdxRef.current<foesRef.current.length-1){ beatenRef.current.push({c:foesRef.current[foeIdxRef.current],b:e}); setTimeout(nextFoe,300); }
      else setTimeout(()=>endBattle("win",p,e),300);
    }
    else if(p.battleHp<=0){
      const remaining=(battleInventory||[]).filter((_,i)=>i>0&&battleInventory[i]&&(battleInventory[i].hp||0)>0.05);
      if(remaining.length>0) setPhase("forced_swap");
      else setTimeout(()=>endBattle("loss",p,e),300);
    }
    else giveTurnBack();
  }
  // The next one on the wild side comes in (you get the next turn)
  function nextFoe(){
    const i=++foeIdxRef.current, nx=foesRef.current[i]; if(!nx) return;
    const nb=makeBattler({...nx,wild:true},biome);
    setWildCreature(nx); setFoeIdx(i); setEnemy(nb); enemyRef.current=nb;
    const nm=speciesOf(nx).name;
    setLog(l=>[...l,nx.chaser?`The wild ${nm} that caught up comes in!`:youngFoe(foesRef.current[0])&&!youngFoe(nx)?`A wild ${nm} rushes in to defend its young!`:`Another wild ${nm} from the pack comes in!`,...(nb.habitatBonus?[`The ${nm} is on its home ground (+10%).`]:[])]);
    setTimeout(giveTurnBack,600);
  }
  // A benched creature catches up on the rounds it sat out (poison keeps hurting, stamina comes back)
  function catchUpBench(b,rounds){
    let x=b;
    for(let i=0;i<rounds&&x.battleHp>0;i++){ x=endOfRound(x).b; x={...x,stamina:Math.min(x.maxSta,x.stamina+Math.round(x.maxSta*0.05))}; }
    return x;
  }
  function benchFor(c){
    const saved=benchRef.current.get(c.id);
    if(!saved){ const cured=curedRef.current, n=boostRef.current;
      const b=makeBattler(cured.size?{...c,statuses:(c.statuses||[]).filter(x=>!cured.has(x.id))}:c,biome);
      if(n) b.statMods={...b.statMods,atk:Math.min(4,n)};
      return {b,rounds:0}; }
    return {b:catchUpBench(makeBattler(c,biome,saved),roundRef.current-saved.at),rounds:roundRef.current-saved.at};
  }
  // What the battle did to everyone you carry: statuses and stamina going back into the world
  function battleResults(active){
    const updates={};
    const put=b=>{ updates[b.id]={statuses:toWorld(b.fx),stamina:b.maxSta?b.stamina/b.maxSta:1,fatigued:!!b.fatigued,hp:Math.min(1,b.battleHp/b.maxHp),clawLost:b.clawLost,clawLostAt:b.clawLostAt,extraMoults:b.extraMoults,forcedMoultAt:b.forcedMoultAt}; };
    if(active) put(active);
    for(const c of battleInventory||[]){
      if(!c||c.id===active?.id||!benchRef.current.has(c.id)) continue;
      put(benchFor(c).b);
    }
    return {rounds:roundRef.current,updates,uses:usesRef.current,cured:[...curedRef.current],entered:[...benchRef.current.keys(),active?.id].filter(Boolean),
      ran:ranRef.current,fought:[...participantIds],foeLevels:[...beatenRef.current.map(x=>x.b.level||1),enemyRef.current?.level||1]};
  }
  function endBattle(result,fp,fe){
    const extra=battleResults(fp);
    // (every wild one beaten this battle: its parent or packmates too)
    extra.beaten=[...beatenRef.current.map(x=>x.c),...(result==="win"&&fe?[wildCreature]:[])];
    const totalXp=(result==="win"&&fe?xpForWin(fe):0)+beatenRef.current.reduce((a,x)=>a+xpForWin(x.b),0);
    if(totalXp>0){
      // XP from how strong the foe really is, split evenly among those that fought
      const numPart=participantIds.size||1;
      const xpEach=Math.max(1,Math.floor(totalXp/numPart));
      const keys=[["maxHp","HP"],["atk","Attack"],["def","Defense"],["ele","Elemental"],["res","Resistance"],["spd","Speed"]];
      const nameOf=c=>c.name||c.label||speciesOf(c).name;
      // A full level-up screen: every stat before and after, and any moves learned
      const screenFor=(c,to,names,up)=>{ const was=battleStats({...c,level:c.level||1},biome), now=battleStats({...c,level:to},biome);
        // New moves that didn't fit (it already uses 4): you get to choose whether to swap one in
        const had=new Set(c.learned||[]), on=new Set((up?.moves||[]).map(m=>m.id));
        const offers=(up?.learned||[]).filter(id=>!had.has(id)&&!on.has(id));
        return {id:c.id,name:nameOf(c),from:c.level||1,to,names,offers,moves:up?.moves||c.moves||[],rows:keys.map(([k,n])=>({n,a:was[k],b:now[k]}))}; };
      // Young ones earn bonus XP, elders a little less
      const myXp=withBonus(fp,xpEach);
      const r=addXp(fp,myXp), nxp=r.xp, nl=r.level;
      const lu=nl>(fp.level||1);
      const up=levelUpMoves(fp,nl);
      // Everyone that fought gets XP (the ones back on the bench too): one line each, then who grew
      const gained=[`${nameOf(fp)} gained ${myXp} XP.`], grew=[], screens=[];
      if(lu){ grew.push(`${nameOf(fp)} grew to level ${nl}!`); for(const n of up.names) grew.push(`${nameOf(fp)} learned ${n}!`); screens.push(screenFor(fp,nl,up.names,up)); }
      for(const c of battleInventory||[]){
        if(!c||c.id===fp.id||!participantIds.has(c.id)) continue;
        const x=withBonus(c,xpEach), b=addXp(c,x);
        gained.push(`${nameOf(c)} gained ${x} XP.`);
        if(b.level>(c.level||1)){ const bu=levelUpMoves(c,b.level); grew.push(`${nameOf(c)} grew to level ${b.level}!`); for(const n of bu.names) grew.push(`${nameOf(c)} learned ${n}!`); screens.push(screenFor(c,b.level,bu.names,bu)); }
      }
      setLog(l=>[...l,{win:"Won!",caught:"Caught!",loss:"Your creature fainted...",flee:"Got away!"}[result],...gained,...grew]);
      setPhase("end");
      const finish=()=>{ extra.moveSwaps=swapsRef.current; onEnd(result,{...fp,xp:nxp,level:Math.max(fp.level||1,nl),moves:up.moves,learned:up.learned,hp:result==="loss"?0.05:Math.min(1,fp.battleHp/fp.maxHp)},participantIds,xpEach,extra); };
      // The XP bar fills (if it levelled, first to the top)
      setPlayer(p=>({...p,xp:lu?xpToNext(p):nxp}));
      if(screens.length){
        // Level-up screens, one per creature that grew, each waiting for Continue
        setTimeout(()=>{ if(lu) setPlayer(p=>({...p,level:nl,xp:nxp})); setLevelUp({screens:screens.flatMap(u=>[u,...u.offers.map(id=>({choose:true,id:u.id,name:u.name,move:moveById(id),start:u.moves}))]),i:0,finish}); },lu?700:1600);
      } else setTimeout(finish,2400);
    } else if(result!=="loss"){ // (nothing beaten after all)
      setPhase("end"); setTimeout(()=>onEnd(result,{...fp,hp:Math.min(1,fp.battleHp/fp.maxHp)},null,0,extra),1200);
    } else {
      setLog(l=>[...l,"Your creature fainted..."]);
      setPhase("end");
      setTimeout(()=>onEnd("loss",{...fp,hp:0.05},null,0,extra),2400);
    }
  }
  // Show a creature's move results one message at a time; HP changes when the first result shows
  function queueMove(items,r,before,mine){
    const [first,...rest]=r.msgs;
    items.push({msg:first});
    // A song for the whole team: the ones on the bench (and the ones yet to come out) hear it too
    if(mine&&r.newAttacker.teamBoost){
      boostRef.current+=1;
      for(const [k,v] of benchRef.current) benchRef.current.set(k,{...v,statMods:{...v.statMods,atk:Math.min(4,(v.statMods?.atk||0)+1)}});
    }
    if(mine&&r.newAttacker.teamCure){
      const ids=r.newAttacker.teamCure; ids.forEach(id=>curedRef.current.add(id));
      for(const [k,v] of benchRef.current) benchRef.current.set(k,{...v,fx:(v.fx||[]).filter(f=>!ids.includes(f.id))});
      r={...r,newAttacker:{...r.newAttacker,teamCure:null}};
    }
    const apply=()=>{
      const a=r.newAttacker, d=r.newDefender;
      if(mine){ setPlayer(a); playerRef.current=a; setEnemy(d); enemyRef.current=d; if(d.battleHp<before.battleHp){setShakeE(true);setTimeout(()=>setShakeE(false),200);} }
      else { setEnemy(a); enemyRef.current=a; setPlayer(d); playerRef.current=d; if(d.battleHp<before.battleHp){setShakeP(true);setTimeout(()=>setShakeP(false),200);} }
    };
    const steps=r.hpSteps||[];
    if(steps.length>1&&rest.length){
      // A multi-hit move: the health bar drops with each "Hit for" message; everything else lands with the last hit
      const base=items.length-1; for(const m of rest) items.push({msg:m});
      steps.forEach((st,i)=>{
        const at=base+st.at; if(!items[at]) return;
        items[at]={...items[at],applyState:i===steps.length-1?apply:()=>{
          if(mine){ setEnemy(e=>({...e,battleHp:st.hp})); setShakeE(true); setTimeout(()=>setShakeE(false),200); }
          else { setPlayer(p=>({...p,battleHp:st.hp})); setShakeP(true); setTimeout(()=>setShakeP(false),200); }
        }};
      });
      return;
    }
    if(rest.length){ items.push({msg:rest[0],applyState:apply}); for(let i=1;i<rest.length;i++) items.push({msg:rest[i]}); }
    else items[items.length-1]={...items[items.length-1],applyState:apply};
  }
  // The end of a round: poison, statuses counting down, stamina for the ones that rested
  function queueRoundEnd(items,p,e){
    roundRef.current++;
    for(const j of joinRef.current) if(!j.joined&&j.arrive<=roundRef.current){
      j.joined=true; const {arrive,joined,...w}=j; foesRef.current.push({...w,chaser:true}); onJoin&&onJoin(w.id);
      items.push({msg:`The wild ${speciesOf(w).name} catches up and joins in! It waits on the wild side's bench.`});
    }
    const start=items.length;
    // Leech first (the leecher drinks), then each side's own end of round, then the field
    // Each step that changes health gets its own message and its own move of the bar
    // (leech, then growing, then the rest), rather than all landing at once
    const hpStep=(pHp,eHp)=>()=>{ if(pHp!=null) setPlayer(x=>({...x,battleHp:pHp})); if(eHp!=null) setEnemy(x=>({...x,battleHp:eHp})); };
    const l1=leechDrain(p,e); p=l1.victim; e=l1.other;
    for(const m of l1.msgs) items.push({msg:m,applyState:hpStep(p.battleHp,e.battleHp)});
    const l2=leechDrain(e,p); e=l2.victim; p=l2.other;
    for(const m of l2.msgs) items.push({msg:m,applyState:hpStep(p.battleHp,e.battleHp)});
    // The vine stays connected: a leecher of yours resting on the bench keeps drinking (decided Nov 30)
    const lf=(e.fx||[]).find(f=>f.id==="leech");
    if(lf&&lf.src!==p.id&&e.battleHp>0){
      const idx=(battleInventory||[]).findIndex(c=>c&&c.id===lf.src);
      if(idx>=0&&benchRef.current.has(lf.src)){
        // Its saved health (no bench catch-up, so poison on the bench isn't counted twice)
        const lb=makeBattler(battleInventory[idx],biome), saved=benchRef.current.get(lf.src);
        if(lb.battleHp>0){
          const d=Math.max(1,Math.floor(e.maxHp*0.03));
          e={...e,battleHp:Math.max(0,e.battleHp-d)};
          if(!(saved.fx||[]).some(f=>f.id==="festering")) onSaveBattleHp(idx,Math.min(lb.maxHp,lb.battleHp+d),lb.maxHp);
          items.push({msg:`🩸 ${lb.label} drains ${d} HP from ${e.label} from the bench`,applyState:hpStep(null,e.battleHp)});
        }
      }
    }
    const rp=endOfRound(p), re=endOfRound(e);
    const f=fieldRef.current;
    if(f){ const t=f.turns-1; if(t<=0){ items.push({msg:f.id==="hotrocks"?"The rocks cool down.":"The vines on the ground wither back.",applyState:()=>setField(null)}); fieldRef.current=null; } else setField({...f,turns:t}); }
    rp.msgs.forEach((m,i)=>items.push({msg:m,applyState:hpStep(rp.msgs.hpAt?.[i],null)}));
    re.msgs.forEach((m,i)=>items.push({msg:m,applyState:hpStep(null,re.msgs.hpAt?.[i])}));
    const apply=()=>{ setPlayer(rp.b); playerRef.current=rp.b; setEnemy(re.b); enemyRef.current=re.b; };
    // Applied with the last end-of-round message (each earlier one only moves the health bars), or
    // (with none) after the last move message, so the move's own update can't undo the countdown
    const at=items.length-1;
    if(at>=0){ const it=items[at], prev=it.applyState; items[at]={...it,applyState:()=>{ if(prev) prev(); apply(); }}; }
    else apply();
    return {p:rp.b,e:re.b};
  }

  // The foe's action. `endsRound` when it's the second action of the round.
  function doEnemyTurn(currentEnemy, currentPlayer, extraMsgs=[], then=null, endsRound=true) {
    const em=aiPickMove(currentEnemy,currentPlayer);
    const r=executeBattleMove(currentEnemy,currentPlayer,em,fieldRef.current);
    if(em?.id==="flashpattern") setBurstE(performance.now()+1800);
    if(r.field!==fieldRef.current) setField(r.field);
    const items=extraMsgs.map(m=>typeof m==='string'?{msg:m}:m);
    queueMove(items,r,currentPlayer,false);
    let p=r.newDefender, e=r.newAttacker;
    if(e.slipsAway){ items.push({msg:`The wild ${speciesOf(wildCreature).name} gets away!`}); playerRef.current=p; enemyRef.current=e; afterQueueRef.current=null; setPending(items); return; }
    if(endsRound&&p.battleHp>0&&e.battleHp>0) ({p,e}=queueRoundEnd(items,p,e));
    playerRef.current=p; enemyRef.current=e;
    if(then) afterQueueRef.current=then;
    setPending(items);
  }

  // The faster creature acts first. If the foe is quicker it moves, then you do (if you're still standing).
  function handleMove(move){
    if(!claimTurn())return;
    if(player.charging){ const m=player.moves.find(x=>x.id===player.charging); if(m) move=m; }
    const u=usesRef.current[player.id]||(usesRef.current[player.id]={}); u[move.id]=(u[move.id]||0)+1;
    if(!goesFirst(player,enemy,fieldRef.current)){
      doEnemyTurn(enemy,player,[{msg:`The wild ${speciesOf(wildCreature).name} is quicker!`}],()=>{
        const p=playerRef.current, e=enemyRef.current;
        if(p.battleHp<=0||e.battleHp<=0||e.slipsAway){ settleTurn(); return; }
        playerAct(move,p,e,false);
      },false);
      return;
    }
    playerAct(move,player,enemy,true);
  }
  function playerAct(move,player,enemy,thenFoe){
    const r1=executeBattleMove(player,enemy,move,fieldRef.current);
    if(move?.id==="flashpattern") setBurstP(performance.now()+1800);
    if(r1.newAttacker.foeLeaves) r1.msgs.push(`The wild ${speciesOf(wildCreature).name} loses interest and wanders off.`);
    if(r1.field!==fieldRef.current) setField(r1.field);
    const items=[];
    queueMove(items,r1,enemy,true);
    let p=r1.newAttacker, e=r1.newDefender;
    if(e.battleHp<=0||p.battleHp<=0||e.slipsAway){ playerRef.current=p; enemyRef.current=e; setPending(items); return; }
    // When the foe already moved this round (or it fooled the foe, or flipped out), the round ends here
    if(!thenFoe||p.flipOut||p.foeLeaves){ ({p,e}=queueRoundEnd(items,p,e)); playerRef.current=p; enemyRef.current=e; setPending(items); return; }
    playerRef.current=p; enemyRef.current=e;
    afterQueueRef.current=()=>doEnemyTurn(enemyRef.current,playerRef.current,[]);
    setPending(items);
  }

  // You open an empty pod in front of it; how well the pod suits it changes the chance.
  // For now a refusal sometimes means it attacks the pod and breaks it (stage 11 brings the full scene).
  // Some species are harder to catch (Duskhowl), babies are easier and elders harder, a fatigued one easier (×1.25)
  // Its level (decided Dec 1): low levels easier, high levels harder, whatever you bring:
  // ×1.2 at level 1, ×1 at level 10, down to ×0.6 at level 50
  const levelK=lv=>lv<=10?1.2-0.2*(Math.max(1,lv)-1)/9:Math.max(0.6,1-0.4*(lv-10)/40);
  // Its statuses (decided Dec 1): only the most helpful one counts. Ones that stop it getting away
  // help most, muddled or scared help some, fired up makes it harder. Poison, burn and the like
  // already help by wearing its health down.
  const STATUS_K=[[1.5,["asleep","knocked","tangle","paralysis"]],[1.25,["drowsy","confusion","fear","blind"]],[0.75,["berserk","awake"]]];
  const statusK=fx=>{ const ks=STATUS_K.filter(([,ids])=>ids.some(id=>(fx||[]).some(f=>f.id===id))).map(([k])=>k); return ks.length?Math.max(...ks):1; };
  const catchK=()=>(speciesOf(wildCreature).catchK??1)*({baby:1.2,elder:0.8}[lifeStage(wildCreature).id]??1)*(enemy.fatigued?1.25:1)*levelK(enemy.level??wildCreature.level??1)*statusK(enemy.fx);
  // At full health (decided Dec 1): young wild creatures are easy to catch even untouched, since a
  // level 1 barely survives a hit. A normal level 1 starts at 40%, sliding to the usual 5% by level 20.
  const fullStart=lv=>{ const t=Math.min(1,Math.max(0,((lv||1)-1)/19)); return (0.40/levelK(1))*(1-t)+0.05*t; };
  const baseChance=()=>{ const st=fullStart(enemy.level??wildCreature.level??1); return Math.min(0.95,Math.max(0.05,st+(1-enemy.battleHp/enemy.maxHp)*(0.997-st))*catchK()); };
  const podChance=pod=>Math.min(0.95,Math.max(0.03,baseChance()*pod.fit));
  function tryCapture(pod){
    if(!pod||!claimTurn())return;
    setShowPods(false);
    const ch=podChance(pod), name=speciesOf(wildCreature).name;
    if(Math.random()<ch){
      const e=enemyRef.current;
      // It comes home with whatever it has (poison and all)
      const caught={...wildCreature,hp:Math.min(1,e.battleHp/e.maxHp),level:e.level,statuses:toWorld(e.fx),stamina:e.stamina/e.maxSta,fatigued:!!e.fatigued,clawLost:e.clawLost,clawLostAt:e.clawLostAt,extraMoults:e.extraMoults,forcedMoultAt:e.forcedMoultAt};
      const mine={battleHp:player.battleHp,maxHp:player.maxHp};
      const extra=battleResults(playerRef.current);
      // (with more on the wild side, it goes into your pod and the next one comes in)
      if(foeIdxRef.current<foesRef.current.length-1&&onCaughtMid) afterQueueRef.current=()=>{ onCaughtMid(caught,pod.id); nextFoe(); };
      else if(beatenRef.current.length&&onCaughtMid) afterQueueRef.current=()=>{ onCaughtMid(caught,pod.id); endBattle("caught",playerRef.current,null); };
      else afterQueueRef.current=()=>{ setPhase("end"); setTimeout(()=>onCapture(caught,mine,pod.id,extra),1600); };
      setPending([{msg:`You open the ${pod.label.toLowerCase()}... the ${name} steps inside!`}]);
    } else {
      const broke=Math.random()<0.25;
      if(broke&&onPodBroken) onPodBroken(pod.id);
      doEnemyTurn(enemy,player,[{msg:broke?`You open the ${pod.label.toLowerCase()}... the ${name} attacks it, and the pod breaks!`:`You open the ${pod.label.toLowerCase()}... the ${name} backs away. Weaken it more.`}]);
    }
  }

  // Switching: the one going out keeps what it had on the bench; the one coming in brings back its own
  function sendIn(idx){
    const out=playerRef.current;
    benchRef.current.set(out.id,{...benchState(out),at:roundRef.current});
    // Growth above its normal health doesn't come along to the bench
    onSaveBattleHp(0, Math.min(out.battleHp,out.maxHp), out.maxHp);
    onSwapToFront(idx);
    const incoming=battleInventory[idx];
    const {b}=benchFor(incoming);
    benchRef.current.delete(incoming.id);
    setPlayer(b); playerRef.current=b;
    setActiveCreature(incoming);
    setParticipantIds(prev=>new Set([...prev,incoming.id]));
    return b;
  }
  function handleSwap(idx){
    if(idx===0)return;
    const c=battleInventory[idx]; if(!c||c.fainted||(c.hp||0)<=0.05)return;
    if(!claimTurn())return;
    setShowSwap(false);
    const b=sendIn(idx);
    doEnemyTurn(enemy,b,[{msg:`Go, ${b.label}!`}]);
  }
  function fleeBattle(){
    if(phase==="end") return;
    const p=playerRef.current;
    // A slower creature can fail to get away; the failed try costs its turn
    if(Math.random()>=fleeChance(p,enemyRef.current,fleeTriesRef.current,fieldRef.current)){
      if(!claimTurn()) return;
      fleeTriesRef.current++;
      doEnemyTurn(enemyRef.current,p,[{msg:"Couldn't get away!"}]);
      return;
    }
    ranRef.current=true; // (running counts as a loss for bond)
    if(beatenRef.current.length){ setPhase("end"); endBattle("flee",p,null); return; }
    setPhase("end"); setLog(l=>[...l,"Got away safely!"]);
    setTimeout(()=>onEnd("flee",{...p,hp:p.battleHp/p.maxHp},null,0,battleResults(p)),1200);
  }

  const bg="linear-gradient(180deg,#0f172a 0%,#1e1b4b 60%,#312e81 100%)";
  const btnStyle={fontFamily:"Georgia,serif",cursor:"pointer",WebkitTapHighlightColor:"transparent",touchAction:"none",userSelect:"none",WebkitUserSelect:"none"};

  return(
    <div style={{position:"fixed",inset:0,background:bg,display:"flex",flexDirection:"column",zIndex:200,fontFamily:"Georgia,serif",overflow:"hidden"}}>
      {/* Level up: what changed, until you tap Continue */}
      {levelUp&&<div style={{position:"absolute",inset:0,zIndex:30,background:"rgba(5,8,20,0.72)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
        <div style={{background:"#141a2e",border:"1.5px solid #60a5fa",borderRadius:12,padding:"16px 18px",width:"100%",maxWidth:320,boxShadow:"0 8px 30px rgba(0,0,0,0.6)"}}>
          <div style={{color:"#93c5fd",fontSize:12,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:2}}>Level up</div>
          {(()=>{const u=levelUp.screens[levelUp.i];
          const next=()=>{ if(levelUp.i+1<levelUp.screens.length){ setLevelUp({...levelUp,i:levelUp.i+1}); return; } const f=levelUp.finish;setLevelUp(null);f(); };
          if(u.choose){
            // Its moves now, after any earlier swap on this screen run
            const cur=(swapsRef.current[u.id]||[]).reduce((ms,[out,inn])=>ms.map(m=>m.id===out?moveById(inn):m),u.start);
            const tag=m=><span style={{color:TYPE_COLORS[m.type]||"#94a3b8",fontSize:11,marginLeft:6}}>{m.type}{m.power?` · ${m.power}`:""}</span>;
            return <>
              <div style={{color:"#e2e8f0",fontSize:17,fontWeight:"bold",marginBottom:4}}>{u.name} learned {u.move.name}!</div>
              <div style={{color:"#cbd5e1",fontSize:13,marginBottom:4}}>{u.move.name}{tag(u.move)}</div>
              {moveEffectText(u.move)&&<div style={{color:"#94a3b8",fontSize:12,marginBottom:8}}>{moveEffectText(u.move)}</div>}
              <div style={{color:"#94a3b8",fontSize:13,marginBottom:8}}>It already uses four moves. Forget one to use {u.move.name}?</div>
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {cur.map(m=><button key={m.id} onClick={()=>{ swapsRef.current={...swapsRef.current,[u.id]:[...(swapsRef.current[u.id]||[]),[m.id,u.move.id]]}; next(); }}
                  style={{...btnStyle,textAlign:"left",padding:"8px 10px",background:"#1e293b",border:"1px solid #334155",borderRadius:8,color:"#e2e8f0",fontSize:14}}>Swap out {m.name}{tag(m)}</button>)}
              </div>
              <button onClick={next} style={{...btnStyle,marginTop:12,width:"100%",padding:"10px",background:"#1e3a5f",border:"1.5px solid #60a5fa",borderRadius:8,color:"#e2e8f0",fontSize:15}}>Keep current moves</button>
              <div style={{color:"#64748b",fontSize:11,marginTop:6,textAlign:"center"}}>It still knows {u.move.name}: you can switch moves at a healing place.</div>
            </>;
          }
          return <>
          <div style={{color:"#e2e8f0",fontSize:20,fontWeight:"bold",marginBottom:10}}>{u.name} · Lv{u.from} → Lv{u.to}</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr auto auto auto",columnGap:10,rowGap:4,fontSize:14}}>
            {u.rows.map(r=>[
              <span key={r.n+"n"} style={{color:"#94a3b8"}}>{r.n}</span>,
              <span key={r.n+"a"} style={{color:"#64748b",textAlign:"right"}}>{r.a}</span>,
              <span key={r.n+"r"} style={{color:"#475569"}}>→</span>,
              <span key={r.n+"b"} style={{color:"#e2e8f0",textAlign:"right"}}>{r.b} <span style={{color:"#4ade80",fontSize:12}}>+{r.b-r.a}</span></span>
            ])}
          </div>
          {u.names.length>0&&<div style={{color:"#fcd34d",fontSize:13,marginTop:10}}>Learned {u.names.join(", ")}!</div>}
          <button onClick={next} style={{...btnStyle,marginTop:14,width:"100%",padding:"10px",background:"#1e3a5f",border:"1.5px solid #60a5fa",borderRadius:8,color:"#e2e8f0",fontSize:15}}>Continue</button>
          </>;})()}
        </div>
      </div>}
      {/* Battle field */}
      <div style={{flex:1,display:"flex",flexDirection:"column",justifyContent:"space-around",padding:"8px 16px",position:"relative",isolation:"isolate"}}>
        <BattleBackdrop biome={biome}/>
        {/* Night: the field darkens with the real sky (the creatures stay easy to see) */}
        {(()=>{ const d=sky("out").dark; return d>0.02?<div style={{position:"absolute",inset:0,zIndex:-1,pointerEvents:"none",background:`rgba(8,14,34,${(d*0.75).toFixed(3)})`}}/>:null; })()}
        <div style={{display:"flex",justifyContent:"flex-end",alignItems:"flex-end",gap:12}}>
          <div style={{display:"flex",flexDirection:"column",gap:4}}>
            <StatusBadges b={enemy}/>
            <HpBar current={enemy.battleHp} max={enemy.maxHp} label={"Wild "+speciesOf(wildCreature).name} level={enemy.level} sex={wildCreature.sex}/>
            {foesRef.current.length>1&&<div style={{display:"flex",gap:4,justifyContent:"flex-end"}} title="On the wild side">{foesRef.current.map((f,i)=><span key={i} style={{width:8,height:8,borderRadius:4,background:i<foeIdx?"#475569":i===foeIdx?"#fca5a5":"#f87171",opacity:i<foeIdx?0.5:1,border:"1px solid rgba(0,0,0,0.4)"}}/>)}</div>}
          </div>
          <BattleSprite creature={{...wildCreature,clawLost:enemy.clawLost,clawLostAt:enemy.clawLostAt,forcedMoultAt:enemy.forcedMoultAt??wildCreature.forcedMoultAt,extraMoults:enemy.extraMoults??wildCreature.extraMoults}} size={120} flipped={true} shake={shakeE} burst={burstE}/>
        </div>
        {field&&FIELDS[field.id]?<div style={{textAlign:"center",color:"#a3e635",fontSize:12}} title={FIELDS[field.id].text}>{FIELDS[field.id].icon} {FIELDS[field.id].name} · {field.turns} {field.turns===1?"turn":"turns"}<div style={{fontSize:10,color:"#65a30d"}}>{FIELDS[field.id].text}</div></div>
          :<div style={{textAlign:"center",color:"rgba(255,255,255,0.07)",fontSize:26,letterSpacing:8}}>— vs —</div>}
        <div style={{display:"flex",justifyContent:"flex-start",alignItems:"flex-end",gap:12}}>
          <BattleSprite creature={{...activeCreature,clawLost:player.clawLost,clawLostAt:player.clawLostAt,forcedMoultAt:player.forcedMoultAt??activeCreature.forcedMoultAt,extraMoults:player.extraMoults??activeCreature.extraMoults}} size={120} shake={shakeP} burst={burstP}/>
          <div style={{display:"flex",flexDirection:"column",gap:4}}>
            <StatusBadges b={player}/>
            <HpBar current={player.battleHp} max={player.maxHp} label={activeCreature.name||"Yours"} level={player.level} sex={activeCreature.sex} xp={{xp:player.xp||0,need:xpToNext(player)}}/>
          </div>
        </div>
      </div>

      {/* Log */}
      <div ref={logRef} onClick={tapLog} style={{position:"relative",height:84,background:"rgba(0,0,0,0.5)",borderTop:"1px solid #1e293b",padding:"6px 14px",overflowY:"auto",fontSize:15,color:"#cbd5e1",lineHeight:1.5,cursor:pending&&pending.length?"pointer":"default"}}>
        {pending&&pending.length>0&&<span style={{position:"sticky",float:"right",top:0,color:"#64748b",fontSize:11}}>tap ▸</span>}
        {log.slice(-4).map((l,i)=><div key={i} style={{opacity:i===log.slice(-4).length-1?1:0.5}}>{l}</div>)}
      </div>

      {/* Actions */}
      <div ref={actRef} style={{background:"#0f172a",borderTop:"1px solid #1e293b",padding:"8px 10px",minHeight:actH||undefined,boxSizing:"border-box"}}>
        {phase==="player_turn"&&showPods&&(
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            <div style={{color:"#fbbf24",fontSize:11}}>Open a pod in front of it? Weaker, worn-out or young ones are easier to catch.</div>
            {pods.map(p=>(
              <button key={p.id} onClick={()=>tryCapture(p)} onContextMenu={e=>e.preventDefault()}
                style={{...btnStyle,display:"flex",justifyContent:"space-between",alignItems:"center",background:"rgba(251,191,36,0.08)",border:"1.5px solid rgba(251,191,36,0.35)",borderRadius:8,padding:"8px 10px",color:"#fde68a",fontSize:12}}>
                <span>🫛 {p.label}{p.count>1?` ×${p.count}`:""}</span>
                <span style={{fontSize:11,color:p.fit>=0.75?"#86efac":p.fit>=0.5?"#facc15":"#f87171"}}>{p.fitWord?p.fitWord+" · ":""}{Math.round(podChance(p)*100)}% to catch</span>
              </button>
            ))}
            <button onClick={()=>setShowPods(false)} style={{...btnStyle,background:"transparent",border:"1px solid #334155",borderRadius:8,padding:"6px",color:"#94a3b8",fontSize:11}}>Back</button>
          </div>
        )}
        {(phase==="player_turn"||phase==="message")&&!showSwap&&!showPods&&(
          // While moves play out the buttons stay, greyed out and untappable
          <div aria-disabled={phase!=="player_turn"} style={{opacity:phase==="player_turn"?1:0.45,pointerEvents:phase==="player_turn"?"auto":"none",transition:"opacity 0.15s"}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,marginBottom:6}}>
              {(()=>{ const ok=new Set(usableMoves(player).map(m=>m.id)); return player.moves.map(move=>{ const can=ok.has(move.id), fx=moveEffectText(move); return(
                <button key={move.id} disabled={!can}
                  onClick={()=>handleMove(move)}
                  onContextMenu={e=>e.preventDefault()}
                  style={{...btnStyle,background:`${TYPE_COLORS[move.type]}22`,border:`1.5px solid ${TYPE_COLORS[move.type]}88`,borderRadius:8,padding:"7px 6px",color:"#e2e8f0",fontSize:12,textAlign:"left",opacity:can?1:0.4}}>
                  <div style={{fontWeight:"bold",marginBottom:1}}>{move.name}</div>
                  <div style={{display:"flex",gap:6,fontSize:10,color:"#94a3b8",flexWrap:"wrap"}}>
                    <span style={{color:TYPE_COLORS[move.type]}}>{move.kind?move.type:move.type}</span>
                    <span>{move.power>0?(isPhysical(move)?"Phys":"Elem"):"Support"}</span>
                    {move.power>0&&<span>PWR {move.power}</span>}
                    {move.acc<1&&<span>ACC {Math.round(move.acc*100)}%</span>}
                    {(move.effect||fx)&&<span style={{color:"#fbbf24"}} title={fx||move.effect}>✦</span>}
                  </div>
                  {!can&&<div style={{fontSize:9,color:"#f87171"}}>Too tired</div>}
                </button>); }); })()}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6}}>
              <button onClick={()=>setShowPods(true)} disabled={!canCatch||!pods.length} onContextMenu={e=>e.preventDefault()}
                style={{...btnStyle,background:"rgba(251,191,36,0.15)",border:"1.5px solid rgba(251,191,36,0.5)",borderRadius:8,padding:"7px 4px",color:"#fbbf24",fontSize:11,opacity:canCatch&&pods.length?1:0.4}}>
                🫛 OPEN POD<br/><span style={{fontSize:9,opacity:0.8}}>{!canCatch?"(bag full)":!pods.length?"(no empty pods)":`(${pods.reduce((t,p)=>t+(p.count||1),0)} empty)`}</span>
              </button>
              <button onClick={()=>setShowSwap(true)} disabled={isTangled(player)} onContextMenu={e=>e.preventDefault()}
                style={{...btnStyle,background:"rgba(96,165,250,0.15)",border:"1.5px solid rgba(96,165,250,0.4)",borderRadius:8,padding:"7px 4px",color:"#60a5fa",fontSize:11,opacity:isTangled(player)?0.4:1}}>
                🔄 SWAP<br/><span style={{fontSize:9,opacity:0.8}}>{isTangled(player)?"(tangled)":"(costs turn)"}</span>
              </button>
              <button onClick={fleeBattle} disabled={isTangled(player)&&!player.tailDropped} onContextMenu={e=>e.preventDefault()}
                style={{...btnStyle,background:"rgba(100,116,139,0.15)",border:"1.5px solid rgba(100,116,139,0.4)",borderRadius:8,padding:"7px 4px",color:"#94a3b8",fontSize:11,opacity:isTangled(player)&&!player.tailDropped?0.4:1}}>
                🏃 FLEE{isTangled(player)&&!player.tailDropped&&<><br/><span style={{fontSize:9}}>(tangled)</span></>}
              </button>
            </div>
          </div>
        )}
        {(phase==="forced_swap"||phase==="flip_swap")&&(
          <div>
            <div style={{color:phase==="flip_swap"?"#60a5fa":"#f87171",fontSize:12,marginBottom:8,fontWeight:"bold"}}>{phase==="flip_swap"?"🦞 Who comes in?":"💀 Your creature fainted! Choose next:"}</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              {(battleInventory||[]).map((c,i)=>{
                if(i===0||!c||c.fainted||(c.hp||0)<=0.05)return null;
                return(
                  <button key={i}
                    
                    onClick={()=>{
                      const nb=sendIn(i);
                      giveTurnBack();
                      setLog(l=>[...l,`Go, ${nb.label}!`]);
                    }}
                    onContextMenu={e=>e.preventDefault()}
                    style={{...btnStyle,background:typeBg(c,0.3,"90deg"),border:`1.5px solid ${typeEdge(c,0.6)}`,borderRadius:8,padding:"6px 10px",color:"#e2e8f0",fontSize:11}}>
                    <div style={{display:"flex",alignItems:"center",gap:5}}>
                      <CreatureIcon c={c} size={22}/>
                      <span>{c.name} · Lv{c.level||1}</span>
                    </div>
                    <div style={{width:50,height:3,background:"#222",borderRadius:2,marginTop:3}}>
                      <div style={{width:`${(c.hp||0)*100}%`,height:"100%",background:"#4ade80",borderRadius:2}}/>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {phase==="player_turn"&&showSwap&&(
          <div>
            <div style={{color:"#60a5fa",fontSize:11,marginBottom:6}}>Choose a creature to send in (costs a turn):</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:6}}>
              {(battleInventory||[]).map((c,i)=>{
                // Creatures already on the bench this battle show their health now (poison and burns keep working there)
                const live=i===0?player:benchRef.current.has(c.id)?benchFor(c).b:null;
                const hpf=live?live.battleHp/live.maxHp:(c.hp??1), fx=live?live.fx:toBattle(c.statuses);
                const icons=[...new Set((fx||[]).map(f=>f.id))].map(id=>STATUS[id]?.icon).filter(Boolean).join("");
                const out=i===0||c.fainted||hpf<=(live?0:0.05); return(
                <button key={i} disabled={out}
                  onClick={()=>handleSwap(i)}
                  onContextMenu={e=>e.preventDefault()}
                  style={{...btnStyle,background:out?"rgba(255,255,255,0.05)":typeBg(c,0.3,"90deg"),border:`1.5px solid ${out?"#333":typeEdge(c,0.6)}`,borderRadius:8,padding:"6px 10px",color:out?"#475569":"#e2e8f0",fontSize:11,opacity:out?0.5:1,cursor:out?"default":"pointer"}}>
                  <div style={{display:"flex",alignItems:"center",gap:5}}>
                    <CreatureIcon c={c} size={22}/>
                    <span>{c.name} · Lv{c.level||1}</span>
                    {i===0&&<span style={{fontSize:9,color:"#475569"}}>(out now)</span>}
                    {i!==0&&out&&<span style={{fontSize:9,color:"#f87171"}}>(fainted)</span>}
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:4,marginTop:3}}>
                    <div style={{flex:1,height:4,background:"#222",borderRadius:2}}>
                      <div style={{width:`${Math.max(0,Math.min(1,hpf))*100}%`,height:"100%",background:hpf>.5?"#4ade80":hpf>.2?"#facc15":"#f87171",borderRadius:2}}/>
                    </div>
                    {icons&&<span style={{fontSize:9,lineHeight:1}}>{icons}</span>}
                  </div>
                </button>
              );})}
            </div>
            <button onClick={()=>setShowSwap(false)} onContextMenu={e=>e.preventDefault()}
              style={{...btnStyle,background:"transparent",border:"1px solid #333",borderRadius:6,padding:"5px 12px",color:"#475569",fontSize:11}}>
              ← Back
            </button>
          </div>
        )}
        {phase!=="player_turn"&&phase!=="message"&&(
          <div style={{textAlign:"center",color:"#475569",padding:12,fontSize:13}}>{phase==="end"?"Battle ended…":"…"}</div>
        )}
      </div>
    </div>
  );
}

