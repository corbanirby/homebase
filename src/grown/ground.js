// ─── The grown land's ground (Dec 17) ─────────────────────────────────────────
// From the Ground grower and Land grower tools (docs/concepts/ground-grower, land-grower):
// bedrock (B) under mineral soil (S) under topsoil (U, rotted leaves). Hills come from a seed and a
// long past of rain wears them into valleys, creeks and lakes; after that the ground runs one step a
// year next to the trees: wet and dry years, floods, fires, topsoil under trees, soil washing off
// bare slopes. One cell is one 32 px tile; the map is 120 x 90 tiles.
/* eslint-disable */
export const ground=(()=>{
const GW=120,GH=90,CS=32,N=GW*GH; // one cell = one 32 px tile
const GP={seed:7,hills:55,ridge:40,rough:45,rain:60};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
let EI,ED,LOGS=[],LC=null,BO=[],boGrid=new Map(),Gc,Sb,Uf,PT,B,S,U,K,GR,EB,ES,burnT,floodT,flooded,canopy,cover,F,acc,W2,LIT,R,BASE,edge,yr=0,yearR=1,yearKind='';
// ---- the rock underneath (Dec 17): the Piedmont's old rock comes in bands (gneiss and schist, some harder, some softer,
// running northeast) with a few bodies of granite pushed up into it. Granite weathers and wears down far more slowly, so over
// the land's long past it's left standing as domes and flat outcrops with thin soil (like Stone Mountain, Arabia and Panola),
// and where a creek crosses it, it can't cut down: it runs shallow over rock (a shoal). Soft bands wear into valleys.
// K: how easily the rock here wears away (granite 0.2, bands 0.7 to 1.3); granite also weathers into soil far more slowly (0.04); GR: granite dome shape, 0 outside granite
function hardRock(seed){const r=rng(seed*131+7),nz=noise2(r);K=new Float32Array(N);GR=new Float32Array(N);
  const pl=[],n=1+Math.floor(r()*3);for(let k=0;k<n;k++)pl.push({x:GW*(0.15+0.7*r()),y:GH*(0.15+0.7*r()),rx:GW*(0.08+0.12*r()),ry:GH*(0.1+0.12*r()),a:r()*Math.PI,o:r()*20});
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x;const band=Math.sin((x+y)*0.7/(GW/20)+nz(x/(GW/8),y/(GW/8))*2.2);K[i]=1+0.3*band;
    for(const p of pl){const dx=x-p.x,dy=y-p.y,u=dx*Math.cos(p.a)+dy*Math.sin(p.a),v=-dx*Math.sin(p.a)+dy*Math.cos(p.a);
      const d=Math.hypot(u/p.rx,v/p.ry),edge=1+0.35*nz(x/(GW/14)+p.o,y/(GW/14)+p.o);if(d<edge){GR[i]=Math.max(GR[i],1-(d/edge)**2);K[i]=0.2}}}}
function noise2(r){const g=[];const n=33;for(let i=0;i<n*n;i++)g.push(r()*2-1);return(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
  const a=g[((yi%n+n)%n)*n+((xi%n+n)%n)],b=g[((yi%n+n)%n)*n+(((xi+1)%n+n)%n)],c=g[(((yi+1)%n+n)%n)*n+((xi%n+n)%n)],d=g[(((yi+1)%n+n)%n)*n+(((xi+1)%n+n)%n)];return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}}
const H=i=>B[i]+S[i]+U[i];
// what water meets (Dec 17): the ground plus logs and boulders lying on it. Rain runs around them and drops its soil
// behind them (a log across a slope builds a little step of soil uphill); in a creek they back water up into a pool,
// and a logjam can turn the creek. A log rots lower, so its pool drains away in time.
let OB=null;const Hw=i=>B[i]+S[i]+U[i]+(OB?OB[i]:0);
function hAt(x,y){const xi=Math.max(0,Math.min(GW-2,Math.floor(x))),yi=Math.max(0,Math.min(GH-2,Math.floor(y))),fx=x-xi,fy=y-yi,i=yi*GW+xi;
  const a=Hw(i),b=Hw(i+1),c=Hw(i+GW),d=Hw(i+GW+1);return{h:a*(1-fx)*(1-fy)+b*fx*(1-fy)+c*(1-fx)*fy+d*fx*fy,gx:(b-a)*(1-fy)+(d-c)*fy,gy:(c-a)*(1-fx)+(d-b)*fx}}
function erode(i,amt){ // topsoil first, then soil, then rock (much harder); never below base level, never the border
  if(edge[i])return 0;amt=Math.min(amt,Math.max(0,H(i)-BASE));
  const fromU=Math.min(U[i],amt);U[i]-=fromU;amt-=fromU;
  const fromS=Math.min(S[i],amt);S[i]-=fromS;const rest=amt-fromS;if(rest>0){B[i]-=rest*0.12*K[i];return fromU*0.3+fromS+rest*0.12*K[i]*1.4}return fromU*0.3+fromS}
// (Dec 19: washed-off topsoil is mostly leaf rot, which rots on away rather than piling up as new soil; rock broken
// loose swells a little as it turns to soil. Before, both were counted whole, and over thousands of years that
// made soil from nothing that filled the valleys)
// rain drops run downhill, picking up soil where they speed up and dropping it where they slow;
// hold(i) says how well the ground there holds its soil (1 bare, near 0 under forest)
function rain(drops,hold){
  for(let k=0;k<drops;k++){let x=R()*(GW-2),y=R()*(GH-2),dx=0,dy=0,sp=1,w=1,sed=0;
    for(let life=0;life<40;life++){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,i=yi*GW+xi;const p=hAt(x,y);
      dx=dx*0.3-p.gx*0.7;dy=dy*0.3-p.gy*0.7;const l=Math.hypot(dx,dy);if(l<1e-6){dx=R()-.5;dy=R()-.5}else{dx/=l;dy/=l}
      x+=dx;y+=dy;if(x<0||y<0||x>=GW-1||y>=GH-1)break;
      const dh=hAt(x,y).h-p.h,cap=Math.max(-dh,0.0004)*sp*w*2.5;
      if(sed>cap||dh>0){const put=(dh>0?Math.min(dh,sed):(sed-cap)*0.3)*(GR[i]>0?0.25:1);sed-=put; /* (bare granite: most of the soil washes on over the smooth rock) */
        S[i]+=put*(1-fx)*(1-fy);S[i+1]+=put*fx*(1-fy);S[i+GW]+=put*(1-fx)*fy;S[i+GW+1]+=put*fx*fy}
      else{const want=Math.min((cap-sed)*0.12*hold(i),-dh);let got=0;
        for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const j=i+oy*GW+ox;if(j<0||j>=N)continue;got+=erode(j,want*(ox===0&&oy===0?0.36:0.08))}sed+=got}
      sp=Math.min(1.6,Math.sqrt(Math.max(0.01,sp*sp-dh*4)));w*=0.97}}}
function weather(W0){for(let i=0;i<N;i++){const w=W0*(GR[i]>0?0.04:K[i])*Math.exp(-S[i]/0.025);S[i]+=w;B[i]-=w*0.7}}
// soil creeps downhill: a little on every slope each year (frost, roots, animals), much faster where it's steep
// enough to slump. (Dec 19: the gentle part is new; without it every little hollow the rain left held a puddle)
function slide(){for(let y=1;y<GH-1;y++)for(let x=1;x<GW-1;x++){const i=y*GW+x;for(const j of [i+1,i+GW]){const d=H(i)-H(j);{const m=Math.min(Math.max(0,Math.abs(d)-0.012)*0.4+Math.abs(d)*0.0025,d>0?S[i]:S[j]);if(d>0){S[i]-=m;S[j]+=m}else{S[j]-=m;S[i]+=m}}}}}
// the long past: thousands of years squeezed into a few hundred rain steps, under a grassy, half-wooded cover
function past(steps){const hold=()=>1-0.55*0.85,W0=0.0005*(0.6+GP.rain/100*0.8)*(0.25+0.75*0.55);
  for(let s=0;s<steps;s++){rain(Math.round(GP.rain*14),hold);weather(W0);slide();if(s%5===4)incise(0.004);holdEdges();
    if(s===Math.floor(steps/2)||s===steps-30)carve()}}
// ---- the creek valleys (Dec 19) ----
// Over the hundred-thousand-plus years before the land's story starts, each creek cuts its bed down until its slope
// just balances the water it carries: steep where it's small, gentler downstream as it gathers water (the stream-
// power balance real rivers settle into, slope about k/sqrt(area)). This works that balanced bed out from each
// creek's outlet at the border upward and lowers the land to it; the banks slump in after the bed, so each creek
// sits in a V valley that widens with it. Granite doesn't cut (the creek drops over it). The live years after
// only keep the beds clear (see liveYear); the land's shape is from here.
function carve(){analyse();const k=0.006,bank=0.009,aMin=40;
  const rec=new Int32Array(N).fill(-1),order=[...Array(N).keys()].sort((a,b)=>F[a]-F[b]),nh=new Float32Array(N);for(let i=0;i<N;i++)nh[i]=H(i);
  for(let i=0;i<N;i++){if(edge[i])continue;const x=i%GW,y=(i/GW)|0;let bf=F[i];for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const j=(y+oy)*GW+x+ox;if(F[j]<bf){bf=F[j];rec[i]=j}}}
  const bed=new Uint8Array(N);
  for(const i of order){const r=rec[i];if(r<0||acc[i]<aMin||GR[i]>0)continue;const d=(r%GW!==i%GW&&((r/GW)|0)!==((i/GW)|0))?1.414:1;
    const z=nh[r]+d*k/Math.sqrt(acc[i]);if(z<nh[i]){nh[i]=Math.max(BASE,z);bed[i]=1}}
  const want=new Float32Array(N).fill(9);const sp=6;
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x;if(!bed[i])continue;
    for(let oy=-sp;oy<=sp;oy++)for(let ox=-sp;ox<=sp;ox++){const X=x+ox,Y=y+oy;if(X<0||Y<0||X>=GW||Y>=GH)continue;const j=Y*GW+X;const v=nh[i]+Math.hypot(ox,oy)*bank;if(v<want[j])want[j]=v}}
  for(let i=0;i<N;i++){if(edge[i]&&!bed[i])continue;const t=Math.min(nh[i],GR[i]>0?9:want[i]),cut=H(i)-t;if(cut<=0)continue;
    const fu=Math.min(U[i],cut);U[i]-=fu;const fs=Math.min(S[i],cut-fu);S[i]-=fs;B[i]-=cut-fu-fs}
  // keep a skin of soil on what was cut (it slumps back in from the banks)
  for(let i=0;i<N;i++)if(!GR[i]&&S[i]<0.01&&want[i]<9){const t=0.01-S[i];S[i]+=t;B[i]-=t}}
function newLand(o={}){Object.assign(GP,o);
  R=rng(GP.seed*7919+3);const nz=noise2(R);hardRock(GP.seed);B=new Float32Array(N);S=new Float32Array(N);U=new Float32Array(N);burnT=new Float32Array(N).fill(99);floodT=new Float32Array(N).fill(99);flooded=new Uint8Array(N);canopy=new Float32Array(N);cover=new Float32Array(N);yr=0;
  const amp=GP.hills/100,rough=GP.rough/100;
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){let h=0,f=1/40,a=1;for(let o=0;o<5;o++){h+=nz(x*f+o*7.3,y*f+o*3.1)*a;f*=2;a*=0.35+rough*0.3}
    const ridge=Math.exp(-Math.pow((y-GH*0.45+nz(x/30,9)*14)/(GH*0.22),2))*GP.ridge/100*0.9;
    B[y*GW+x]=0.35+h*amp*0.16+ridge*amp*0.32+GR[y*GW+x]*0.14*(0.5+amp);S[y*GW+x]=GR[y*GW+x]>0?0.002:0.06}
  BASE=9;for(let i=0;i<N;i++)BASE=Math.min(BASE,B[i]);edge=new Uint8Array(N);
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++)if(x<2||y<2||x>=GW-2||y>=GH-2)edge[y*GW+x]=1;EB=new Float32Array(N);ES=new Float32Array(N);for(let i=0;i<N;i++){EB[i]=B[i];ES[i]=S[i]};edgeIn();
  past(600);for(let i=0;i<N;i++)U[i]=0.0015;analyse();placeBoulders();initCover();}
// ---- one real year, next to the trees ----
// cover: trees' crowns (and their roots, under them) or grass; grass is gone for a few years after a fire
// ---- ground cover (Dec 17) ----
// Three layers on each tile, each 0 to 1. Gc: grass and herbs (broomsedge in the sun, the first thing on open ground,
// back within a couple of years after a fire). Sb: briars and shrubs (blackberry, sumac): they come in over about
// 10 to 15 years in sun or part shade, thicken at forest edges, are burned back by fire and shaded out as the canopy
// closes. Uf: the forest floor's own plants (dogwood, holly, ferns) that grow slowly in shade, more where it's moist.
// Briars grow in patches and are thickest at forest edges, in part shade; in full sun they're scattered.
// They hold soil, add to the topsoil, carry fire, keep pine seedlings (which need bare ground) from taking hold,
// and briar thickets slow you down.
// a new land starts as an open field: grass wherever it can grow, briars in patches, no forest floor yet
function patches(){PT=new Float32Array(N);const nz=noise2(rng(GP.seed*53+1));for(let y=0;y<GH;y++)for(let x=0;x<GW;x++)PT[y*GW+x]=Math.max(0,Math.min(1,0.35+nz(x/7,y/7)*0.9))}
function initCover(){Gc=new Float32Array(N);Sb=new Float32Array(N);Uf=new Float32Array(N);patches();
  for(let i=0;i<N;i++){const soil=S[i]+U[i];if(soil<0.006||isWater(i))continue;Gc[i]=0.8*Math.min(1,soil/0.03);Sb[i]=Math.max(0,PT[i]-0.55)*0.8}}
function coverYear(){const dry=yearR<0.7;
  for(let i=0;i<N;i++){const soil=S[i]+U[i];
    if(soil<0.006||F[i]-Hw(i)>0.0015||acc[i]>creekT()){Gc[i]*=0.6;Sb[i]*=0.6;Uf[i]*=0.6;continue}
    const light=1-0.85*canopy[i],moist=wetAt(i),thin=Math.min(1,soil/0.03);
    let tg=Math.max(0,Math.min(1,light*1.25-0.2))*(1-0.45*Sb[i])*thin,ts=Math.max(0,1-Math.abs(light-0.62)*2.2)*PT[i]*(0.5+0.5*moist)*thin,  /* briars: in patches, thickest at forest edges (part shade) */tu=Math.max(0,Math.min(1,(0.65-light)*1.8))*(0.45+0.55*moist)*thin;
    if(dry){tg*=0.7;tu*=0.85}
    Gc[i]+=(tg-Gc[i])*0.35;Sb[i]+=(ts-Sb[i])*(ts>Sb[i]?0.07:0.05);Uf[i]+=(tu-Uf[i])*0.04;
    if(burnT[i]===0){Gc[i]=Math.min(Gc[i],0.15);Sb[i]*=0.3;Uf[i]*=0.4}
    if(flooded[i]){Gc[i]*=0.7;Sb[i]*=0.75;Uf[i]*=0.8}}}
function grass(i){return Math.max(0.7*Gc[i],0.9*Sb[i],0.8*Uf[i],LC?0.6*LC[i]:0,S[i]+U[i]<0.006?0.1:0.15)}
// ---- this year's rain (Dec 17): most years near normal (about ±18%, like Atlanta's), a drought about one year
// in 12 (half the usual rain or less), a very wet year about one in 10 ----
function newYear(){const r=Math.random,g=Math.sqrt(-2*Math.log(r()+1e-9))*Math.cos(6.2832*r()),q=r();
  yearR=q<1/12?0.45+0.2*r():q<1/12+1/10?1.35+0.35*r():Math.max(0.7,Math.min(1.3,1+0.18*g));
  yearKind=yearR<0.7?'drought':yearR<0.88?'dry':yearR>1.3?'very wet':yearR>1.12?'wet':'';return yearR}
// a flood: in a very wet year creeks spill over the low ground beside them (their floodplain), the higher the
// water the wider; the water leaves fresh silt (new soil) behind, a few millimetres a flood (Dec 19: it was
// about a hundred times too much, and over thousands of years filled the valleys into swampy flats)
function flood(){flooded.fill(0);if(yearR<1.3)return 0;const depth=(yearR-1.25)*0.012,lvl=new Float32Array(N).fill(-9),dist=new Uint8Array(N),reach=3+Math.round((yearR-1.3)*35),q=[],cT=creekT(); // (spreads at most a few metres to about 20 m from the creek)
  for(let i=0;i<N;i++)if(acc[i]>cT*1.5){lvl[i]=Hw(i)+depth;q.push(i)}
  let n=0;for(let k=0;k<q.length;k++){const i=q[k],x=i%GW,y=(i/GW)|0;for(const [ox,oy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+ox,Y=y+oy;if(X<1||Y<1||X>=GW-1||Y>=GH-1)continue;const j=Y*GW+X;
    if(lvl[j]>-9||Hw(j)>=lvl[i]||dist[i]>=reach)continue;lvl[j]=lvl[i]-0.0004;dist[j]=dist[i]+1;q.push(j);flooded[j]=1;floodT[j]=0;n++;S[j]+=0.00002*Math.min(1,(lvl[i]-H(j))/depth)}}
  return n/N}
// (Dec 19: a log only backs water up a little: it seeps under and around it. At full height every fallen tree
// dammed its hollow, and over the centuries the land filled with shallow pools)
function obstacles(){OB=new Float32Array(N);
  for(const lg of LOGS){const st=lg.age/lg.life,h=lg.w*0.0003*(1-st*0.8)*0.3,n=Math.ceil(lg.len/16);
    for(let k=0;k<=n;k++){const i=cell(lg.x+Math.cos(lg.ang)*lg.len*k/n,lg.y+Math.sin(lg.ang)*lg.len*k/n);OB[i]=Math.max(OB[i],h)}}
  for(const b of BO){const i=cell(b.x,b.y);OB[i]=Math.max(OB[i],b.r*0.00015*(1-(b.sink||0)))}}
function liveYear(){obstacles();
  for(let i=0;i<N;i++){const g=grass(i);cover[i]=Math.max(canopy[i],g);
    // topsoil: fallen leaves and needles rot into dark topsoil; it builds under trees, much less under grass
    U[i]+=0.00012*canopy[i]+0.00003*Gc[i]+0.00006*(Sb[i]+Uf[i])+(LC?0.00008*LC[i]:0); /* (rotting logs too) */U[i]-=U[i]*0.02;burnT[i]=Math.min(99,burnT[i]+1);floodT[i]=Math.min(99,floodT[i]+1)}
  rain(Math.round(GP.rain*3*yearR),i=>Math.pow(1-cover[i],2)*0.9+0.004); // under forest almost nothing moves; burnt slopes wash
  weather(0.0005/150);                                              // rock turns to soil, at its real (slow) pace
  if(yr%5===0)incise(0.01,0,0);   /* creeks keep their beds clear: the soil that washes in is carried on (not the rock: that's far too slow to see) */
  slide();holdEdges();coverYear();boulderYear();yr++;if(yr%3===0)analyse();if(yr%20===0)emerge();}
// the map's border is where creeks leave the land for the river: it's held at its height, and whatever soil the water
// carries there is gone downstream. (Dec 17: before, soil piled up along the border year after year until it
// dammed the land and, after a few thousand wet years, flooded it into one lake)
// (Dec 19: where a creek leaves the map, the border follows the creek bed just inside it down, never up: as the
// creek cuts deeper, its outlet cuts with it, so the water keeps running off the map instead of backing up into flat pools; before,
// the border was held fixed, which made every creek end in a sill)
function edgeIn(){EI=new Int32Array(N);ED=new Float32Array(N);for(let i=0;i<N;i++)if(edge[i]){const x=i%GW,y=(i/GW)|0,j=Math.min(GH-3,Math.max(2,y))*GW+Math.min(GW-3,Math.max(2,x));EI[i]=j;ED[i]=H(i)-H(j)}}
function holdEdges(){if(!EI)edgeIn();const cT=creekT()*0.5;for(let i=0;i<N;i++)if(edge[i]){U[i]=0;S[i]=Math.min(S[i],ES[i]);B[i]=Math.min(B[i],EB[i]);
  if(!acc||acc[EI[i]]<cT){B[i]=EB[i];S[i]=ES[i];continue}                     // (only where a creek leaves; elsewhere the border stays put)
  const d=B[i]+S[i]-Math.min(EB[i]+ES[i],H(EI[i])+ED[i]);if(d>0){const fs=Math.min(S[i],d);S[i]-=fs;B[i]-=d-fs}}}
// ---- running water cutting its bed (Dec 19) ----
// Water in a creek erodes its bed in proportion to how much water there is and how steep the bed is (the "stream power"
// rule). Over the land's long past that deepens the valleys into a branching network draining the whole land to its
// border, instead of water pooling in flats; granite resists it. (In the real-pace years after it only clears soil
// from the beds; cutting rock is far too slow to see.) Still water in a pond doesn't cut; only its outlet does.
function incise(kc,rock=1,spread=3){analyse();const cut=new Float32Array(N);
  for(let y=1;y<GH-1;y++)for(let x=1;x<GW-1;x++){const i=y*GW+x;let best=-1,bf=F[i];
    for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const j=i+oy*GW+ox;if(F[j]<bf){bf=F[j];best=j}}
    if(best<0||F[i]-Hw(i)>1e-4)continue;const d=(best%GW!==x&&((best/GW)|0)!==y)?1.414:1,sl=(H(i)-H(best))/d;if(sl<=0||acc[i]<60)continue;
    cut[i]=Math.min(sl*0.5,kc*Math.sqrt(acc[i])*sl*(GR[i]>0?0.25:1))}
  // the banks follow the bed down (they slump in as it deepens), less the further from the creek, so a creek sits in a
  // V-shaped valley a few tiles wide rather than a one-tile slot
  const all=new Float32Array(N);for(let y=3;y<GH-3;y++)for(let x=3;x<GW-3;x++){const c=cut[y*GW+x];if(!c)continue;
    for(let oy=-spread;oy<=spread;oy++)for(let ox=-spread;ox<=spread;ox++){const r=Math.hypot(ox,oy);if(r>spread+0.5)continue;const j=(y+oy)*GW+x+ox;all[j]=Math.max(all[j],c*(1-r/(spread+1)))}}
  for(let i=0;i<N;i++)if(all[i]>0&&!edge[i]){const amt=Math.min(all[i],Math.max(0,H(i)-BASE));const fromS=Math.min(S[i],amt);S[i]-=fromS;B[i]-=(amt-fromS)*0.5*K[i]*rock}}

// ---- where water goes: lakes in hollows, flow to the lowest neighbour, creeks where enough gathers;
// rain falling on forest is partly drunk by the trees, so less reaches the creeks
function analyse(){
  F=new Float32Array(N);const done=new Uint8Array(N);const heap=[];
  const push=(i,h)=>{heap.push([h,i]);let c=heap.length-1;while(c>0){const p=(c-1)>>1;if(heap[p][0]<=heap[c][0])break;[heap[p],heap[c]]=[heap[c],heap[p]];c=p}};
  const pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let c=0;for(;;){const a=2*c+1,b=a+1;let m=c;if(a<heap.length&&heap[a][0]<heap[m][0])m=a;if(b<heap.length&&heap[b][0]<heap[m][0])m=b;if(m===c)break;[heap[m],heap[c]]=[heap[c],heap[m]];c=m}}return t};
  for(let x=0;x<GW;x++)for(const y of [0,GH-1]){const i=y*GW+x;F[i]=Hw(i);done[i]=1;push(i,F[i])}
  for(let y=1;y<GH-1;y++)for(const x of [0,GW-1]){const i=y*GW+x;F[i]=Hw(i);done[i]=1;push(i,F[i])}
  while(heap.length){const [h,i]=pop();const x=i%GW,y=(i/GW)|0;for(const [ox,oy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+ox,Y=y+oy;if(X<0||Y<0||X>=GW||Y>=GH)continue;const j=Y*GW+X;if(done[j])continue;done[j]=1;F[j]=Math.max(Hw(j),h+1e-6);push(j,F[j])}}
  acc=new Float32Array(N);for(let i=0;i<N;i++)acc[i]=1-0.35*canopy[i];const order=[...Array(N).keys()].sort((a,b)=>F[b]-F[a]);
  for(const i of order){const x=i%GW,y=(i/GW)|0;let best=-1,bh=F[i];for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){if(!ox&&!oy)continue;const X=x+ox,Y=y+oy;if(X<0||Y<0||X>=GW||Y>=GH)continue;const j=Y*GW+X;if(F[j]<bh){bh=F[j];best=j}}if(best>=0)acc[best]+=acc[i]}
  W2=new Float32Array(N);for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){let s2=0,n=0;for(let oy=-2;oy<=2;oy++)for(let ox=-2;ox<=2;ox++){const X=x+ox,Y=y+oy;if(X<0||Y<0||X>=GW||Y>=GH)continue;s2+=Math.log(Math.max(1,acc[Y*GW+X]));n++}W2[y*GW+x]=s2/n}
  LIT=new Float32Array(N);const sun=[0.0,0.55,0.83];
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x;const hx=(H(Math.min(i+1,y*GW+GW-1))-H(Math.max(i-1,y*GW)))*22,hy=(H(Math.min(i+GW,N-1))-H(Math.max(i-GW,0)))*22;
    const nl=Math.hypot(hx,hy,1);LIT[i]=Math.max(0,(-hx/nl)*sun[0]+(-hy/nl)*sun[1]+(1/nl)*sun[2])}}
const creekT=()=>260+(100-GP.rain)*4;
const cell=(wx,wy)=>Math.max(0,Math.min(GH-1,Math.floor(wy/CS)))*GW+Math.max(0,Math.min(GW-1,Math.floor(wx/CS)));
const isWater=i=>F[i]-Hw(i)>0.0015||acc[i]>creekT();
const wetAt=i=>Math.min(1,W2[i]/Math.log(60)*0.9+(isWater(i)?1:0));
// ---- what a spot offers a tree (Dec 17): pines take dry, thin, sunny ground; oaks want deeper, moister soil ----
function fit(sp,wx,wy){const i=cell(wx,wy);if(isWater(i))return 0;
  const wet=wetAt(i),d=S[i]+U[i],sun=Math.min(1,LIT[i]/0.9),deep=Math.min(1,d/0.05);
  if(d<0.006)return sp==='pine'?0.25:0.05;                                   // bare rock: a pine may root in a crack
  if(sp==='pine')return (1.2-0.8*wet)*(0.75+0.35*sun)*(0.7+0.3*deep);
  return (0.3+0.6*(1-1.6*(wet-0.55)**2))*(0.85+0.2*sun)*(0.45+0.55*deep)}  // (white oak: moist but well-drained slopes best, not soggy bottoms)
// how short of water a spot is this year (0 none, up to 1): dry years hit dry ridges hardest; creeksides and hollows keep water
function thirst(wx,wy){const i=cell(wx,wy);return Math.max(0,Math.min(1,(1-yearR)*1.9*(1.15-wetAt(i))))}
function setCanopy(trees){canopy.fill(0);for(const t of trees){if(t.dead>4)continue;const r=Math.max(1,t.R*0.9)/CS,cx=t.x/CS,cy=t.y/CS,v=t.dead?0.3:Math.min(1,0.3+t.H/80);
  for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(GH-1,Math.ceil(cy+r));y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(GW-1,Math.ceil(cx+r));x++)if(Math.hypot(x+.5-cx,y+.5-cy)<=r){const i=y*GW+x;canopy[i]=Math.max(canopy[i],v)}}}
function burn(wx,wy,r){const cx=wx/CS,cy=wy/CS,rr=r/CS;for(let y=0;y<GH;y++)for(let x=0;x<GW;x++)if(Math.hypot(x+.5-cx,y+.5-cy)<rr*(0.8+0.2*Math.sin(x*0.31+y*0.17)+0.2*Math.sin(x*0.13-y*0.37))){const i=y*GW+x;burnT[i]=0;U[i]*=0.4}}
// ---- drawing (view: both = soft shading, ledges where steep) ----
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const C={gran:hex('#b9b1a3'),granD:hex('#8e877b'),dry:hex('#a9a356'),grass:hex('#5f8f3c'),lush:hex('#3c6e2f'),mud:hex('#4f5a2c'),rock:hex('#8c8a84'),rockD:hex('#5f5d59'),water:hex('#3b74a8'),deep:hex('#24507e'),face:hex('#6b5638'),faceD:hex('#4a3a26'),litter:hex('#4d5426'),bare:hex('#8a7552'),sedge:hex('#b8a25a'),silt:hex('#9a8f6a'),ash:hex('#2e2a24')};
let ver=0;              // bumps whenever the ground's look changes
let look=null;          // per cell: colour after shading, level, water, steep
// Each cell's colour (soft shading from a sun in the south) and its ledge level; the renderer blends
// neighbouring cells' colours across each tile and draws cliff faces where a level steps down
// view (for the Land grower tool): 'both' is the game's look; 'wet', 'soil', 'top', 'sun' and 'rock' colour one thing
// how the height of the land is shown (Dec 19, being tried): shade (how strongly slopes are lit and shaded),
// tint (high ground paler and warmer, low ground deeper green), shadow (hills casting shadows from a low sun in the south)
const RELIEF={shade:0.9,tint:1,shadow:0,nw:1,steepT:0.7};   // (Corban chose D, Dec 19)   // nw: light from the upper left (north-west), as maps do, instead of from the south
let shadowArr=null,shadowVer=-1;
function castShadows(){const S2=new Float32Array(N),tanE=0.22,ex=22,dx=RELIEF.nw?-0.7071:0,dy=RELIEF.nw?-0.7071:1;   // a low sun: rays rise 0.22 for each tile across
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x,h0=H(i)*ex;let sh=0;
    for(let d=1;d<50;d++){const X=Math.round(x+dx*d),Y=Math.round(y+dy*d);if(X<0||Y<0||X>=GW||Y>=GH)break;const rise=H(Y*GW+X)*ex-(h0+d*tanE);if(rise>0){sh=Math.min(1,rise/0.4);break}}S2[i]=sh}
  return S2}
function cellLook(view='both'){
  if(look&&look.ver===ver&&look.view===view&&look.rk===JSON.stringify(RELIEF))return look;
  if(RELIEF.shadow&&shadowVer!==ver+(RELIEF.nw?0.5:0)){shadowArr=castShadows();shadowVer=ver+(RELIEF.nw?0.5:0)}
  const R3=new Float32Array(N*3),gc=new Float32Array(N),grav=new Float32Array(N),bedr=new Uint8Array(N),lv=new Uint8Array(N),wat=new Uint8Array(N),steep=new Uint8Array(N),gran=new Uint8Array(N);
  let mn=9,mx=-9;for(let i=0;i<N;i++){const h=H(i);if(h<mn)mn=h;if(h>mx)mx=h}
  const step=(mx-mn)/9,cT=creekT();
  const cb=(x,y)=>{let s=0,n=0;for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const X=x+ox,Y=y+oy;if(X<0||Y<0||X>=GW||Y>=GH)continue;s+=canopy[Y*GW+X];n++}return s/n};
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x;
    const hx=(H(Math.min(i+1,y*GW+GW-1))-H(Math.max(i-1,y*GW)))*22,hy=(H(Math.min(i+GW,N-1))-H(Math.max(i-GW,0)))*22;let lit=LIT[i];
    if(RELIEF.nw){const nl=Math.hypot(hx,hy,1);lit=Math.max(0,(hx*0.55+hy*0.55+0.63)/nl)/0.63*0.83}
    const lake=F[i]-Hw(i)>0.0015,creek=acc[i]>cT,wet=wetAt(i),soil=S[i]+U[i];
    let base;
    if(lake||creek){const dep=lake?Math.min(1,(F[i]-Hw(i))*60):Math.min(1,Math.log(acc[i]/cT)/3);base=mix(C.water,C.deep,dep);wat[i]=lake?2:1;if(!lake&&GR[i]>0&&S[i]<0.03)base=mix(base,C.gran,0.45)}
    else if(soil<0.006)base=GR[i]>0?mix(C.gran,C.granD,Math.min(1,(0.006-soil)/0.006*0.5)):mix(C.rock,C.rockD,Math.min(1,(0.006-soil)/0.006*0.6));
    else{base=wet>0.62?mix(C.lush,C.mud,(wet-0.62)/0.38*0.6):wet>0.3?mix(C.grass,C.lush,(wet-0.3)/0.32):mix(C.dry,C.grass,wet/0.3);
      base=mix(base,C.bare,Math.max(0,0.55-Gc[i]-Uf[i]*0.5)*(1-cb(x,y)));             // little grass: bare dirt
      if(Gc[i]>0.3&&wet<0.45)base=mix(base,C.sedge,(Gc[i]-0.3)*0.7*(1-wet/0.45));    // broomsedge: golden in dry, open ground
      base=mix(base,C.litter,Math.min(0.55,cb(x,y)*0.6));
      if(burnT[i]<6)base=mix(base,C.ash,(1-burnT[i]/6)*0.85);
      if(flooded[i])base=mix(C.water,base,0.35);else if(floodT[i]<3)base=mix(base,C.silt,(1-floodT[i]/3)*0.6)}
    if(GR[i]>0&&soil<0.006&&!lake&&!creek)gran[i]=1;
    // (Dec 19) a creek bed: where the creek has cut down through the soil, the fine soil is gone and the stones that
    // were in it stay behind (gravel and cobbles, more the deeper it has cut), and where it has cut through, bedrock
    if(creek&&!lake&&view==='both'){grav[i]=Math.max(0,Math.min(1,(0.07-soil)/0.05))*Math.min(1,Math.log(acc[i]/cT+1));if(soil<0.008)bedr[i]=1}
    if(!lake&&!creek&&soil>=0.006&&view==='both')gc[i]=Gc[i];
    if(view!=='both'){const vk=view==='wet'?wet:view==='soil'?Math.min(1,soil/0.09):view==='top'?Math.min(1,U[i]/0.006):view==='sun'?lit:0;
      if(view==='cover'){base=mix(mix(hex('#d9cfae'),hex('#c9b45a'),Gc[i]),mix(hex('#2f5a2a'),hex('#2f6f6a'),Uf[i]/(Sb[i]+Uf[i]+0.01)),Math.min(1,Sb[i]+Uf[i]));if(soil<0.006)base=C.rock}else
      base=view==='cover'?base:view==='rock'?(GR[i]>0?C.gran:mix(hex('#e3d3b0'),hex('#5a4632'),Math.min(1,Math.max(0,(1.3-K[i])/0.6)))):
        view==='wet'?mix(hex('#c9b27a'),hex('#1f5f8a'),vk):view==='sun'?mix(hex('#2a3550'),hex('#f2c55a'),vk):
        (view==='soil'&&soil<0.006)?C.rock:mix(hex('#d8c79a'),hex(view==='top'?'#2a1a0c':'#4b2f17'),vk)}
    let k=Math.max(0.6,1+(lit-0.83)*1.6*RELIEF.shade);
    if(RELIEF.tint&&view==='both'&&!lake&&!creek){const e=(H(i)-mn)/(mx-mn||1);base=mix(mix(base,hex('#2c5530'),(1-e)*0.5*RELIEF.tint),hex('#e2d6a2'),Math.max(0,e-0.45)*0.75*RELIEF.tint)}
    if(RELIEF.shadow&&shadowArr)k*=1-0.42*RELIEF.shadow*shadowArr[i];
    R3[i*3]=base[0]*k;R3[i*3+1]=base[1]*k;R3[i*3+2]=base[2]*k;
    lv[i]=Math.min(8,Math.floor((H(i)-mn)/step));steep[i]=Math.hypot(hx,hy)>RELIEF.steepT?1:0}
  look={ver,view,rk:JSON.stringify(RELIEF),R3,gc,grav,bedr,lv,wat,steep,gran,C};return look}
// ---- saving: the land as numbers (bedrock, soil, topsoil, fire and flood marks), base64 ----
const f2b=a=>{const u=new Uint8Array(a.buffer);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const b2f=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Float32Array(u.buffer)};

// ---- boulders (Dec 17) ----
// Granite weathers underground into rounded cores; where the soil around them washes away they're left on the surface:
// in clusters round the rim of an outcrop, loose on bare rock, on steep slopes where the soil is thin, and in creek
// beds over harder rock. Every 20 years a few more come out where the soil has worn thin.
// Each: x, y (world px, where it sits), r (half its width, px), kind ('granite' light and round, 'gneiss' darker, banded)
function slopeAt(i){const x=i%GW,y=(i/GW)|0;const hx=(H(Math.min(i+1,y*GW+GW-1))-H(Math.max(i-1,y*GW)))*22,hy=(H(Math.min(i+GW,N-1))-H(Math.max(i-GW,0)))*22;return Math.hypot(hx,hy)}
function boChance(i){if(edge[i]||F[i]-Hw(i)>0.0015)return 0;const soil=S[i]+U[i],creek=acc[i]>creekT(),st=slopeAt(i);
  if(GR[i]>0&&soil>=0.006&&soil<0.03)return 0.2;            // the rim of an outcrop
  if(GR[i]>0&&soil<0.006)return 0.025;                      // loose on bare granite
  if(creek&&soil<0.03&&K[i]<0.95)return 0.08;               // a creek bed over harder rock
  if(st>0.3&&soil<0.03)return 0.05;                         // a steep slope with thin soil
  return soil<0.02?0.01:0.0015}                             // the odd field stone
function addBoulder(r2,x,y,big){const i=cell(x,y),near=GR[i]>0||(x/CS>1&&GR[Math.max(0,i-1)]>0)||(GR[Math.min(N-1,i+1)]>0);
  const r=big?9+r2()*19:5+r2()*9;for(const b of boNear(x,y,60))if(Math.hypot(b.x-x,b.y-y)<(b.r+r)*0.85)return null;
  const b={id:BO.length?BO[BO.length-1].id+1:1,x:Math.round(x),y:Math.round(y),r:Math.round(r),kind:near||K[i]<0.95?'granite':'gneiss',seed:1+Math.floor(r2()*9998),s0:S[i]+U[i],sink:0};
  BO.push(b);const k=Math.floor(b.x/128)+','+Math.floor(b.y/128);let a=boGrid.get(k);if(!a)boGrid.set(k,a=[]);a.push(b);return b}
function boNear(x,y,rad){const out=[];for(let gy=Math.floor((y-rad)/128);gy<=Math.floor((y+rad)/128);gy++)for(let gx=Math.floor((x-rad)/128);gx<=Math.floor((x+rad)/128);gx++){const a=boGrid.get(gx+','+gy);if(a)out.push(...a)}return out}
function cluster(r2,i){const x=(i%GW+r2())*CS,y=(((i/GW)|0)+r2())*CS,n=GR[i]>0?1+Math.floor(r2()*3):1;
  const first=addBoulder(r2,x,y,true);if(!first)return;for(let k=1;k<n;k++){const a=r2()*6.28,d=first.r+10+r2()*14;addBoulder(r2,x+Math.cos(a)*d,y+Math.sin(a)*d*0.8,r2()<0.4)}}
function placeBoulders(){BO=[];boGrid=new Map();const r2=rng(GP.seed*977+5);for(let i=0;i<N;i++){const p=boChance(i);if(p&&r2()<p)cluster(r2,i)}ver++}
function emerge(){const r2=rng(GP.seed*31+yr);for(let k=0;k<40;k++){const i=Math.floor(r2()*N);if(S[i]+U[i]<0.02&&r2()<boChance(i)*0.5&&!boNear((i%GW+.5)*CS,(((i/GW)|0)+.5)*CS,40).length)cluster(r2,i)}}
function regrid(){boGrid=new Map();for(const b of BO){const k=Math.floor(b.x/128)+','+Math.floor(b.y/128);let a=boGrid.get(k);if(!a)boGrid.set(k,a=[]);a.push(b)}}
// ---- boulders over time (Corban, Dec 17: "have all the boulder changes") ----
// A boulder barely wears (granite loses a few millimetres in a thousand years), but over centuries:
// soil piling up round it (at the foot of a slope) sinks it and in the end buries it, and soil washing away
// uncovers it again; on a steep slope, once the soil under it washes out, it can roll down until the ground
// flattens (more often in a wet year); a creek in flood shifts small stones in its bed downstream; and the roots
// of a big tree growing over one work into its cracks until it splits in two.
let boEvents=[];
function boulderYear(){const r2=rng(GP.seed*7+yr*131),ev={rolled:0,shifted:0,split:0,buried:0};let moved=false;
  for(const b of [...BO]){const i=cell(b.x,b.y),soil=S[i]+U[i];
    // sinking and coming back out as soil piles up or washes away
    b.sink=Math.max(0,Math.min(1,(soil-b.s0)/(b.r*0.0025)));
    if(b.sink>0.9){BO.splice(BO.indexOf(b),1);ev.buried++;moved=true;continue}
    // rolling down a steep slope once it's undercut
    const st=slopeAt(i);
    if(st>0.45&&soil<b.s0+0.004&&r2()<0.0015*(st-0.45)*10*(yearR>1.2?3:1)){
      let x=b.x,y=b.y;for(let k=0;k<8;k++){const j=cell(x,y),cx=j%GW,cy=(j/GW)|0;let best=-1,bh=H(j);
        for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const X=cx+ox,Y=cy+oy;if(X<2||Y<2||X>=GW-2||Y>=GH-2)continue;const q=Y*GW+X;if(H(q)<bh){bh=H(q);best=q}}
        if(best<0||F[best]-Hw(best)>0.0015)break;x=(best%GW+0.2+0.6*r2())*CS;y=(((best/GW)|0)+0.2+0.6*r2())*CS;if(slopeAt(best)<0.2)break}
      if(x!==b.x||y!==b.y){b.x=Math.round(x);b.y=Math.round(y);const j=cell(x,y);b.s0=S[j]+U[j];ev.rolled++;moved=true}}
    // a creek undercutting its bank: a boulder beside it slides in now and then (more in a wet year)
    {const cx=i%GW,cy=(i/GW)|0;if(acc[i]<=creekT()&&r2()<0.004*(yearR>1.2?3:1))for(const [ox,oy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=cx+ox,Y=cy+oy;if(X<2||Y<2||X>=GW-2||Y>=GH-2)continue;const q=Y*GW+X;
      if(acc[q]>creekT()&&F[q]-Hw(q)<=0.0015){b.x=Math.round((X+0.2+0.6*r2())*CS);b.y=Math.round((Y+0.2+0.6*r2())*CS);b.s0=S[q]+U[q];ev.rolled++;moved=true;break}}}
    // a flood shifting small stones down the creek bed
    if(b.r<13&&(flooded[i]||acc[i]>creekT())&&yearR>1.3&&r2()<0.3){let j=i;for(let k=0;k<1+Math.floor(r2()*3);k++){const cx=j%GW,cy=(j/GW)|0;let best=-1,bf=F[j];
        for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const X=cx+ox,Y=cy+oy;if(X<2||Y<2||X>=GW-2||Y>=GH-2)continue;const q=Y*GW+X;if(F[q]<bf){bf=F[q];best=q}}if(best<0)break;j=best}
      if(j!==i){b.x=Math.round((j%GW+0.2+0.6*r2())*CS);b.y=Math.round((((j/GW)|0)+0.2+0.6*r2())*CS);b.s0=S[j]+U[j];ev.shifted++;moved=true}}
    // a big tree's roots splitting it
    if(b.r>=10&&canopy[i]>0.8&&r2()<0.0012){const a=r2()*3.14,nr=Math.max(5,Math.round(b.r*0.72)),dx=Math.cos(a)*nr*0.75,dy=Math.sin(a)*nr*0.5;
      b.r=nr;b.x=Math.round(b.x-dx);b.y=Math.round(b.y-dy);
      BO.push({id:BO.reduce((m,o)=>Math.max(m,o.id),0)+1,x:Math.round(b.x+dx*2),y:Math.round(b.y+dy*2),r:nr,kind:b.kind,seed:(b.seed*31+7)%9999+1,s0:b.s0,sink:b.sink});ev.split++;moved=true}}
  if(moved){regrid();ver++}
  boEvents=[];if(ev.rolled)boEvents.push(ev.rolled>1?`${ev.rolled} boulders rolled down a slope`:'a boulder rolled down a slope');
  if(ev.shifted)boEvents.push(`the flood shifted ${ev.shifted} stone${ev.shifted>1?'s':''} down the creek`);
  if(ev.split)boEvents.push(ev.split>1?`tree roots split ${ev.split} boulders`:'tree roots split a boulder');
  if(ev.buried)boEvents.push(ev.buried>1?`${ev.buried} boulders were buried by soil`:'a boulder was buried by soil')}
function clearBoulders(c,r,rad){const x0=(c+0.5)*CS,y0=(r+1)*CS;BO=BO.filter(b=>Math.hypot(b.x-x0,b.y-y0)>rad);boGrid=new Map();for(const b of BO){const k=Math.floor(b.x/128)+','+Math.floor(b.y/128);let a=boGrid.get(k);if(!a)boGrid.set(k,a=[]);a.push(b)}ver++}
// you bump into a boulder's base (an oval a little flatter than it is wide)
const boulderHit=(px,py)=>boNear(px,py,40).some(b=>b.sink<0.6&&((px-b.x)/(b.r*0.9*(1-b.sink*0.5)))**2+((py-b.y+b.r*0.15)/(b.r*0.5*(1-b.sink*0.5)))**2<1);
const boulderAt=(x,y,pad=4)=>boNear(x,y,40+pad).some(b=>Math.hypot(b.x-x,(b.y-y)*1.4)<b.r+pad);
function save(){return{v:1,BO,Gc:f2b(Gc),Sb:f2b(Sb),Uf:f2b(Uf),GP:{...GP},yr,BASE,B:f2b(B),S:f2b(S),U:f2b(U),burnT:f2b(burnT),floodT:f2b(floodT)}}
function load(o){if(!o||o.v!==1)return false;Object.assign(GP,o.GP);hardRock(GP.seed);R=rng(GP.seed*7919+3+(o.yr||0));yr=o.yr||0;BASE=o.BASE;
  B=b2f(o.B);S=b2f(o.S);U=b2f(o.U);burnT=b2f(o.burnT);floodT=b2f(o.floodT);flooded=new Uint8Array(N);canopy=new Float32Array(N);cover=new Float32Array(N);
  edge=new Uint8Array(N);for(let y=0;y<GH;y++)for(let x=0;x<GW;x++)if(x<2||y<2||x>=GW-2||y>=GH-2)edge[y*GW+x]=1;EB=new Float32Array(N);ES=new Float32Array(N);for(let i=0;i<N;i++){EB[i]=B[i];ES[i]=S[i]};edgeIn();
  analyse();if(o.Gc){Gc=b2f(o.Gc);Sb=b2f(o.Sb);Uf=b2f(o.Uf);patches()}else initCover();if(o.BO){BO=[];boGrid=new Map();for(const b of o.BO){if(b.s0==null){const j=cell(b.x,b.y);b.s0=S[j]+U[j];b.sink=0}BO.push(b);const k=Math.floor(b.x/128)+','+Math.floor(b.y/128);let a=boGrid.get(k);if(!a)boGrid.set(k,a=[]);a.push(b)}}else placeBoulders();ver++;return true}
const lakeAt=(col,row)=>{const x=Math.floor(col),y=Math.floor(row);if(x<0||y<0||x>=GW||y>=GH)return true;const i=y*GW+x;return F[i]-Hw(i)>0.0015};
const creekAt=(col,row)=>{const x=Math.floor(col),y=Math.floor(row);if(x<0||y<0||x>=GW||y>=GH)return false;const i=y*GW+x;return acc[i]>creekT()||!!flooded[i]};
// a dry, open spot near the middle for the door
function doorSpot(){let best=null,bs=-1;for(let y=8;y<GH-8;y++)for(let x=8;x<GW-8;x++){const i=y*GW+x;if(isWater(i)||S[i]+U[i]<0.006)continue;
  const d=Math.hypot(x-GW/2,y-GH/2),sc=1/(1+d)*(1-wetAt(i)*0.5);if(sc>bs){bs=sc;best={c:x,r:y}}}return best||{c:GW>>1,r:GH>>1}}
return {GW,GH,CS,N,newLand(o){newLand(o);ver++},liveYear(){liveYear();ver++},newYear,flood,thirst,setCanopy,fit,burn:(x,y,r)=>{burn(x,y,r);ver++},
  get yearKind(){return yearKind},get yearR(){return yearR},inFlood:(wx,wy)=>!!flooded[cell(wx,wy)],okSpot:(wx,wy)=>{const i=cell(wx,wy);return !boulderAt(wx,wy)&&!isWater(i)&&S[i]+U[i]>=0.006},
  cellLook,RELIEF,bump(){ver++},diag(){let mn=9,mx=-9,g=0,sS=0,sU=0,sB=0,ob=0;for(let y=1;y<GH-1;y++)for(let x=1;x<GW-1;x++){const i=y*GW+x,h=H(i);mn=Math.min(mn,h);mx=Math.max(mx,h);g+=Math.hypot(H(i+1)-H(i-1),H(i+GW)-H(i-GW));sS+=S[i];sU+=U[i];sB+=B[i];ob+=OB?OB[i]:0}const n=(GW-2)*(GH-2);return{relief:(mx-mn).toFixed(4),grad:(g/n*1000).toFixed(3),S:(sS/n).toFixed(4),U:(sU/n).toFixed(4),B:(sB/n).toFixed(4),OB:(ob/n*1000).toFixed(3)}},get ver(){return ver},get boulders(){return BO},
  // logs on each tile (Dec 17): they hold soil and rot into topsoil
  setLogs(logs){LOGS=logs;LC=new Float32Array(N);for(const lg of logs){const n=Math.ceil(lg.len/16);for(let k=0;k<=n;k++){const x=lg.x+Math.cos(lg.ang)*lg.len*k/n,y=lg.y+Math.sin(lg.ang)*lg.len*k/n;const i=cell(x,y);LC[i]=Math.min(1,LC[i]+0.5)}}},
  // roots tipped up by a falling tree: bare soil, where pine seed can take hold
  bareSoil(wx,wy){const c=Math.floor(wx/CS),r=Math.floor(wy/CS);for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++){if(x<0||y<0||x>=GW||y>=GH)continue;const i=y*GW+x;Gc[i]*=0.2;Sb[i]*=0.2;Uf[i]*=0.3}ver++},get boulderEvents(){return boEvents},plantCell:(c,r)=>{const i=r*GW+c;if(S[i]+U[i]<0.006||isWater(i)||Sb[i]+Uf[i]<0.12)return null;return{s:Sb[i],u:Uf[i],wet:wetAt(i)}},coverAt:(wx,wy)=>{const i=cell(wx,wy);return{g:Gc[i],s:Sb[i],u:Uf[i]}},briarAt:(col,row)=>{const x=Math.floor(col),y=Math.floor(row);if(x<0||y<0||x>=GW||y>=GH)return false;return Sb[y*GW+x]>0.55},boNear,boulderHit,boulderAt,clearBoulders,rockSpot:()=>{for(let i=0;i<N;i++)if(GR[i]>0.6&&S[i]+U[i]<0.006)return{c:i%GW,r:(i/GW)|0};return null},save,load,lakeAt,creekAt,doorSpot,get yr(){return yr},get ready(){return !!B}};
})();
