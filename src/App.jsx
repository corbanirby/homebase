import { useState, useEffect, useRef, useCallback } from "react";
import { TICK_MS, TS } from "./config.js";
import { addXp, migrateLeveling, xpToNext, withBonus } from "./creatures/leveling.js";
import { newId, setNextId } from "./engine/ids.js";
import { readSave, writeSave, clearSave, timeAgo } from "./engine/save.js";
import { catchUp, formatDuration } from "./engine/time.js";
import { makeBattler, executeBattleMove, endOfRound, aiPickMove, leechDrain, typesOf, battleStats } from "./battle/engine.js";
import { isPassable, isCover } from "./world/tiles.js";
import { makeLand, deriveMap, growLand, trample, timeSpeed, SOILS, ensureLandDoor } from "./world/land.js";
import { openGrown, newGrown, saveGrown, catchUpGrown, growYears, plantFew, grownForest } from "./grown/grown.js";
import { ground as grownGround } from "./grown/ground.js";
import { trunkHit, plant as plantGrown, logBlocks, logSlows } from "./grown/forest.js";
import { drawGrown, resetGrownArt } from "./grown/render.js";
import { treeArt } from "./grown/treeArt.js";
import { movePlayer } from "./sim/movement.js";
import { likeAt, likeWord, likesOf } from "./sim/likes.js";
import { buildGround, drawWorld, cameraFor, isMessage, SOIL_COLORS, PET_LIGHT_MS, PLAYER_LOOKS, setPlayerLook } from "./world/render.js";
import { typeBg, typeEdge } from "./creatures/typeTint.js";
import { makePlayer } from "./creatures/factory.js";
import { makeResident, pickName, reserveNames, uniqueNames, migrateDiet, raiseToLevel, STARTER_LEVEL, DAY, VINE_MAX, HUNGRY_AT, WEAK_AT, conditionOf, conditionWord, fullnessWord, habitatWord, nextStageIn } from "./creatures/resident.js";
import { doingText } from "./ui/doing.js";
import { PLANT_SPECIES, fitOf, fitWord, makeSeedling, plantKey, startingPlants, plantEffects, growPlants } from "./plants/plants.js";
import { speciesOf, lifeStage, CreatureIcon, SPECIES, setBloomTest, stageEnds } from "./creatures/species.jsx";
import { stepBreeding, nestFinder, breedStatus, ensureGenome, breedParams, eggClimate, readyToBloom } from "./creatures/breeding.js";
import { podName, podFit, fitLabel, bestPod, podsFromPlant, makePod, starterPods, podSeedsToPods, POD_FOOD_MAX } from "./creatures/pods.js";
import { stepMortality, applyDeaths, stepRemains, inLastDays, fastMs, causeText, countDescendants } from "./creatures/death.js";
import { simulateHome, critterAtFeet, scoopCritter } from "./sim/home.js";
import { dietWords, leanWords, itemFoods, dietOf } from "./creatures/diet.js";
import { seedEggs, LIFE } from "./sim/critters.js";
import { seedCritters, growCritters, critterFit, critterName, CRITTERS, CRITTER_CAP, PER_CRITTER, JAR_MAX, jarCount, CRITTER_KINDS, DEEP, surfaceShare } from "./sim/critters.js";
import { critterEaters } from "./creatures/diet.js";
import { HELP_DIST as HELP_DIST_UI, letOut, callBack, stepForages, foragersOf, forageSprites, wildFromFight, fromBattler, addWildRemains, stepWildRemains, canForage, baskShaded, AWAY_BASK } from "./sim/forage.js";
import { hiddenPupa } from "./sim/pupa.js";
import { sky } from "./world/sky.js";
import { simulateOutside, outsideAct, atSwapSpot, spotAt, makePops, regrowPops, newTrip, ageCarried, takeFromPop, releaseToWild, dropReleased, wildPlants, pickWild, wildPlantSpots, areaLevel, levelAt, disturbArea, migrateToZones } from "./sim/outside.js";
import { zoneKey, zoneOf } from "./world/zones.js";
import { atlanta, WORLD_V } from "./world/atlanta.js";
import { deriveMoves, levelUpMoves, initLearnset, refreshMoves, hasLearnset, moveById, masteryTier, MASTERY, TYPE_COLORS } from "./battle/moves.js";
import { moveEffectText } from "./battle/movelist.js";
import { ensureParts, shownParts, hiddenParts, partName } from "./creatures/parts.js";
import { tickStatuses, restoreStamina, statusSummary, staminaWord, TURN_MS, STATUS } from "./battle/statuses.js";
import { bondOf, heartsOf, withBond, caughtBond, addBond, LOST_DAY } from "./creatures/bond.js";
import { territoryWords } from "./sim/territory.js";
import { tieWords } from "./sim/together.js";
import { kudzoonStep, pickBeetles } from "./sim/kudzoon.js";
import { bodyRadius } from "./sim/movement.js";
import { JAR_MAX as JAR_ROOM, jarCount as jarN } from "./sim/critters.js";
import { storeCreature, takeOut, stepStored, isVeryOld } from "./creatures/storage.js";
import { loseCreature, findLost, stepLost, huntLost, huntLostAway, lostNear, answersCall } from "./sim/lost.js";
import { pickDistraction, DISTRACT_TEXT, LINGER_TICKS, WANDER_DIST } from "./sim/follow.js";
import { BattleScreen } from "./battle/BattleScreen.jsx";
import DPad from "./ui/DPad.jsx";

const ACT_DIST = 1.5; // how close you need to be to a creature to pet it

// Adds what happened to the land and plants while you were away to the away report
function withLand(report,stats,away,plantStats=null){
  const r=report?{...report,awayMs:away,lines:[...report.lines]}:{awayMs:away,lines:[]};
  // (Dec 13) No plant or land lines any more (seeds, plants growing, spreading or wilting, land growing,
  // thinning or paths growing over): the report is for your creatures
  return r;
}

// Everything that changes while you're away: land, plants, creatures.
// While you're out in the shared world, only the ones you carry are with you; the
// homebase is caught up when you walk back through the door.
function advanceAway(state,land,away,speed){
  const ms=away*speed;
  if(state.where==="out"){
    const carried=new Set([...(state.vine||[]),...(state.trip?.bag||[])]);
    const inBag=new Set(state.trip?.bag||[]); let pods=state.pods||[];
    const aged={...state,clock:(state.clock||0)+ms,creatures:state.creatures.map(c=>{
      if(!carried.has(c.id)) return c;
      // (a Kudzoon left basking keeps basking: the home rate ×1.2, Dec 8)
      const bf=foragersOf(state).find(f=>f.id===c.id&&f.phase==="bask"&&!f.fight);
      let n=ageCarried(c,Math.min(ms,30*DAY),inBag.has(c.id),state.creatures,Date.now(),bf?{shaded:baskShaded(atlanta().tiles,bf),mult:AWAY_BASK}:null);
      // On the vine it eats the food packed in its pod as it gets hungry
      const pod=pods.find(p=>p.creatureId===c.id);
      if(!n.isEgg&&!inBag.has(c.id)&&pod&&pod.food>0&&(n.fullness<0.6||n.starving>0)){
        const need=Math.min(pod.food,Math.ceil((0.6-n.fullness)/0.3)+(n.starving>0?1:0));
        n={...n,fullness:Math.min(1,n.fullness+need*0.3),hp:n.hp>0?Math.min(1,n.hp+need*0.15):n.hp,starving:0}; pods=pods.map(p=>p===pod?{...p,food:p.food-need}:p);
      }
      return n; })};
    aged.pods=pods;
    const m=stepMortality(aged.creatures.filter(c=>carried.has(c.id)),Math.min(ms,30*DAY),{hungerCounted:true});
    const d=applyDeaths({...aged,creatures:[...aged.creatures.filter(c=>!carried.has(c.id)),...m.alive]},m.died,aged.clock,{leaveRemains:false});
    return { state:d.state, landStats:null, report:{awayMs:away,lines:d.lines} };
  }
  const landStats=growLand(land,ms,plantEffects(state.plants));
  const caught=catchUp(state,land,ms);
  return { state:caught.state, landStats, report:withLand(caught.report,landStats,away,caught.plantStats) };
}
// Older saves and new worlds get the stage 4 fields
// Older saves: the starting Ramtarug pair is lifted to the starter level too
// (once per save, so creatures born later aren't lifted)
const liftStarters=s=>s.startersLifted?s:({...s,startersLifted:true,creatures:(s.creatures||[]).map(c=>c.species==="ramtarug"&&(c.level||1)<STARTER_LEVEL?raiseToLevel(c,STARTER_LEVEL):c)});
// Pods arrived in stage 7: older saves get a pod for each creature, some empty pods and pod seeds
const withPods=s=>{
  if(s.pods) return s;
  const {pods,creatures}=starterPods(s.creatures||[]);
  const byId=new Map(creatures.map(c=>[c.id,c]));
  return {...s,pods,creatures:(s.creatures||[]).map(c=>byId.get(c.id)||c)};
};
// Food and seeds are one thing now: a moss clump or cattail shoots can be eaten, packed or planted
const seedsToFood=s=>{ const seeds=s.seeds||{}, food={...(s.food||{bogmoss:2,cattail:1})}; let moved=false;
  for(const k of Object.keys(seeds)) if(!PLANT_SPECIES[k]?.pod&&seeds[k]>0){ food[k]=(food[k]||0)+seeds[k]; moved=true; }
  return moved||s.seeds?{...s,food,seeds:{}}:s; };
// Species with a move list (stage 9) get their moves from it the first time; the rest keep theirs
const ensureMoves=c=>c.isEgg?c:ensureParts(hasLearnset(c)&&!c.learnsetV?initLearnset(c):refreshMoves(c));
// The shared world was redrawn bigger (and areas got levels): saved numbers start fresh, and a trip in progress starts back at your door
const freshWorld=s=>{ if(s.world?.v===WORLD_V) return s;
  const trip=s.where==="out"&&s.trip?{...newTrip(),bag:s.trip.bag||[]}:s.trip;
  return {...s,world:makePops(),trip}; };
// Dec 4: the world is split into zones by land type, natives stay steady, and only creatures you release change the wild
const toZones=s=>s.world&&!s.world.zonesV?{...s,world:migrateToZones(s.world)}:s;
// Nov 30: Glimmerwick's stages moved (glowworm 5 days, pupa 2, adult 5, elder 2). One that
// would land in an earlier stage than it was in is aged just enough to stay where it was.
const STAGE_ORDER=["baby","adolescent","adult","elder"];
const keepStage=c=>{
  if(c.isEgg||!c.stageId||!SPECIES[c.species]?.stageEnds) return c;
  const was=STAGE_ORDER.indexOf(c.stageId), now=STAGE_ORDER.indexOf(lifeStage(c).id);
  if(was<=now||was<1) return c;
  return {...c,age:Math.ceil(c.maxAge*stageEnds(c)[was-1])+1};
};
// A creature you released has died out in the wild: its family record says so
// Hand-feeding builds bond (Dec 12): +1 a meal, up to +3 a day
const handFed=(c,clock=0)=>{ const day=Math.floor(clock/86400000), n=c.fedDay===day?(c.fedN||0):0;
  return n>=3?{...c,idleMs:0,neglectWeeks:0}:{...addBond(c,1),fedDay:day,fedN:n+1,idleMs:0,neglectWeeks:0}; };
// Lost creatures (Bond, Dec 12) that went wild or were killed by a hunter: out of your list for good.
// Returns { state, lines }
function settleLost(state, wild, events = [], home = [], homeAt = null) {
  let st = state; const lines = [];
  // (Dec 20) one that found its own way back to your door: home again, by the mother plant
  for (const e of home) {
    const at = homeAt || st.player || { col: 0, row: 0 };
    st = { ...st, lost: (st.lost || []).filter(l => l.id !== e.id), creatures: uniqueNames([...st.creatures, { ...e.c, col: at.col + (Math.random() - 0.5), row: at.row, dcol: 0, drow: 0, state: "wander", targetId: null, path: null, hp: Math.max(0.05, e.c.hp ?? 0.05) }]) };
    lines.push(`${e.c.name} found its own way back to your door and is home again`);
  }
  for (const e of wild) {
    const d = applyDeaths({ ...st, creatures: [...st.creatures, e.c] }, [{ c: e.c, cause: "released" }], st.clock || 0, { leaveRemains: false });
    st = { ...d.state, world: releaseToWild(d.state.world, { ...e.c, hp: Math.max(0.3, e.c.hp ?? 0.3) }, e.col, e.row, Date.now()) };
    lines.push(`${e.c.name} never found its way back and has gone wild`);
  }
  for (const ev of events) {
    if (ev.type !== "killed") continue;
    const d = applyDeaths({ ...st, creatures: [...st.creatures, ev.e.c] }, [{ c: ev.e.c, cause: "hunted" }], st.clock || 0, { leaveRemains: false });
    st = { ...d.state, world: addWildRemains(d.state.world, ev.e.c, ev.e.col, ev.e.row, st.clock || 0, ev.e.c.name) };
    lines.push(`${ev.e.c.name} was found by a wild ${speciesOf(ev.hunter).name} while it was lost, and didn't survive`, ...d.lines);
  }
  return { state: st, lines };
}
const releasedGone=(remembered,gone)=>(remembered||[]).map(r=>{ const g=gone.find(x=>x.id===r.id); return g?{...r,dead:true,released:false,cause:g.cause}:r; });
const withTripFields=s0=>{ const s=seedsToFood(podSeedsToPods(withPods(toZones(freshWorld({...s0,creatures:uniqueNames((s0.creatures||[]).map(c=>withBond(keepStage(migrateDiet(migrateLeveling(ensureMoves(ensureGenome(c))))))))}))))); return liftStarters({...s,where:s.where||"home",trip:s.trip||null,world:s.world||makePops(),food:s.food||{bogmoss:2,cattail:1},
  pack:s.pack||[],holding:s.holding??null,remembered:s.remembered||[],remains:s.remains||[]}); };
// Saves hit by the old catch-up bug can have two creatures sharing an id: the later ones get new ids
// (the vine, bag and pods keep pointing at the first)
const fixDuplicateIds=s=>{
  const seen=new Set(); let changed=false;
  const creatures=(s.creatures||[]).map(c=>{ if(!seen.has(c.id)){ seen.add(c.id); return c; } changed=true; const id=newId(); seen.add(id); return {...c,id,mateId:null,court:0}; });
  return changed?{...s,creatures}:s;
};
// Experience for creatures that fought but weren't out at the end
function giveXp(c,xp){
  const r=addXp(c,xp), up=levelUpMoves(c,r.level);
  return {...c,xp:r.xp,level:r.level,moves:up.moves,learned:up.learned};
}
const BAG_MAX=6;
const REST_REFILL_MS=60*60*1000; // a spring or stretch of shoals heals again after an hour
// What to hand-feed (or pack in its pod): only food it actually eats
const foodFor=(c,food)=>itemFoods(c).find(k=>(food?.[k]||0)>0);
const FOOD_NAMES={bogmoss:"Moss clump",cattail:"Cattail shoots",oak:"Acorns",pine:"Pine cones",wildflower:"Wildflower seeds",algae:"Algae clumps",kudzu:"Kudzu cuttings"};

// A brand-new homebase: land, wild plants, and a pair of baby Ramtarugs next to you
function makeNewWorld(){
  const land=ensureLandDoor(makeLand());
  const map=deriveMap(land);
  const player=makePlayer(map);
  const spots=[[1,0.6],[-1,0.6],[1,-0.6],[-1,-0.6],[0,1],[0,-1],[2,0],[-2,0]].map(([dc,dr])=>({col:player.col+dc,row:player.row+dr}))
    .filter(p=>isPassable(map,p.col,p.row));
  while(spots.length<2) spots.push({col:player.col+(Math.random()-0.5),row:player.row+0.6});
  // The starting pair begins at level 5, so babies (at half strength) can hold their own outside
  const she=raiseToLevel(makeResident({...spots[0],sex:"F",name:pickName()}),STARTER_LEVEL);
  const he=raiseToLevel(makeResident({...spots[1],sex:"M",name:pickName([she.name])}),STARTER_LEVEL);
  const plants=startingPlants(land);
  const startBugs=seedCritters(land);
  return { land, map, state:withTripFields({ creatures:[she,he], vine:[she.id,he.id], plants, player, food:{bogmoss:6,cattail:4}, critters:startBugs, critterEggs:seedEggs(startBugs), jar:{}, events:[], floats:[], tick:0, clock:0 }) };
}

const fmtAge=ms=>{ const d=Math.floor(ms/DAY), h=Math.floor((ms%DAY)/3600000); return d?`${d} ${d===1?"day":"days"}${h?" "+h+" h":""}`:`${h} ${h===1?"hour":"hours"}`; };
// Genes as words: where each value sits in its range (low, average or high)
const GENES=[
  ["size","Size",0.7,1.3,["Small","Average","Large"]],
  ["strength","Strength",0.4,1.0,["Weak","Average","Strong"]],
  ["speed","Speed",0.6,1.4,["Slow","Average","Fast"]],
  ["hpRange","Toughness",0.5,1.5,["Fragile","Average","Tough"]],
  ["lifespan","Lifespan",0.7,1.3,["Short","Average","Long"]],
  ["metabolism","Appetite",0.75,1.25,["Light","Average","Big"]],
  ["xpRate","Learning",0.5,1.5,["Quick","Average","Slow"]],
  ["aggression","Temper",0.2,1.0,["Calm","Even","Bold"]],
  ["elemental","Elemental",0.6,1.4,["Dull","Average","Brilliant"]],
  ["resistance","Resistance",0.6,1.4,["Thin","Average","Hardy"]],
  ["stamina","Stamina",0.6,1.4,["Winded","Average","Tireless"]],
  ["mainColor","Main colour",0.6,1.4,["Shifted","Usual","Shifted"]],
  ["accentColor","Accent colour",0.6,1.4,["Shifted","Usual","Shifted"]],
];
const geneWord=(v,lo,hi,words)=>{ const t=(v-lo)/(hi-lo); return words[t<0.34?0:t>0.66?2:1]; };
const condColor=v=>v>=0.85?"#86efac":v>=0.65?"#bef264":v>=0.45?"#facc15":"#f87171";

// The message strip (Dec 20): game messages show between the screen and the joystick instead of over the
// map. Each new one stays about 4 seconds; the 2 latest at once, newest at the bottom (bigger text, Dec 20).
function MessageStrip({stateRef}){
  const [msgs,setMsgs]=useState([]); const seen=useRef(new Set());
  useEffect(()=>{ const t=setInterval(()=>{
    const now=Date.now(), fl=stateRef.current?.floats||[]; let add=[];
    for(const f of fl) if(isMessage(f)&&!seen.current.has(f.id)){ seen.current.add(f.id); add.push({id:f.id,text:f.text,color:f.color,t:now}); }
    if(seen.current.size>400) seen.current=new Set([...seen.current].slice(-200));
    setMsgs(m=>{ const keep=m.filter(x=>now-x.t<4200); if(!add.length&&keep.length===m.length) return m; return [...keep,...add].slice(-2); });
  },150); return()=>clearInterval(t); },[stateRef]);
  return(
    <div aria-live="polite" style={{position:"absolute",left:0,right:0,top:2,display:"flex",flexDirection:"column",alignItems:"center",gap:1,pointerEvents:"none",zIndex:5,padding:"0 10px"}}>
      {msgs.map(m=>(
        <div key={m.id} style={{color:m.color||"#e2e8f0",fontSize:15,lineHeight:1.3,textAlign:"center",fontFamily:"Georgia,serif",textShadow:"0 1px 2px #000",maxWidth:"100%",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",
          opacity:Date.now()-m.t>3400?0.45:1,transition:"opacity 0.6s"}}>{m.text}</div>
      ))}
    </div>
  );
}
export default function Homebase(){
  const canvasRef=useRef(null);
  const fnRef=useRef({});
  // Flowering sprites (Kudzoon) show while the creature is ready to breed
  if(!setBloomTest.done){ setBloomTest(c=>readyToBloom(c,stateRef.current?.clock||0)); setBloomTest.done=true; }
  const stateRef=useRef(null);
  const tickRef=useRef(0);          // world steps since this session's world was loaded
  const animRef=useRef(null);
  const lastFrameRef=useRef(0);     // real time of the previous animation frame
  const accRef=useRef(0);           // real time not yet turned into world steps
  const groundRef=useRef(null);     // pre-drawn ground for the current map
  const hiddenAtRef=useRef(0);      // when the tab was last hidden
  const landRef=useRef(null);       // conditions and growth of every patch
  const landDirtyRef=useRef(false); // the visible tiles need recomputing
  const lastGroundRef=useRef(0);    // when the ground was last redrawn
  // Buttons you can press while walking (Dec 20): phones don't send a click while another finger is on the
  // screen (the joystick), so these act on the finger lifting instead, and ignore the click that may follow
  const touchTapRef=useRef(0);
  const tap=fn=>({onClick:e=>{ if(Date.now()-touchTapRef.current<700) return; fn(e); },
    onTouchEnd:e=>{ const b=e.currentTarget; if(b.disabled) return; const t=e.changedTouches[0], r=b.getBoundingClientRect();
      if(t&&t.clientX>=r.left-8&&t.clientX<=r.right+8&&t.clientY>=r.top-8&&t.clientY<=r.bottom+8){ e.preventDefault(); touchTapRef.current=Date.now(); fn(e); } }});
  const callRef=useRef({until:0,ids:[]}); // lost ones answering your call (Dec 20), for a few seconds
  const lastTileRef=useRef(new Map()); // the patch each walker was last on, for trampling
  const speedRef=useRef(timeSpeed()); // ?speed=N speeds up time for testing
  const grownRateRef=useRef(0), grownAccRef=useRef(0); // growing the grown land faster: years a second
  const focusRef=useRef(null);      // the creature the Act button would reach
  const outGroundRef=useRef(null);  // painted ground for Atlanta
  const battleRef=useRef(null);     // the battle in progress, if any
  const partyRef=useRef([]);        // your creatures in the battle, lead first
  const[overlay,setOverlay]=useState(null); // null | "wet" | "temp" | "soil" | "veg"
  const overlayRef=useRef(null); overlayRef.current=overlay;
  // Zoom: buttons, pinch on the map, or the mouse wheel. Remembered in this browser.
  const[zoom,setZoomState]=useState(()=>{ try{ const z=Number(localStorage.getItem("homebase-zoom")); return z>=0.5&&z<=2?z:1; }catch(e){ return 1; } });
  const zoomRef=useRef(zoom); zoomRef.current=zoom;
  // Which character you play (Dec 9): a setting kept in this browser, picked on the title screen or while paused
  const[look,setLookState]=useState(()=>{ try{ const l=localStorage.getItem("homebase-look"); return PLAYER_LOOKS.includes(l)?l:"beanie"; }catch(e){ return "beanie"; } });
  useEffect(()=>{ setPlayerLook(look); },[look]);
  const pickLook=l=>{ setLookState(l); try{ localStorage.setItem("homebase-look",l); }catch(e){ /* ignore */ } };
  const lookPicker=(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8}}>
      <div style={{color:"#6a7a5a",fontSize:11,letterSpacing:"0.14em",textTransform:"uppercase"}}>Your character</div>
      <div style={{display:"flex",gap:14,justifyContent:"center"}}>
        {PLAYER_LOOKS.map((l,i)=>(
          <button key={l} onClick={e=>{e.stopPropagation();pickLook(l);}} aria-label={`Character ${i+1}`} aria-pressed={l===look} onContextMenu={e=>e.preventDefault()}
            style={{width:92,height:100,borderRadius:12,padding:0,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",touchAction:"manipulation",WebkitTapHighlightColor:"transparent",
              background:l===look?"rgba(200,230,160,0.16)":"rgba(255,255,255,0.03)",border:l===look?"2px solid rgba(200,230,160,0.7)":"1.5px solid rgba(255,255,255,0.12)"}}>
            <img src={(import.meta.env.BASE_URL||"/")+"sprites/player/"+l+"/south.png"} alt="" draggable={false} style={{width:88,height:88,imageRendering:"pixelated",opacity:l===look?1:0.6}}/>
          </button>
        ))}
      </div>
    </div>
  );
  const setZoom=z=>{ const v=Math.round(Math.max(0.5,Math.min(2,z))*100)/100; setZoomState(v); try{ localStorage.setItem("homebase-zoom",String(v)); }catch(e){ /* ignore */ } };
  const pinchRef=useRef(null);
  const onCanvasTouchStart=e=>{ if(e.touches.length===2){ const[a,b]=e.touches; pinchRef.current={d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),z:zoomRef.current}; } };
  const onCanvasTouchMove=e=>{ if(e.touches.length===2&&pinchRef.current){ const[a,b]=e.touches; const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY); setZoom(pinchRef.current.z*d/pinchRef.current.d); } };
  const onCanvasTouchEnd=e=>{ if(e.touches.length<2) pinchRef.current=null; };
  const onCanvasWheel=e=>{ setZoom(zoomRef.current*(e.deltaY<0?1.1:1/1.1)); };
  const pausedRef=useRef(false);
  const inputRef=useRef({dx:0,dy:0});
  // Test hook: with ?debug in the address, automated tests can steer and read the world
  useEffect(()=>{ if(/[?&]debug/.test(window.location.search)) window.__hb={stateRef,landRef,mapRef,inputRef,battleRef,wildPlantSpots,moveById,engine:{makeBattler,executeBattleMove,endOfRound,aiPickMove,leechDrain}}; if(window.__hb){ window.__hb.fn=fnRef; window.__hb.treeArt=treeArt; window.__hb.grown={growYears,grownForest,ground:grownGround,newGrown}; } },[]);

  const[saveInfo,setSaveInfo]=useState(()=>readSave());
  const[screen,setScreen]=useState("title"); // title | game
  const[awayReport,setAwayReport]=useState(null);
  const mapRef=useRef(null);
  const[lastSaved,setLastSaved]=useState(0);
  const[confirmNew,setConfirmNew]=useState(false);
  const[confirmNewLand,setConfirmNewLand]=useState(false);
  const[grownOpen,setGrownOpen]=useState(true); // the grown land's panel
  const[dims,setDims]=useState({W:390,H:320});
  const[uiState,setUiState]=useState({creatures:[],plants:0,clock:0,paused:false,vine:[]});
  const[panel,setPanel]=useState(null);   // null | "creatures" | "bag"
  const[cardId,setCardId]=useState(null); // creature whose card is open
  // (Dec 23) Creatures menu: by species or all, care or stats view, sorting, and a picked vine/bag slot
  const[listMode,setListMode]=useState("species");   // "species" | "all"
  const[openSpecies,setOpenSpecies]=useState(null);
  const[listView,setListView]=useState("care");      // "care" | "stats"
  const[sortBy,setSortBy]=useState("default");
  const[slotSel,setSlotSel]=useState(null);          // {kind:"vine"|"bag", i}
  const[renaming,setRenaming]=useState(null); // name being typed, or null
  const[battle,setBattle]=useState(null);
  const[party,setParty]=useState([]);

  const refreshUi=()=>{
    const s=stateRef.current; if(!s) return;
    setUiState(u=>({...u,creatures:s.creatures,vine:s.vine||[],bag:s.trip?.bag||[],pack:s.pack||[],holding:s.holding??null,remembered:s.remembered||[],lost:s.lost||[],stored:s.stored||[],pods:s.pods||[],where:s.where,plants:s.plants.length,clock:s.clock||0,seeds:s.seeds||{},food:s.food||{},jar:s.jar||{},atSwap:s.where==="out"?atSwapSpot(s):true}));
  };

  // Write the current world to this browser's storage
  const saveNow=useCallback(()=>{
    if(!mapRef.current||!stateRef.current) return;
    const d=writeSave(landRef.current,{...stateRef.current,tick:0},stateRef.current.clock||0);
    if(d){ setSaveInfo(d); setLastSaved(Date.now()); }
  },[]);

  // Resume a saved world, then catch up on the time you were away
  const continueGame=useCallback(()=>{
    const d=readSave(); if(!d) { setScreen("title"); return; }
    landRef.current=ensureLandDoor(d.land);
    const away=Date.now()-(d.savedAt||Date.now());
    // The id counter comes back first, so eggs and babies made while catching up get fresh ids
    const ds=d.state, maxId=[...(ds.creatures||[]),...(ds.plants||[]),...(ds.pods||[]),...(ds.remains||[]),...(ds.remembered||[]),...(ds.trip?.wilds||[])].reduce((m,e)=>Math.max(m,typeof e.id==="number"?e.id:0),0);
    setNextId(Math.max(d.nextId||1,maxId+1));
    // Older saves: critters that live on this land naturally move in
    if(d.state.where==="grown"){ d.state={...d.state,where:"home",grownTrip:null}; saveGrown(); } // (saved in the grown land: you wake up back home)
    const {state,report}=advanceAway(withTripFields(fixDuplicateIds({...d.state,critters:d.state.critters||seedCritters(d.land),critterEggs:d.state.critterEggs||seedEggs(d.state.critters||{}),jar:d.state.jar||{},vine:d.state.vine||[],events:[],floats:[]})),d.land,away,speedRef.current);
    const map=deriveMap(d.land);
    mapRef.current=map; groundRef.current=buildGround(map);
    // Lost ones kept drifting and healing while you were away; some may have gone wild
    let st=state, lostLines=[];
    // Stored ones on the mother plant aged (and healed) while you were away too
    if(st.stored?.length){ const z=stepStored(st,away*(speedRef.current||1)); st=z.state; lostLines.push(...z.lines); }
    if(st.lost?.length){ const r=stepLost(st,atlanta().tiles,away*(speedRef.current||1),atlanta().door), hA=huntLostAway(r.state,away*(speedRef.current||1)); const z=settleLost(hA.state,r.wild,hA.events,r.home,motherAt()); st=z.state; lostLines=z.lines; }
    stateRef.current=st; tickRef.current=0;
    refreshUi();
    if(lostLines.length) setAwayReport({...(report||{awayMs:away,lines:[]}),lines:[...(report?.lines||[]),...lostLines]});
    else if(report&&away>=60000&&(state.where!=="out"||report.lines.length)) setAwayReport(report);
    setScreen("game");
  },[]);

  // Start a brand-new homebase
  const startNewWorld=useCallback(()=>{
    const {land,map,state}=makeNewWorld();
    landRef.current=land; mapRef.current=map; groundRef.current=buildGround(map);
    stateRef.current=state; tickRef.current=0;
    refreshUi();
    setScreen("game");
    setTimeout(()=>{ const d=writeSave(land,state,0); if(d){setSaveInfo(d);setLastSaved(Date.now());} },0);
  },[]);

  // ── Updates (Dec 28, Corban): the game checks for a newer version when it opens, when you come back to the
  // tab and about once an hour. A banner offers a reload at most once every 12 hours; otherwise the new version
  // is picked up quietly when you next come home through the door, or come back after half an hour away.
  // After an update, What's new lists the changes since the version you had.
  const[update,setUpdate]=useState(null);           // newer version.json, once seen
  const[updateBanner,setUpdateBanner]=useState(false);
  const[whatsNew,setWhatsNew]=useState(null);       // {title, notes}
  const versionRef=useRef(null), updateRef=useRef(null), reloadAfterReportRef=useRef(false);
  const lsGet=k=>{ try{ return localStorage.getItem(k); }catch{ return null; } }, lsSet=(k,v)=>{ try{ localStorage.setItem(k,String(v)); }catch{} };
  // (an update reload goes straight back into the game, not the title screen)
  const reloadForUpdate=useCallback(()=>{ try{ saveNow(); }catch{} if(updateRef.current) lsSet("homebase-reloaded-for",updateRef.current.v); try{ sessionStorage.setItem("homebase-resume","1"); }catch{} location.reload(); },[]);
  useEffect(()=>{ let go=false; try{ go=sessionStorage.getItem("homebase-resume")==="1"; sessionStorage.removeItem("homebase-resume"); }catch{}
    if(go&&readSave()) continueGame(); },[]);
  const checkUpdate=useCallback(async()=>{
    try{
      const r=await fetch("version.json?t="+Date.now(),{cache:"no-store"}); if(!r.ok) return;
      const d=await r.json(); if(!d?.v) return;
      if(d.v===__BUILD_ID__){
        // this build's own notes: What's new since the version this browser last ran
        if(!versionRef.current){ versionRef.current=d;
          const seen=Number(lsGet("homebase-seen-build-at")||0);
          if(seen&&d.at>seen){ const notes=(d.notes||[]).filter(n=>n.at>seen).slice(0,15); if(notes.length) setWhatsNew({title:"What's new",notes}); }
          lsSet("homebase-seen-build-at",d.at); }
        return;
      }
      setUpdate(d);
      // quiet reloads only once per new version (in case the browser hands back a cached old copy)
      if(lsGet("homebase-reloaded-for")!==d.v) updateRef.current=d;
      if(Date.now()-Number(lsGet("homebase-update-banner-at")||0)>=12*3600000) setUpdateBanner(true);
    }catch{}
  },[]);
  useEffect(()=>{ const t0=setTimeout(checkUpdate,4000), iv=setInterval(checkUpdate,3600000); return()=>{clearTimeout(t0);clearInterval(iv);}; },[checkUpdate]);

  // Save when the tab is hidden or closed; catch up when it comes back
  useEffect(()=>{
    const onVis=()=>{
      if(document.visibilityState==="hidden"){ hiddenAtRef.current=Date.now(); saveNow(); return; }
      const away=hiddenAtRef.current?Date.now()-hiddenAtRef.current:0;
      hiddenAtRef.current=0; lastFrameRef.current=0; accRef.current=0;
      // (Dec 28) back after half an hour or more with a newer version waiting: load it (the catch-up runs after)
      if(away>=30*60000&&updateRef.current&&!battleRef.current){ reloadForUpdate(); return; }
      checkUpdate();
      if(away>=5000&&stateRef.current){
        const {state,report,landStats}=advanceAway(stateRef.current,landRef.current,away,speedRef.current);
        if(landStats) landDirtyRef.current=true;
        stateRef.current=state; refreshUi();
        if(report&&away>=60000&&(state.where!=="out"||report.lines.length)) setAwayReport(report);
      }
    };
    document.addEventListener("visibilitychange",onVis);
    window.addEventListener("pagehide",saveNow);
    return()=>{document.removeEventListener("visibilitychange",onVis);window.removeEventListener("pagehide",saveNow);};
  },[saveNow]);

  // ── Seeds: plant in the patch in front of you, gather from mature plants nearby
  const[showSeeds,setShowSeeds]=useState(false);
  const showSeedsRef=useRef(false); showSeedsRef.current=showSeeds;
  const targetTile=()=>{
    const p=stateRef.current?.player; if(!p) return null;
    const [dc,dr]={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[p.facing]||[0,1];
    return {c:Math.floor(p.col)+dc,r:Math.floor(p.row)+dr};
  };
  function gardenInfo(){
    const t=targetTile(), land=landRef.current; if(!t||!land) return null;
    const cell=land.cells[t.r]?.[t.c];
    const occupied=!!stateRef.current.plants.find(pl=>plantKey(pl)===t.c+","+t.r);
    const fits={}; for(const id of Object.keys(PLANT_SPECIES)){ const f=fitOf(id,cell); fits[id]={fit:f,word:occupied?"Already planted":fitWord(f,cell,id)}; }
    return {target:t,fits,occupied};
  }
  const addFloat=(text,color,at=null)=>{ const s=stateRef.current; const p=at||s.player; stateRef.current={...s,floats:[...s.floats,{id:newId(),col:p.col,row:p.row,text,color,tick:tickRef.current}]}; };
  const plantSeed=id=>{
    const s=stateRef.current, land=landRef.current, t=targetTile(); if(!s||!land||!t) return;
    // A pod plant is grown from an empty pod of its size
    const sp0=PLANT_SPECIES[id], podSize=sp0?.pod, seedPod=podSize?(s.pods||[]).find(p=>p.creatureId==null):null;
    if(podSize?!seedPod:!(s.food?.[id]>0)) { addFloat(podSize?"No empty pod of that kind":"None left to plant","#f87171"); return; }
    const cell=land.cells[t.r]?.[t.c];
    // (Dec 26, Corban) algae goes into the shallows (water next to land), planted from the bank
    const inWater=id==="algae"&&cell?.water;
    if(!cell||(cell.water&&!inWater)||cell.edge||cell.mother||(!inWater&&!isPassable(mapRef.current,t.c+0.5,t.r+0.5))) { addFloat("Can't plant there","#f87171"); return; }
    if(s.plants.find(pl=>plantKey(pl)===t.c+","+t.r)) { addFloat("Already planted","#facc15"); return; }
    const f=fitOf(id,cell);
    if(f<=0) { addFloat(fitWord(f,cell,id),"#f87171"); return; }
    stateRef.current=podSize
      ?{...s,plants:[...s.plants,makeSeedling(id,t.c,t.r,0)],pods:s.pods.filter(p=>p.id!==seedPod.id)}
      :{...s,plants:[...s.plants,makeSeedling(id,t.c,t.r,0)],food:{...s.food,[id]:s.food[id]-1}};
    addFloat("🌱 Planted","#86efac");
    setUiState(u=>({...u,food:stateRef.current.food,pods:stateRef.current.pods,garden:gardenInfo()}));
  };
  // ── Act: pet the creature next to you, or gather seeds from a ripe plant
  const nearestCreature=()=>{
    const s=stateRef.current; if(!s) return null;
    let best=null, bd=ACT_DIST;
    for(const c of s.creatures){ if(c.id===s.holding||hiddenPupa(c)||c.air) continue; // (not a bird in the air)
       const d=Math.hypot(c.col-s.player.col,c.row-s.player.row); if(d<bd){bd=d;best=c;} } // a buried pupa is hidden
    return best;
  };
  // The mother plant is your door to the shared world
  // Where a lost one that came home turns up: just below the mother plant
  const motherAt=()=>{ const map=mapRef.current; if(map) for(let r=0;r<map.length;r++) for(let c=0;c<map[0].length;c++) if(map[r][c]==="mother") return {col:c+0.5,row:r+1.8};
    return stateRef.current?.player||null; };
  const nearMother=()=>{
    const s=stateRef.current, map=mapRef.current; if(!s||!map) return false;
    for(let r=0;r<map.length;r++) for(let c=0;c<map[0].length;c++) if(map[r][c]==="mother"&&Math.hypot(c+0.5-s.player.col,r+0.5-s.player.row)<1.9) return true;
    return false;
  };
  // The second door (Dec 17), to the grown land
  const nearLandDoor=()=>{
    const s=stateRef.current, map=mapRef.current; if(!s||!map) return false;
    for(let r=0;r<map.length;r++) for(let c=0;c<map[0].length;c++) if(map[r][c]==="landdoor"&&Math.hypot(c+0.5-s.player.col,r+0.5-s.player.row)<1.9) return true;
    return false;
  };
  // A grown plant next to you with enough on it to pick some food
  const harvestable=()=>{
    const s=stateRef.current; if(!s) return null;
    return s.plants.filter(pl=>pl.stage===3&&pl.energy>=0.6&&!PLANT_SPECIES[pl.species]?.pod).map(pl=>({pl,d:Math.hypot(pl.col-s.player.col,pl.row-s.player.row)})).filter(x=>x.d<1.6).sort((a,b)=>a.d-b.d)[0]?.pl||null;
  };
  // A ripe marsh pod plant next to you
  const pickable=()=>{
    const s=stateRef.current; if(!s) return null;
    return s.plants.filter(pl=>pl.stage===3&&PLANT_SPECIES[pl.species]?.pod).map(pl=>({pl,d:Math.hypot(pl.col-s.player.col,pl.row-s.player.row)})).filter(x=>x.d<1.6).sort((a,b)=>a.d-b.d)[0]?.pl||null;
  };
  // The plant on (or right next to) your spot
  const nearPlant=()=>{ const s=stateRef.current; if(!s) return null;
    return s.plants.map(pl=>({pl,d:Math.hypot(pl.col-s.player.col,pl.row-s.player.row)})).filter(x=>x.d<1.1).sort((a,b)=>a.d-b.d)[0]?.pl||null; };
  // What a plant is doing: its stage, how long until it's grown, and how well the spot suits it
  const describePlant=pl=>{
    const sp=PLANT_SPECIES[pl.species], cell=landRef.current?.cells[Math.floor(pl.row)]?.[Math.floor(pl.col)], fit=fitOf(pl.species,cell);
    const stage=["Seed","Sprout","Growing","Grown"][pl.stage], spot=fitWord(fit,cell,pl.species);
    if(fit<=0.05) return `${sp.name}: ${stage.toLowerCase()}. ${spot}, so it's wilting and will die.`;
    let left=0; for(let i=pl.stage;i<3;i++) left+=(i===pl.stage?1-pl.growth:1)*sp.stageHours[i];
    const ms=left*3600000/(0.3+fit*0.7);
    if(pl.stage<3) return `${sp.name}: ${stage.toLowerCase()}. ${sp.pod?"Pods ripe":"Grown"} in about ${formatDuration(ms)}. ${spot}.`;
    return `${sp.name}: ${sp.pod?"pods ripe":"grown"}. ${spot}.`;
  };
  // Anyone on your vine (or in your pack) not at full health, stamina or free of statuses
  const teamIds=s=>new Set([...(s.vine||[]),...(s.pack||[])]);
  const teamHurt=s=>{ const ids=teamIds(s); return s.creatures.some(c=>ids.has(c.id)&&!c.isEgg&&((c.hp??1)<0.999||(c.statuses||[]).length||(c.stamina??1)<0.99||c.fatigued)); };
  const actHint=()=>{
    const s=stateRef.current; if(!s) return null;
    if(s.where==="grown"){ const d=grownForest()?.door, p=s.grownTrip?.player; return d&&p&&Math.hypot(d.c+0.5-p.col,d.r+0.5-p.row)<1.9?{kind:"leaveGrown",label:"Go home"}:null; }
    if(s.where==="out"){
      const tp=s.trip.player, l=lostNear(s,tp.col,tp.row); if(l) return {kind:"lost",label:`Bring ${l.c.name} back`,id:l.id};
      const dis=s.trip.distract, fp=s.trip.followPos, fc=s.trip.follow&&s.creatures.find(c=>c.id===s.trip.follow.id);
      if(dis&&fp&&fc&&Math.hypot(fp.col-tp.col,fp.row-tp.row)<1.8) return {kind:"call",label:`Call ${fc.name}`,id:fc.id};
      // (Dec 25) the Kudzoon following you has leaf beetles: pick them off (before battles and the rest)
      if(fc&&fp&&fc.species==="kudzoon"&&!dis&&(fc.beetles||0)>=1&&Math.hypot(fp.col-tp.col,fp.row-tp.row)<2.2&&jarN(s.jar||{})<JAR_ROOM) return {kind:"beetles",label:`Pick beetles off ${fc.name}`,id:fc.id};
      const oa=outsideAct(s); if(oa) return oa;
      // (Dec 20) nothing else to do here and one of yours is lost: call out for it
      if((s.lost||[]).some(e=>e.phase==="hide")) return {kind:"callLost",label:"Call out"};
      return null;
    }
    // Carrying an egg: at the door you take it out with you, anywhere else you set it down
    if(s.holding!=null) return nearMother()?{kind:"out",label:"Go out"}:{kind:"setdown",label:"Set egg down"};
    const c=nearestCreature();
    const look=c&&(c.isEgg?{kind:"pet",label:"Look at egg",id:c.id}:c.perch?{kind:"pet",label:"Call "+c.name+" down",id:c.id}:{kind:"pet",label:"Pet "+c.name,id:c.id});
    // (Dec 21) a Kudzoon with leaf beetles on it, close by: pick them off into the jar
    { const kz=s.creatures.find(k=>k.species==="kudzoon"&&!k.isEgg&&(k.beetles||0)>=1&&Math.hypot(k.col-s.player.col,k.row-s.player.row)<1.0+bodyRadius(k));   // (Dec 25: from its edge; a big one keeps you at arm's length)
      if(kz&&jarN(s.jar||{})<JAR_ROOM) return {kind:"beetles",label:`Pick beetles off ${kz.name}`,id:kz.id}; }
    // (Dec 20) a critter right at your feet: scoop it into the jar
    const cr=critterAtFeet(s); if(cr) return {kind:"scoop",label:`Scoop up ${critterName(cr.kind)}`};
    if(c&&!c.isEgg&&Math.hypot(c.col-s.player.col,c.row-s.player.row)<1) return look;
    if(nearLandDoor()) return {kind:"grown",label:"Grown land"};
    // The mother plant heals your team fully (Nov 30); then it's the door out
    if(nearMother()) return teamHurt(s)?{kind:"heal",label:"Heal at the mother plant"}:{kind:"out",label:"Go out"};
    if(c) return look;
    if(pickable()) return {kind:"pick",label:"Pick pods"};
    // Standing right on a plant you can't harvest (a seed, a sprout, a growing pod plant): look at it
    const pl=nearPlant(), h=harvestable();
    if(pl&&pl!==h&&Math.hypot(pl.col-s.player.col,pl.row-s.player.row)<0.8) return {kind:"look",label:"Look at plant",id:pl.id};
    if(h) return {kind:"harvest",label:"Harvest"};
    if(pl) return {kind:"look",label:"Look at plant",id:pl.id};
    const r=(s.remains||[]).find(r=>Math.hypot(r.col-s.player.col,r.row-s.player.row)<1.3);
    if(r) return {kind:"remains",label:"Remains",name:r.name};
    return null;
  };
  const doAct=()=>{
    const s0=stateRef.current; if(!s0) return;
    const hint=actHint();
    if(s0.where==="grown"){ if(hint?.kind==="leaveGrown") leaveGrown(); else addFloat("Nothing to do here","#94a3b8",s0.grownTrip.player); return; }
    if(hint?.kind==="grown"){ goGrown(); return; }
    if(s0.where==="out"){
      if(!hint){ addFloat("Nothing to do here","#94a3b8",s0.trip.player); return; }
      if(hint.kind==="call"){ stateRef.current={...s0,trip:{...s0.trip,distract:null}}; addFloat(`${s0.creatures.find(c=>c.id===hint.id)?.name} comes back to you`,"#86efac",s0.trip.player); return; }
      if(hint.kind==="callLost"){
        const tp=s0.trip.player, ans=answersCall(s0,tp.col,tp.row);
        callRef.current={until:performance.now()+6000,ids:ans.map(e=>e.id)};
        addFloat(ans.length?"You call out… something answers!":"You call out… no answer","#e2e8f0",tp);
        for(const e of ans) addFloat(`${e.c.name}!`,"#fde68a",{col:e.col,row:e.row-0.6});
        return;
      }
      if(hint.kind==="lost"){ const e=(s0.lost||[]).find(l=>l.id===hint.id); stateRef.current=findLost(s0,hint.id); addFloat(`Found ${e?.c.name}! Back with you`,"#86efac",s0.trip.player); refreshUi(); saveNow(); return; }
      if(hint.kind==="battle"){ startBattle(hint.wild,"approach"); return; }
      if(hint.kind==="beetles"){ const room=JAR_ROOM-jarN(s0.jar||{}), r=pickBeetles(s0.creatures,hint.id,room);
        if(r.n){ stateRef.current={...s0,creatures:r.creatures,jar:{...(s0.jar||{}),beetle:((s0.jar||{}).beetle||0)+r.n}}; addFloat(`Picked ${r.n} leaf ${r.n===1?"beetle":"beetles"} off ${s0.creatures.find(c=>c.id===hint.id)?.name} (jar ${jarN(stateRef.current.jar)}/${JAR_ROOM})`,"#d9f99d",s0.trip.player); refreshUi(); saveNow(); }
        return; }
      // A creature asleep in its burrow: one of yours that knows Dig digs it out (and leads the battle)
      if(hint.kind==="dig"){ startBattle(hint.wild,"dug",hint.digger); return; }
      if(hint.kind==="burrow"){ addFloat("Something's asleep down there. A creature that knows Dig could reach it.","#e2e8f0",s0.trip.player); return; }
      if(hint.kind==="home"){ const fgt=foragersOf(s0).find(f=>f.fight); if(fgt){ addFloat(`${s0.creatures.find(c=>c.id===fgt.id)?.name} is in a fight! Help it first`,"#f87171",s0.trip.player); return; } goHome(); return; }
      if(hint.kind==="help"){ helpFight(hint.id); return; }
      if(hint.kind==="forage"){
        const pl=wildPlantSpots().find(p=>p.key===hint.key); if(!pl) return;
        const {world,n,pod}=pickWild(s0.world,pl,speedRef.current), sp=PLANT_SPECIES[pl.species];
        const got=pod?Array.from({length:n},()=>makePod(sp.pod,sp.biome)):[];
        stateRef.current={...s0,world,pods:[...(s0.pods||[]),...got],food:pod?s0.food:{...s0.food,[pl.species]:(s0.food?.[pl.species]||0)+n}};
        addFloat(pod?`+${n} ${podName(got[0]).toLowerCase()}${n>1?"s":""}`:`+${n} ${FOOD_NAMES[pl.species]}`,pod?"#d9e6a0":"#86efac",s0.trip.player);
        refreshUi(); saveNow(); return;
      }
      if(hint.kind==="rest"){
        // Each spring (or stretch of shoals) restores a quarter of each creature's health, then needs an hour to refill
        const tp=s0.trip.player, w=atlanta(), kind=spotAt(s0);
        const sp=kind==="spring"?w.springs.find(q=>Math.hypot(q.c+0.5-tp.col,q.r+0.5-tp.row)<1.8):null;
        const key=sp?`spring:${sp.c},${sp.r}`:`shoal:${Math.round(tp.col/6)}`;
        const last=s0.world?.restAt?.[key], wait=last!=null?REST_REFILL_MS-((s0.clock||0)-last):0;
        // (still refilling: just say so; the creatures list only opens when it can heal)
        if(wait>0){ addFloat(`${kind==="spring"?"The spring":"The shoals"} needs about ${formatDuration(wait)} to refill`,"#93c5fd",tp); refreshUi(); return; }
        // Open the list first, then heal a moment later so you see the health bars fill
        stateRef.current={...s0,world:{...s0.world,restAt:{...(s0.world?.restAt||{}),[key]:s0.clock||0}}};
        refreshUi(); setPanel("creatures");
        setTimeout(()=>{
          const s1=stateRef.current, carried=new Set([...(s1.vine||[]),...(s1.trip?.bag||[])]);
          stateRef.current={...s1,creatures:s1.creatures.map(c=>carried.has(c.id)&&!c.isEgg?{...c,hp:Math.min(1,(c.hp||0)+0.25)}:c)};
          addFloat(kind==="spring"?"Your creatures drink at the spring: +25% health":"Your creatures rest at the shoals: +25% health","#93c5fd",tp);
          refreshUi(); saveNow();
        },450);
        return;
      }
      return;
    }
    if(hint?.kind==="out"){ goOut(); return; }
    if(hint?.kind==="heal"){
      const s=stateRef.current, ids=teamIds(s); let n=0;
      const creatures=s.creatures.map(c=>{ if(!ids.has(c.id)||c.isEgg) return c; n++; const {battleHp,fainted,...r}=c; return {...r,hp:1,statuses:[],stamina:1,fatigued:false}; });
      stateRef.current={...s,creatures}; refreshUi?.();
      addFloat(`The mother plant heals your team (${n})`,"#86efac"); return;
    }
    if(hint?.kind==="beetles"){ const room=JAR_ROOM-jarN(s0.jar||{}), r=pickBeetles(s0.creatures,hint.id,room);
      if(r.n){ stateRef.current={...s0,creatures:r.creatures,jar:{...(s0.jar||{}),beetle:((s0.jar||{}).beetle||0)+r.n}}; addFloat(`Picked ${r.n} leaf ${r.n===1?"beetle":"beetles"} off ${s0.creatures.find(c=>c.id===hint.id)?.name} (jar ${jarN(stateRef.current.jar)}/${JAR_ROOM})`,"#d9f99d",s0.player); refreshUi(); } return; }
    if(hint?.kind==="scoop"){ const cr=critterAtFeet(s0); if(cr){ const r=scoopCritter(s0,cr); stateRef.current=r.state; addFloat(r.text,"#d9f99d",s0.player); refreshUi(); } return; }
    if(hint?.kind==="pick"){
      const pl=pickable(); if(!pl) return;
      const got=podsFromPlant(pl,landRef.current?.cells[Math.floor(pl.row)]?.[Math.floor(pl.col)]);
      stateRef.current={...s0,pods:[...(s0.pods||[]),...got],plants:s0.plants.filter(p=>p.id!==pl.id)};
      addFloat(`+${got.length} ${podName(got[0]).toLowerCase()}${got.length>1?"s":""}`,"#d9e6a0"); refreshUi(); saveNow(); return;
    }
    if(hint?.kind==="look"){ const pl=s0.plants.find(p=>p.id===hint.id); if(pl) addFloat(describePlant(pl),"#cbd5c0"); return; }
    if(hint?.kind==="remains"){ addFloat(`The remains of ${hint.name}. The plants here are doing well.`,"#cbd5c0"); return; }
    if(hint?.kind==="setdown"){
      const p=s0.player, [dc,dr]={up:[0,-0.7],down:[0,0.7],left:[-0.7,0],right:[0.7,0]}[p.facing]||[0,0.7];
      let col=p.col+dc,row=p.row+dr; if(!isPassable(mapRef.current,col,row)){col=p.col;row=p.row+0.2;}
      stateRef.current={...s0,holding:null,creatures:s0.creatures.map(c=>c.id===s0.holding?{...c,col,row}:c)};
      addFloat("Egg set down","#e2e8f0"); refreshUi(); saveNow(); return;
    }
    if(hint?.kind==="harvest"){
      const pl=harvestable(); if(!pl) return;
      // Harvesting takes the whole plant: 3 from a plant in full leaf, 2 from one that's been grazed
      const n=pl.energy>=0.9?3:2;
      stateRef.current={...s0,plants:s0.plants.filter(p=>p.id!==pl.id),food:{...s0.food,[pl.species]:(s0.food?.[pl.species]||0)+n}};
      addFloat(`+${n} ${FOOD_NAMES[pl.species]}`,"#86efac"); landDirtyRef.current=true; refreshUi(); saveNow(); return;
    }
    const c=hint?.kind==="pet"?stateRef.current.creatures.find(o=>o.id===hint.id):null;
    if(c&&c.isEgg){ refreshUi(); setCardId(c.id); return; }
    // A bird up a tree: call it down beside you (it flies down next step)
    if(c&&c.perch){ const s=stateRef.current; stateRef.current={...s,creatures:s.creatures.map(o=>o.id===c.id?{...o,callDown:true}:o)}; addFloat("♪","#fde68a",{col:c.col,row:c.row-2}); refreshUi(); return; }
    if(c){
      const s=stateRef.current;
      // A grown Glimmerwick lights up for a while when you pet it
      const glows=c.species==="glimmerwick"&&["adult","elder"].includes(lifeStage(c).id);
      stateRef.current={...s,creatures:s.creatures.map(o=>o.id===c.id?{...o,petAt:s.clock||0,dcol:0,drow:0,wanderTimer:40,asleep:false,wakeUntil:(s.clock||0)+30*60000,...(glows?{litUntil:(s.clock||0)+PET_LIGHT_MS}:{})}:o)};
      addFloat((glows?"♥ ✨":"♥")+(c.asleep?" (wakes up)":""),"#f9a8d4",{col:c.col,row:c.row-0.4});
      refreshUi(); setCardId(c.id); setRenaming(null);
      return;
    }
    addFloat("Nothing to do here","#94a3b8");
  };

  // ── The second door (Dec 17): the grown land, where oaks and pines grow on land shaped by rain.
  // Your creatures stay home (for now); the homebase is caught up when you come back.
  const goGrown=()=>{
    const s=stateRef.current; if(!s) return;
    const first=!grownForest();
    if(first) addFloat("Opening the door…","#c8e6a0");
    setTimeout(()=>{
      const f=openGrown(); catchUpGrown();
      const s1=stateRef.current, d=f.door;
      stateRef.current={...s1,where:"grown",grownTrip:{player:{col:d.c+0.5,row:d.r+1.5,facing:"down",dir8:"south",moveAnim:0},startedAt:Date.now()},floats:[]};
      addFloat("The grown land","#c8e6a0",stateRef.current.grownTrip.player);
      setPanel(null); setCardId(null); setShowSeeds(false); refreshUi(); saveNow();
    },first?30:0);
  };
  const leaveGrown=()=>{
    const s=stateRef.current; if(!s||s.where!=="grown") return;
    grownRateRef.current=0; saveGrown();
    const away=Date.now()-(s.grownTrip?.startedAt||Date.now());
    const {state:adv,report,landStats}=advanceAway({...s,where:"home",grownTrip:null},landRef.current,away,speedRef.current);
    if(landStats) landDirtyRef.current=true;
    // you come out in front of the second door
    const map=mapRef.current; let pl={...s.player};
    for(let r=0;r<map.length;r++) for(let c=0;c<map[0].length;c++) if(map[r][c]==="landdoor") pl={...pl,col:c+0.5,row:r+1.5,facing:"down"};
    stateRef.current={...adv,clock:s.clock,where:"home",grownTrip:null,player:pl,floats:[]};
    if(away>=60000&&report?.lines?.length) setAwayReport({awayMs:away,lines:report.lines,title:"Back home"});
    refreshUi(); saveNow();
  };
  const grownWalk={walk:(c,r)=>!grownGround.lakeAt(c,r)&&!trunkHit(grownForest(),c*32,r*32)&&!grownGround.boulderHit(c*32,r*32)&&!logBlocks(grownForest(),c*32,r*32),slow:(c,r)=>grownGround.creekAt(c,r)||grownGround.briarAt(c,r)||logSlows(grownForest(),c*32,r*32),cols:120,rows:90};
  const grownPanel=(what)=>{
    const s=stateRef.current, f=grownForest(); if(!s||s.where!=="grown"||!f) return;
    const p=s.grownTrip.player;
    if(what==="few"){ plantFew(f); addFloat("3 acorns and 3 pine seeds planted around the land","#c8e6a0",p); }
    if(what==="oak"||what==="pine"){ const x=p.col*32, y=p.row*32+10; if(!grownGround.okSpot(x,y)){ addFloat("Nothing will grow here","#f87171",p); return; } if(Math.hypot(x-(f.door.c+0.5)*32,y-(f.door.r+1)*32)<72){ addFloat("Too close to the door","#f87171",p); return; } plantGrown(f,what,x,y); addFloat(what==="oak"?"Planted an acorn":"Planted a pine seed","#c8e6a0",p); }
    if(what==="new"){ grownRateRef.current=0; resetGrownArt(); const n=newGrown(); const d=n.door; stateRef.current={...s,grownTrip:{...s.grownTrip,player:{...p,col:d.c+0.5,row:d.r+1.5}}}; addFloat("New land","#c8e6a0",stateRef.current.grownTrip.player); }
    saveGrown(); refreshUi();
  };

  // ── The door: out to Atlanta and back
  const goOut=()=>{
    const s=stateRef.current;
    const vine=(s.vine||[]).filter(id=>s.creatures.some(c=>c.id===id&&!c.isEgg));
    if(!vine.length){ addFloat("Put a creature on your vine first","#facc15"); return; }
    const now=Date.now();
    const packed=[...new Set([...(s.pack||[]),...(s.holding!=null?[s.holding]:[])])].filter(id=>s.creatures.some(c=>c.id===id)&&!vine.includes(id)).slice(0,BAG_MAX);
    const trip={...newTrip(now),bag:packed};
    // A pupa you take along leaves its cell, and a pupa can't dig: from now on it lies exposed
    const leaving=new Set([...vine,...packed]);
    const creatures=s.creatures.map(c=>leaving.has(c.id)&&c.pupaCell&&c.pupaCell!=="exposed"?{...c,pupaCell:"exposed"}:c);
    // (creatures you released may have died of old age while you were away)
    const world0=regrowPops(s.world||makePops(),now,speedRef.current), gone=world0.releasedGone||[];
    stateRef.current={...s,creatures:creatures.map(c=>vine.includes(c.id)?{...c,idleMs:0,neglectWeeks:0}:c),where:"out",vine,pack:[],holding:null,trip,world:{...world0,releasedGone:[]},remembered:gone.length?releasedGone(s.remembered,gone):s.remembered,floats:[]};
    if(!outGroundRef.current) outGroundRef.current=buildGround(atlanta().tiles);
    addFloat("Atlanta","#c8e6a0",stateRef.current.trip.player);
    setPanel(null); setCardId(null); refreshUi(); saveNow();
  };
  const goHome=(beaten=false)=>{
    const s=stateRef.current; if(!s||s.where!=="out") return;
    const away=Date.now()-(s.trip.startedAt||Date.now());
    const carried=new Set([...(s.vine||[]),...(s.trip.bag||[])]);
    const homeOnly={...s,where:"home",creatures:s.creatures.filter(c=>!carried.has(c.id))};
    const {state:adv,report,landStats}=advanceAway(homeOnly,landRef.current,away,speedRef.current);
    if(landStats) landDirtyRef.current=true;
    // The ones you carried come back through the door with you, and the bag empties into the homebase
    const pl=s.player;
    const back=s.creatures.filter(c=>carried.has(c.id)).map((c,i)=>{
      const a=i/Math.max(1,carried.size)*Math.PI*2;
      let col=pl.col+Math.cos(a)*1.1, row=pl.row+Math.sin(a)*0.8+0.4;
      if(!isPassable(mapRef.current,col,row)){ col=pl.col; row=pl.row+0.5; }
      return {...c,col,row,state:"wander",targetId:null,path:null,dcol:0,drow:0};
    });
    const newcomers=s.trip.bag.length;
    // Ones with 3+ hearts that are awake, fed and nearby come over to greet you (bond, Dec 13)
    const greeted=adv.creatures.map(c=>!c.isEgg&&!c.asleep&&!c.air&&!c.perch&&heartsOf(c)>=3&&(c.fullness??1)>=HUNGRY_AT&&Math.hypot(c.col-pl.col,c.row-pl.row)<10?{...c,greetUntil:tickRef.current+900}:c);
    stateRef.current={...adv,clock:s.clock,where:"home",trip:null,world:s.world,creatures:[...greeted,...back],floats:[]};
    const lines=[...(report?.lines||[])];
    if(beaten) lines.unshift("Your creatures were beaten, so you hurried home. They'll recover here.");
    if(newcomers) lines.unshift(`${newcomers} ${newcomers===1?"creature":"creatures"} from your bag moved into your homebase`);
    if(away>=60000||beaten||newcomers) setAwayReport({awayMs:away,lines,title:"Back home"});
    refreshUi(); saveNow();
    // (Dec 28) a newer version waiting: picked up now you're home (after the Back home note, if there is one)
    if(updateRef.current){ if(away>=60000||beaten||newcomers) reloadAfterReportRef.current=true; else setTimeout(reloadForUpdate,400); }
  };

  // ── Battles out in the shared world
  const startBattle=(wild,how,leadId=null)=>{
    const s=stateRef.current; if(!s||battleRef.current) return;
    // Playing dead on the map (a Possumbra): its first turn is a free Play Dead (Dec 7)
    if(wild?.mood==="dead"){ wild={...wild,startFx:[...(wild.startFx||[]),{id:"playdead",turns:2}]}; how="dead"; }
    if(wild){ const {reactUntil,target,fastUntil,...rest}=wild; wild={...rest,mood:null}; }
    // Caught asleep (its rest time): it starts the battle drowsy (Dec 6)
    if(wild?.asleep){ wild={...wild,asleep:false,burrowed:false,shelter:null,statuses:[...(wild.statuses||[]).filter(x=>x.id!=="drowsy"),{id:"drowsy",ms:3*TURN_MS}]}; how=how==="dug"?"dug":"asleep"; }
    // A creature out foraging isn't with you (unless you've come to help it)
    const outIds=new Set(foragersOf(s).map(f=>f.id).filter(id=>id!==leadId));
    const vineC=(s.vine||[]).filter(id=>!outIds.has(id)).map(id=>s.creatures.find(c=>c.id===id)).filter(Boolean);
    const lead=leadId!=null?vineC.findIndex(c=>c.id===leadId):vineC.findIndex(c=>(c.hp||0)>0.05);
    // Its family on the wild side's bench (part 8, Dec 7): battle a young one and its parent comes in
    // after it; battle a Duskhowl and the rest of its pack does
    const grownW=w=>["adult","elder"].includes(lifeStage(w).id), youngW=!grownW(wild);
    const foeBench=wild.group!=null?s.trip.wilds.filter(w=>w.id!==wild.id&&w.group===wild.group&&!w.air&&!w.perch&&grownW(w)&&(youngW||w.groupKind==="pack")&&Math.hypot(w.col-wild.col,w.row-wild.row)<10)
      .map(w=>{ const {reactUntil,target,fastUntil,...rest}=w; return {...rest,mood:null,asleep:false,burrowed:false,shelter:null}; }):[];
    // (Dec 20) any others charging you at the same time come after it: the farther away, the more rounds
    // before they catch up (about 2.5 tiles a round); they join the wild side's bench during the battle
    const tp0=s.trip.player;
    const joiners=s.trip.wilds.filter(w=>w.id!==wild.id&&w.mood==="charge"&&!foeBench.some(f=>f.id===w.id)&&!w.air&&!w.perch&&Math.hypot(w.col-tp0.col,w.row-tp0.row)<12)
      .map(w=>{ const {reactUntil,target,fastUntil,...rest}=w; return {...rest,mood:null,asleep:false,burrowed:false,shelter:null,arrive:Math.max(1,Math.ceil(Math.hypot(w.col-tp0.col,w.row-tp0.row)/2.5))}; });
    const benchIds=new Set([...foeBench,...joiners].map(w=>w.id));
    const trip={...s.trip,wilds:s.trip.wilds.filter(w=>w.id!==wild.id&&!benchIds.has(w.id))};
    if(lead<0){
      stateRef.current={...s,trip:{...trip,wilds:[...trip.wilds,...s.trip.wilds.filter(w=>benchIds.has(w.id))]}};
      addFloat(`A wild ${speciesOf(wild).name} ${how==="charge"?"charged, but":how==="dive"?"dived at you, but":"appeared, but"} your creatures are too hurt to battle. It ran off.`,"#facc15",s.trip.player);
      return;
    }
    const ordered=[vineC[lead],...vineC.filter((_,i)=>i!==lead)];
    partyRef.current=ordered; setParty(ordered);
    stateRef.current={...s,trip};
    // The land you're fighting on (for the habitat advantage)
    const tp=s.trip.player, biome=atlanta().biome[Math.floor(tp.row)]?.[Math.floor(tp.col)]||null;
    const b={wild,how,biome,foeBench,joiners,joined:new Set(),key:Date.now()}; battleRef.current=b; setBattle(b);
  };
  // Walked over to your foraging creature's fight: it becomes a real battle, your creature in front
  const helpFight=id=>{
    const s=stateRef.current, f=foragersOf(s||{}).find(x=>x.id===id&&x.fight)||foragersOf(s||{}).find(x=>x.fight), fi=f?.fight; if(!fi) return;
    const c=s.creatures.find(o=>o.id===f.id); if(!c) return;
    const wild={...wildFromFight(fi),col:fi.wildPos.col,row:fi.wildPos.row};
    stateRef.current={...s,creatures:s.creatures.map(o=>o.id===c.id?fromBattler(o,fi.A):o),trip:{...s.trip,forage:undefined,forages:foragersOf(s).filter(x=>x.id!==f.id)}};
    startBattle(wild,"help",c.id);
  };
  const letOutToForage=id=>{
    const s=stateRef.current; if(!s) return;
    const r=letOut(s,id,tickRef.current);
    if(r.why){ addFloat(r.why,"#facc15",s.trip?.player); return; }
    const t=r.state.trip; stateRef.current=t?.follow?.id===id?{...r.state,trip:{...t,follow:null}}:r.state;
    setCardId(null); setPanel(null); refreshUi(); saveNow();
  };
  // Follow me (Nov 30): out in Atlanta, a creature on your vine comes out of its pod and walks beside you.
  // With a light-the-way field move (Glimmerwick's Flash Pattern, Flintback's Flint Strike) it lights the dark.
  // It still counts as on your vine (it fights with you). One at a time.
  const FIELD_LIGHT={glimmerwick:"flashpattern",flintback:"flintstrike"};
  const knowsMove=(c,id)=>(c.learned||[]).includes(id)||(c.moves||[]).some(m=>m.id===id);
  // (a Glimmerwick only gives light once grown)
  const lightMoveOf=c=>{ const id=FIELD_LIGHT[c?.species]; if(c?.species==="glimmerwick"&&!["adult","elder"].includes(lifeStage(c).id)) return null; return id&&knowsMove(c,id)?id:null; };
  // At home: use its light-the-way move to turn its light on (it stays on until you put it out)
  const toggleLight=id=>{ const s=stateRef.current; stateRef.current={...s,creatures:s.creatures.map(o=>o.id===id?{...o,lightOn:!o.lightOn,litUntil:o.lightOn?null:o.litUntil}:o)}; refreshUi(); saveNow(); };
  const followMe=(id,light)=>{
    const s=stateRef.current; if(!s?.trip) return;
    const p=s.trip.player;
    stateRef.current={...s,trip:{...s.trip,follow:{id,light:!!light},followPos:{col:p.col-0.6,row:p.row+0.4,dcol:0,drow:1}}};
    setCardId(null); refreshUi(); saveNow();
  };
  const stopFollow=()=>{ const s=stateRef.current; if(!s?.trip) return; stateRef.current={...s,trip:{...s.trip,follow:null}}; refreshUi(); saveNow(); };
  fnRef.current={goOut:()=>goOut(),openCard:id=>{refreshUi();setCardId(id);},goHome:b=>goHome(b),goGrown:()=>goGrown(),leaveGrown:()=>leaveGrown(),grownPanel:w=>grownPanel(w),grownRate:r=>{grownRateRef.current=r;},letOutToForage,followMe,stopFollow,helpFight,doAct:()=>doAct(),refreshUi,startBattle,openCard:id=>setCardId(id)};
  const callBackForager=id=>{ const s=stateRef.current; if(!s?.trip) return; stateRef.current=callBack(s,id); refreshUi(); };
  const swapToFront=idx=>{
    const p=[...partyRef.current]; const t=p[0]; p[0]=p[idx]; p[idx]=t;
    partyRef.current=p; setParty(p);
  };
  const saveBattleHp=(idx,battleHp,maxHp)=>{
    const p=[...partyRef.current];
    if(p[idx]) p[idx]={...p[idx],battleHp,maxHp,hp:Math.max(0,battleHp/maxHp),fainted:battleHp<=0};
    partyRef.current=p; setParty(p);
  };
  // Write what happened in the battle back onto your creatures (health, experience, moves)
  const settleParty=(updates)=>{
    const s=stateRef.current;
    const byId=new Map(updates.map(u=>[u.id,u]));
    const keep=["hp","xp","level","moves","learned","statuses","stamina","fatigued","mastery","clawLost","clawLostAt","extraMoults","forcedMoultAt"];
    stateRef.current={...s,creatures:s.creatures.map(c=>{ const u=byId.get(c.id); if(!u) return c; const n={...c}; for(const k of keep) if(u[k]!==undefined) n[k]=u[k]; return n; })};
  };
  // What the battle did to everyone you carried: statuses, stamina and practice with moves. Ones that
  // never came out still lived through the battle's time (5 minutes a round).
  const applyBattleResults=(c,extra)=>{
    if(!extra) return c;
    const u=extra.updates?.[c.id];
    if(!u&&extra.cured?.length) c={...c,statuses:(c.statuses||[]).filter(x=>!extra.cured.includes(x.id))};
    let n=u?{...c,statuses:u.statuses,stamina:u.stamina,fatigued:u.fatigued,hp:u.hp??c.hp,...(u.clawLost!==undefined?{clawLost:u.clawLost,clawLostAt:u.clawLostAt}:{}),...(u.forcedMoultAt!=null?{extraMoults:u.extraMoults,forcedMoultAt:u.forcedMoultAt}:{})}:restoreStamina(tickStatuses(c,(extra.rounds||0)*TURN_MS,1),(extra.rounds||0)*TURN_MS,1);
    const uses=extra.uses?.[c.id];
    if(uses){ const m={...(n.mastery||{})}; for(const[k,v] of Object.entries(uses)) m[k]=(m[k]||0)+v; n={...n,mastery:m}; }
    return n;
  };
  const partyHp=c=>c.battleHp!=null&&c.maxHp?Math.max(c.fainted?0.05:0.05,c.battleHp/c.maxHp):(c.hp??1);
  const endBattle=()=>{ battleRef.current=null; setBattle(null); lastFrameRef.current=0; accRef.current=0; };
  // Bond after a battle (Dec 12): a win +2 for each that fought (+1 if the foe was at or above its
  // level); running −2 each; fainting −20, and one with under 5 hearts (before that) runs off
  const bondAfterBattle=(result,extra,fainted)=>{
    const s=stateRef.current, fought=new Set(extra?.fought||[]), clock=s.clock||0, foeLv=Math.max(0,...(extra?.foeLevels||[0]));
    const win=result==="win"||result==="caught", ran=!!extra?.ran, runners=[];
    const creatures=s.creatures.map(c=>{
      if(!fought.has(c.id)&&!fainted.has(c.id)) return c;
      let u={...c,idleMs:0,neglectWeeks:0};
      if(fainted.has(c.id)){ const h=heartsOf(u); u=addBond(u,-20); if(h<5) runners.push({id:c.id,h}); }
      else if(win) u=addBond(u,2+(foeLv>=(c.level||1)?1:0));
      else if(ran) u=addBond(u,-2);
      return u;
    });
    stateRef.current={...s,creatures};
    if(!stateRef.current.trip) return;
    for(const r of runners){
      const sR=stateRef.current, c=sR.creatures.find(o=>o.id===r.id); if(!c) continue;
      const tp=sR.trip.player;
      stateRef.current=loseCreature(sR,{...c,hp:Math.max(0.05,Math.min(c.hp??0.05,0.05))},atlanta().tiles,{hearts:r.h,from:{col:tp.col+0.6,row:tp.row+0.2}});
      addFloat(`${c.name} panics and runs off!`,"#fca5a5",tp);
    }
  };
  const handleBattleEnd=(result,fp,partIds,xpEach,extra)=>{
    const p=partyRef.current, wild=battleRef.current?.wild;
    // (Dec 20) chasers that hadn't caught up yet when the battle ended are still out there, near where they were
    const late=(battleRef.current?.joiners||[]).filter(j=>!battleRef.current.joined.has(j.id)).map(({arrive,...w})=>w);
    if(late.length&&stateRef.current?.trip){ const sT=stateRef.current; stateRef.current={...sT,trip:{...sT.trip,wilds:[...sT.trip.wilds,...late]}}; }
    const fainted=new Set([...p.filter(c=>c.fainted).map(c=>c.id),...(result==="loss"&&p[0]?[p[0].id]:[])]);
    endBattle();
    const leadHp=result==="loss"?0.05:fp.battleHp!=null&&fp.maxHp?Math.min(1,Math.max(0.05,fp.battleHp/fp.maxHp)):Math.max(0.05,fp.hp||0.05);
    const ups=p.map((c0,i)=>{
      const c=applyBattleResults(c0,extra);
      if(i===0) return {...c,hp:leadHp,xp:fp.xp??c.xp,level:fp.level??c.level,moves:fp.moves??c.moves,learned:fp.learned??c.learned};
      let u={...c,hp:Math.max(0.05,Math.min(partyHp(c),c.hp??1))};
      if(xpEach&&partIds?.has?.(c.id)) u=giveXp(u,withBonus(u,xpEach));
      return u;
    });
    // Moves you chose to swap in on the level-up screens
    const sw=extra?.moveSwaps||{};
    for(let i=0;i<ups.length;i++) for(const [out,inn] of sw[ups[i].id]||[])
      if(!(ups[i].moves||[]).some(m=>m.id===inn)) ups[i]={...ups[i],moves:(ups[i].moves||[]).map(m=>m.id===out?moveById(inn):m)};
    settleParty(ups);
    // Every wild one beaten (a young one's parent, packmates) faints and dies out there
    const beaten=extra?.beaten||(result==="win"&&wild?[wild]:[]);
    for(const w of beaten) wildBeaten(w);
    bondAfterBattle(result,extra,fainted);
    const s=stateRef.current;
    if(result==="loss"){
      stateRef.current={...s,creatures:s.creatures.map(c=>(s.vine||[]).includes(c.id)?{...c,hp:Math.min(c.hp,0.1)}:c)};
      goHome(true); return;
    }
    // A wild creature that faints in battle dies: one fewer of its kind in this area
    if(wild&&result==="flee") addFloat("You got away","#cbd5c0",s.trip.player);
    refreshUi(); saveNow();
  };
  // A wild one that fainted in battle: one fewer of its kind in this area, its remains left there,
  // and any young riding on it jump off and run
  const wildBeaten=wild=>{
    const s=stateRef.current;
    stateRef.current={...s,world:addWildRemains(disturbArea(dropReleased(takeFromPop(s.world,wild.col,wild.row,wild.species,wild),wild.id),wild.col,wild.row),wild,wild.col,wild.row,s.clock||0),remembered:wild.released?releasedGone(s.remembered,[{id:wild.id,cause:"battle"}]):s.remembered};
    addFloat(wild.released?`${wild.name} fainted and didn't survive`:`The wild ${speciesOf(wild).name} fainted and didn't survive`,"#cbd5c0",s.trip.player);
    dropRiders(wild);
  };
  const dropRiders=wild=>{
    if(!wild?.riders?.length) return;
    const s=stateRef.current, tp=s.trip.player;
    const run=wild.riders.map((r,i)=>({...r,col:tp.col+1.2+i*0.4,row:tp.row+0.3*(i%2?1:-1),dcol:0,drow:0,mood:"flee",wanderTimer:0}));
    stateRef.current={...s,trip:{...s.trip,wilds:[...s.trip.wilds,...run]}};
    addFloat(`${run.length===1?"A young one jumps":`${run.length} young ones jump`} off its back and run${run.length===1?"s":""}!`,"#fde68a",tp);
  };
  const breakPod=podId=>{ const s=stateRef.current; stateRef.current={...s,pods:(s.pods||[]).filter(p=>p.id!==podId)}; refreshUi(); };
  const handleBattleCapture=(caught,mine,podId,extra)=>{
    const p=partyRef.current, fainted=new Set(p.filter(c=>c.fainted).map(c=>c.id));
    endBattle();
    const leadHp=mine?.battleHp!=null&&mine?.maxHp?Math.min(1,Math.max(0.05,mine.battleHp/mine.maxHp)):p[0]?.hp??1;
    settleParty(p.map((c0,i)=>{ const c=applyBattleResults(c0,extra); return {...c,hp:i===0?leadHp:Math.max(0.05,Math.min(partyHp(c),c.hp??1))}; }));
    bondAfterBattle("caught",extra,fainted);
    addCaught(caught,podId);
  };
  // A caught wild one joins you (also partway through a battle, when more of its family are still to come)
  const addCaught=(caught,podId)=>{
    const s=stateRef.current;
    // One you released before comes back as itself
    const back=!!caught.released;
    reserveNames([...(s.lost||[]).map(l=>l.c?.name),...(s.stored||[]).map(c=>c.name)]);
    const name=back?caught.name:pickName(s.creatures.map(c=>c.name),[],caught.dna);
    const pet={...caught,bond:caught.bond??caughtBond(caught),wild:false,released:undefined,riders:undefined,group:undefined,groupKind:undefined,tailDropped:undefined,startFx:undefined,stalked:undefined,air:null,perch:null,asleep:false,burrowed:false,shelter:null,homeCol:undefined,homeRow:undefined,releasedAt:undefined,greeted:undefined,name,mood:null,state:"wander",targetId:null,path:null,dcol:0,drow:0,battleHp:null,maxHp:undefined,
      moves:caught.moves||deriveMoves(caught.dna,speciesOf(caught).types),habitat:1,petAt:0};
    if(hasLearnset(pet)) Object.assign(pet,initLearnset(pet));
    const toVine=(s.vine||[]).length<6;
    const trip={...s.trip,bag:toVine?s.trip.bag:[...s.trip.bag,pet.id]};
    // The pod it stepped into becomes its own (or one just like it, if that one is gone)
    const chosen=(s.pods||[]).find(p=>p.id===podId&&p.creatureId==null), any=(s.pods||[]).find(p=>p.creatureId==null);
    const want=chosen||(s.pods||[]).find(p=>p.creatureId==null&&p.size===chosen?.size)||any;
    stateRef.current={...s,creatures:[...s.creatures,pet],vine:toVine?[...s.vine,pet.id]:s.vine,trip,world:disturbArea(dropReleased(takeFromPop(s.world,caught.col,caught.row,caught.species,caught),caught.id),caught.col,caught.row),
      remembered:back?(s.remembered||[]).filter(r=>r.id!==caught.id):s.remembered,
      pods:(s.pods||[]).map(p=>p.id===want?.id?{...p,creatureId:pet.id}:p)};
    addFloat(back?`${name} is back with you!${toVine?"":" (in your bag)"}`:`Caught a ${speciesOf(pet).name}! Meet ${name}${toVine?"":" (in your bag)"}`,"#86efac",s.trip.player);
    dropRiders(caught);
    refreshUi(); saveNow();
  };

  // ── Pods: give a creature a pod, pack food in it, or release a creature in the wild
  const givePod=id=>{
    const s=stateRef.current, c=s.creatures.find(o=>o.id===id); if(!c) return;
    const pod=bestPod(s.pods||[],c.species); if(!pod){ addFloat("No empty pods","#facc15"); return; }
    stateRef.current={...s,pods:s.pods.map(p=>p.id===pod.id?{...p,creatureId:id}:p)}; refreshUi(); saveNow();
  };
  const addPodFood=(id,want)=>{
    const s=stateRef.current, c=s.creatures.find(o=>o.id===id), pod=(s.pods||[]).find(p=>p.creatureId===id); if(!c||!pod||pod.food>=POD_FOOD_MAX) return;
    const kind=want&&itemFoods(c).includes(want)&&(s.food?.[want]||0)>0?want:foodFor(c,s.food); if(!kind){ addFloat(`No food ${c.name} eats in your bag`,"#facc15"); return; }
    stateRef.current={...s,food:{...s.food,[kind]:s.food[kind]-1},pods:s.pods.map(p=>p.id===pod.id?{...p,food:p.food+1}:p)}; refreshUi(); saveNow();
  };
  const[confirmRelease,setConfirmRelease]=useState(null);
  const releaseCreature=id=>{
    const s=stateRef.current; if(!s||s.where!=="out") return;
    const c=s.creatures.find(o=>o.id===id); if(!c||c.isEgg) return;
    if(foragersOf(s).some(f=>f.id===id)){ addFloat(`${c.name} is out foraging`,"#facc15",s.trip.player); return; }
    if((s.vine||[]).length<=1&&(s.vine||[]).includes(id)){ addFloat("You need at least one creature on your vine","#facc15",s.trip.player); return; }
    const d=applyDeaths(s,[{c,cause:"released"}],s.clock||0,{leaveRemains:false});
    const tp=s.trip.player;
    // It lives on out here as itself, and joins the local numbers (they only last if the land suits its kind)
    const world=releaseToWild(s.world,c,tp.col,tp.row);
    // It runs off from you rather than turning round to fight
    const rel=world.released.find(r=>r.id===c.id);
    stateRef.current={...d.state,world,trip:{...d.state.trip,wilds:[...d.state.trip.wilds.filter(w=>w.id!==c.id),{...rel,col:rel.col+(Math.random()<0.5?-0.7:0.7),row:rel.row+0.3,mood:"flee",dcol:0,drow:0}]}};
    addFloat(`${c.name} heads off into the wild. It'll remember you. Its pod is empty again.`,"#cbd5c0",tp);
    setCardId(null); setConfirmRelease(null); refreshUi(); saveNow();
  };

  // ── Bring 4: which of the moves it knows it takes into battle (changed at home, your door, springs and shoals)
  const toggleMove=(id,moveId)=>{
    const s=stateRef.current, c=s.creatures.find(o=>o.id===id); if(!c) return;
    if(s.where==="out"&&!atSwapSpot(s)) return;
    const on=(c.moves||[]).map(m=>m.id);
    let next=on.includes(moveId)?on.filter(x=>x!==moveId):on.length<4?[...on,moveId]:on;
    if(!next.length) return;
    const order=c.learned||next;
    next=order.filter(x=>next.includes(x));
    stateRef.current={...s,creatures:s.creatures.map(o=>o.id===id?{...o,moves:next.map(moveById)}:o)}; refreshUi(); saveNow();
  };
  // ── Feeding the food you carry
  // kind: a gathered food it eats (or left out for the first one it eats in your bag)
  const feedCreature=(id,want)=>{
    const s=stateRef.current, c=s.creatures.find(o=>o.id===id); if(!c) return;
    if(c.fullness>=0.95){ addFloat(`${c.name} is full`,"#facc15"); return; }
    const kind=want&&itemFoods(c).includes(want)&&(s.food?.[want]||0)>0?want:foodFor(c,s.food);
    if(!kind){ addFloat(itemFoods(c).length?`No food ${c.name} eats in your bag`:`${c.name} can't be fed by hand (it eats ${dietWords(c)})`,"#facc15"); return; }
    // A meal fills 30% and heals 15%
    stateRef.current={...s,food:{...s.food,[kind]:s.food[kind]-1},creatures:s.creatures.map(o=>o.id===id?{...handFed(o,s.clock),fullness:Math.min(1,o.fullness+0.3),hp:(o.statuses||[]).some(x=>x.id==="festering")?o.hp:Math.min(1,(o.hp??1)+0.15),starving:0}:o)};
    refreshUi(); saveNow();
  };
  // Feed critters of one kind from the jar to a creature (up to a full meal)
  const feedCritterTo=(id,kind)=>{
    const s=stateRef.current, c=s.creatures.find(o=>o.id===id); if(!c||!(s.jar?.[kind])) return;
    if(c.fullness>=0.95){ addFloat(`${c.name} is full`,"#facc15"); refreshUi(); return; }
    const n=Math.min(s.jar[kind],Math.max(1,Math.floor((0.98-c.fullness)/PER_CRITTER))), jar={...s.jar}; jar[kind]-=n; if(!jar[kind]) delete jar[kind];
    stateRef.current={...s,jar,creatures:s.creatures.map(o=>o.id===id?{...handFed(o,s.clock),fullness:Math.min(1,o.fullness+n*PER_CRITTER),hp:(o.statuses||[]).some(x=>x.id==="festering")?o.hp:Math.min(1,(o.hp??1)+n*PER_CRITTER*0.5),starving:0}:o)};
    addFloat(`${c.name} ate ${n} ${critterName(kind,n)}`,"#d9f99d"); refreshUi(); saveNow();
  };
  // Let the critters of one kind out of your jar onto the ground you're standing on (at home)
  const releaseCritters=kind=>{
    const s=stateRef.current, land=landRef.current; if(!s||!(s.jar?.[kind])) return;
    if(s.where==="out"){ const n=s.jar[kind], jar={...s.jar}; delete jar[kind]; stateRef.current={...s,jar}; addFloat(`Let ${n} ${critterName(kind,n)} go`,"#d9f99d"); refreshUi(); saveNow(); return; }
    // (Dec 28, Corban) they crawl off to the nearest ground that suits them (within 4 tiles), and a big
    // jarful spreads over several tiles instead of all piling onto one
    const c0=Math.floor(s.player.col), r0=Math.floor(s.player.row), spots=[];
    for(let r=r0-4;r<=r0+4;r++) for(let c=c0-4;c<=c0+4;c++){ const f=critterFit(kind,land.cells[r]?.[c]); if(f>=0.4) spots.push({c,r,f,d:Math.hypot(c-c0,r-r0)}); }
    if(!spots.length){ addFloat(`No ground nearby suits ${critterName(kind,2)}`,"#facc15"); refreshUi(); return; }
    spots.sort((a,b)=>a.d-b.d||b.f-a.f);
    let n=s.jar[kind], left=n; const crit={...(s.critters||{})};
    for(const sp of spots){ if(left<=0) break; const key=sp.c+","+sp.r, col={...(crit[key]||{})}, room=Math.max(0,Math.floor(CRITTER_CAP*sp.f)-(col[kind]||0)); if(room<=0) continue;
      const put=Math.min(room,left); col[kind]=(col[kind]||0)+put; crit[key]=col; left-=put; }
    if(left===n){ addFloat(`The ground nearby is already full of ${critterName(kind,2)}`,"#facc15"); refreshUi(); return; }
    const jar={...s.jar}; if(left>0) jar[kind]=left; else delete jar[kind];
    stateRef.current={...s,jar,critters:crit};
    const moved=spots[0].d>0.5;
    addFloat(`Let ${n-left} ${critterName(kind,n-left)} go${moved?" and they crawled off to better ground nearby":" here"}${left>0?` (${left} kept: no more room)`:""}`,"#d9f99d"); refreshUi(); saveNow();
  };
  // Out in the world, creatures move between vine and bag only at your door, springs and shoals
  const moveBetween=id=>{
    const s=stateRef.current; if(!s||s.where!=="out"||!atSwapSpot(s)) return;
    if(s.creatures.find(c=>c.id===id)?.isEgg) return; // eggs stay in the bag
    if(foragersOf(s).some(f=>f.id===id)) return; // out foraging
    const onVine=(s.vine||[]).includes(id), bag=s.trip.bag||[];
    if(onVine){
      if(bag.length>=BAG_MAX||s.vine.length<=1) return;
      stateRef.current={...s,vine:s.vine.filter(v=>v!==id),trip:{...s.trip,bag:[...bag,id]}};
    } else {
      if(s.vine.length>=VINE_MAX) return;
      stateRef.current={...s,vine:[...s.vine,id],trip:{...s.trip,bag:bag.filter(b=>b!==id)}};
    }
    refreshUi(); saveNow();
  };

  // ── Creatures: the vine is the (up to six) you'll take through the door
  const toggleVine=id=>{
    let s=stateRef.current; if(!s) return;
    const c=s.creatures.find(o=>o.id===id); if(!c||c.isEgg) return;
    // A creature needs its own pod to ride on the vine: give it your best-fitting empty one
    if(!(s.vine||[]).includes(id)&&!(s.pods||[]).some(p=>p.creatureId===id)){
      const pod=bestPod(s.pods||[],c.species);
      if(!pod){ addFloat("No empty pod for it. Grow marsh pods to get more.","#facc15"); refreshUi(); return; }
      s={...s,pods:s.pods.map(p=>p.id===pod.id?{...p,creatureId:id}:p)}; stateRef.current=s;
    }
    const vine=s.vine||[];
    const next=vine.includes(id)?vine.filter(v=>v!==id):vine.length<VINE_MAX?[...vine,id]:vine;
    stateRef.current={...s,vine:next,pack:next.includes(id)?(s.pack||[]).filter(x=>x!==id):s.pack||[]}; refreshUi(); saveNow();
  };
  // (Dec 23) Tap a vine or bag slot, then a creature: it goes into that slot. Whoever was there swaps
  // to where the newcomer came from (or back into the homebase). At home the bag is what you pack for
  // your next trip; out in the world you can only shuffle at your door, a spring or the shoals.
  const placeInSlot=(kind,i,id)=>{
    let s=stateRef.current; if(!s) return false;
    const out=s.where==="out";
    if(out&&!atSwapSpot(s)){ addFloat("Move creatures between vine and bag at your door, a spring or the shoals","#facc15"); return false; }
    const byId=x=>s.creatures.find(o=>o.id===x), c=byId(id); if(!c) return false;
    if(kind==="vine"&&c.isEgg){ addFloat("Eggs ride in the bag, not on the vine","#facc15"); return false; }
    const vine=[...(s.vine||[])], bag=[...(out?s.trip?.bag||[]:s.pack||[])];
    const T=kind==="vine"?vine:bag, max=kind==="vine"?VINE_MAX:BAG_MAX;
    const from=vine.includes(id)?"vine":bag.includes(id)?"bag":"home"; if(out&&from==="home") return false;
    const S=from==="vine"?vine:from==="bag"?bag:null, si=S?S.indexOf(id):-1;
    if(from===kind){ const j=Math.min(i,T.length-1); [T[si],T[j]]=[T[j],T[si]]; }
    else{
      const displaced=i<T.length?T[i]:null;
      if(displaced!=null){
        if(from==="vine"&&byId(displaced)?.isEgg){ addFloat("Eggs ride in the bag, not on the vine","#facc15"); return false; }
        S&&S.splice(si,1,displaced); T[i]=id;
        if(!S&&out) return false;
      } else {
        if(T.length>=max){ addFloat(kind==="vine"?"Your vine is full":"Your bag is full","#facc15"); return false; }
        S&&S.splice(si,1); T.push(id);
      }
    }
    if(out&&!vine.length){ addFloat("You need at least one creature on your vine","#facc15"); return false; }
    // Every grown one on the vine or in the bag at home needs its own pod
    let pods=s.pods||[];
    if(!out) for(const x of [...vine,...bag]){ const o=byId(x); if(!o||o.isEgg||pods.some(p=>p.creatureId===x)) continue;
      const pod=bestPod(pods,o.species); if(!pod){ addFloat("No empty pod for it. Grow marsh pods to get more.","#facc15"); return false; }
      pods=pods.map(p=>p.id===pod.id?{...p,creatureId:x}:p); }
    stateRef.current={...s,pods,vine,...(out?{trip:{...s.trip,bag}}:{pack:bag})}; refreshUi(); saveNow(); return true;
  };
  // A picked slot's creature: off the vine or out of the bag (at home), or across between them (out)
  const takeOffSlot=(kind,i)=>{
    const s=stateRef.current; if(!s) return;
    const out=s.where==="out", vine=s.vine||[], bag=out?s.trip?.bag||[]:s.pack||[], id=(kind==="vine"?vine:bag)[i]; if(id==null) return;
    if(out){ if(kind==="vine"&&bag.length>=BAG_MAX){ addFloat("Your bag is full","#facc15"); return; } placeInSlot(kind==="vine"?"bag":"vine",99,id); return; }
    stateRef.current=kind==="vine"?{...s,vine:vine.filter(x=>x!==id)}:{...s,pack:bag.filter(x=>x!==id)}; refreshUi(); saveNow();
  };
  // The first creature on the vine leads into battle (or the first healthy one after it)
  const makeLead=id=>{
    const s=stateRef.current; if(!s||!(s.vine||[]).includes(id)) return;
    stateRef.current={...s,vine:[id,...s.vine.filter(v=>v!==id)]}; refreshUi(); saveNow();
  };
  // ── Breeding: choose a mate, split a pair, or keep a creature from breeding
  const setMate=(aId,bId)=>{
    const s=stateRef.current; const a=s.creatures.find(c=>c.id===aId), b=s.creatures.find(c=>c.id===bId); if(!a||!b) return;
    const drop=new Set([a.mateId,b.mateId].filter(x=>x!=null));
    stateRef.current={...s,creatures:s.creatures.map(c=>{
      if(c.id===aId) return {...c,mateId:bId,bondedBy:"you",court:0};
      if(c.id===bId) return {...c,mateId:aId,bondedBy:"you",court:0};
      if(drop.has(c.id)) return {...c,mateId:null,court:0};
      return c; })};
    addFloat(`♥ ${a.name} and ${b.name}`,"#f9a8d4"); refreshUi(); saveNow();
  };
  const splitMate=id=>{
    const s=stateRef.current; const a=s.creatures.find(c=>c.id===id); if(!a||a.mateId==null) return;
    stateRef.current={...s,creatures:s.creatures.map(c=>c.id===id||c.id===a.mateId?{...c,mateId:null,court:0}:c)}; refreshUi(); saveNow();
  };
  const toggleNoBreed=id=>{
    const s=stateRef.current;
    stateRef.current={...s,creatures:s.creatures.map(c=>c.id===id?{...c,noBreed:!c.noBreed}:c)}; refreshUi(); saveNow();
  };
  // Eggs: pick one up to move it, or pack it to take out on your next trip
  const pickUpEgg=id=>{ const s=stateRef.current; if(s.where==="out") return; stateRef.current={...s,holding:id}; setCardId(null); addFloat("Carrying an egg","#e2e8f0"); refreshUi(); };
  // Creatures can be packed too (to release somewhere, or bring a spare): they ride in the bag in their pod
  const togglePack=id=>{
    let s=stateRef.current; const pk=s.pack||[];
    if(pk.includes(id)){ stateRef.current={...s,pack:pk.filter(x=>x!==id)}; refreshUi(); saveNow(); return; }
    if(pk.length>=BAG_MAX) return;
    const c=s.creatures.find(o=>o.id===id); if(!c) return;
    if(!c.isEgg&&!(s.pods||[]).some(p=>p.creatureId===id)){
      const pod=bestPod(s.pods||[],c.species);
      if(!pod){ addFloat("No empty pod for it. Grow marsh pods to get more.","#facc15"); refreshUi(); return; }
      s={...s,pods:s.pods.map(p=>p.id===pod.id?{...p,creatureId:id}:p)};
    }
    stateRef.current={...s,pack:[...pk,id],vine:(s.vine||[]).filter(v=>v!==id)}; refreshUi(); saveNow();
  };
  const[choosingMate,setChoosingMate]=useState(false);
  const[cardTab,setCardTab]=useState("care"); const swipeRef=useRef(null);

  // Order on the vine: if the lead faints, the next healthy one in line is sent in
  const moveInVine=(id,dir)=>{
    const s=stateRef.current; const v=[...(s?.vine||[])]; const i=v.indexOf(id), j=i+dir;
    if(i<0||j<0||j>=v.length) return;
    [v[i],v[j]]=[v[j],v[i]]; stateRef.current={...s,vine:v}; refreshUi(); saveNow();
  };
  const renameCreature=(id,name)=>{
    const clean=name.trim().slice(0,14); if(!clean) return;
    const s=stateRef.current;
    stateRef.current={...s,creatures:s.creatures.map(c=>c.id===id?{...c,name:clean}:c)}; refreshUi(); saveNow();
  };

  // Block selection (but let you type a name)
  useEffect(()=>{
    const isField=t=>t&&t.closest&&t.closest("input");
    const kill=e=>{ if(!isField(e.target)) e.preventDefault(); };
    const killTs=e=>{if(!e.target.closest("button")&&!e.target.closest("[data-scroll]")&&!isField(e.target)&&e.target.tagName.toLowerCase()!=="canvas")e.preventDefault();};
    document.addEventListener("selectstart",kill);
    document.addEventListener("contextmenu",kill);
    document.addEventListener("touchstart",killTs,{passive:false});
    return()=>{document.removeEventListener("selectstart",kill);document.removeEventListener("contextmenu",kill);document.removeEventListener("touchstart",killTs);};
  },[]);

  // Measure
  useEffect(()=>{
    const CTRL=214,TOP=36+30; // header + land readout strip
    const measure=()=>setDims({W:window.innerWidth,H:Math.max(160,window.innerHeight-CTRL-TOP-8)});
    measure();
    window.addEventListener("resize",measure);
    return()=>window.removeEventListener("resize",measure);
  },[]);

  // Game loop: real time is turned into fixed world steps, then the world is drawn
  useEffect(()=>{
    if(screen!=="game")return;
    const canvas=canvasRef.current; if(!canvas)return;
    const ctx=canvas.getContext("2d");
    const dpr=Math.min(3,window.devicePixelRatio||1);
    canvas.width=Math.round(dims.W*dpr); canvas.height=Math.round(dims.H*dpr);
    lastFrameRef.current=0; accRef.current=0;
    const loop=ts=>{
      animRef.current=requestAnimationFrame(loop);
      if(!stateRef.current||!mapRef.current)return;
      const dt=lastFrameRef.current?Math.min(250,ts-lastFrameRef.current):0;
      lastFrameRef.current=ts;
      if(!pausedRef.current&&!battleRef.current){
        accRef.current+=dt;
        while(accRef.current>=TICK_MS){
          accRef.current-=TICK_MS;
          tickRef.current++;
          const land=landRef.current;
          // Kudzoon's browsers and leaf beetles (Dec 21), at home and while you're out
          if(tickRef.current%20===0&&stateRef.current.creatures.some(c=>c.species==="kudzoon")){ const sK=stateRef.current, z=kudzoonStep(sK.creatures,sK.critters,20*TICK_MS*speedRef.current); stateRef.current={...stateRef.current,creatures:z.creatures,critters:z.critters}; if(z.notes.length&&sK.where==="home") addFloat(z.notes[0].text,"#d9f99d",z.notes[0].at); }
          // Stored on the mother plant (Dec 21): ageing and healing, wherever you are
          if(stateRef.current.stored?.length&&tickRef.current%20===0){ const z=stepStored(stateRef.current,20*TICK_MS*speedRef.current); stateRef.current=z.state; for(const l of z.lines) addFloat(l,"#cbd5e1",z.state.where==="out"?z.state.trip.player:z.state.player); if(z.lines.length) refreshUi(); }
          // In the grown land (Dec 17): you walk; the land grows a year each real day, or faster from the panel
          if(stateRef.current.where==="grown"){
            const sG=stateRef.current, f=grownForest();
            if(!f) continue;
            const player=movePlayer(sG.grownTrip.player,inputRef.current,[],null,grownWalk);
            stateRef.current={...sG,grownTrip:{...sG.grownTrip,player},floats:(sG.floats||[]).filter(fl=>tickRef.current-fl.tick<45)};
            if(tickRef.current%200===0&&catchUpGrown()) refreshUi();
            if(grownRateRef.current){ grownAccRef.current+=grownRateRef.current*TICK_MS/1000; let n=0; while(grownAccRef.current>=1&&n<3){ growYears(1); grownAccRef.current--; n++; } if(f.year%10===0&&n) saveGrown(); }
            if(tickRef.current%6===0){
              const al=f.trees.filter(t=>!t.dead), oaks=al.filter(t=>t.sp==="oak").length;
              setUiState(u=>({...u,where:"grown",act:actHint(),grown:{year:f.year,kind:grownGround.yearKind,oaks,pines:al.length-oaks,snags:f.trees.length-al.length,log:f.log.slice(0,3),rate:grownRateRef.current}}));
            }
            if(tickRef.current%100===0) saveNow();
            continue;
          }
          // Out in Atlanta: the homebase waits, and is caught up when you go home
          if(stateRef.current.where==="out"){
            const prevP=stateRef.current.trip.player;
            const next=simulateOutside(stateRef.current,tickRef.current,inputRef.current,TICK_MS*speedRef.current);
            const enc=next._encounter; delete next._encounter;
            // Walking together builds bond (Dec 12): +1 for each creature on your vine per 300 steps (tiles walked)
            const walked=Math.hypot(next.trip.player.col-prevP.col,next.trip.player.row-prevP.row);
            if(walked>0&&walked<2){
              const acc=(next.trip.stepAcc||0)+walked;
              if(acc>=300){ const vs=new Set(next.vine||[]), ck=next.clock||0; next.creatures=next.creatures.map(c=>vs.has(c.id)?{...addBond(c,1),idleMs:0,neglectWeeks:0}:c); next.trip={...next.trip,stepAcc:acc-300}; }
              else next.trip={...next.trip,stepAcc:acc};
            }
            stateRef.current=next;
            if(enc){ startBattle(enc.wild,enc.how); break; }
            // One of yours out foraging
            if(foragersOf(stateRef.current).length){
              const fr=stepForages(stateRef.current,tickRef.current,wildPlants(stateRef.current.world),speedRef.current);
              stateRef.current=fr.state;
              for(const e of fr.events){
                if(e.type==="wildKilled"){ const sk=stateRef.current; stateRef.current={...sk,world:dropReleased(takeFromPop(sk.world,e.wild.col,e.wild.row,e.wild.species,e.wild),e.wild.id),remembered:e.wild.released?releasedGone(sk.remembered,[{id:e.wild.id,cause:"battle"}]):sk.remembered}; saveNow(); }
                if(e.type==="fight"||e.type==="trouble"){ try{navigator.vibrate?.(e.type==="fight"?[120,60,120]:60);}catch{} }
                if(e.type==="forageDied"){
                  const sD=stateRef.current, dc=sD.creatures.find(c=>c.id===e.id);
                  if(dc){
                    const d=applyDeaths(sD,[{c:dc,cause:"hunted"}],sD.clock||0,{leaveRemains:false});
                    stateRef.current={...d.state,world:addWildRemains(d.state.world,dc,e.col,e.row,sD.clock||0,dc.name)};
                    setAwayReport({awayMs:0,lines:[`${dc.name} was killed by a wild ${e.by} while it was out foraging`,...d.lines],title:"Sad news"}); saveNow();
                  }
                }
                if(e.type==="back") saveNow();
                if(e.type==="wandered"){ const sW=stateRef.current, wc=sW.creatures.find(c=>c.id===e.id); if(wc){ stateRef.current=loseCreature(sW,wc,atlanta().tiles,{why:"wander",hurt:false,from:{col:e.col,row:e.row}}); saveNow(); } }
              }
            }
            // The one following you may get distracted (bond, Dec 13)
            if(tickRef.current%20===0&&stateRef.current.trip.follow){
              const sF=stateRef.current, fol=sF.trip.follow, fc=sF.creatures.find(c=>c.id===fol.id), fp=sF.trip.followPos, tp=sF.trip.player, dis=sF.trip.distract;
              if(fc&&fp&&(sF.vine||[]).includes(fc.id)&&!foragersOf(sF).some(f=>f.id===fc.id)){
                if(!dis){
                  const d=pickDistraction(sF,fc,fp,atlanta().tiles,20*TICK_MS*speedRef.current);
                  if(d){ stateRef.current={...sF,trip:{...sF.trip,distract:{...d,at:tickRef.current}}}; addFloat(`${fc.name} ${DISTRACT_TEXT[d.kind]}`,"#fde68a",fp); }
                } else {
                  const w=dis.wildId!=null?sF.trip.wilds.find(x=>x.id===dis.wildId):null, tgt=w||dis, dT=Math.hypot(tgt.col-fp.col,tgt.row-fp.row);
                  if(Math.hypot(tp.col-fp.col,tp.row-fp.row)>WANDER_DIST){
                    // Too far from you: it has wandered off
                    stateRef.current=loseCreature({...sF,trip:{...sF.trip,distract:null,follow:null}},{...fc},atlanta().tiles,{why:"wander",hurt:false,from:fp});
                    addFloat(`${fc.name} wandered off!`,"#fca5a5",tp); saveNow();
                  } else if(dis.kind==="chase"&&w&&dT<0.9){
                    stateRef.current={...sF,trip:{...sF.trip,distract:null}};
                    startBattle(w,"chase",fc.id); break;
                  } else if((dis.wildId!=null&&!w)||(dT<1.2&&!dis.arrived)){
                    const lt=tickRef.current+LINGER_TICKS[0]+Math.floor(Math.random()*(LINGER_TICKS[1]-LINGER_TICKS[0]));
                    let cs=sF.creatures;
                    if(dis.kind==="eat"&&dT<1.2) cs=cs.map(c=>c.id===fc.id?{...c,fullness:Math.min(1,(c.fullness||0)+0.1),starving:0}:c);
                    stateRef.current={...sF,creatures:cs,trip:{...sF.trip,distract:{...dis,arrived:true,until:lt,...(w?{col:w.col,row:w.row}:{}),wildId:null}}};
                  } else if(dis.arrived&&tickRef.current>dis.until&&heartsOf(fc)>=3){
                    stateRef.current={...sF,trip:{...sF.trip,distract:null}};
                  }
                }
              }
            }
            // Lost ones (bond): running, drifting, healing; a hunter may find one; after a day they go wild
            if(stateRef.current.lost?.length){
              const r=stepLost(stateRef.current,atlanta().tiles,TICK_MS*speedRef.current,atlanta().door), h0=huntLost(r.state,tickRef.current), pl=r.state.trip?.player;
              // (far from you, out of reach of the wild ones around you, the background chance instead)
              const hF=pl?huntLostAway(h0.state,TICK_MS*speedRef.current,{col:pl.col,row:pl.row,dist:30}):{state:h0.state,events:[]}, h={state:hF.state,events:[...h0.events,...hF.events]};
              stateRef.current=h.state;
              for(const ev of h.events) if(ev.type==="fended") addFloat(`${ev.e.c.name} fends off a wild ${speciesOf(ev.hunter).name}!`,"#fde68a",{col:ev.e.col,row:ev.e.row-0.5});
              if(r.wild.length||r.home.length||h.events.some(ev=>ev.type==="killed")){ const z=settleLost(stateRef.current,r.wild,h.events,r.home,motherAt()); stateRef.current=z.state; setAwayReport({awayMs:0,lines:z.lines,title:"Lost"}); saveNow(); }
            }
            if(tickRef.current%20===0&&stateRef.current.world?.remains?.length){ const sR=stateRef.current; stateRef.current={...sR,world:stepWildRemains(sR.world,sR.clock||0)}; }
            if(tickRef.current%20===0){
              // Carried creatures can still starve (slowly) or reach the end of their lives out here
              const sC=stateRef.current, carried=new Set([...(sC.vine||[]),...(sC.trip.bag||[])]);
              const m=stepMortality(sC.creatures.filter(c=>carried.has(c.id)),20*TICK_MS*speedRef.current,{hungerCounted:true});
              if(m.died.length){
                const d=applyDeaths({...sC,creatures:[...sC.creatures.filter(c=>!carried.has(c.id)),...m.alive]},m.died,sC.clock||0,{leaveRemains:false});
                stateRef.current={...d.state,floats:[...(d.state.floats||[]),...d.lines.map((t,i)=>({id:newId(),col:sC.trip.player.col,row:sC.trip.player.row-0.6-i*0.4,text:t,color:"#cbd5c0",tick:tickRef.current}))]};
                setAwayReport({awayMs:0,lines:d.lines,title:"Sad news"}); saveNow();
              } else stateRef.current={...sC,creatures:sC.creatures.map(c=>m.alive.find(a=>a.id===c.id)||c)};
            }
            if(tickRef.current%100===0) saveNow();
            if(tickRef.current%6===0){
              const sN=stateRef.current, act=actHint(), tp=sN.trip.player, w=atlanta();
              focusRef.current=["battle","dig","burrow"].includes(act?.kind)?act.wild.id:null;
              const forages=foragersOf(sN).map(fo=>{ const foC=sN.creatures.find(c=>c.id===fo.id); return foC?{id:fo.id,name:foC.name,phase:fo.phase,dist:Math.hypot(fo.col-tp.col,fo.row-tp.row),ang:Math.atan2(fo.row-tp.row,fo.col-tp.col),
                fight:fo.fight?{kind:fo.fight.kind,wild:speciesOf(fo.fight.wild).name,a:fo.fight.A.battleHp/fo.fight.A.maxHp,b:fo.fight.B.battleHp/fo.fight.B.maxHp}:null}:null; }).filter(Boolean);
              setUiState(u=>({...u,forages,creatures:sN.creatures,remembered:sN.remembered||[],pods:sN.pods||[],vine:sN.vine||[],bag:sN.trip.bag||[],where:"out",clock:sN.clock||0,food:sN.food||{},jar:sN.jar||{},act,atSwap:atSwapSpot(sN),
                place:{zone:zoneOf(zoneKey(tp.col,tp.row))?.display||"",lv:Math.max(1,Math.round(levelAt(sN.world,tp.col,tp.row))),area:zoneKey(tp.col,tp.row)}}));
            }
            continue;
          }
          stateRef.current=simulateHome(stateRef.current,tickRef.current,inputRef.current,mapRef.current,land,TICK_MS*speedRef.current);
          if(stateRef.current.lost?.length&&tickRef.current%20===0){ const r=stepLost(stateRef.current,atlanta().tiles,20*TICK_MS*speedRef.current,atlanta().door), hA=huntLostAway(r.state,20*TICK_MS*speedRef.current); stateRef.current=hA.state; if(r.wild.length||r.home.length||hA.events.some(ev=>ev.type==="killed")){ const z=settleLost(hA.state,r.wild,hA.events,r.home,motherAt()); stateRef.current=z.state; setAwayReport({awayMs:0,lines:z.lines,title:"Lost"}); saveNow(); } }
          if(stateRef.current.holding!=null){ const sH=stateRef.current; stateRef.current={...sH,creatures:sH.creatures.map(c=>c.id===sH.holding?{...c,col:sH.player.col,row:sH.player.row-0.05}:c)}; }
          // Walking wears the ground; enough wear makes a path
          const seen=lastTileRef.current, sNow=stateRef.current;
          const walkers=[{id:"player",col:sNow.player.col,row:sNow.player.row,odds:1},...sNow.creatures.filter(c=>!c.isEgg).map(c=>({id:c.id,col:c.col,row:c.row,odds:0.15}))];
          for(const w of walkers){
            const key=Math.floor(w.col)+","+Math.floor(w.row);
            if(seen.get(w.id)!==key){ seen.set(w.id,key); if(Math.random()<w.odds&&trample(land,w.col,w.row)) landDirtyRef.current=true; }
          }
          // The land and plants change slowly with real time
          if(tickRef.current%20===0){
            const stepMs=20*TICK_MS*speedRef.current;
            const st=growLand(land,stepMs,plantEffects(stateRef.current.plants));
            const g=growPlants(stateRef.current.plants,land,stepMs);
            // Critter colonies breed, spread, and help or harm the plants on their tiles
            const gc=growCritters(stateRef.current.critters,land,g.plants,stateRef.current.remains,stepMs,stateRef.current.critterEggs);
            stateRef.current={...stateRef.current,plants:gc.plants,critters:gc.colonies,critterEggs:gc.eggs};
            if(st.grew||st.thinned||st.pathsFaded||tickRef.current%200===0) landDirtyRef.current=true;
            // Pairs court, mothers lay, eggs incubate and hatch
            // (Dec 28) an hourly note of how many of each critter there are, for the Critters list's up/down
            { const sL=stateRef.current, log=sL.critterLog||[], last=log[log.length-1]; if(!last||(sL.clock||0)-last.at>=3600000){ const tot={}; for(const col of Object.values(sL.critters||{})) for(const [k,n] of Object.entries(col)) tot[k]=(tot[k]||0)+n;
              stateRef.current={...sL,critterLog:[...log.slice(-47),{at:sL.clock||0,c:Object.fromEntries(Object.entries(tot).map(([k,n])=>[k,Math.round(n)]))}]}; } }
            const sB=stateRef.current;
            reserveNames([...(sB.lost||[]).map(l=>l.c?.name),...(sB.stored||[]).map(c=>c.name)]);   // (Dec 28: hatchlings don't take a lost or stored one's name)
            const br=stepBreeding(sB.creatures,land,stepMs,sB.clock||0,{nest:nestFinder(land)});
            let fl=sB.floats;
            for(const e of br.events){
              const text=e.type==="paired"?`♥ ${e.a} and ${e.b} paired up`:e.type==="laid"?`${e.mother} laid ${e.n} ${e.n===1?"egg":"eggs"}!`:e.type==="noEggs"?`${e.mother} didn't lay any eggs this time`:`An egg hatched! Meet ${e.name}`;
              fl=[...fl,{id:newId(),col:e.col??sB.player.col,row:(e.row??sB.player.row)-0.5,text,color:e.type==="hatched"?"#fde68a":"#f9a8d4",tick:tickRef.current}];
            }
            stateRef.current={...sB,creatures:br.creatures,floats:fl,
              holding:br.creatures.some(c=>c.id===sB.holding&&c.isEgg)?sB.holding:null};
            if(br.events.some(e=>e.type!=="paired")) saveNow();
            // Old age and hunger; remains feed nearby plants, then fade and leave richer ground
            const sM=stateRef.current;
            const m=stepMortality(sM.creatures,stepMs);
            let next={...sM,creatures:m.alive};
            if(m.died.length){
              const d=applyDeaths(next,m.died,sM.clock||0);
              next={...d.state,floats:[...d.state.floats,...m.died.map(({c,cause})=>({id:newId(),col:c.col,row:c.row-0.6,text:`${c.name} died of ${causeText(cause)}`,color:"#cbd5c0",tick:tickRef.current}))]};
              setAwayReport({awayMs:0,lines:d.lines,title:"Sad news"}); saveNow();
            }
            const before=(next.remains||[]).length;
            const rm=stepRemains(next.remains,next.plants,land,stepMs,next.clock||0);
            if(rm.remains.length<before) landDirtyRef.current=true;
            stateRef.current={...next,remains:rm.remains,plants:rm.plants};
          }
          if(tickRef.current%100===0) saveNow();
          if(tickRef.current%6===0){
            const s=stateRef.current, pl=s.player, cell=land?.cells[Math.floor(pl.row)]?.[Math.floor(pl.col)];
            const here=cell?{wet:cell.wet,temp:cell.temp,soil:cell.soil,veg:cell.veg,trample:cell.trample,water:cell.water}:null;
            const act=actHint(); focusRef.current=act?.kind==="pet"?act.id:null;
            setUiState(u=>({...u,creatures:s.creatures,vine:s.vine||[],bag:[],pack:s.pack||[],holding:s.holding??null,remembered:s.remembered||[],pods:s.pods||[],where:"home",plants:s.plants.length,clock:s.clock||0,here,seeds:s.seeds||{},food:s.food||{},jar:s.jar||{},garden:gardenInfo(),act,atSwap:true}));
          }
        }
      } else accRef.current=0;
      if(stateRef.current.where==="grown"){
        const sG=stateRef.current, z=zoomRef.current, f=grownForest();
        ctx.setTransform(dpr*z,0,0,dpr*z,0,0);
        if(f) drawGrown(ctx,dims.W/z,dims.H/z,f,sG.grownTrip.player,tickRef.current,sG.floats||[]);
        return;
      }
      if(stateRef.current.where==="out"){
        const sO=stateRef.current, z=zoomRef.current;
        if(!outGroundRef.current) outGroundRef.current=buildGround(atlanta().tiles);
        ctx.setTransform(dpr*z,0,0,dpr*z,0,0);
        const fsp=forageSprites(sO);
        // The one following you walks a step behind, off to the side
        const fol=sO.trip.follow, fc=fol&&sO.creatures.find(c=>c.id===fol.id), extra=[];
        if(fc&&(sO.vine||[]).includes(fc.id)){
          // (Dec 25) it takes its place behind you only while you walk: turn to face it standing still and it stays put
          const p=sO.trip.player, lp=sO.trip.lastP, walked=!lp||Math.hypot(lp.col-p.col,lp.row-p.row)>0.001;
          if(walked||!sO.trip.followFace) sO.trip.followFace=p.facing; sO.trip.lastP={col:p.col,row:p.row};
          const [fx,fy]={up:[0,1],down:[0,-1],left:[1,0],right:[-1,0]}[sO.trip.followFace]||[0,-1];
          const dis=sO.trip.distract, dw=dis?.wildId!=null?sO.trip.wilds.find(x=>x.id===dis.wildId):null;
          const fp=sO.trip.followPos||{col:p.col,row:p.row};
          // (distracted: it runs ahead to whatever caught its attention, and stays there)
          const tx=dis?(dw?dw.col:dis.col)+(dis.kind==="look"?0.9:0):p.col+fx*0.9+(fy?0.55:0), ty=dis?(dw?dw.row:dis.row):p.row+fy*0.9+(fx?0.35:0);
          const dx=tx-fp.col, dy=ty-fp.row, d=Math.hypot(dx,dy), st=dis?Math.min(d,0.09):Math.min(d,Math.max(0.035,d*0.08));
          const np=d>0.05?{col:fp.col+dx/d*st,row:fp.row+dy/d*st,dcol:dx/d,drow:dy/d}:{...fp};
          if(d>6&&!dis) Object.assign(np,{col:tx,row:ty});
          sO.trip.followPos=np;
          extra.push({...fc,col:np.col,row:np.row,dcol:np.dcol,drow:np.drow,state:d>0.05?"walk":"wander",asleep:dis?.kind==="sleep"&&dis.arrived});
        }
        // Lost ones: running off, or hiding (a rustle in cover now and then; in the open it just sits there)
        const lostDraw=[], lostRustle=[], wig=Math.floor(tickRef.current/30)%3===0, tmap=atlanta().tiles;
        const calling=performance.now()<callRef.current.until?callRef.current.ids:[], answering=[];
        for(const e of sO.lost||[]){
          const onCover=isCover(tmap,Math.floor(e.col),Math.floor(e.row)), ans=calling.includes(e.id);
          if(ans) answering.push(e);
          if(e.phase==="run"||!onCover) lostDraw.push({...e.c,col:e.col,row:e.row,dcol:e.dcol??0,drow:e.drow??1,state:e.phase==="run"?"walk":"wander",air:null,perch:null});
          else if(wig||(ans&&Math.floor(tickRef.current/4)%2===0)) lostRustle.push({c:Math.floor(e.col),r:Math.floor(e.row)});   // (answering: it thrashes about)
        }
        drawWorld(ctx,dims.W/z,dims.H/z,{sky:sky("out"),tick:tickRef.current,follow:fol,player:sO.trip.player,creatures:[...sO.trip.wilds,...fsp.creatures,...extra,...lostDraw],bars:fsp.bars,remains:sO.world?.remains||[],clock:sO.clock||0,plants:wildPlants(sO.world),floats:sO.floats||[],rustles:[...(sO.trip.rustles||[]),...lostRustle],surfaced:sO.trip.surfaced},atlanta().tiles,outGroundRef.current,tickRef.current,null,null,null,focusRef.current);
        // Answering your call from off screen: an arrow at the edge pointing the way the cry came from
        if(answering.length){
          const vw=dims.W/z, vh=dims.H/z, cam=cameraFor(sO.trip.player,vw,vh,tmap);
          ctx.setTransform(dpr,0,0,dpr,0,0);
          for(const e of answering){
            const sx=(e.col*TS-cam.x)*z, sy=(e.row*TS-cam.y)*z;
            if(sx>=0&&sx<=dims.W&&sy>=0&&sy<=dims.H) continue;
            const cx=dims.W/2, cy=dims.H/2, dx=sx-cx, dy=sy-cy, m=34, k=Math.min((cx-m)/Math.abs(dx||1e-6),(cy-m)/Math.abs(dy||1e-6));
            const ax=cx+dx*k, ay=cy+dy*k, a=Math.atan2(dy,dx), pulse=0.75+0.25*Math.sin(performance.now()/160);
            ctx.save(); ctx.translate(ax,ay); ctx.rotate(a); ctx.globalAlpha=pulse;
            ctx.fillStyle="#fde68a"; ctx.strokeStyle="rgba(0,0,0,0.6)"; ctx.lineWidth=2;
            ctx.beginPath(); ctx.moveTo(14,0); ctx.lineTo(-8,-10); ctx.lineTo(-3,0); ctx.lineTo(-8,10); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
            ctx.save(); ctx.globalAlpha=pulse; ctx.font="bold 12px Georgia,serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineWidth=3; ctx.strokeStyle="rgba(0,0,0,0.7)"; ctx.fillStyle="#fde68a";
            const tx=ax-Math.cos(a)*30, ty=ay-Math.sin(a)*22; ctx.strokeText(e.c.name+"!",tx,ty); ctx.fillText(e.c.name+"!",tx,ty); ctx.restore();
          }
        }
        return;
      }
      if(landDirtyRef.current&&ts-lastGroundRef.current>400){
        landDirtyRef.current=false; lastGroundRef.current=ts;
        const next=deriveMap(landRef.current);
        if(JSON.stringify(next)!==JSON.stringify(mapRef.current)){ mapRef.current=next; groundRef.current=buildGround(next); }
      }
      const z=zoomRef.current;
      ctx.setTransform(dpr*z,0,0,dpr*z,0,0);
      drawWorld(ctx,dims.W/z,dims.H/z,{...stateRef.current,sky:sky("home"),tick:tickRef.current},mapRef.current,groundRef.current,tickRef.current,overlayRef.current,landRef.current,showSeedsRef.current?targetTile():null,focusRef.current);
    };
    animRef.current=requestAnimationFrame(loop);
    return()=>cancelAnimationFrame(animRef.current);
  },[screen,dims]);

  const togglePause=useCallback(()=>{
    pausedRef.current=!pausedRef.current;
    setUiState(u=>({...u,paused:pausedRef.current}));
  },[]);

  const day=Math.floor((uiState.clock||0)/DAY)+1;
  const btnBase={background:"rgba(200,230,160,0.09)",border:"1.5px solid rgba(200,230,160,0.2)",borderRadius:10,color:"#c8e6a0",fontFamily:"Georgia,serif",fontSize:13,cursor:"pointer",WebkitTapHighlightColor:"transparent",touchAction:"none",userSelect:"none",WebkitUserSelect:"none",display:"flex",alignItems:"center",justifyContent:"center",gap:4};
  const sheet={position:"fixed",inset:0,background:"rgba(0,0,0,0.92)",zIndex:100,display:"flex",flexDirection:"column",overflowY:"auto",WebkitOverflowScrolling:"touch",touchAction:"pan-y",overscrollBehavior:"contain"};
  const closeBtn={background:"rgba(255,255,255,0.08)",border:"1px solid rgba(255,255,255,0.15)",borderRadius:8,color:"#94a3b8",fontSize:18,width:36,height:36,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",touchAction:"manipulation",WebkitTapHighlightColor:"transparent"};
  const column={maxWidth:400,width:"100%",boxSizing:"border-box",alignSelf:"center",padding:"0 16px"};

  if(screen==="title"&&!saveInfo){
    return(
      <div style={{position:"fixed",inset:0,background:"#0e0e0e",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"Georgia,serif",gap:22,padding:"24px max(20px, env(safe-area-inset-right, 0px)) 24px max(20px, env(safe-area-inset-left, 0px))"}}>
        <div style={{color:"#c8e6a0",fontSize:28,letterSpacing:"0.22em",textTransform:"uppercase"}}>Homebase</div>
        <div style={{color:"#6a7a5a",fontSize:13,textAlign:"center",maxWidth:280,lineHeight:1.6}}>A small world of your own, with creatures to raise.</div>
        {lookPicker}
        <button onClick={startNewWorld} onContextMenu={e=>e.preventDefault()}
          style={{width:"100%",maxWidth:300,borderRadius:10,padding:"13px",fontFamily:"Georgia,serif",fontSize:15,cursor:"pointer",letterSpacing:"0.06em",background:"rgba(200,230,160,0.16)",border:"1.5px solid rgba(200,230,160,0.45)",color:"#e3f5c8",WebkitTapHighlightColor:"transparent",touchAction:"manipulation"}}>
          🌱 New homebase
        </button>
        <div style={{color:"#3a4a2a",fontSize:11,textAlign:"center",maxWidth:280,lineHeight:1.6}}>Progress saves automatically in this browser.</div>
      </div>
    );
  }

  if(screen==="title"&&saveInfo){
    const list=saveInfo.state.creatures.filter(c=>!c.isEgg);
    const tBtn={width:"100%",borderRadius:10,padding:"13px",fontFamily:"Georgia,serif",fontSize:15,cursor:"pointer",letterSpacing:"0.06em",WebkitTapHighlightColor:"transparent",touchAction:"manipulation",userSelect:"none",WebkitUserSelect:"none"};
    const startNew=()=>{ if(!confirmNew){setConfirmNew(true);return;} clearSave(); setSaveInfo(null); setConfirmNew(false); startNewWorld(); };
    return(
      <div style={{position:"fixed",inset:0,background:"#0e0e0e",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"Georgia,serif",gap:22,padding:"24px max(20px, env(safe-area-inset-right, 0px)) 24px max(20px, env(safe-area-inset-left, 0px))"}}>
        <div style={{color:"#c8e6a0",fontSize:28,letterSpacing:"0.22em",textTransform:"uppercase"}}>Homebase</div>
        <div style={{width:"100%",maxWidth:300,boxSizing:"border-box",background:"#141414",border:"1px solid #232a1c",borderRadius:12,padding:"14px 16px",display:"flex",flexDirection:"column",gap:10}}>
          <div style={{color:"#4a6a32",fontSize:10,letterSpacing:"0.14em",textTransform:"uppercase"}}>Saved world · {timeAgo(saveInfo.savedAt)}</div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
            {list.slice(0,12).map(c=>(
              <div key={c.id} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:2}}><CreatureIcon c={c} size={32}/><span style={{color:"#9aa88a",fontSize:9}}>{c.name}</span></div>
            ))}
          </div>
          <div style={{display:"flex",justifyContent:"space-between",color:"#7a8a6a",fontSize:12,fontVariantNumeric:"tabular-nums"}}>
            <span>{list.length} {list.length===1?"creature":"creatures"}</span><span>Day {Math.floor((saveInfo.state.clock||0)/DAY)+1}</span>
          </div>
        </div>
        {lookPicker}
        <div style={{display:"flex",flexDirection:"column",gap:10,width:"100%",maxWidth:300}}>
          <button onClick={continueGame} onContextMenu={e=>e.preventDefault()}
            style={{...tBtn,background:"rgba(200,230,160,0.16)",border:"1.5px solid rgba(200,230,160,0.45)",color:"#e3f5c8"}}>
            ▶ Continue
          </button>
          <button onClick={startNew} onContextMenu={e=>e.preventDefault()}
            style={{...tBtn,background:confirmNew?"rgba(248,113,113,0.15)":"transparent",border:"1.5px solid "+(confirmNew?"rgba(248,113,113,0.5)":"#2a2a2a"),color:confirmNew?"#f87171":"#7a7a7a",fontSize:14}}>
            {confirmNew?"Tap again to erase this world":"New world"}
          </button>
          {confirmNew&&<button onClick={()=>setConfirmNew(false)} style={{...tBtn,background:"transparent",border:"none",color:"#5a5a5a",fontSize:13,padding:"4px"}}>Keep my world</button>}
        </div>
        <div style={{color:"#3a4a2a",fontSize:11,textAlign:"center",maxWidth:280,lineHeight:1.6}}>Progress saves automatically in this browser.</div>
      </div>
    );
  }

  const creatures=uiState.creatures||[], vine=uiState.vine||[];
  const remembered=uiState.remembered||[];
  const known=id=>id==null?null:creatures.find(o=>o.id===id)||remembered.find(o=>o.id===id)||null;
  const cardC=cardId!=null?creatures.find(c=>c.id===cardId):null;
  const cardDead=cardId!=null&&!cardC?remembered.find(r=>r.id===cardId):null;
  // The creature list's order (vine, then bag, then the rest; eggs last); the card steps through it
  const listed=(()=>{ const rank=c=>{ const i=vine.indexOf(c.id); if(i>=0) return i; const j=(uiState.bag||[]).indexOf(c.id); return j>=0?10+j:100; };
    const list=uiState.where==="out"?creatures.filter(c=>vine.includes(c.id)||(uiState.bag||[]).includes(c.id)):creatures;
    return [...list].sort((a,b)=>rank(a)-rank(b)+(a.isEgg?1000:0)-(b.isEgg?1000:0)); })();
  // (Dec 23) what the Creatures menu shows: one species (or all), sorted
  const bagIds=uiState.where==="out"?(uiState.bag||[]):(uiState.pack||[]);
  const speciesName=id=>SPECIES[id]?.name||id;
  const speciesGroups=(()=>{ const m=new Map(); for(const c of listed){ const g=m.get(c.species)||{id:c.species,name:speciesName(c.species),n:0,f:0,m:0,eggs:0,babies:0,hungry:0,starving:0,face:null}; g.n++;
      if(c.isEgg) g.eggs++; else { c.sex==="F"?g.f++:g.m++; if(lifeStage(c).id==="baby") g.babies++; if((c.starving||0)>0) g.starving++; else if(c.fullness<HUNGRY_AT) g.hungry++; if(!g.face||(lifeStage(g.face).id==="baby"&&lifeStage(c).id!=="baby")) g.face=c; }
      m.set(c.species,g); }
    return [...m.values()].map(g=>({...g,face:g.face||listed.find(c=>c.species===g.id)})).sort((a,b)=>(SPECIES[a.id]?.no??99)-(SPECIES[b.id]?.no??99)); })();
  const statOf=c=>{ try{ const b=battleStats(c); return {hp:b.maxHp,atk:b.atk,def:b.def,ele:b.ele,res:b.res,spd:b.spd}; }catch{ return {hp:0,atk:0,def:0,ele:0,res:0,spd:0}; } };
  const byKind=listMode==="species"&&uiState.where!=="out";   // (out in the world: just the ones with you, no grouping)
  const shown=(()=>{ let l=!byKind?listed:openSpecies!=null?listed.filter(c=>c.species===openSpecies):[];
    if(listView==="stats") l=l.filter(c=>!c.isEgg);
    const k=sortBy, num={level:c=>c.level||1,age:c=>c.age||0,cond:c=>conditionOf(c)};
    if(k==="name") return [...l].sort((a,b)=>(a.isEgg-b.isEgg)||String(a.name).localeCompare(String(b.name)));
    if(num[k]) return [...l].sort((a,b)=>(a.isEgg-b.isEgg)||num[k](b)-num[k](a));
    if(["hp","atk","def","ele","res","spd"].includes(k)){ const st=new Map(l.map(c=>[c.id,statOf(c)])); return [...l].sort((a,b)=>st.get(b.id)[k]-st.get(a.id)[k]); }
    return l; })();
  const rowTap=c=>{ if(slotSel){ if(placeInSlot(slotSel.kind,slotSel.i,c.id)) setSlotSel(null); return; } setCardId(c.id); setRenaming(null); };
  const seg=(opts,val,set)=>(<div style={{display:"flex",background:"#0f130e",border:"1px solid #1f2a1a",borderRadius:8,overflow:"hidden"}}>{opts.map(([v,l])=>(
    <button key={v} onClick={()=>set(v)} style={{background:val===v?"rgba(200,230,160,0.16)":"transparent",border:"none",color:val===v?"#e2f0c8":"#6b7a5e",fontFamily:"Georgia,serif",fontSize:12,padding:"6px 10px",cursor:"pointer",touchAction:"manipulation"}}>{l}</button>))}</div>);
  const ageShort=ms=>{ const d=Math.floor((ms||0)/DAY); return d?d+"d":Math.floor((ms||0)/3600000)+"h"; };
  const statsTable=()=>{ const cols=[["name","Name"],["level","Lv"],["age","Age"],["hp","HP"],["atk","Atk"],["def","Def"],["ele","Ele"],["res","Res"],["spd","Spd"]];
    const th={color:"#6b7a5e",fontSize:10,fontWeight:"normal",textAlign:"right",padding:"4px 4px",cursor:"pointer",whiteSpace:"nowrap",letterSpacing:"0.05em"};
    return(<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontFamily:"Georgia,serif"}}>
      <thead><tr>{cols.map(([k,l])=><th key={k} onClick={()=>setSortBy(sortBy===k?"default":k)} style={{...th,textAlign:k==="name"?"left":"right",color:sortBy===k?"#e2f0c8":th.color}}>{l}{sortBy===k?" ▾":""}</th>)}</tr></thead>
      <tbody>{shown.map(c=>{ const v=statOf(c), on=vine.includes(c.id)?"#86efac":bagIds.includes(c.id)?"#fbbf24":null;
        return(<tr key={c.id} onClick={()=>rowTap(c)} style={{borderTop:"1px solid #1a2216",cursor:"pointer"}}>
          <td style={{padding:"12px 4px",fontSize:12,color:"#e2e8f0",whiteSpace:"nowrap",maxWidth:110,overflow:"hidden",textOverflow:"ellipsis"}}>{on&&<span style={{color:on}}>● </span>}{c.name} <span style={{color:c.sex==="F"?"#f9a8d4":"#93c5fd"}}>{c.sex==="F"?"♀":"♂"}</span> <span style={{color:"#6b7a5e",fontSize:10}}>{lifeStage(c).label}</span>{!byKind&&<span style={{color:"#4a5a3a",fontSize:10}}> · {speciesName(c.species)}</span>}</td>
          <td style={{padding:"12px 4px",fontSize:12,color:sortBy==="level"?"#e2f0c8":"#c8d4b8",textAlign:"right",fontVariantNumeric:"tabular-nums"}}>{c.level||1}</td>
          <td style={{padding:"12px 4px",fontSize:11,color:"#8a9a7a",textAlign:"right"}}>{ageShort(c.age)}</td>
          {["hp","atk","def","ele","res","spd"].map(k=><td key={k} style={{padding:"6px 4px",fontSize:12,color:sortBy===k?"#e2f0c8":"#c8d4b8",textAlign:"right",fontVariantNumeric:"tabular-nums"}}>{v[k]}</td>)}
        </tr>); })}</tbody></table></div>); };
  const slotRow=kind=>{ const ids=kind==="vine"?vine:bagIds, max=kind==="vine"?VINE_MAX:BAG_MAX, out=uiState.where==="out";
    return(<>
      <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:6}}>{kind==="vine"?`Your vine · ${ids.length}/${max}`:out?`Your bag · ${ids.length}/${max}`:`Your bag · ${ids.length}/${max} · packed for your next trip`}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:6,marginBottom:10}}>
        {Array.from({length:max}).map((_,i)=>{ const c=creatures.find(o=>o.id===ids[i]), sel=slotSel&&slotSel.kind===kind&&slotSel.i===Math.min(i,ids.length);
          const lead=kind==="vine"&&i===0, isSel=slotSel&&slotSel.kind===kind&&(slotSel.i===i||(i>=ids.length&&slotSel.i>=ids.length&&i===ids.length));
          return(<div key={i} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3,minWidth:0}}>
            <button onClick={()=>{ const j=c?i:ids.length;
                if(slotSel&&slotSel.kind===kind&&slotSel.i===j){ setSlotSel(null); return; }
                // a slot already picked with someone in it, then another slot: move that one across
                const pickedIds=slotSel&&(slotSel.kind==="vine"?vine:bagIds), pid=pickedIds&&pickedIds[slotSel.i];
                if(pid!=null&&placeInSlot(kind,j,pid)){ setSlotSel(null); return; }
                setSlotSel({kind,i:j}); }}
              aria-label={c?(c.isEgg?"Egg":c.name)+(lead?", your lead":kind==="vine"?", on your vine":", in your bag"):"Empty "+kind+" slot"}
              style={{aspectRatio:"1",width:"100%",padding:0,borderRadius:kind==="vine"?"50%":12,background:c?typeBg(c,0.3):"#121612",border:(isSel?"2.5px solid #fde68a":"2px solid "+(c?(lead?"#fde68a":kind==="vine"?"rgba(134,239,172,0.55)":"rgba(251,191,36,0.5)"):"#1f2a1a")),boxShadow:isSel?"0 0 10px rgba(253,230,138,0.45)":"none",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",touchAction:"manipulation",overflow:"hidden"}}>
              {c&&<CreatureIcon c={c} size={34}/>}
            </button>
            <span style={{fontSize:9,color:lead?"#fde68a":"#6b7a5e",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"100%"}}>{c?(lead?"★ Lead":c.isEgg?"Egg":c.name):""}</span>
          </div>); })}
      </div></>); };
  const navIds=(byKind&&openSpecies==null?listed:shown).filter(c=>!c.isEgg).map(c=>c.id);
  const stepCard=d=>{ const i=navIds.indexOf(cardId); if(i<0||navIds.length<2) return; setCardId(navIds[(i+d+navIds.length)%navIds.length]); setRenaming(null); setChoosingMate(false); setConfirmRelease(null); };
  const bar=(v,col)=>(
    <div style={{flex:1,height:6,background:"#1e2618",borderRadius:3,overflow:"hidden"}}>
      <div style={{width:`${Math.round(Math.max(0,Math.min(1,v))*100)}%`,height:"100%",background:col,borderRadius:3,transition:"width 0.6s"}}/>
    </div>
  );

  return(
    <div style={{background:"#0e0e0e",height:"100%",width:"100vw",display:"flex",flexDirection:"column",overflow:"hidden",fontFamily:"Georgia,serif",userSelect:"none"}}>
      {/* Header */}
      <div style={{display:"flex",alignItems:"center",gap:10,padding:"5px 12px",flexShrink:0,background:"rgba(0,0,0,0.5)",borderBottom:"1px solid rgba(200,230,160,0.08)",height:36}}>
        <span style={{color:"#c8e6a0",fontSize:13,letterSpacing:"0.14em",textTransform:"uppercase"}}>{uiState.where==="out"?"Atlanta":uiState.where==="grown"?"Grown land":"Homebase"}</span>
        {uiState.where==="out"&&uiState.place?.zone&&<span style={{color:"#9cb98a",fontSize:12,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{uiState.place.zone}</span>}
        <div style={{display:"flex",gap:10,marginLeft:"auto",alignItems:"center"}}>
          <span style={{color:"#4a6a32",fontSize:11}}>🐾 <span style={{color:"#86efac"}}>{creatures.filter(c=>!c.isEgg).length}</span>{creatures.some(c=>c.isEgg)&&<span style={{color:"#fde68a"}}> +{creatures.filter(c=>c.isEgg).length}🥚</span>}</span>
          {uiState.where!=="out"&&<span style={{color:"#4a6a32",fontSize:11}}>🌿 <span style={{color:"#4ade80"}}>{uiState.plants}</span></span>}
          {(()=>{ const n=creatures.filter(c=>!c.isEgg&&(c.starving||0)>0&&(uiState.where!=="out"||vine.includes(c.id)||(uiState.bag||[]).includes(c.id))).length;
            return n?<button onClick={()=>{setPanel("creatures");refreshUi();}} style={{background:"rgba(248,113,113,0.16)",border:"1px solid rgba(248,113,113,0.6)",borderRadius:6,color:"#fca5a5",fontSize:10,padding:"2px 6px",fontFamily:"Georgia,serif",cursor:"pointer"}}>⚠ {n} starving</button>:null; })()}
          <span style={{color:"#6a8a52",fontSize:10,letterSpacing:"0.08em",opacity:Date.now()-lastSaved<2500?1:0,transition:"opacity 0.6s"}}>💾 saved</span>
          <span style={{color:"#6a8a52",fontSize:11,fontVariantNumeric:"tabular-nums"}}>Day {day}</span>
        </div>
      </div>

      {/* The patch you're standing on: tap one to see it across the land */}
      {uiState.where==="home"&&<div style={{display:"flex",gap:6,padding:"3px 8px",height:30,flexShrink:0,background:"rgba(0,0,0,0.35)",alignItems:"center",overflowX:"auto"}}>
        {[
          ["wet","💧",uiState.here?Math.round(uiState.here.wet*100)+"%":"–","Wetness"],
          ["temp","🌡",uiState.here?Math.round(20+uiState.here.temp*80)+"°F":"–","Temperature"],
          ["soil","🪨",uiState.here?SOILS[uiState.here.soil]?.label:"–","Soil"],
          ["veg","🌿",uiState.here?(uiState.here.water?"Water":["Bare","Grass","Tall","Forest"][uiState.here.veg]+(uiState.here.trample>=6?" · path":"")):"–","Growth"],
        ].map(([key,icon,val,label])=>(
          <button key={key} onClick={()=>setOverlay(o=>o===key?null:key)} aria-label={label+": "+val+". Tap to show across the land"} aria-pressed={overlay===key}
            style={{flex:"1 1 0",minWidth:0,display:"flex",alignItems:"center",justifyContent:"center",gap:4,background:overlay===key?"rgba(200,230,160,0.2)":"rgba(255,255,255,0.04)",border:"1px solid "+(overlay===key?"rgba(200,230,160,0.55)":"rgba(200,230,160,0.12)"),borderRadius:6,color:"#dbeac8",fontFamily:"Georgia,serif",fontSize:11,padding:"3px 4px",cursor:"pointer",whiteSpace:"nowrap",touchAction:"manipulation"}}>
            <span>{icon}</span><span style={{overflow:"hidden",textOverflow:"ellipsis"}}>{val}</span>
          </button>
        ))}
      </div>}

      {/* Canvas */}
      <div style={{position:"relative",flexShrink:0}}>
        {overlay&&overlay.startsWith("bug:")&&uiState.where==="home"&&(
          <div style={{position:"absolute",top:6,left:6,zIndex:5,background:"rgba(0,0,0,0.7)",borderRadius:6,padding:"5px 8px",display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",maxWidth:"calc(100% - 12px)"}}>
            <span style={{color:"#e2e8f0",fontSize:11}}>{CRITTERS[overlay.slice(4)]?.icon} {CRITTERS[overlay.slice(4)]?.name}s</span>
            {[["Few","rgba(245,190,40,0.45)"],["Many","rgba(245,70,40,0.85)"]].map(([l,c])=><span key={l} style={{display:"flex",alignItems:"center",gap:4,color:"#e2e8f0",fontSize:10}}><span style={{width:9,height:9,borderRadius:2,background:c}}/>{l}</span>)}
            <span style={{display:"flex",alignItems:"center",gap:4,color:"#e2e8f0",fontSize:10}}><span style={{width:7,height:7,borderRadius:"50%",background:"rgba(200,245,170,0.9)"}}/>Empty, would suit them</span>
            <button onClick={()=>setOverlay(null)} aria-label="Hide" style={{background:"none",border:"none",color:"#e2e8f0",fontSize:13,cursor:"pointer",padding:"0 2px"}}>✕</button>
          </div>
        )}
        {overlay&&!overlay.startsWith("bug:")&&uiState.where==="home"&&(
          <div style={{position:"absolute",top:6,left:6,zIndex:5,background:"rgba(0,0,0,0.65)",borderRadius:6,padding:"5px 8px",display:"flex",gap:8,flexWrap:"wrap",maxWidth:"calc(100% - 12px)",pointerEvents:"none"}}>
            {(overlay==="veg"?[["Bare","rgba(170,120,70,0.85)"],["Grass","rgba(150,200,90,0.85)"],["Tall","rgba(70,160,70,0.85)"],["Forest","rgba(20,90,40,0.9)"],["Path","rgba(220,180,120,0.9)"]]:overlay==="soil"?Object.entries(SOILS).map(([k,v])=>[v.label,SOIL_COLORS[k]]):overlay==="wet"?[["Dry","rgba(230,190,90,0.8)"],["Damp","rgba(90,170,220,0.8)"],["Waterlogged","rgba(40,90,220,0.9)"]]:[["Cool","rgba(80,140,230,0.8)"],["Mild","rgba(200,200,120,0.8)"],["Hot","rgba(230,90,60,0.8)"]]).map(([label,col])=>(
              <span key={label} style={{display:"flex",alignItems:"center",gap:4,color:"#e2e8f0",fontSize:10}}><span style={{width:9,height:9,borderRadius:2,background:col}}/>{label}</span>
            ))}
          </div>
        )}
        <canvas ref={canvasRef} style={{display:"block",width:"100%",height:dims.H,touchAction:"none"}}
          onTouchStart={onCanvasTouchStart} onTouchMove={onCanvasTouchMove} onTouchEnd={onCanvasTouchEnd} onWheel={onCanvasWheel}/>
        <div style={{position:"absolute",right:"max(8px, env(safe-area-inset-right, 0px))",top:8,zIndex:5,display:"flex",flexDirection:"column",gap:6}}>
          {[["+","Zoom in",1.25],["−","Zoom out",0.8]].map(([label,name,k])=>(
            <button key={name} onClick={()=>setZoom(zoom*k)} aria-label={name} disabled={k>1?zoom>=2:zoom<=0.5}
              style={{width:34,height:34,borderRadius:8,background:"rgba(0,0,0,0.55)",border:"1px solid rgba(200,230,160,0.3)",color:"#e3f5c8",fontSize:18,lineHeight:1,cursor:"pointer",opacity:(k>1?zoom>=2:zoom<=0.5)?0.35:1,touchAction:"manipulation"}}>{label}</button>
          ))}
        </div>
        {uiState.where==="grown"&&uiState.grown&&(()=>{ const g=uiState.grown, b={background:"rgba(0,0,0,0.55)",border:"1px solid rgba(200,230,160,0.35)",borderRadius:8,color:"#e3f5c8",fontFamily:"Georgia,serif",fontSize:11,minHeight:34,padding:"0 9px",cursor:"pointer",touchAction:"manipulation"};
          return <div style={{position:"absolute",left:8,top:8,zIndex:5,maxWidth:"calc(100% - 64px)",display:"flex",flexDirection:"column",gap:6}}>
            <button onClick={()=>setGrownOpen(o=>!o)} aria-expanded={grownOpen} style={{background:"rgba(0,0,0,0.6)",border:"none",textAlign:"left",fontFamily:"Georgia,serif",cursor:"pointer",borderRadius:8,padding:"5px 9px",color:"#d9e6c4",fontSize:11,lineHeight:1.45}}>
              <div style={{color:"#c8e6a0"}}>{grownOpen?"▾":"▸"} Year {g.year}{g.kind?` · ${g.kind}`:""} · {g.oaks} oak{g.oaks===1?"":"s"}, {g.pines} pine{g.pines===1?"":"s"}{g.snags?` · ${g.snags} dead standing`:""}</div>
              {grownOpen&&g.log.map(l=><div key={l} style={{color:"#9cb98a",fontSize:10}}>{l}</div>)}
              {!g.oaks&&!g.pines&&<div style={{color:"#9cb98a",fontSize:10}}>Plant some seeds. A year passes every real day, or grow it faster.</div>}
            </button>
            {grownOpen&&<><div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              {[[0,"⏸ Real time"],[1,"▶ 1 yr/s"],[10,"⏩ 10 yr/s"]].map(([r,l])=><button key={r} onClick={()=>{grownRateRef.current=r;grownAccRef.current=0;setUiState(u=>({...u,grown:{...u.grown,rate:r}}));}} aria-pressed={g.rate===r} style={{...b,background:g.rate===r?"rgba(200,230,160,0.25)":b.background}}>{l}</button>)}
            </div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              <button onClick={()=>grownPanel("oak")} style={b}>🌰 Plant an acorn here</button>
              <button onClick={()=>grownPanel("pine")} style={b}>🌲 Plant a pine seed here</button>
              <button onClick={()=>grownPanel("few")} style={b}>A few of each</button>
              <button onClick={()=>{ if(confirmNewLand){ setConfirmNewLand(false); grownPanel("new"); } else { setConfirmNewLand(true); setTimeout(()=>setConfirmNewLand(false),4000); } }} style={{...b,borderColor:confirmNewLand?"rgba(248,113,113,0.7)":b.border}}>{confirmNewLand?"Tap again: start over":"New land"}</button>
            </div></>}
          </div>; })()}
        {uiState.where==="out"&&uiState.forages?.length>0&&<div style={{position:"absolute",left:8,top:8,zIndex:5,maxWidth:"calc(100% - 64px)",display:"flex",flexDirection:"column",gap:4}}>
          {[...uiState.forages].sort((x,y)=>(y.fight?1:0)-(x.fight?1:0)).map(fo=>{ const fi=fo.fight;
          const arrows=["→","↘","↓","↙","←","↖","↑","↗"], arrow=arrows[((Math.round(fo.ang/(Math.PI/4))%8)+8)%8];
          const far=fo.dist>=HELP_DIST_UI?` · ${Math.round(fo.dist)} tiles ${arrow}`:"";
          const pct=v=>Math.round(Math.max(0,v)*100)+"%";
          return <div key={fo.id} style={{display:"flex",alignItems:"center",gap:8,background:fi?"rgba(80,10,10,0.82)":"rgba(0,0,0,0.6)",border:"1px solid "+(fi?"rgba(248,113,113,0.7)":"rgba(200,230,160,0.25)"),borderRadius:8,padding:"4px 8px",color:fi?"#fecaca":"#dbeac8",fontSize:11,lineHeight:1.3}}>
            <span style={{minWidth:0}}>{fi?<>⚠ <b>{fo.name}</b> {fi.kind==="hunt"?"is hunting":fi.kind==="prey"?"is under attack by":"is fighting"} a wild {fi.wild} <span style={{color:"#fde68a"}}>({pct(fi.a)} vs {pct(fi.b)})</span>{far||" · press Help!"}</>
              :<>🐾 <b>{fo.name}</b> {fo.phase==="bask"?"is basking in the sun":fo.phase==="eat"?"is eating":fo.phase==="return"?"is coming back":"is looking for food"}{far}</>}</span>
            {!fi&&fo.phase!=="return"&&<button onClick={()=>callBackForager(fo.id)} style={{...btnBase,height:24,fontSize:10,padding:"0 8px",flexShrink:0}}>Call back</button>}
          </div>; })}
        </div>}
        {uiState.paused&&(
          <div style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:18}}>
              <span style={{color:"#c8e6a0",fontSize:22,letterSpacing:"0.22em",textTransform:"uppercase"}}>Paused</span>
              {lookPicker}
              <button onClick={async()=>{ let d=versionRef.current; if(!d){ try{ d=await (await fetch("version.json?t="+Date.now(),{cache:"no-store"})).json(); }catch{} }
                  const since=Date.now()-3*24*3600000; setWhatsNew({title:"What's new",notes:(d?.notes||[]).filter(n=>n.at>=since).slice(0,30),empty:!d}); }}
                style={{...btnBase,height:38,padding:"0 16px",fontSize:13,cursor:"pointer",fontFamily:"Georgia,serif",color:"#e3f5c8"}}>📜 What's new</button>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div style={{flex:1,position:"relative",touchAction:"none",background:"rgba(0,0,0,0.55)",borderTop:"1px solid rgba(200,230,160,0.08)",display:"flex",flexDirection:"column",padding:"8px max(12px, env(safe-area-inset-right, 0px)) max(28px, calc(env(safe-area-inset-bottom, 0px) + 12px)) max(12px, env(safe-area-inset-left, 0px))",gap:8,overflow:"hidden"}}>
          {showSeeds&&uiState.where==="home"&&(
          <div data-scroll="" style={{position:"absolute",left:158,right:"max(8px, env(safe-area-inset-right, 0px))",top:8,bottom:"max(24px, calc(env(safe-area-inset-bottom, 0px) + 8px))",zIndex:6,background:"#0c100a",border:"1px solid rgba(134,239,172,0.3)",borderRadius:10,padding:"7px 8px",display:"flex",flexDirection:"column",gap:5,overflowY:"auto",WebkitOverflowScrolling:"touch",overscrollBehavior:"contain",touchAction:"pan-y"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <span style={{color:"#c8e6a0",fontSize:12,letterSpacing:"0.08em"}}>Seeds</span>
              <button onClick={()=>setShowSeeds(false)} aria-label="Close seeds" style={{background:"transparent",border:"none",color:"#94a3b8",fontSize:16,cursor:"pointer",padding:"0 4px"}}>✕</button>
            </div>
            {Object.entries(PLANT_SPECIES).map(([id,sp])=>[id,sp,sp.hidden?0:sp.pod?(uiState.pods||[]).filter(p=>p.creatureId==null).length:(uiState.food?.[id]||0)])
              .filter(([,sp,n])=>!sp.pod||n>0).map(([id,sp,n])=>{
              const f=uiState.garden?.fits?.[id];
              const good=f&&f.fit>0&&!uiState.garden.occupied;
              return(
                <div key={id} style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontSize:15}}>{sp.icon}</span>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{color:"#e2e8f0",fontSize:12}}>{sp.pod?sp.name:FOOD_NAMES[id]} <span style={{color:"#86efac"}}>×{n}</span></div>
                    <div style={{color:good?(f.fit>=0.45?"#86efac":"#facc15"):"#f87171",fontSize:10}}>{f?f.word:"–"}</div>
                  </div>
                  <button onClick={()=>plantSeed(id)} disabled={!n||!good}
                    style={{...btnBase,width:54,height:30,fontSize:11,opacity:n&&good?1:0.4,background:"rgba(134,239,172,0.12)",border:"1.5px solid rgba(134,239,172,0.4)",color:"#d1fae5"}}>Plant</button>
                </div>
              );
            })}
            <div style={{color:"#4a5a3a",fontSize:10,lineHeight:1.4}}>Planting uses one from your food. Pods you have show up here too.</div>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:4}}>
              <span style={{color:"#c8e6a0",fontSize:12,letterSpacing:"0.08em"}}>Critter jar</span>
              <span style={{color:"#86efac",fontSize:11}}>{jarCount(uiState.jar)}/{JAR_MAX}</span>
            </div>
            {Object.entries(uiState.jar||{}).filter(([,n])=>n>0).map(([k,n])=>(
              <div key={k} style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:15}}>{CRITTERS[k]?.icon}</span>
                <div style={{flex:1,minWidth:0,color:"#e2e8f0",fontSize:12}}>{CRITTERS[k]?.name} <span style={{color:"#86efac"}}>×{n}</span></div>
                <button onClick={()=>releaseCritters(k)}
                  style={{...btnBase,width:62,height:30,fontSize:11,background:"rgba(217,249,157,0.1)",border:"1.5px solid rgba(217,249,157,0.4)",color:"#ecfccb"}}>Let go</button>
              </div>))}
            <div style={{color:"#4a5a3a",fontSize:10,lineHeight:1.4}}>{jarCount(uiState.jar)?"Let them go on ground that suits them to start a colony, or feed them to an insect-eater from its card.":"Walk over a critter when it surfaces to scoop it up, here or out in Atlanta."}</div>
          </div>
        )}
        <MessageStrip stateRef={stateRef}/>
        <div style={{display:"flex",alignItems:"flex-end",justifyContent:"space-between",flex:1}}>
          <DPad inputRef={inputRef}/>
          <div style={{display:"flex",flexDirection:"column",gap:8,alignItems:"flex-end"}}>
            <div style={{display:"flex",gap:8}}>
              <button {...tap(()=>doAct())} onContextMenu={e=>e.preventDefault()} aria-label={uiState.act?.label||"Act"}
                style={{...btnBase,width:96,height:52,background:uiState.act?"rgba(253,230,138,0.16)":"rgba(253,230,138,0.06)",border:"2px solid "+(uiState.act?"rgba(253,230,138,0.6)":"rgba(253,230,138,0.22)"),color:"#fde68a",fontWeight:"bold",borderRadius:14,flexDirection:"column",gap:2}}>
                <span style={{fontSize:17}}>{{pet:"🤚",harvest:"🌾",out:"🚪",home:"🚪",grown:"🚪",leaveGrown:"🚪",battle:"⚔️",rest:"💧",help:"🛡️"}[uiState.act?.kind]||"✋"}</span>
                <span style={{fontSize:10,maxWidth:88,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{uiState.act?.label||"ACT"}</span>
              </button>
              <button {...tap(()=>{setPanel("creatures");refreshUi();})} onContextMenu={e=>e.preventDefault()} aria-label="Your creatures"
                style={{...btnBase,width:58,height:52,borderRadius:14,flexDirection:"column",gap:2}}>
                <span style={{fontSize:17}}>🐾</span><span style={{fontSize:9,color:"#86efac"}}>{vine.length}/{VINE_MAX}</span>
              </button>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button {...tap(()=>setPanel("bag"))} onContextMenu={e=>e.preventDefault()} aria-label="Bag"
                style={{...btnBase,width:58,height:40,flexDirection:"column",gap:1}}>
                <span style={{fontSize:14}}>🎒</span><span style={{fontSize:9,color:"#fcd34d"}}>{(uiState.bag||[]).length}/{BAG_MAX}{jarCount(uiState.jar)?<span style={{color:"#d9f99d"}}> · 🫙{jarCount(uiState.jar)}</span>:null}</span>
              </button>
              <button disabled={uiState.where!=="home"} {...tap(()=>{setShowSeeds(v=>!v);setUiState(u=>({...u,garden:gardenInfo(),food:stateRef.current?.food||{}}));})} onContextMenu={e=>e.preventDefault()} aria-label="Seeds"
                style={{...btnBase,width:58,height:40,flexDirection:"column",gap:1,opacity:uiState.where!=="home"?0.35:1,background:showSeeds?"rgba(134,239,172,0.16)":btnBase.background,border:showSeeds?"1.5px solid rgba(134,239,172,0.5)":btnBase.border}}>
                <span style={{fontSize:14}}>🌱</span><span style={{fontSize:9,color:"#86efac"}}>{Object.values(uiState.food||{}).reduce((a,b)=>a+b,0)}</span>
              </button>
              <button {...tap(()=>togglePause())} onContextMenu={e=>e.preventDefault()} aria-label={uiState.paused?"Resume":"Pause"}
                style={{...btnBase,width:58,height:40}}>
                {uiState.paused?"▶":"⏸"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Your creatures, and the vine of up to six */}
      {/* (Dec 28, Corban) Critters at home: how many of each kind, up or down over a day, where they live and
          who eats them; tap one to see it across the land */}
      {panel==="critters"&&(()=>{ const sN=stateRef.current||{}, tot={}, tiles={}, kz=(sN.creatures||[]).filter(c=>c.species==="kudzoon"&&!c.isEgg).reduce((a,c)=>a+(c.beetles||0),0);
        for(const col of Object.values(sN.critters||{})) for(const [k,n] of Object.entries(col)) if(n>=1){ tot[k]=(tot[k]||0)+n; tiles[k]=(tiles[k]||0)+1; }
        const eggsTot={}; for(const col of Object.values(sN.critterEggs||{})) for(const [k,n] of Object.entries(col)) eggsTot[k]=(eggsTot[k]||0)+n;   // (Dec 30: eggs in the ground)
        const log=sN.critterLog||[], now=sN.clock||0, then=[...log].reverse().find(e=>now-e.at>=20*3600000);
        return(<div data-scroll="" style={sheet}>
          <div style={{...column,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 16px 10px"}}>
            <span style={{color:"#c8e6a0",fontSize:15,letterSpacing:"0.12em",textTransform:"uppercase"}}>🐛 Critters <span style={{color:"#3a5228",fontSize:11}}>{Math.round(Object.values(tot).reduce((a,b)=>a+b,0))}</span></span>
            <span style={{flex:1}}/>
            <button onClick={()=>setPanel("creatures")} style={{...btnBase,touchAction:"manipulation",height:32,fontSize:12,padding:"0 12px",marginRight:8}}>🐾 Creatures</button>
            <button onClick={()=>setPanel(null)} aria-label="Close" style={closeBtn}>✕</button>
          </div>
          <div style={{...column,display:"flex",flexDirection:"column",gap:6}}>
            {CRITTER_KINDS.map(k=>{ const n=Math.round(tot[k]||0), was=then?.c?.[k], d=was==null?null:n-was, deep=DEEP[k], up=deep?Math.round(n*surfaceShare(k)):null, on=overlay==="bug:"+k;
              return(<button key={k} onClick={()=>{setOverlay("bug:"+k);setPanel(null);}}
                style={{display:"flex",alignItems:"center",gap:10,background:on?"rgba(200,230,160,0.12)":"#111611",border:"1px solid "+(on?"#4a6a3a":"#1e261a"),borderRadius:10,padding:"9px 12px",cursor:"pointer",textAlign:"left",fontFamily:"Georgia,serif",touchAction:"manipulation"}}>
                <span style={{fontSize:24,width:30,textAlign:"center"}}>{CRITTERS[k].icon}</span>
                <span style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:3}}>
                  <span style={{color:"#e2e8f0",fontSize:14}}>{CRITTERS[k].name}s <span style={{color:"#c8e6a0"}}>{n}</span>{d!=null&&d!==0&&<span style={{color:d>0?"#86efac":"#f87171",fontSize:12}}> {d>0?"▲":"▼"}{Math.abs(d)}</span>}</span>
                  <span style={{color:"#6b7a5e",fontSize:11,lineHeight:1.4}}>{[(tiles[k]||0)+((tiles[k]||0)===1?" tile":" tiles"),deep&&n?`${up} near the surface now, ${n-up} underground`:null,eggsTot[k]>=1?(k==="grub"?`${Math.round(eggsTot[k])} beetle eggs in the ground (hatch as grubs over about a week; grubs come up as beetles a week later)`:`${Math.round(eggsTot[k])} ${k==="worm"?"cocoons":"eggs"} in the ground (hatch over about ${LIFE[k].hatch} days)`):k==="beetle"?"lay their eggs as grubs":null].filter(Boolean).join(" · ")}</span>
                  <span style={{color:"#4a5a3a",fontSize:11}}>Eaten by {critterEaters(k).join(", ")||"nobody here"}</span>
                </span>
                <span style={{color:"#4a5a3a",fontSize:12}}>›</span>
              </button>); })}
            {kz>0&&<div style={{color:"#6b7a5e",fontSize:12,padding:"6px 4px"}}>🪲 Plus {Math.round(kz)} leaf beetles on your Kudzoon</div>}
            <div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.5,padding:"4px 2px 16px"}}>Tap a kind to see where it lives across the land. ▲▼ is the change over about a day.</div>
          </div>
        </div>); })()}
      {panel==="creatures"&&(
        <div data-scroll="" style={sheet}>
          <div style={{...column,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 16px 10px"}}>
            <span style={{color:"#c8e6a0",fontSize:15,letterSpacing:"0.12em",textTransform:"uppercase"}}>🐾 Creatures <span style={{color:"#3a5228",fontSize:11}}>{creatures.length}</span></span>
            <span style={{flex:1}}/>
            {uiState.where!=="out"&&<button onClick={()=>setPanel("critters")} style={{...btnBase,touchAction:"manipulation",height:32,fontSize:12,padding:"0 12px",marginRight:8}}>🐛 Critters</button>}
            <button onClick={()=>setPanel(null)} aria-label="Close" style={closeBtn}>✕</button>
          </div>
          <div style={column}>
            {slotRow("vine")}
            {slotRow("bag")}
            {slotSel&&(()=>{ const ids=slotSel.kind==="vine"?vine:bagIds, id=ids[slotSel.i], c=creatures.find(o=>o.id===id), out=uiState.where==="out";
              return(<div style={{display:"flex",alignItems:"center",gap:8,background:"#141a12",border:"1px solid #2a3a20",borderRadius:10,padding:"8px 10px",marginBottom:10}}>
                <span style={{flex:1,color:"#c8e6a0",fontSize:12,lineHeight:1.4}}>{c?(out&&!uiState.atSwap?(c.isEgg?"Egg":c.name):`${c.isEgg?"Egg":c.name}: tap a creature below to swap it in`):`Tap a creature below to put it in this ${slotSel.kind==="vine"?"vine":"bag"} slot`}</span>
                {c&&!c.isEgg&&<button onClick={()=>{setCardId(c.id);setRenaming(null);}} style={{...btnBase,touchAction:"manipulation",height:32,fontSize:12,padding:"0 10px"}}>Card</button>}
                {c&&!out&&<button onClick={()=>{takeOffSlot(slotSel.kind,slotSel.i);setSlotSel(null);}} style={{...btnBase,touchAction:"manipulation",height:32,fontSize:12,padding:"0 10px"}}>Take off</button>}
                <button onClick={()=>setSlotSel(null)} aria-label="Cancel" style={{...btnBase,touchAction:"manipulation",height:32,width:32,fontSize:12}}>✕</button>
              </div>); })()}
            <div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.5,marginBottom:12}}>{uiState.where==="out"
              ?(uiState.atSwap?"You're at a resting spot: tap a slot, then a creature, to move it between your vine and your bag.":"You can move creatures between your vine and your bag at your door, a spring or the river shoals.")
              :"Tap a slot, then a creature, to put it there. Your vine and bag come with you through the door."}</div>
            {/* (Dec 23) Species / All, and Care / Stats */}
            <div style={{display:"flex",gap:6,marginBottom:8,alignItems:"center"}}>
              {uiState.where!=="out"&&seg([["species","Species"],["all","All"]],listMode,v=>{setListMode(v);setOpenSpecies(null);})}
              <span style={{flex:1}}/>
              {seg([["care","Care"],["stats","Stats"]],listView,v=>{setListView(v);setSortBy("default");})}
            </div>
            {byKind&&openSpecies==null?(
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {speciesGroups.map(g=>(
                  <button key={g.id} onClick={()=>{setOpenSpecies(g.id);setSortBy("default");}}
                    style={{display:"flex",alignItems:"center",gap:10,background:"#111611",border:"1px solid #1e261a",borderRadius:10,padding:"8px 10px",cursor:"pointer",textAlign:"left",fontFamily:"Georgia,serif",touchAction:"manipulation"}}>
                    <CreatureIcon c={g.face} size={40}/>
                    <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:3}}>
                      <div style={{color:"#e2e8f0",fontSize:14}}>{g.name} <span style={{color:"#c8e6a0"}}>{g.n}</span></div>
                      <div style={{color:"#6b7a5e",fontSize:11}}>{[g.f+"♀ "+g.m+"♂",g.eggs?g.eggs+(g.eggs===1?" egg":" eggs"):null,g.babies?g.babies+(g.babies===1?" baby":" babies"):null].filter(Boolean).join(" · ")}</div>
                    </div>
                    <span style={{fontSize:11,whiteSpace:"nowrap",color:g.starving?"#f87171":g.hungry?"#facc15":"#4a5a3a"}}>{g.starving?g.starving+" starving":g.hungry?g.hungry+" hungry":"›"}</span>
                  </button>
                ))}
              </div>
            ):(
              <>
                {byKind&&<button onClick={()=>setOpenSpecies(null)} style={{background:"none",border:"none",color:"#c8e6a0",fontFamily:"Georgia,serif",fontSize:14,padding:"2px 0 8px",cursor:"pointer",touchAction:"manipulation"}}>‹ {speciesName(openSpecies)} <span style={{color:"#6b7a5e",fontSize:12}}>{shown.length}</span></button>}
                {listView==="care"&&<div style={{display:"flex",gap:6,marginBottom:8,flexWrap:"wrap"}}>{seg([["default","Vine first"],["level","Level"],["age","Age"],["cond","Condition"],["name","Name"]],sortBy,setSortBy)}</div>}
                {listView==="care"?(
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    {shown.map(c=>{
                if(c.isEgg) return(
                  <button key={c.id} onClick={()=>rowTap(c)}
                    style={{display:"flex",alignItems:"center",gap:10,background:"#111611",border:"1px solid #1e261a",borderRadius:10,padding:"8px 10px",cursor:"pointer",textAlign:"left",fontFamily:"Georgia,serif",touchAction:"manipulation"}}>
                    <CreatureIcon c={c} size={40}/>
                    <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:3}}>
                      <div style={{color:"#e2e8f0",fontSize:13}}>Egg <span style={{color:"#6b7a5e",fontSize:11}}>· {c.known?"laid by "+c.laidBy:"unknown"}</span>{(uiState.bag||[]).includes(c.id)&&<span style={{color:"#fbbf24",fontSize:10}}> · in bag</span>}{(uiState.pack||[]).includes(c.id)&&<span style={{color:"#fbbf24",fontSize:10}}> · packed</span>}</div>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{color:"#6b7a5e",fontSize:10,width:44}}>Hatching</span>{bar(c.incubation||0,"#fde68a")}
                      </div>
                    </div>
                  </button>
                );
                const v=conditionOf(c);
                return(
                  <button key={c.id} onClick={()=>rowTap(c)}
                    style={{display:"flex",alignItems:"center",gap:10,background:"#111611",border:"1px solid "+(vine.includes(c.id)?"rgba(134,239,172,0.35)":"#1e261a"),borderRadius:10,padding:"8px 10px",cursor:"pointer",textAlign:"left",fontFamily:"Georgia,serif",touchAction:"manipulation"}}>
                    <CreatureIcon c={c} size={40}/>
                    <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:3}}>
                      <div style={{color:"#e2e8f0",fontSize:13}}>{c.name} <span style={{color:c.sex==="F"?"#f9a8d4":"#93c5fd"}}>{c.sex==="F"?"♀":"♂"}</span> <span style={{color:"#6b7a5e",fontSize:11}}>· Lv {c.level||1} · {lifeStage(c).label}</span>{vine.includes(c.id)&&<span style={{color:vine[0]===c.id?"#fde68a":"#86efac",fontSize:10}}>{vine[0]===c.id?" · ★ lead":" · on vine"}</span>}{(uiState.bag||[]).includes(c.id)&&<span style={{color:"#fbbf24",fontSize:10}}> · in bag</span>}{(uiState.pack||[]).includes(c.id)&&<span style={{color:"#fbbf24",fontSize:10}}> · packed</span>}</div>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{color:"#6b7a5e",fontSize:10,width:44}}>Fullness</span>{bar(c.fullness,c.fullness>=HUNGRY_AT?"#86efac":c.fullness>=WEAK_AT?"#facc15":"#f87171")}
                      </div>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{color:"#6b7a5e",fontSize:10,width:44}}>Health</span>{bar(c.hp,c.hp>0.5?"#86efac":c.hp>0.2?"#facc15":"#f87171")}
                      </div>
                    </div>
                    <span style={{color:(c.starving||0)>0?"#f87171":condColor(v),fontSize:11,whiteSpace:"nowrap"}}>{(c.starving||0)>0?"Starving!":inLastDays(c)?"Last days":conditionWord(c)}</span>
                  </button>
                );
              })}
                  </div>
                ):statsTable()}
              </>
            )}
            {/* Stored (Dec 21): asleep in their pods on the mother plant */}
            {(uiState.stored||[]).length>0&&(
              <>
                <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",margin:"16px 0 6px"}}>Stored on the mother plant · {(uiState.stored||[]).length}</div>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  {(uiState.stored||[]).map(c=>(
                    <div key={c.id} style={{display:"flex",alignItems:"center",gap:10,background:"#0d100d",border:"1px solid #1f3a2a",borderRadius:10,padding:"6px 10px",fontFamily:"Georgia,serif"}}>
                      <div style={{opacity:0.8}}><CreatureIcon c={c} size={30}/></div>
                      <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:2}}>
                        <span style={{color:"#e2e8f0",fontSize:12}}>{c.name} <span style={{color:"#6b7a5e",fontSize:11}}>· {speciesOf(c).name} · Lv {c.level||1} · {lifeStage(c).label}</span></span>
                        <span style={{color:isVeryOld(c)?"#fca5a5":c.hp<1?"#facc15":"#86efac",fontSize:11}}>{isVeryOld(c)?"Very old: it may not have long":c.hp<1?`Healing, ${Math.round(c.hp*100)}%`:"Asleep in its pod"}</span>
                      </div>
                      {uiState.where==="home"&&<button onClick={()=>{ const s=stateRef.current; stateRef.current=takeOut(s,c.id,motherAt()||s.player); addFloat(`${c.name} climbs out of its pod`,"#a7f3d0",s.player); refreshUi(); saveNow(); }}
                        style={{...btnBase,touchAction:"manipulation",height:34,fontSize:12,padding:"0 12px",color:"#a7f3d0"}}>Take out</button>}
                    </div>
                  ))}
                </div>
              </>
            )}
            {/* Lost (Dec 20): who's out there, how they are and how long until they go wild (not where) */}
            {(uiState.lost||[]).length>0&&(
              <>
                <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",margin:"16px 0 6px"}}>Lost · {(uiState.lost||[]).length}</div>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  {(uiState.lost||[]).map(e=>{
                    const left=Math.max(0,LOST_DAY-((uiState.clock||0)-(e.at||0))), h=Math.floor(left/3600000), m=Math.floor(left/60000)%60;
                    const how=e.phase==="run"?"Running off":e.hurt?"Hurt, hiding":"Healed, hiding";
                    return(
                      <div key={e.id} style={{display:"flex",alignItems:"center",gap:10,background:"#0d100d",border:"1px dashed #3a3220",borderRadius:10,padding:"6px 10px",fontFamily:"Georgia,serif"}}>
                        <div style={{opacity:0.75}}><CreatureIcon c={e.c} size={30}/></div>
                        <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:2}}>
                          <span style={{color:"#e2e8f0",fontSize:12}}>{e.c.name} <span style={{color:"#6b7a5e",fontSize:11}}>· {speciesOf(e.c).name} · Lv {e.c.level||1}</span></span>
                          <span style={{color:e.hurt?"#facc15":"#86efac",fontSize:11}}>{how}{e.fended?` · fought off ${e.fended===1?"a hunter":e.fended+" hunters"}`:""}</span>
                        </div>
                        <span style={{color:left<3*3600000?"#f87171":"#b8a07a",fontSize:11,whiteSpace:"nowrap"}}>Goes wild in {h>0?`${h}h ${m}m`:`${m}m`}</span>
                      </div>
                    );
                  })}
                </div>
                <div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.5,marginTop:6}}>Out in the world, hiding in cover. Walk up to one and press Act to bring it back.</div>
              </>
            )}
            {(uiState.remembered||[]).length>0&&(
              <>
                <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",margin:"16px 0 6px"}}>Remembered · {(uiState.remembered||[]).length}</div>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  {[...(uiState.remembered||[])].reverse().map(r=>(
                    <button key={r.id} onClick={()=>setCardId(r.id)}
                      style={{display:"flex",alignItems:"center",gap:10,background:"#0d100d",border:"1px solid #1a1f18",borderRadius:10,padding:"6px 10px",cursor:"pointer",textAlign:"left",fontFamily:"Georgia,serif",touchAction:"manipulation",opacity:0.8}}>
                      <div style={{filter:"grayscale(1)",opacity:0.7}}><CreatureIcon c={r} size={30}/></div>
                      <span style={{flex:1,color:"#b8c0b0",fontSize:12}}>{r.name} <span style={{color:"#6b7a5e",fontSize:11}}>· {speciesOf(r).name} · gen {r.generation||1}</span></span>
                      <span style={{color:"#6b7a5e",fontSize:11,whiteSpace:"nowrap"}}>{(n=>`${n} ${n===1?"day":"days"}`)(Math.max(1,Math.round(r.livedMs/DAY)))} · {causeText(r.cause)}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div style={{height:24}}/>
        </div>
      )}

      {/* Bag: seeds and, later, things you find */}
      {panel==="bag"&&(
        <div data-scroll="" style={sheet}>
          <div style={{...column,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 16px 10px"}}>
            <span style={{color:"#c8e6a0",fontSize:15,letterSpacing:"0.12em",textTransform:"uppercase"}}>🎒 Bag</span>
            <button onClick={()=>setPanel(null)} aria-label="Close" style={closeBtn}>✕</button>
          </div>
          <div style={{...column,display:"flex",flexDirection:"column",gap:8}}>
            <div style={{display:"flex",justifyContent:"space-between",color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginTop:8}}><span>🫙 Critter jar</span><span style={{color:"#86efac"}}>{jarCount(uiState.jar)}/{JAR_MAX}</span></div>
            {(()=>{ const out=uiState.where==="out", here=out?creatures.filter(c=>vine.includes(c.id)||(uiState.bag||[]).includes(c.id)):creatures;
              const kinds=Object.entries(uiState.jar||{}).filter(([,n])=>n>0);
              if(!kinds.length) return <div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.5}}>Empty. Walk over a critter when it surfaces to scoop it up, at home or out in Atlanta.</div>;
              return kinds.map(([k,n])=>{ const eaters=here.filter(c=>!c.isEgg&&dietOf(c).critters.includes(k));
                return (
                <div key={k} style={{background:"#111611",border:"1px solid #1e261a",borderRadius:10,padding:"10px 12px",display:"flex",flexDirection:"column",gap:8}}>
                  <div style={{display:"flex",alignItems:"center",gap:10}}>
                    <span style={{fontSize:18}}>{CRITTERS[k]?.icon}</span>
                    <span style={{flex:1,color:"#e2e8f0",fontSize:13}}>{CRITTERS[k]?.name}</span>
                    <span style={{color:"#86efac",fontSize:13,fontVariantNumeric:"tabular-nums"}}>×{n}</span>
                    <button onClick={()=>releaseCritters(k)} style={{...btnBase,height:30,padding:"0 10px",fontSize:11,background:"rgba(217,249,157,0.1)",border:"1.5px solid rgba(217,249,157,0.4)",color:"#ecfccb"}}>{out?"Let go":"Let go here"}</button>
                  </div>
                  {/* (Dec 28, Corban) grouped by species, hungriest first */}
                  {eaters.length>0?<div style={{display:"flex",flexDirection:"column",gap:8}}>
                    <span style={{color:"#6a7a5a",fontSize:10}}>Feed to</span>
                    {[...new Set(eaters.map(c=>c.species))].map(sp=>(
                      <div key={sp} style={{display:"flex",flexDirection:"column",gap:5}}>
                        <span style={{color:"#8a9a7a",fontSize:11,letterSpacing:"0.06em"}}>{SPECIES[sp]?.name||sp} <span style={{color:"#4a5a3a"}}>{eaters.filter(c=>c.species===sp).length}</span></span>
                        <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                          {eaters.filter(c=>c.species===sp).sort((a,b)=>a.fullness-b.fullness).map(c=><button key={c.id} onClick={()=>feedCritterTo(c.id,k)} disabled={c.fullness>=0.95}
                            style={{...btnBase,height:30,padding:"0 9px",fontSize:11,opacity:c.fullness>=0.95?0.4:1}}>{c.name} <span style={{color:c.fullness<0.3?"#f87171":c.fullness<0.6?"#facc15":"#86efac",marginLeft:4}}>{Math.round(c.fullness*100)}%</span></button>)}
                        </div>
                      </div>))}
                  </div>:<div style={{color:"#4a5a3a",fontSize:10}}>None of your creatures {out?"with you ":""}eat {critterName(k,2)}.</div>}
                </div>); }); })()}
            <div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.5}}>At home, critters you let go crawl to the nearest ground that suits them and start a colony there.</div>
            <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginTop:8}}>Food</div>
            {Object.entries(FOOD_NAMES).map(([id,label])=>(
              <div key={id} style={{display:"flex",alignItems:"center",gap:10,background:"#111611",border:"1px solid #1e261a",borderRadius:10,padding:"10px 12px"}}>
                <span style={{fontSize:18}}>{PLANT_SPECIES[id].icon}</span>
                <span style={{flex:1,color:"#e2e8f0",fontSize:13}}>{label}</span>
                <span style={{color:"#86efac",fontSize:13,fontVariantNumeric:"tabular-nums"}}>×{uiState.food?.[id]||0}</span>
              </div>
            ))}
            <div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.5}}>Harvest grown plants at home or pick them in the wild with Act. Harvesting takes the whole plant. Each one can be eaten (feed from a creature's card), packed in a pod, or planted from the Seeds tray.</div>
            <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginTop:8}}>Empty pods</div>
            {(()=>{ const groups={}; for(const p of (uiState.pods||[]).filter(p=>p.creatureId==null)){ const k=podName(p); groups[k]=(groups[k]||0)+1; }
              const keys=Object.keys(groups);
              return keys.length?keys.map(k=>(
                <div key={k} style={{display:"flex",alignItems:"center",gap:10,background:"#111611",border:"1px solid #1e261a",borderRadius:10,padding:"10px 12px"}}>
                  <span style={{fontSize:18}}>🫛</span><span style={{flex:1,color:"#e2e8f0",fontSize:13}}>{k}</span>
                  <span style={{color:"#d9e6a0",fontSize:13,fontVariantNumeric:"tabular-nums"}}>×{groups[k]}</span>
                </div>)):<div style={{color:"#4a5a3a",fontSize:12}}>None. Pick pod plants in the wild, or grow your own at home.</div>; })()}
            <div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.5}}>Plant an empty pod (in the Seeds tray) to grow a pod plant of that kind and size; left alone, it slowly spreads. You catch with empty pods; they don't take space in your bag. A pod that suits the creature (its size, and its kind of land) works better.</div>
            <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginTop:8}}>Creatures · {(uiState.bag||[]).length}/{BAG_MAX}</div>
            {(uiState.bag||[]).length?(
              <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                {(uiState.bag||[]).map(id=>{ const c=creatures.find(o=>o.id===id); return c&&(
                  <button key={id} onClick={()=>{setCardId(id);setRenaming(null);}} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:2,background:"#111611",border:"1px solid #2a3520",borderRadius:10,padding:"6px 8px",cursor:"pointer",touchAction:"manipulation"}}>
                    <CreatureIcon c={c} size={36}/><span style={{color:"#cbd5c0",fontSize:10,fontFamily:"Georgia,serif"}}>{c.name}</span>
                  </button>); })}
              </div>
            ):<div style={{color:"#4a5a3a",fontSize:12,lineHeight:1.5}}>Creatures you catch once your vine is full go here. They move into your homebase when you go home.</div>}
          </div>
        </div>
      )}

      {/* A creature's card */}
      {cardDead&&(()=>{
        const r=cardDead, mom=known(r.motherId), dad=known(r.fatherId), mate=known(r.mateId);
        const all=[...creatures,...remembered], kids=all.filter(o=>!o.isEgg&&(o.motherId===r.id||o.fatherId===r.id));
        const link=o=>o?<button onClick={()=>setCardId(o.id)} style={{background:"none",border:"none",padding:0,color:o.dead?"#9aa88a":"#c8e6a0",fontFamily:"Georgia,serif",fontSize:12,textDecoration:"underline",cursor:"pointer"}}>{o.name}{o.dead?" †":""}</button>:<span style={{color:"#6b7a5e"}}>unknown</span>;
        return(
          <div data-scroll="" style={{...sheet,zIndex:120,background:"rgba(0,0,0,0.8)",justifyContent:"flex-end"}} onClick={e=>{ if(e.target===e.currentTarget) setCardId(null); }}>
            <div style={{...column,padding:0,marginBottom:"max(12px, env(safe-area-inset-bottom, 0px))"}}>
              <div style={{margin:"0 12px",background:"#0f110f",border:"1px solid #2a2e28",borderRadius:14,padding:14,display:"flex",flexDirection:"column",gap:10}}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <div style={{background:"#161816",borderRadius:12,padding:4,filter:"grayscale(1)",opacity:0.8}}><CreatureIcon c={r} size={64}/></div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{color:"#d8ddd2",fontSize:18}}>{r.name} <span style={{fontSize:14,color:"#8a9a7a"}}>{r.sex==="F"?"♀":"♂"} †</span></div>
                    <div style={{color:"#8a9a7a",fontSize:12,marginTop:2}}>{speciesOf(r).name} · generation {r.generation||1} · Lv{r.level||1}</div>
                    <div style={{color:"#6b7a5e",fontSize:11,marginTop:2}}>Lived {formatDuration(r.livedMs)} · died of {causeText(r.cause)} on day {Math.floor((r.diedAt||0)/DAY)+1}</div>
                  </div>
                  <button onClick={()=>setCardId(null)} aria-label="Close" style={{...closeBtn,alignSelf:"flex-start"}}>✕</button>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:3,fontSize:12,color:"#9aa88a"}}>
                  <div>Parents: {r.motherId!=null?<>{link(mom)} × {link(dad)}</>:<span style={{color:"#6b7a5e"}}>wild-born or a starter</span>}</div>
                  <div>Mate: {r.mateId!=null?link(mate):<span style={{color:"#6b7a5e"}}>none</span>}</div>
                  <div>Children: {kids.length?kids.map((k,i)=><span key={k.id}>{i?", ":""}{link(k)}</span>):"none"}</div>
                  <div>Descendants: {countDescendants(r.id,all)}</div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"3px 14px"}}>
                  {GENES.map(([key,label,lo,hi,words])=>(
                    <div key={key} style={{display:"flex",justifyContent:"space-between",borderBottom:"1px solid #1c2418",paddingBottom:2}}>
                      <span style={{color:"#5a6a4a",fontSize:11}}>{label}</span><span style={{color:"#9aa88a",fontSize:11}}>{geneWord(r.dna?.[key]??1,lo,hi,words)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      {cardC&&cardC.isEgg&&(()=>{
        const e=cardC, out=uiState.where==="out", inBag=(uiState.bag||[]).includes(e.id), packed=(uiState.pack||[]).includes(e.id);
        const cell=out?null:landRef.current?.cells[Math.floor(e.row)]?.[Math.floor(e.col)];
        const k=out||uiState.holding===e.id?1:eggClimate(e,cell), left=(1-(e.incubation||0))*breedParams(e.species).incubationMs;
        const mom=creatures.find(o=>o.id===e.motherId), dad=creatures.find(o=>o.id===e.fatherId);
        const close=()=>setCardId(null);
        return(
          <div data-scroll="" style={{...sheet,zIndex:120,background:"rgba(0,0,0,0.8)",justifyContent:"flex-end"}} onClick={ev=>{ if(ev.target===ev.currentTarget) close(); }}>
            <div style={{...column,padding:0,marginBottom:"max(12px, env(safe-area-inset-bottom, 0px))"}}>
              <div style={{margin:"0 12px",background:"#111511",border:"1px solid #3a3326",borderRadius:14,padding:14,display:"flex",flexDirection:"column",gap:12}}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <div style={{background:"#1a1812",borderRadius:12,padding:4}}><CreatureIcon c={e} size={64}/></div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{color:"#f1f5e8",fontSize:18}}>Egg</div>
                    <div style={{color:"#8a9a7a",fontSize:12,marginTop:2}}>{e.known?<>Parents: {mom?.name||e.laidBy} × {dad?.name||"unknown"}</>:"Where it came from is a mystery"}</div>
                    <div style={{color:"#5a6a4a",fontSize:11,marginTop:2}}>What's inside is a surprise until it hatches</div>
                  </div>
                  <button onClick={close} aria-label="Close" style={{...closeBtn,alignSelf:"flex-start"}}>✕</button>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{color:"#8a9a7a",fontSize:11,width:56}}>Hatching</span>{bar(e.incubation||0,"#fde68a")}
                  <span style={{color:"#cbd5c0",fontSize:11,width:92,textAlign:"right"}}>{Math.round((e.incubation||0)*100)}%</span>
                </div>
                <div style={{color:k>=1?"#86efac":k>0?"#facc15":"#f87171",fontSize:12,lineHeight:1.5}}>
                  {out||inBag?"It keeps developing while you carry it.":uiState.holding===e.id?"It keeps developing while you carry it.":k>=1?`Developing well here. Hatches in about ${formatDuration(left)}.`:k>0?`Developing slowly here. Hatches in about ${formatDuration(left/k)}. Damper ground would help.`:"Not developing here: the ground doesn't suit it. Move it somewhere that suits its kind."}
                </div>
                {!out&&<div style={{display:"flex",gap:8}}>
                  <button onClick={()=>pickUpEgg(e.id)} disabled={uiState.holding!=null} style={{...btnBase,flex:1,touchAction:"manipulation",height:40,fontSize:13,opacity:uiState.holding!=null?0.45:1}}>🤲 Pick up and move</button>
                  <button onClick={()=>togglePack(e.id)} disabled={!packed&&(uiState.pack||[]).length>=BAG_MAX}
                    style={{...btnBase,flex:1,touchAction:"manipulation",height:40,fontSize:12,background:packed?"rgba(251,191,36,0.14)":btnBase.background,border:"1.5px solid "+(packed?"rgba(251,191,36,0.5)":"rgba(200,230,160,0.2)")}}>
                    🎒 {packed?"Packed for your next trip":"Take on your next trip"}
                  </button>
                </div>}
                {!out&&<div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.5}}>Packed eggs go in your bag when you go out, and each takes a creature spot.</div>}
              </div>
            </div>
          </div>
        );
      })()}
      {cardC&&!cardC.isEgg&&(()=>{
        const c=cardC, st=lifeStage(c), nx=nextStageIn(c), v=conditionOf(c), onVine=vine.includes(c.id);
        const cell=uiState.where==="out"?null:landRef.current?.cells[Math.floor(c.row)]?.[Math.floor(c.col)];
        return(
          <div data-scroll="" style={{...sheet,zIndex:120,background:"rgba(0,0,0,0.8)"}} onClick={e=>{ if(e.target===e.currentTarget){setCardId(null);setRenaming(null);} }}>
            <div style={{...column,padding:0,flex:"1 0 auto",display:"flex",flexDirection:"column",marginTop:"max(12px, env(safe-area-inset-top, 0px))",marginBottom:"max(12px, env(safe-area-inset-bottom, 0px))"}}
              onTouchStart={e=>{ const t=e.touches[0]; swipeRef.current={x:t.clientX,y:t.clientY}; }}
              onTouchEnd={e=>{ const s0=swipeRef.current; swipeRef.current=null; if(!s0||renaming!==null) return; const t=e.changedTouches[0], dx=t.clientX-s0.x, dy=t.clientY-s0.y;
                if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5) stepCard(dx<0?1:-1); }}>
              <div style={{margin:"0 12px",flex:"1 0 auto",background:"#111511",border:`1px solid ${typeEdge(c,0.5)}`,borderRadius:14,padding:14,display:"flex",flexDirection:"column",gap:12}}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <div style={{background:typeBg(c,0.25),borderRadius:12,padding:4}}><CreatureIcon c={c} size={64}/></div>
                  <div style={{flex:1,minWidth:0}}>
                    {renaming!==null?(
                      <form onSubmit={e=>{e.preventDefault();renameCreature(c.id,renaming);setRenaming(null);}} style={{display:"flex",gap:6}}>
                        <input autoFocus value={renaming} maxLength={14} onChange={e=>setRenaming(e.target.value)} aria-label="Name"
                          style={{flex:1,minWidth:0,background:"#0b0f0b",border:"1px solid rgba(200,230,160,0.4)",borderRadius:6,color:"#e2e8f0",fontFamily:"Georgia,serif",fontSize:16,padding:"4px 8px",userSelect:"text",WebkitUserSelect:"text"}}/>
                        <button type="submit" style={{...btnBase,touchAction:"manipulation",padding:"0 10px",height:32,fontSize:12}}>Done</button>
                      </form>
                    ):(
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{color:"#f1f5e8",fontSize:18}}>{c.name}</span>
                        <span style={{color:c.sex==="F"?"#f9a8d4":"#93c5fd",fontSize:16}} aria-label={c.sex==="F"?"female":"male"}>{c.sex==="F"?"♀":"♂"}</span>
                        <button onClick={()=>setRenaming(c.name)} aria-label="Rename" style={{background:"transparent",border:"none",color:"#6b7a5e",fontSize:13,cursor:"pointer",padding:"2px 4px",touchAction:"manipulation"}}>✎</button>
                      </div>
                    )}
                    <div style={{color:"#8a9a7a",fontSize:12,marginTop:2}}>{speciesOf(c).name} · {st.label} · {fmtAge(c.age)} old</div>
                    <div style={{color:"#5a6a4a",fontSize:11,marginTop:2}}>{typesOf(c).join(" / ")} · Lv{c.level||1} · {nx?`${nx.stage.label} in ${formatDuration(nx.ms)}`:inLastDays(c)?"In the last days of its life":"An elder"}</div>
                    {!c.isEgg&&(()=>{ const need=xpToNext(c), have=Math.min(need,c.xp||0); return(
                      <div style={{display:"flex",alignItems:"center",gap:6,marginTop:5}}>
                        <div style={{flex:1,maxWidth:160,height:5,background:"#1a2418",borderRadius:3,overflow:"hidden"}}><div style={{width:`${have/need*100}%`,height:"100%",background:"#60a5fa"}}/></div>
                        <span style={{color:"#6a8aa8",fontSize:10}}>{have}/{need} XP · Lv{(c.level||1)+1}</span>
                      </div>); })()}
                  </div>
                  <button onClick={()=>{setCardId(null);setRenaming(null);}} aria-label="Close" style={{...closeBtn,alignSelf:"flex-start"}}>✕</button>
                </div>
                <div style={{display:"flex",gap:6,alignItems:"center"}}>
                  {navIds.length>1&&<button onClick={()=>stepCard(-1)} aria-label="Previous creature" style={{...btnBase,touchAction:"manipulation",width:36,height:32}}>‹</button>}
                  {[["care","Care"],["moves","Moves"],["genes","Genes & family"]].map(([k,l])=>(
                    <button key={k} onClick={()=>setCardTab(k)} aria-pressed={cardTab===k}
                      style={{...btnBase,flex:1,touchAction:"manipulation",height:32,fontSize:11,whiteSpace:"nowrap",padding:"0 4px",background:cardTab===k?"rgba(200,230,160,0.2)":"transparent",border:"1.5px solid "+(cardTab===k?"rgba(200,230,160,0.55)":"rgba(200,230,160,0.15)")}}>{l}</button>
                  ))}
                  {navIds.length>1&&<button onClick={()=>stepCard(1)} aria-label="Next creature" style={{...btnBase,touchAction:"manipulation",width:36,height:32}}>›</button>}
                </div>
                {navIds.length>1&&<div style={{color:"#4a5a3a",fontSize:10,textAlign:"center",marginTop:-6}}>{navIds.indexOf(c.id)+1} of {navIds.length} · swipe or use the arrows</div>}
                {cardTab==="care"&&<>
                    {/* Storing (Dec 21): it sleeps in its pod on the mother plant, safe, still ageing */}
                    {uiState.where==="home"&&!c.isEgg&&(
                      <button onClick={()=>{ const s=stateRef.current; stateRef.current=storeCreature(s,c.id); addFloat(`${c.name} curls up in its pod on the mother plant`,"#a7f3d0",s.player); setCardId(null); refreshUi(); saveNow(); }}
                        style={{...btnBase,width:"100%",marginTop:2,marginBottom:4,touchAction:"manipulation",height:32,fontSize:12,color:"#a7f3d0"}}>Store in its pod on the mother plant</button>
                    )}
                <div style={{color:"#8a9a7a",fontSize:11}}><span style={{color:"#6a7a5a",letterSpacing:"0.12em",textTransform:"uppercase",fontSize:10}}>Eats </span>{dietWords(c)}{leanWords(c)?<span style={{color:"#6a7a5a"}}> · lean times: {leanWords(c)}</span>:null}</div>
                {territoryWords(c)&&<div style={{color:"#8a9a7a",fontSize:11}}><span style={{color:"#6a7a5a",letterSpacing:"0.12em",textTransform:"uppercase",fontSize:10}}>Ground </span>{territoryWords(c)}</div>}
                {(()=>{ const tw=tieWords(c,creatures); return(<>
                  {tw.friends.length>0&&<div style={{color:"#8a9a7a",fontSize:11}}><span style={{color:"#6a7a5a",letterSpacing:"0.12em",textTransform:"uppercase",fontSize:10}}>Friends </span>{tw.friends.join(", ")}</div>}
                  {tw.rivals.length>0&&<div style={{color:"#8a9a7a",fontSize:11}}><span style={{color:"#6a7a5a",letterSpacing:"0.12em",textTransform:"uppercase",fontSize:10}}>Rivals </span>{tw.rivals.join(", ")}</div>}
                </>); })()}
                {c.species==="kudzoon"&&<div style={{color:(c.beetles||0)>=10?"#fca5a5":"#8a9a7a",fontSize:11}}><span style={{color:"#6a7a5a",letterSpacing:"0.12em",textTransform:"uppercase",fontSize:10}}>Leaf beetles </span>{Math.floor(c.beetles||0)||"none"}{(c.beetles||0)>=10?" (an outbreak: pick them off, or let insect-eaters at them)":""}</div>}
                {(c.starving||0)>0&&(
                  <div style={{background:"rgba(248,113,113,0.12)",border:"1px solid rgba(248,113,113,0.5)",borderRadius:8,padding:"6px 10px",color:"#fca5a5",fontSize:12,lineHeight:1.5}}>
                    Starving! It will die in about {formatDuration(Math.max(0,fastMs(c)-c.starving))} unless it eats.{uiState.where==="out"?"":" Make sure it can reach food, or feed it."}
                  </div>
                )}
                {inLastDays(c)&&<div style={{color:"#cbd5c0",fontSize:12,lineHeight:1.5}}>{c.name} is in the last days of its life. Keeping it fed, healthy and in land that suits it helps it last a little longer.</div>}
                {!c.isEgg&&(()=>{ const b=bondOf(c), h=heartsOf(c), part=Math.min(1,(Math.min(100,b)-h*20)/20), res=Math.max(0,b-100)/20; return (
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                    <span style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase"}}>Bond</span>
                    <span style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:2}} title={`${Math.round(b)} / 100${b>100?` (+${Math.round(b-100)} reserve)`:""}`}>
                      <span style={{display:"flex",gap:2,fontSize:14,lineHeight:1}} aria-label={`Bond ${h} of 5 hearts`}>
                        {[0,1,2,3,4].map(i=><span key={i} style={{position:"relative",display:"inline-block",width:15,textAlign:"center",color:"#4b3a40"}}>♥
                          {(i<h||(i===h&&part>0))&&<span style={{position:"absolute",left:0,top:0,width:i<h?"100%":`${part*100}%`,overflow:"hidden",color:"#f472b6"}}>♥</span>}</span>)}
                      </span>
                      {res>0&&<span style={{width:75,height:3,borderRadius:2,background:"rgba(250,204,21,0.18)"}}><span style={{display:"block",width:`${res*100}%`,height:"100%",borderRadius:2,background:"#facc15"}}/></span>}
                    </span>
                  </div>); })()}
                <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between"}}>
                  <span style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase"}}>Condition</span>
                  <span style={{color:condColor(v),fontSize:15}}>{conditionWord(c)}</span>
                </div>
                {[["Fullness",c.fullness,fullnessWord(c.fullness),c.fullness>=HUNGRY_AT?"#86efac":c.fullness>=WEAK_AT?"#facc15":"#f87171"],
                  ["Health",c.hp,Math.round(c.hp*100)+"%","#86efac"],
                  ["Habitat",c.habitat,uiState.where==="out"||!landRef.current?habitatWord(c,cell):likeWord(likeAt(c,landRef.current,stateRef.current?.plants||[],c.col,c.row)),condColor(c.habitat)]].map(([k,val,word,col])=>(
                  <div key={k} style={{display:"flex",alignItems:"center",gap:8}}>
                    <span style={{color:"#8a9a7a",fontSize:11,width:56}}>{k}</span>{bar(val,col)}
                    <span style={{color:"#cbd5c0",fontSize:11,width:92,textAlign:"right"}}>{word}</span>
                  </div>
                ))}
                {uiState.where!=="out"&&(()=>{ const live=stateRef.current?.creatures?.find(x=>x.id===c.id), t=doingText(live,stateRef.current); return t?<div style={{color:"#cbd5c0",fontSize:12,lineHeight:1.5}}><span style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginRight:6}}>Now</span>{t}</div>:null; })()}
                {likesOf(c)&&<div style={{color:"#9aab8a",fontSize:11,lineHeight:1.5}}>Likes {likesOf(c).text}{uiState.where!=="out"&&!c.isEgg?(c.spot?" · has a favourite spot":" · looking for a spot it likes"):""}</div>}
                {(()=>{ const sts=statusSummary(c), word=staminaWord(c); return (
                  <div style={{display:"flex",flexWrap:"wrap",gap:6,alignItems:"center",fontSize:11}}>
                    <span style={{color:word==="Fresh"?"#86efac":word==="Winded"?"#facc15":"#f87171"}}>Stamina: {word}</span>
                    {sts.map(x=>{ const d=STATUS[x.id]||{}; return <span key={x.id} style={{background:(d.color||"#888")+"22",border:`1px solid ${d.color||"#888"}`,color:d.color||"#ccc",borderRadius:4,padding:"1px 6px",fontSize:10}}>{d.icon} {d.name||x.id}{x.n>1?" "+x.n:""} · {formatDuration(x.ms/(uiState.where==="out"?(uiState.bag||[]).includes(c.id)?0.5:1:2))} left</span>; })}
                  </div>); })()}
                </>}
                {cardTab==="moves"&&(()=>{ const ids=c.learned?.length?c.learned:(c.moves||[]).map(m=>m.id), onIds=(c.moves||[]).map(m=>m.id), on=new Set(onIds);
                  const rest=ids.filter(id=>!on.has(id)), here=uiState.atSwap;
                  const row=(id,eq)=>{ const m=moveById(id); if(!m) return null; const tier=masteryTier(c.mastery?.[id]||0), fx=moveEffectText(m), col=TYPE_COLORS[m.type]||"#aaa";
                    const can=here&&(eq?on.size>1:on.size<4);
                    return (
                    <div key={id} style={{display:"flex",gap:8,alignItems:"center",padding:"6px 8px",borderRadius:8,background:eq?col+"1f":"#0c110c",border:`1.5px solid ${eq?col+"88":"#1c2418"}`}}>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:"flex",justifyContent:"space-between",gap:6}}>
                          <span style={{color:"#e2e8f0",fontSize:13}}>{m.name}</span>
                          <span style={{color:"#8a9a7a",fontSize:10}}>{MASTERY[tier].name}</span>
                        </div>
                        <div style={{color:"#8a9a7a",fontSize:10,lineHeight:1.4}}><span style={{color:col}}>{m.type}</span> · {m.kind?m.kind[0].toUpperCase()+m.kind.slice(1):(m.power>0?(m.type==="normal"?"Physical":"Elemental"):"Support")}{m.power>0?` · Power ${m.power}${m.hits>1?" ×"+m.hits:""}`:""}{m.acc<1?` · ${Math.round(m.acc*100)}%`:""}{fx?` · ${fx}`:m.effect?` · ${m.effect.replace("_"," ")}`:""}</div>
                      </div>
                      {(can||!eq)&&ids.length>1&&<button onClick={()=>can&&toggleMove(c.id,id)} disabled={!can}
                        style={{...btnBase,touchAction:"manipulation",flexShrink:0,height:30,padding:"0 10px",fontSize:11,opacity:can?1:0.4}}>{eq?"Leave":"Bring"}</button>}
                    </div>); };
                  return (<>
                    <div>
                      <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:4}}>Brings into battle · {on.size} of 4</div>
                      <div style={{display:"flex",flexDirection:"column",gap:5}}>
                        {onIds.map(id=>row(id,true))}
                        {Array.from({length:Math.max(0,4-on.size)}).map((_,i)=><div key={"empty"+i} style={{border:"1.5px dashed #1c2418",borderRadius:8,padding:"8px",color:"#3a4a2e",fontSize:11,textAlign:"center"}}>{rest.length?"Empty slot":"Empty slot · learns more moves as it levels up"}</div>)}
                      </div>
                    </div>
                    {rest.length>0&&<div>
                      <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:4}}>Also knows</div>
                      <div style={{display:"flex",flexDirection:"column",gap:5}}>{rest.map(id=>row(id,false))}</div>
                    </div>}
                    <div style={{color:"#4a5a3a",fontSize:11,lineHeight:1.45}}>
                      {here?(on.size>=4&&rest.length?"Leave a move to make room for another.":"Choose up to 4 moves to bring."):"You can change moves at home, your door, a spring or the river shoals."}
                    </div>
                  </>); })()}
                {cardTab==="genes"&&<>
                {(()=>{ const b=makeBattler(c); return (
                  <div>
                    <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:4}}>Battle stats · Lv{c.level||1} {st.label.toLowerCase()}</div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6}}>
                      {[["HP",b.maxHp],["Attack",b.atk],["Defense",b.def],["Elemental",b.ele],["Resistance",b.res],["Speed",b.spd]].map(([k,v])=>(
                        <div key={k} style={{background:"#0c110c",border:"1px solid #1c2418",borderRadius:8,padding:"4px 0",textAlign:"center"}}>
                          <div style={{color:"#e2e8f0",fontSize:15,fontVariantNumeric:"tabular-nums"}}>{v}</div>
                          <div style={{color:"#5a6a4a",fontSize:9}}>{k}</div>
                        </div>
                      ))}
                    </div>
                  </div>); })()}
                {c.parts&&(()=>{ const sh=shownParts(c.parts), hid=hiddenParts(c.parts); return (
                  <div>
                    <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:4}}>Appearance</div>
                    <div style={{color:"#b8c6a8",fontSize:12,lineHeight:1.5}}>{Object.entries(sh).map(([k,v])=>partName(k,v)).join(", ")}.</div>
                    <div style={{color:"#6a7a5a",fontSize:11,marginTop:3}}>{hid.length?<>Carries, hidden: <span style={{color:"#c8e6a0"}}>{hid.map(h=>partName(h.locus,h.allele)).join(", ")}</span></>:"Carries nothing hidden."}</div>
                  </div>); })()}
                <div>
                  <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:4}}>Genes</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"3px 14px"}}>
                    {GENES.map(([key,label,lo,hi,words])=>(
                      <div key={key} style={{display:"flex",justifyContent:"space-between",borderBottom:"1px solid #1c2418",paddingBottom:2}}>
                        <span style={{color:"#5a6a4a",fontSize:11}}>{label}</span><span style={{color:"#b8c6a8",fontSize:11}}>{geneWord(c.dna[key]??1,lo,hi,words)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {(()=>{ const mom=known(c.motherId), dad=known(c.fatherId), mate=c.mateId!=null?creatures.find(o=>o.id===c.mateId):null;
                  const kids=[...creatures,...remembered].filter(o=>o.motherId===c.id||o.fatherId===c.id), eggs=kids.filter(o=>o.isEgg).length;
                  const link=o=>o?<button onClick={()=>{setCardId(o.id);setChoosingMate(false);}} style={{background:"none",border:"none",padding:0,color:o.dead?"#9aa88a":"#c8e6a0",fontFamily:"Georgia,serif",fontSize:12,textDecoration:"underline",cursor:"pointer"}}>{o.name}{o.dead?" †":""}</button>:<span style={{color:"#6b7a5e"}}>unknown</span>;
                  const candidates=creatures.filter(o=>!o.isEgg&&o.id!==c.id&&o.species===c.species&&o.sex!==c.sex);
                  return (
                  <div>
                    <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:4}}>Family · generation {c.generation||1}</div>
                    <div style={{display:"flex",flexDirection:"column",gap:3,fontSize:12,color:"#9aa88a"}}>
                      <div>Parents: {c.motherId!=null?<>{link(mom)} × {link(dad)}</>:<span style={{color:"#6b7a5e"}}>{c.generation>1?"unknown":"wild-born or a starter"}</span>}</div>
                      <div>Mate: {mate?<>{link(mate)}{c.bondedBy==="you"?" (your match)":" (their choice)"}</>:<span style={{color:"#6b7a5e"}}>none</span>}</div>
                      <div>Children: {kids.length-eggs}{eggs?` + ${eggs} ${eggs===1?"egg":"eggs"}`:""}</div>
                      <div style={{color:"#cbd5c0"}}>{breedStatus(c,creatures,uiState.clock||0)}</div>
                    </div>
                    <div style={{display:"flex",gap:6,marginTop:8}}>
                      <button onClick={()=>setChoosingMate(v=>!v)} disabled={!candidates.length} style={{...btnBase,flex:1,touchAction:"manipulation",height:34,fontSize:12,opacity:candidates.length?1:0.45,border:"1.5px solid rgba(249,168,212,0.4)",color:"#f9a8d4"}}>♥ {candidates.length?"Choose mate":"No possible mates"}</button>
                      {mate&&<button onClick={()=>splitMate(c.id)} style={{...btnBase,touchAction:"manipulation",height:34,fontSize:12,padding:"0 10px"}}>Split up</button>}
                      <button onClick={()=>toggleNoBreed(c.id)} aria-pressed={!!c.noBreed} style={{...btnBase,touchAction:"manipulation",height:34,fontSize:12,padding:"0 10px",background:c.noBreed?"rgba(248,113,113,0.14)":btnBase.background,border:"1.5px solid "+(c.noBreed?"rgba(248,113,113,0.5)":"rgba(200,230,160,0.2)"),color:c.noBreed?"#fca5a5":btnBase.color}}>{c.noBreed?"Breeding off":"Don't breed"}</button>
                    </div>
                    {choosingMate&&candidates.length>0&&(
                      <div style={{display:"flex",flexDirection:"column",gap:4,marginTop:6}}>
                        {candidates.map(o=>(
                          <button key={o.id} onClick={()=>{setMate(c.id,o.id);setChoosingMate(false);}}
                            style={{display:"flex",alignItems:"center",gap:8,background:o.id===c.mateId?"rgba(249,168,212,0.12)":"#0c110c",border:"1px solid #2a2028",borderRadius:8,padding:"4px 8px",cursor:"pointer",fontFamily:"Georgia,serif",touchAction:"manipulation",textAlign:"left"}}>
                            <CreatureIcon c={o} size={28}/>
                            <span style={{flex:1,color:"#e2e8f0",fontSize:12}}>{o.name} {o.sex==="F"?"♀":"♂"} <span style={{color:"#6b7a5e",fontSize:11}}>· {lifeStage(o).label}{o.mateId!=null&&o.mateId!==c.id?" · paired":""}</span></span>
                            <span style={{color:"#f9a8d4",fontSize:11}}>{o.id===c.mateId?"current":"pick"}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>); })()}
                <div>
                    {uiState.where==="out"&&(confirmRelease===c.id
                      ?<div style={{display:"flex",gap:6,marginTop:6}}>
                        <button onClick={()=>releaseCreature(c.id)} style={{...btnBase,flex:1,touchAction:"manipulation",height:34,fontSize:12,background:"rgba(248,113,113,0.14)",border:"1.5px solid rgba(248,113,113,0.5)",color:"#fca5a5"}}>Yes, release {c.name} here</button>
                        <button onClick={()=>setConfirmRelease(null)} style={{...btnBase,touchAction:"manipulation",height:34,fontSize:12,padding:"0 12px"}}>Keep</button>
                      </div>
                      :<button onClick={()=>setConfirmRelease(c.id)} style={{...btnBase,width:"100%",marginTop:6,touchAction:"manipulation",height:32,fontSize:12,color:"#cbd5c0"}}>Release into the wild here</button>)}
                </div>
                </>}
                {cardTab==="care"&&<>
                {(()=>{ const pod=(uiState.pods||[]).find(p=>p.creatureId===c.id), empties=(uiState.pods||[]).filter(p=>p.creatureId==null).length;
                  const foodN=itemFoods(c).reduce((a,k)=>a+(uiState.food?.[k]||0),0), out=uiState.where==="out";
                  return (
                  <div>
                    <div style={{color:"#6a7a5a",fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:4}}>Pod</div>
                    {pod?(
                      <div style={{display:"flex",flexDirection:"column",gap:6}}>
                      <div style={{display:"flex",alignItems:"center",gap:8}}>
                        <span style={{flex:1,color:"#cbd5c0",fontSize:12}}>🫛 {podName(pod)} <span style={{color:"#6b7a5e"}}>· food {pod.food}/{POD_FOOD_MAX}</span></span>
                        {(()=>{ const kinds=itemFoods(c).filter(k=>(uiState.food?.[k]||0)>0);
                          return kinds.length<=1?<button onClick={()=>addPodFood(c.id,kinds[0])} disabled={pod.food>=POD_FOOD_MAX||!foodN} style={{...btnBase,touchAction:"manipulation",height:30,fontSize:11,padding:"0 10px",opacity:pod.food>=POD_FOOD_MAX||!foodN?0.45:1}}>+ Pack {kinds[0]?FOOD_NAMES[kinds[0]].toLowerCase():"food"}</button>:null; })()}
                      </div>
                      {(()=>{ const kinds=itemFoods(c).filter(k=>(uiState.food?.[k]||0)>0); if(kinds.length<2) return null;
                        const full=pod.food>=POD_FOOD_MAX;
                        return <div style={{display:"flex",flexWrap:"wrap",gap:6,alignItems:"center"}}>
                          <span style={{color:"#6b7a5e",fontSize:11}}>{full?"Pod is full":"Pack:"}</span>
                          {kinds.map(k=><button key={k} onClick={()=>addPodFood(c.id,k)} disabled={full}
                            style={{...btnBase,touchAction:"manipulation",height:30,fontSize:11,padding:"0 8px",opacity:full?0.45:1}}>+ {FOOD_NAMES[k]} <span style={{color:"#86efac"}}>×{uiState.food[k]}</span></button>)}
                        </div>; })()}
                      </div>
                    ):(
                      <div style={{display:"flex",alignItems:"center",gap:8}}>
                        <span style={{flex:1,color:"#8a9a7a",fontSize:12}}>No pod yet. It needs one to go on your vine.</span>
                        {!out&&<button onClick={()=>givePod(c.id)} disabled={!empties} style={{...btnBase,touchAction:"manipulation",height:30,fontSize:11,padding:"0 10px",opacity:empties?1:0.45}}>{empties?"Give it a pod":"No empty pods"}</button>}
                      </div>
                    )}
                    {pod&&<div style={{color:"#4a5a3a",fontSize:11,marginTop:3,lineHeight:1.4}}>On your vine it eats packed food by itself when it gets hungry.</div>}
                  </div>); })()}
                {onVine&&(()=>{ const i=vine.indexOf(c.id); return (
                  <div style={{display:"flex",gap:6,alignItems:"center"}}>
                    {i===0
                      ?<div style={{flex:1,color:"#fde68a",fontSize:12,textAlign:"center"}}>★ Your lead: first into battle</div>
                      :<button onClick={()=>makeLead(c.id)} style={{...btnBase,flex:1,touchAction:"manipulation",height:36,fontSize:12,border:"1.5px solid rgba(253,230,138,0.45)",color:"#fde68a"}}>★ Make lead</button>}
                    <button onClick={()=>moveInVine(c.id,-1)} disabled={i===0} aria-label="Move earlier on the vine" style={{...btnBase,touchAction:"manipulation",width:40,height:36,opacity:i===0?0.35:1}}>▲</button>
                    <button onClick={()=>moveInVine(c.id,1)} disabled={i===vine.length-1} aria-label="Move later on the vine" style={{...btnBase,touchAction:"manipulation",width:40,height:36,opacity:i===vine.length-1?0.35:1}}>▼</button>
                    <span style={{color:"#6b7a5e",fontSize:11,width:28,textAlign:"right"}}>{i+1}/{vine.length}</span>
                  </div>); })()}
                {(()=>{ // Every food it eats that you're carrying: gathered food in your bag, critters in your jar
                  const opts=[
                    ...itemFoods(c).filter(k=>(uiState.food?.[k]||0)>0).map(k=>({key:"f"+k,icon:"🌿",label:FOOD_NAMES[k]||k,n:uiState.food[k],go:()=>feedCreature(c.id,k)})),
                    ...dietOf(c).critters.filter(k=>(uiState.jar?.[k]||0)>0).map(k=>({key:"c"+k,icon:CRITTERS[k]?.icon||"🪱",label:CRITTERS[k]?.plural||k,n:uiState.jar[k],go:()=>feedCritterTo(c.id,k)})),
                  ];
                  const full=c.fullness>=0.95;
                  if(!opts.length||full) return <button disabled style={{...btnBase,height:36,fontSize:12,opacity:0.45}}>
                    {full?"Full":itemFoods(c).length||dietOf(c).critters.length?"No food it eats in your bag":`Can't be fed by hand (it eats ${dietWords(c)})`}</button>;
                  return <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    <div style={{color:"#9aab88",fontSize:11,letterSpacing:1}}>FEED</div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                      {opts.map(o=><button key={o.key} onClick={o.go}
                        style={{...btnBase,touchAction:"manipulation",flex:"1 1 45%",minHeight:36,fontSize:12,padding:"4px 8px"}}>
                        {o.icon} {o.label.charAt(0).toUpperCase()+o.label.slice(1)} <span style={{color:"#86efac"}}>×{o.n}</span></button>)}
                    </div></div>; })()}
                {uiState.where!=="out"&&lightMoveOf(c)&&(()=>{ const on=!!stateRef.current?.creatures.find(o=>o.id===c.id)?.lightOn;
                  return <button onClick={()=>toggleLight(c.id)} style={{...btnBase,touchAction:"manipulation",height:40,fontSize:13,border:"1.5px solid rgba(253,230,138,0.45)",color:"#fde68a"}}>
                    {on?"✨ Its light is on · put it out":`✨ Light the way (${moveById(lightMoveOf(c)).name})`}</button>; })()}
                {uiState.where==="out"&&vine.includes(c.id)&&(()=>{ const sNow=stateRef.current, out=foragersOf(sNow||{}).find(f=>f.id===c.id);
                  if(out) return <button onClick={()=>callBackForager(c.id)} disabled={!!out.fight||out.phase==="return"}
                    style={{...btnBase,touchAction:"manipulation",height:40,fontSize:13,opacity:out.fight||out.phase==="return"?0.45:1}}>
                    {out.fight?"⚠ In a fight! Go help it":out.phase==="return"?"Coming back to you…":out.bask?"☀️ Basking · call it back":"🐾 Out foraging · call it back"}</button>;
                  const why=sNow?canForage(sNow,c):"";
                  const fol=sNow?.trip?.follow, following=fol?.id===c.id, lm=lightMoveOf(c);
                  return <>
                  {following?<button onClick={stopFollow} style={{...btnBase,touchAction:"manipulation",height:40,fontSize:13,border:"1.5px solid rgba(253,230,138,0.45)",color:"#fde68a"}}>
                    {fol.light?"✨ Lighting the way":"👣 Following you"} · back in its pod</button>
                  :<div style={{display:"flex",gap:6}}>
                    <button onClick={()=>followMe(c.id,false)} style={{...btnBase,touchAction:"manipulation",flex:1,height:40,fontSize:13}}>👣 Follow me</button>
                    {lm&&<button onClick={()=>followMe(c.id,true)} style={{...btnBase,touchAction:"manipulation",flex:1.4,height:40,fontSize:13,border:"1.5px solid rgba(253,230,138,0.45)",color:"#fde68a"}}>✨ Light the way ({moveById(lm).name})</button>}
                  </div>}
                  <button onClick={()=>letOutToForage(c.id)} disabled={!!why}
                    style={{...btnBase,touchAction:"manipulation",height:40,fontSize:13,opacity:why?0.45:1,border:"1.5px solid rgba(167,243,208,0.45)",color:"#a7f3d0"}}>
                    {dietOf(c).sun?<>☀️ {why?`Let out to bask · ${why.toLowerCase()}`:"Let out to bask"}</>:<>🐾 {why?`Let out to forage · ${why.toLowerCase()}`:"Let out to forage"}</>}</button></>; })()}
                {uiState.where==="out"?(()=>{ const inBag=(uiState.bag||[]).includes(c.id);
                  const blocked=!uiState.atSwap||(inBag?vine.length>=VINE_MAX:((uiState.bag||[]).length>=BAG_MAX||vine.length<=1));
                  return <button onClick={()=>moveBetween(c.id)} disabled={blocked}
                    style={{...btnBase,touchAction:"manipulation",height:40,fontSize:13,opacity:blocked?0.45:1}}>
                    {!uiState.atSwap?(inBag?"In your bag · swap at a resting spot":"On your vine · swap at a resting spot"):inBag?(vine.length>=VINE_MAX?"Your vine is full":"Move to your vine"):((uiState.bag||[]).length>=BAG_MAX?"Your bag is full":vine.length<=1?"Your last one on the vine":"Move to your bag")}
                  </button>; })():
                <button onClick={()=>toggleVine(c.id)} disabled={!onVine&&vine.length>=VINE_MAX}
                  style={{...btnBase,touchAction:"manipulation",height:40,fontSize:13,opacity:!onVine&&vine.length>=VINE_MAX?0.45:1,background:onVine?"rgba(134,239,172,0.14)":btnBase.background,border:"1.5px solid "+(onVine?"rgba(134,239,172,0.5)":"rgba(200,230,160,0.2)")}}>
                  {onVine?"On your vine · tap to take off":vine.length>=VINE_MAX?"Your vine is full (6)":`Put on your vine (${vine.length}/${VINE_MAX})`}
                </button>}
                {uiState.where!=="out"&&(()=>{ const packed=(uiState.pack||[]).includes(c.id), full=!packed&&(uiState.pack||[]).length>=BAG_MAX; return(
                <button onClick={()=>togglePack(c.id)} disabled={full}
                  style={{...btnBase,touchAction:"manipulation",height:40,fontSize:13,opacity:full?0.45:1,background:packed?"rgba(251,191,36,0.14)":btnBase.background,border:"1.5px solid "+(packed?"rgba(251,191,36,0.5)":"rgba(200,230,160,0.2)")}}>
                  🎒 {packed?"In your bag next trip · tap to unpack":full?`Your bag is full (${BAG_MAX})`:`Take in your bag next trip (${(uiState.pack||[]).length}/${BAG_MAX})`}
                </button>); })()}
                </>}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Battle */}
      {battle&&(
        <BattleScreen key={battle.key}
          playerCreature={party[0]}
          wildCreature={battle.wild}
          foeBench={battle.foeBench||[]} joiners={battle.joiners||[]} onJoin={id=>battleRef.current?.joined?.add(id)}
          onCaughtMid={addCaught}
          intro={battle.how==="help"?`You jump in to help ${party[0]?.name}!`:battle.how==="chase"?`${party[0]?.name} runs at a wild ${speciesOf(battle.wild).name}!`:battle.how==="charge"?`A wild ${speciesOf(battle.wild).name} charges at you!`:battle.how==="dive"?`A wild ${speciesOf(battle.wild).name} dives at you from the tree!`:battle.how==="asleep"?`You sneak up on a sleeping wild ${speciesOf(battle.wild).name}. It wakes up drowsy!`:battle.how==="dead"?`The wild ${speciesOf(battle.wild).name} is playing dead… your first attack will miss it.`:battle.how==="stalk"?`A wild ${speciesOf(battle.wild).name} has been stalking you! It lunges out of the dark.`:battle.how==="dug"?`You dig a sleeping wild ${speciesOf(battle.wild).name} out of its burrow. It wakes up drowsy!`:battle.how==="rustle"?`A wild ${speciesOf(battle.wild).name} jumps out of the cover!`:battle.how==="found"?`You uncover a wild ${speciesOf(battle.wild).name} pupa!`:null}
          canCatch={vine.length<VINE_MAX||(uiState.bag||[]).length<BAG_MAX}
          pods={(()=>{ const empty=(uiState.pods||[]).filter(p=>p.creatureId==null); return empty.length?[{id:empty[0].id,label:"Pod",count:empty.length,fit:1,fitWord:""}]:[]; })()}
          onPodBroken={breakPod}
          biome={battle.biome}
          onEnd={handleBattleEnd}
          onCapture={handleBattleCapture}
          battleInventory={party}
          onSwapToFront={swapToFront}
          onSaveBattleHp={saveBattleHp}
        />
      )}

      {/* While you were away */}
      {/* (Dec 28) a newer version is ready: at most once every 12 hours */}
      {updateBanner&&update&&(
        <div style={{position:"fixed",left:"50%",transform:"translateX(-50%)",top:"max(10px, calc(env(safe-area-inset-top, 0px) + 6px))",zIndex:60,display:"flex",alignItems:"center",gap:10,background:"#141c10",border:"1.5px solid rgba(200,230,160,0.4)",borderRadius:12,padding:"10px 12px",boxShadow:"0 6px 18px rgba(0,0,0,0.5)",maxWidth:"calc(100vw - 24px)",fontFamily:"Georgia,serif"}}>
          <span style={{color:"#e3f5c8",fontSize:13}}>A new version of Homebase is ready</span>
          <button onClick={()=>{ lsSet("homebase-update-banner-at",Date.now()); reloadForUpdate(); }} style={{...btnBase,height:32,padding:"0 12px",fontSize:12,color:"#e3f5c8",cursor:"pointer",fontFamily:"Georgia,serif"}}>Reload</button>
          <button onClick={()=>{ lsSet("homebase-update-banner-at",Date.now()); setUpdateBanner(false); }} aria-label="Later" style={{background:"none",border:"none",color:"#94a3b8",fontSize:15,cursor:"pointer",padding:"0 2px"}}>✕</button>
        </div>
      )}
      {/* What's new: the changes since the version you had (or the last few days, from the pause screen) */}
      {whatsNew&&!awayReport&&(
        <div style={{position:"fixed",inset:0,zIndex:55,background:"rgba(0,0,0,0.6)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}} onClick={()=>setWhatsNew(null)}>
          <div data-scroll="" onClick={e=>e.stopPropagation()} style={{background:"#0e130c",border:"1px solid rgba(200,230,160,0.25)",borderRadius:14,padding:"16px 16px 12px",maxWidth:440,width:"100%",maxHeight:"75vh",overflowY:"auto",fontFamily:"Georgia,serif",display:"flex",flexDirection:"column",gap:10}}>
            <span style={{color:"#c8e6a0",fontSize:15,letterSpacing:"0.14em",textTransform:"uppercase"}}>📜 {whatsNew.title}</span>
            {whatsNew.notes.length?whatsNew.notes.map(n=>(
              <div key={n.id} style={{display:"flex",flexDirection:"column",gap:2,borderTop:"1px solid #1a2216",paddingTop:8}}>
                <span style={{color:"#6b7a5e",fontSize:10,letterSpacing:"0.06em"}}>{new Date(n.at).toLocaleString([], {weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</span>
                <span style={{color:"#dfe8d0",fontSize:13,lineHeight:1.45}}>{n.text}</span>
              </div>)):<span style={{color:"#8a9a7a",fontSize:13}}>{whatsNew.empty?"Couldn't load the notes just now.":"No changes in the last few days."}</span>}
            <button onClick={()=>setWhatsNew(null)} style={{...btnBase,height:36,marginTop:4,color:"#e3f5c8",cursor:"pointer",fontFamily:"Georgia,serif",fontSize:13}}>Close</button>
          </div>
        </div>
      )}
      {awayReport&&(
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.75)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
          <div style={{width:"100%",maxWidth:320,maxHeight:"calc(100dvh - 48px)",background:"#141414",border:"1px solid #2a3520",borderRadius:12,padding:"16px",display:"flex",flexDirection:"column",gap:10,boxSizing:"border-box"}}>
            <div style={{color:"#c8e6a0",fontSize:15,letterSpacing:"0.08em"}}>{awayReport.title||"While you were away"}</div>
            {awayReport.awayMs>=60000&&<div style={{color:"#6a7a5a",fontSize:12}}>{formatDuration(awayReport.awayMs)}</div>}
            {/* (Dec 13) the list scrolls; the button stays in view below it */}
            <div style={{overflowY:"auto",WebkitOverflowScrolling:"touch",minHeight:0,flex:"1 1 auto",display:"flex",flexDirection:"column",gap:8}}>
            {awayReport.lines.length
              ?awayReport.lines.map((l,i)=><div key={i} style={{color:"#cbd5c0",fontSize:13,lineHeight:1.5}}>• {l}</div>)
              :<div style={{color:"#cbd5c0",fontSize:13}}>All was quiet in your homebase.</div>}
            </div>
            <button onClick={()=>{ setAwayReport(null); if(reloadAfterReportRef.current&&updateRef.current) reloadForUpdate(); }} style={{marginTop:4,background:"rgba(200,230,160,0.14)",border:"1.5px solid rgba(200,230,160,0.4)",borderRadius:10,color:"#e3f5c8",fontFamily:"Georgia,serif",fontSize:14,padding:"10px",cursor:"pointer"}}>Continue</button>
          </div>
        </div>
      )}
    </div>
  );
}
