// ─── Tree art for the grown land (Dec 17) ─────────────────────────────────────
// The tree grower (docs/concepts/tree-grower) as a module: each tree is grown branch by branch
// (space colonization for oaks, a straight leader for pines) and painted at the size its
// simulation says (height, crown width, crown base, lean), on the same 192 × 256 canvas as the
// painted trees. Copied from the tool; the tool's sliders are gone and P is set per tree.
/* eslint-disable */
let artVersion = 0;
export const ART_W = 384, ART_H = 256, ART_GY = 246;
const P={sun:15,stamps:1,species:'custom',seed:7,age:100,height:58,width:160,crownH:165,lean:10,light:-25,gravity:35,density:55,gaps:30,leaf:6,roots:5,dead:1,pods:3,podsPer:3,hollow:1,hue:0,bark:0};
// Species presets (Dec 17): how each grows and what it's made of. Palettes measured from the game's painted trees.
const SPEC={
 oak:{name:'White oak',mode:'colonize',groups:1,leafStyle:'clump',barkStyle:'ridged',rs:2.5,flare:2.4,rootW:1.8,clumpP:0.5,clumpRad:1.4,contrast:1.5,
  leaf:['#2b352a','#36422e','#434e32','#545e36','#6e7539','#908b40','#b2aa49'],bark:['#262727','#403631','#544339','#6d5646','#947862','#ad9278'],
  set:{height:62,width:156,crownH:165,lean:4,light:-15,gravity:26,density:58,gaps:22,leaf:8,roots:5,dead:1,pods:0,podsPer:1,hue:0,bark:0,hollow:0},
  rand:{height:[45,80],width:[130,180],crownH:[140,180],lean:[-14,14],light:[-30,30],gravity:[12,42],density:[40,75],gaps:[10,40],leaf:[7,9],roots:[3,7],dead:[0,2]}},
 pine:{name:'Loblolly pine',mode:'leader',leafStyle:'tuft',barkStyle:'plated',rs:1.7,flare:0.25,
  leaf:['#2b312a','#363d2e','#414933','#505633','#5f6237','#7b763e','#948f4a'],bark:['#272925','#3d3632','#4f433b','#6b5647','#82655b','#9d826b'],
  set:{height:140,width:104,crownH:88,lean:3,light:-10,gravity:22,density:55,gaps:14,leaf:5,roots:0,dead:1,pods:0,podsPer:1,hue:0,bark:0,hollow:0},
  rand:{height:[110,165],width:[80,140],crownH:[60,110],lean:[-10,10],light:[-25,25],gravity:[8,40],density:[35,80],gaps:[0,35],leaf:[4,6],roots:[0,0],dead:[0,3]}}};
const sp=()=>SPEC[P.species]||null;
// Bark textures (Dec 17): light and dark of the painted trunks, with their side lighting taken out, wrapped round each branch
const BARKTEX={"oak":{"w":19,"h":34,"d":[-0.15,-0.17,-0.05,-0.05,0.02,-0.04,-0.02,-0.1,-0.08,0.12,0.01,0.0,0.13,0.24,0.09,0.14,0.01,-0.27,-0.31,-0.15,-0.17,-0.05,-0.05,-0.02,-0.04,-0.02,-0.05,-0.01,0.12,0.13,-0.02,0.2,0.36,0.33,0.02,0.1,-0.15,-0.31,-0.15,-0.17,-0.05,-0.03,-0.02,0.02,-0.02,0.01,0.05,-0.09,0.13,0.01,0.12,0.24,0.33,0.03,0.01,-0.09,-0.31,-0.15,-0.17,-0.03,-0.05,-0.02,-0.02,0.03,0.07,-0.08,-0.03,0.0,-0.02,0.1,0.42,0.33,0.08,0.04,-0.21,-0.31,-0.15,-0.17,0.0,0.01,-0.02,0.11,0.12,0.01,0.12,-0.03,-0.01,-0.06,0.05,0.33,0.25,0.09,0.1,-0.02,-0.25,-0.15,-0.17,-0.1,-0.09,-0.02,0.06,0.03,-0.05,-0.08,-0.03,0.02,-0.01,0.05,-1.0,0.18,0.08,0.01,-0.02,-0.27,-0.15,-0.17,0.0,0.01,0.02,0.02,-0.02,-0.1,0.05,-0.03,0.05,0.01,0.09,-1.0,0.2,0.12,0.02,-0.09,-0.21,-0.15,-0.17,0.0,-0.03,-0.02,0.02,-0.02,0.07,0.05,0.12,0.05,0.02,0.14,-1.0,0.21,0.12,0.1,-0.02,-0.21,-0.15,-0.17,0.0,0.01,-0.06,0.02,-0.02,-0.05,0.12,0.04,0.08,0.23,0.25,0.42,0.34,0.12,-0.07,-0.02,-0.17,-0.15,-0.17,0.0,-0.03,-0.08,0.02,-0.02,0.07,0.29,0.04,0.12,0.22,0.29,0.24,0.33,0.15,0.1,-0.02,-0.17,-0.15,-0.17,0.0,-0.05,-0.08,0.02,-0.02,-0.05,0.12,0.21,0.08,0.04,0.24,0.24,0.39,0.17,-0.07,0.06,-0.17,-0.15,-0.17,-0.03,-0.03,0.07,0.06,-0.02,-0.27,0.12,0.12,0.06,0.04,0.21,0.4,0.25,0.15,-0.07,0.06,-0.17,-0.15,-0.17,0.05,0.05,0.07,0.11,-0.06,0.01,-0.08,0.04,-0.11,0.06,0.2,0.31,0.33,0.17,-0.04,0.06,-0.21,-0.15,-0.17,-0.03,-0.09,0.02,-0.04,-0.02,-0.05,-0.01,0.04,0.08,0.06,0.16,0.26,0.02,0.14,-0.05,-0.09,-0.08,-0.15,-0.17,-0.03,-0.03,-0.02,0.02,-0.06,0.07,0.12,0.12,0.07,0.04,0.06,-0.02,-0.91,0.14,-0.02,0.06,-0.08,0.08,0.07,0.0,0.01,-0.02,0.11,0.12,0.07,0.12,0.14,0.09,0.06,-0.2,0.14,0.09,-0.1,-0.02,0.15,-0.08,0.08,0.1,0.0,0.01,0.02,0.06,-0.1,0.01,0.12,0.04,0.1,0.06,0.11,0.24,-0.0,0.12,0.02,-0.02,0.09,0.08,0.1,0.05,0.05,0.11,0.11,-0.06,0.15,0.05,0.04,0.08,0.04,0.18,-0.03,0.05,0.14,0.06,-0.01,0.17,0.08,0.1,0.09,0.1,0.11,0.11,-0.02,0.07,0.05,0.04,0.06,0.02,0.13,0.24,-0.22,0.17,0.1,0.06,0.24,0.08,0.15,0.0,0.1,0.07,0.11,-0.02,0.07,0.05,0.04,0.13,0.02,0.13,0.12,-0.0,0.16,0.1,0.06,0.17,0.03,0.1,0.0,0.1,0.16,0.06,-0.02,0.07,0.05,-0.09,-0.04,0.02,-0.07,0.19,0.17,0.17,0.1,0.06,0.09,0.03,0.1,0.09,0.14,0.22,0.06,-0.02,0.07,0.05,0.04,-0.04,0.06,-0.07,0.24,0.17,0.17,0.1,0.15,0.09,0.03,0.1,0.05,0.05,0.16,-0.14,0.03,-0.05,0.05,0.12,0.03,-0.18,-0.12,0.24,-0.0,0.09,0.08,0.06,0.24,0.03,0.19,0.05,0.05,-0.08,0.02,-0.02,-0.05,-0.01,0.12,0.01,0.02,-0.16,-0.14,-0.22,0.03,0.04,0.16,0.24,0.08,0.19,0.0,0.01,0.07,-0.04,-0.12,-0.23,-0.22,-0.03,-0.02,0.01,-0.21,-0.15,-0.28,0.02,0.01,0.15,0.24,0.08,0.1,0.0,0.01,0.07,-0.08,-0.02,-0.1,-0.13,-0.09,0.13,-0.02,-0.3,-0.17,-0.37,-0.07,-0.05,0.1,0.09,0.03,0.15,-0.03,-0.03,0.07,-0.08,0.03,-0.05,-0.08,-0.03,0.13,-0.05,-0.27,-0.23,-0.37,0.05,-0.09,0.04,-0.03,0.03,0.07,-0.1,0.01,0.07,-0.08,-0.06,-0.15,-0.17,-0.09,-0.05,-0.05,-0.23,-0.23,-0.37,-0.16,-0.11,-0.02,0.17,0.24,0.07,0.0,-0.03,0.02,-0.14,0.03,0.07,-0.01,-0.03,-0.11,-0.1,-0.26,-0.26,-0.22,-0.32,0.1,-0.01,0.42,0.24,0.19,0.05,-0.03,-0.06,-0.14,0.07,0.15,-0.01,-0.09,-0.04,-0.1,-0.2,-0.23,-0.15,-0.32,0.1,-0.02,0.33,0.26,0.19,0.0,0.1,-0.12,-0.08,0.12,-0.05,-0.08,-0.25,-0.24,0.06,-0.18,0.0,-0.42,-0.32,-0.07,-0.04,0.24,0.26,0.19,0.05,0.01,-0.18,-0.02,0.07,0.22,-0.13,-0.15,-0.24,-0.03,-0.21,-0.17,-0.08,-0.57,-0.14,-0.02,0.21,0.26,0.15,0.0,-0.05,-0.24,-0.08,0.07,0.07,-0.17,-0.25,-0.33,-0.18,-0.23,-0.17,-0.08,-0.57,-0.26,-0.02,0.19,0.26,0.15,0.0,-0.21,-0.24,-0.08,0.07,0.07,-0.22,-0.29,-0.38,-0.3,-0.13,-0.11,-0.33,-0.41,-0.26,-0.09,0.15]},"pine":{"w":9,"h":65,"d":[-0.01,0.06,0.2,-0.05,0.11,0.17,0.01,-0.19,-1.0,-0.01,-0.02,-0.02,0.06,-0.0,0.08,0.02,-0.19,-1.0,0.02,0.06,0.2,0.06,0.01,0.08,0.01,-0.19,-1.0,0.02,0.06,0.31,0.06,-0.01,-0.06,-0.01,-0.07,-1.0,0.02,-0.02,0.44,0.06,-0.01,-0.06,0.01,-0.07,-1.0,-0.01,-0.02,0.04,0.06,0.01,0.08,0.01,-0.07,-1.0,-0.01,-0.02,-0.02,-0.05,0.11,0.06,0.02,-0.19,-1.0,0.02,-0.02,0.2,-0.14,0.11,0.06,0.05,-0.33,-1.0,0.02,-0.02,0.11,-0.14,0.11,0.06,-0.02,-0.33,-1.0,-0.01,-0.02,0.11,-0.05,0.01,0.17,-0.02,-0.19,-1.0,-0.01,0.06,-0.03,0.19,-0.27,-0.32,0.03,0.12,-1.0,0.02,0.04,-0.03,-0.05,0.01,0.07,0.05,0.03,-1.0,0.02,0.04,-0.03,-0.05,-0.01,0.06,-0.02,-0.07,-1.0,0.02,-0.02,0.2,-0.14,0.11,0.17,0.11,0.19,-1.0,-0.01,0.06,0.11,0.06,-0.01,0.06,0.1,-0.07,-1.0,-0.01,0.06,-0.02,0.06,0.11,0.06,0.1,0.17,0.23,0.02,0.04,-0.02,0.06,-0.01,0.17,0.07,0.14,0.23,-0.01,0.04,-0.02,-0.05,0.21,0.04,0.03,-0.07,0.41,-0.01,0.04,-0.02,-0.05,-0.05,-0.03,0.02,0.09,0.11,-0.01,0.04,-0.02,-0.05,-0.15,-0.19,-0.08,-0.0,0.38,0.02,0.06,0.11,-0.14,-0.21,-0.14,-0.11,-0.0,0.23,-0.01,-0.03,0.11,0.06,-0.27,-0.19,-0.1,-0.0,0.11,-0.01,-0.03,0.04,-0.05,-0.14,-0.09,-0.09,-0.07,0.36,-0.01,-0.03,-0.02,-0.05,-0.01,-0.06,-0.08,0.03,0.11,-0.01,-0.03,-0.14,-0.05,-0.15,-0.06,-0.06,0.03,0.11,-0.01,-0.02,-0.02,-0.05,-0.02,-0.01,-0.06,0.03,0.39,0.02,0.06,-0.1,0.19,-0.15,-0.19,-0.04,0.06,0.11,0.02,-0.02,-0.1,0.06,-0.0,0.07,0.03,-0.07,0.42,-0.01,0.04,-0.1,0.19,0.03,0.06,-0.01,-0.07,0.39,0.02,-0.03,0.11,-0.05,0.21,0.17,0.0,0.09,0.11,0.02,-0.03,-0.02,0.06,-0.15,-0.06,-0.0,0.08,0.23,-0.01,-0.02,0.11,0.32,-0.15,-0.19,-0.01,-0.07,0.4,-0.01,0.04,-0.1,0.06,0.04,0.08,-0.13,0.08,0.11,-0.01,0.04,-0.1,0.19,-0.01,-0.06,0.03,-0.07,0.45,-0.05,0.04,0.11,-0.05,0.11,0.17,0.07,0.14,0.23,-0.01,0.04,0.04,0.06,0.11,0.06,0.07,0.03,0.44,-0.01,0.06,-0.02,0.06,0.01,0.12,0.1,-0.07,0.44,0.02,-0.03,0.2,0.06,-0.03,0.09,0.07,0.12,0.11,0.02,-0.02,-0.1,-0.05,0.11,0.06,0.01,-0.07,0.42,-0.01,-0.02,0.11,0.06,-0.01,0.04,-0.25,0.09,0.46,-0.01,-0.02,-0.02,0.06,-0.15,-0.19,-0.13,0.13,0.34,-0.01,-0.02,-0.1,0.06,-0.15,-0.19,0.03,0.03,0.34,0.02,-0.02,-0.02,-0.05,0.11,0.06,-0.02,0.11,0.23,-0.01,-0.02,-0.02,-0.05,0.11,0.06,0.04,-0.19,0.48,-0.01,-0.02,0.04,0.44,-0.01,-0.06,0.03,-0.07,0.41,-0.01,-0.02,0.04,-0.05,-0.01,-0.06,0.05,0.11,0.23,-0.01,-0.02,-0.1,-0.05,0.09,0.13,-0.25,0.11,0.11,0.02,-0.02,-0.02,0.19,0.21,0.17,-0.02,0.13,0.23,0.02,-0.02,-0.1,-0.05,0.11,0.06,0.08,0.13,0.23,-0.01,-0.02,-0.14,-0.05,0.21,0.13,-0.13,0.14,0.23,-0.01,-0.02,-0.14,0.19,-0.01,-0.06,0.04,0.1,0.45,-0.01,-0.03,0.04,-0.14,-0.01,-0.06,0.06,-0.07,0.47,-0.01,-0.02,-0.02,-0.14,-0.01,-0.06,0.08,-0.07,0.51,-0.01,-0.02,-0.1,-0.05,0.21,0.17,0.05,0.03,0.52,0.02,-0.03,-0.03,0.06,0.21,0.17,0.07,0.16,0.34,-0.01,-0.03,-0.03,-0.05,-0.27,-0.32,0.09,0.03,0.57,-0.01,-0.02,-0.03,-0.05,0.11,0.06,0.05,0.16,0.34,0.02,-0.02,-0.14,-0.05,-0.01,-0.06,-0.01,0.03,0.34,0.02,-0.02,-0.14,-0.05,-0.15,-0.19,0.06,0.03,0.34,-0.01,-0.02,-0.14,-0.21,-0.15,-0.19,0.02,0.12,0.23,-0.01,-0.03,-0.14,-0.21,0.21,0.17,-0.02,0.09,0.23,0.02,-0.02,-0.14,-0.14,-0.27,-0.19,0.0,-0.07,0.23,-0.01,-0.02,-0.1,-0.14,-0.15,-0.19,0.03,-0.07,0.23,-0.01,-0.02,-0.14,-0.14,0.11,0.06,-0.04,-0.07,0.23,-0.05,-0.02,-0.14,-0.14,-0.01,0.06,-0.02,-0.07,0.11]}};
let night=false;
const W=384,H=256,GY=246; // (Dec 17: twice as wide as the painted trees' canvas, for open-grown oak crowns)
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const BARK0=['#241a13','#3a2b1f','#52402e','#6c563e','#8a7154','#a68c69'].map(hex);let BARK=BARK0;
const DEAD=['#3a3633','#57524c','#78716a','#9a9288'].map(hex);
const LEAF0=['#16260f','#22391a','#304f22','#40662b','#557f35','#6f9a43','#90b55c'].map(hex);let LEAF=LEAF0;
const hueRot=(c,deg)=>{let [r,g,b]=c.map(v=>v/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let h=0,sa=0;
  if(d){sa=d/(1-Math.abs(2*l-1));h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}h=(h+deg+360)%360;
  const C=(1-Math.abs(2*l-1))*sa,X=C*(1-Math.abs((h/60)%2-1)),m=l-C/2;const [a,bb,cc]=h<60?[C,X,0]:h<120?[X,C,0]:h<180?[0,C,X]:h<240?[0,X,C]:h<300?[X,0,C]:[C,0,X];
  return [(a+m)*255,(bb+m)*255,(cc+m)*255]};
const tone=(c,t)=>[c[0]*(1+t/100)+t*0.4,c[1]*(1+t/120),c[2]*(1+t/150)-t*0.3].map(v=>Math.max(0,Math.min(255,v)));
const POD=['#2a1c10','#4a311a','#704a26','#946336'].map(hex);
const GLOW=['#c8571c','#f08a2e','#ffc061','#fff0b8'].map(hex);
const MOSS=['#3e4f1c','#5d6d26','#7d8a33','#a1a64a'].map(hex);
// Leaf stamps (Dec 17): small leaf clusters made in PixelLab in the painted trees' style, 32x32 each in a strip
const STAMP_SRC={oak:'data:image/png;base64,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',pine:'data:image/png;base64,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'};
const STAMPS={};
for(const [k,src] of Object.entries(STAMP_SRC)){const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
  const d=g.getImageData(0,0,im.width,im.height).data,n=im.width/32,list=[];
  for(let i=0;i<n;i++){const px=new Uint8ClampedArray(32*32*4);let sx=0,sc=0,minx=32,maxx=0,miny=32,maxy=0;
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){const a=(y*im.width+i*32+x)*4,b=(y*32+x)*4;for(let q=0;q<4;q++)px[b+q]=d[a+q];
      if(d[a+3]>100){minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y);if(d[a]>d[a+1]+8){sx+=x;sc++}}}
    let lo=255,hi=0;for(let q=0;q<px.length;q+=4)if(px[q+3]>100){const l=px[q]*0.3+px[q+1]*0.59+px[q+2]*0.11;lo=Math.min(lo,l);hi=Math.max(hi,l)}
    list.push({px,lo,hi,cx:(minx+maxx)/2,cy:(miny+maxy)/2,stem:sc?Math.sign(sx/sc-(minx+maxx)/2):0,w:maxx-minx+1})}
  STAMPS[k]=list;artVersion++};im.src=src}
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const bay=(x,y)=>(BAY[(y&3)*4+(x&3)]+.5)/16;

// A pine grows one straight leader with rings of near-flat branches; lower branches die and drop
function growLeader(r){
  const sx=W/2,af=Math.min(1,P.age/100),old=Math.max(0,(P.age-100)/200);
  const Ht=Math.min(GY-8,(P.height+P.crownH)*(0.22+0.78*af**0.8));
  const cd=Math.min(Ht*0.95,Ht*(1-af)*0.85+P.crownH*af*(1+old*0.15)); // crown depth: a young pine is green to the ground
  const nodes=[{x:sx,y:GY,p:-1,o:0,dx:0,dy:-1,kids:[]}];const add=(x,y,p,extra={})=>{const n={x,y,p,o:nodes.length,kids:[],...extra};nodes.push(n);nodes[p].kids.push(n.o);return n.o};
  const trunk=[0];let x=sx;const lean=P.lean*0.25+P.light*0.05;
  for(let y=GY-3;y>GY-Ht;y-=3){const t=(GY-y)/Ht;x=sx+lean*t*t+Math.sin(y*0.07+P.seed)*0.6*(1-t);trunk.push(add(x,y,trunk[trunk.length-1]))}
  const trunkTop=nodes.length-1,top=GY-Ht;
  const at=y=>trunk[Math.max(0,Math.min(trunk.length-1,Math.round((GY-y)/3)))];
  // whorls down the crown
  for(let y=top+3;y<top+cd;y+=4+r()*4){
    const f=(y-top)/cd, cone=f, flat=0.55+0.45*Math.sin(Math.PI*Math.min(1,f*0.95+0.15));
    const shape=cone*(1-af*0.6-old)+flat*(af*0.6+old);
    const nb=1+Math.floor(r()*2.2*P.density/60);
    for(let b=0;b<nb;b++){
      const side=r()<0.5?-1:1, toward=r()<0.25; const len=(P.width/2)*Math.max(0.15,shape)*(0.7+r()*0.5)*(toward?0.35:1)*(0.5+0.5*af);
      if(P.gaps&&r()<P.gaps/150)continue;
      let p=at(y),bx=nodes[p].x,by=y,ang=0;
      for(let d=0;d<len;d+=3){const u=d/len;
        const droop=(P.gravity/40)*(0.35-u*0.9)*(1-f*0.3); // sags near the trunk, tip turns up
        bx+=side*3*Math.cos(ang);by+=3*(droop*0.6)+ (toward?0.4:0);
        p=add(bx,by,p,{tuft:u>0.3||toward,branch:1,side});
        if(u>0.35&&u<0.85&&r()<0.18){let tx=bx,ty=by,q=p;const tl=len*0.3*(0.5+r()*0.5),ta=(r()<0.5?-1:1)*(0.5+r()*0.4);
          for(let e=0;e<tl;e+=3){tx+=side*3*Math.cos(ta)*0.8;ty+=3*Math.sin(ta)*0.6;q=add(tx,ty,q,{tuft:1,branch:1,side})}}
      }}
  }
  // the leader's own tuft at the very top
  for(let k=0;k<2;k++)add(nodes[trunkTop].x+(r()-.5)*4,top-2-k*2,trunkTop,{tuft:1});
  // dead stubs on the bare trunk below the crown
  const nst=Math.round((2+P.dead*2)*af);
  for(let i=0;i<nst;i++){const y=top+cd+r()*(Ht-cd)*0.6;let p=at(y),bx=nodes[p].x,by=y;const side=r()<0.5?-1:1,len=3+r()*8;
    for(let d=0;d<len;d+=3){bx+=side*3;by+=0.8;p=add(bx,by,p,{deadAt:0})}}
  return {nodes,roots:[],pods:[],trunkTop,att:[],A:nodes.length,leader:1};
}
// grow the whole tree once per seed/shape; age picks how much of it to show
let tree=null,key='';
function grow(){
  const r=rng(P.seed*9973+1),sx=W/2;
  if(sp()&&sp().mode==='leader')return growLeader(r);
  const cx=sx+P.lean*0.6+P.light*0.25,cy=Math.max(6+P.crownH/2,GY-P.height-P.crownH/2);
  const att=[];const N=Math.max(12,Math.round((250+P.density*9)*(P.width*P.crownH)/(150*140)));
  // crown envelope: lumpy ellipse made of a few overlapping blobs, biased to the light side
  const blobs=[];for(let i=0;i<5;i++)blobs.push({x:cx+(r()-.5)*P.width*0.45+P.light*0.3*r(),y:cy+(r()-.5)*P.crownH*0.35,rx:P.width/2*(0.45+r()*0.4),ry:P.crownH/2*(0.45+r()*0.35)});
  const holes=[];for(let i=0;i<Math.round(P.gaps/8);i++){const b=blobs[Math.floor(r()*blobs.length)];holes.push({x:b.x+(r()-.5)*b.rx*1.6,y:b.y+(r()-.5)*b.ry*1.6,r:8+r()*P.gaps*0.35})}
  let tries=0;while(att.length<N&&tries<N*60){tries++;const x=r()*W,y=r()*(GY-P.height*0.7);
    let inside=false;for(const b of blobs){const dx=(x-b.x)/b.rx,dy=(y-b.y)/b.ry;if(dx*dx+dy*dy<1){inside=true;break}}
    if(!inside||y<4||x<4||x>W-4)continue;
    if(holes.some(h=>Math.hypot(x-h.x,y-h.y)<h.r))continue;
    att.push({x,y,alive:1})}
  const nodes=[{x:sx,y:GY,p:-1,o:0,dead:0,dx:0,dy:-1}];
  const step=3,di=34,dk=5;
  // trunk rises until it can see the crown, wandering a little
  let cur=0,guard=0;
  while(guard++<200){const n=nodes[cur];if(n.y<=cy)break; /* (Dec 17: never rise past the crown's middle, even when a tiny crown has no points to find) */let near=false;for(const a of att){if(Math.hypot(a.x-n.x,a.y-n.y)<di){near=true;break}}if(near)break;
    let dx=(cx-n.x)*0.004+(r()-.5)*0.25+P.lean*0.004,dy=-1;const l=Math.hypot(dx,dy);dx/=l;dy/=l;
    nodes.push({x:n.x+dx*step,y:n.y+dy*step,p:cur,o:nodes.length,dead:0,dx,dy});cur=nodes.length-1}
  const trunkTop=cur;
  const colonize=list=>{
  for(const a of list){a.best=-1;a.bd=di}
  let seen=0;
  for(let it=0;it<200;it++){
    const pull=new Map();
    for(const a of list){if(!a.alive)continue;for(let i=seen;i<nodes.length;i++){const n=nodes[i],d=Math.hypot(a.x-n.x,a.y-n.y);if(d<a.bd){a.bd=d;a.best=i}}
      const best=a.best,bd=a.bd;if(best<0)continue;if(bd<dk){a.alive=0;continue}
      const n=nodes[best],v=pull.get(best)||[0,0];v[0]+=(a.x-n.x)/bd;v[1]+=(a.y-n.y)/bd;pull.set(best,v)}
    seen=nodes.length;if(!pull.size)break;
    for(const [i,v] of pull){const n=nodes[i];let l=Math.hypot(v[0],v[1])||1,dx=v[0]/l,dy=v[1]/l;
      // tropisms: toward the light side and up, sag with gravity on long horizontal reaches, wind
      dx+=P.light*0.004+P.lean*0.003+(r()-.5)*0.35;dy+=-0.12+P.gravity*0.004*Math.abs(dx);
      l=Math.hypot(dx,dy);dx/=l;dy/=l;
      const nx=n.x+dx*step,ny=Math.min(GY-P.height*0.5,n.y+dy*step);
      if(nodes.some(m=>Math.abs(m.x-nx)<0.6&&Math.abs(m.y-ny)<0.6))continue;
      nodes.push({x:nx,y:ny,p:i,o:nodes.length,dead:0,dx,dy})}
  }};
  colonize(att);
  const A=nodes.length;
  // old age: the crown keeps spreading into a wider shell around the first one
  const att2=[];tries=0;while(att2.length<N*0.45&&tries<N*80){tries++;const x=r()*W,y=r()*(GY-P.height*0.7);
    let inBig=false,inOld=false;for(const b of blobs){const dx=(x-b.x)/b.rx,dy=(y-b.y)/b.ry,d=dx*dx+dy*dy;if(d<1)inOld=true;if(d<1.32*1.32)inBig=true}
    if(!inBig||inOld||y<3||x<3||x>W-3)continue;att2.push({x,y,alive:1})}
  colonize(att2);
  // children lists
  for(const n of nodes)n.kids=[];for(const n of nodes)if(n.p>=0)nodes[n.p].kids.push(n.o);
  // dead limbs: big side branches off the trunk/lower crown, cut short and leafless
  const cands=nodes.filter(n=>n.p>=0&&nodes[n.p].kids.length>1&&n.o>trunkTop*0.6);
  const sub=i=>{const out=[i];for(let k=0;k<out.length;k++)out.push(...nodes[out[k]].kids);return out};
  // a dead limb is a side branch carrying about 4-12% of the tree, not a main fork
  const tot=nodes.length,mid=cands.filter(c=>{const k=sub(c.o).length;return k>tot*0.04&&k<tot*0.12});
  const deadUsed=[],dieAt=[];for(let d=0;d<P.dead;d++)dieAt.push(60+d*12);dieAt.push(170,240);
  for(const at of dieAt){if(!mid.length)break;const c=mid.splice(Math.floor(r()*mid.length),1)[0];if(deadUsed.some(u=>sub(u).includes(c.o)||sub(c.o).includes(u)))continue;deadUsed.push(c.o);
    for(const i of sub(c.o)){const n=nodes[i];n.deadAt=at;
      // count depth from c; anything far out is snapped off
      let depth=0,q=n;while(q.o!==c.o&&q.p>=0){q=nodes[q.p];depth++}
      if(depth>5+Math.floor(r()*4))n.gone=1}}
  // roots: a few curving lines out of the flare
  const roots=[];for(let i=0;i<P.roots;i++){const side=i%2?1:-1,len=(14+r()*22)*1.5;let x=sx+side*(2+r()*3),y=GY-2,a=side*(0.35+r()*0.9);const pts=[[x,y]];
    for(let s=0;s<len;s+=2){x+=Math.sin(a)*2;y+=Math.cos(a)*0.55+0.05;a+=(r()-.5)*0.4+side*0.03;pts.push([x,Math.min(GY+5,y)])}roots.push({pts,w:(2.4+r()*1.6)*(sp()?.rootW||1)})}
  // pod clusters on lower outer living branches
  const ripe=nodes.filter(n=>n.deadAt==null&&n.kids.length<=1&&n.y>cy-P.crownH*0.2&&n.o>trunkTop);
  ripe.sort((a,b)=>Math.abs(b.x-cx)-Math.abs(a.x-cx));
  const pods=[];const used=[];
  for(let c=0;c<P.pods+(P.pods?2:0)&&ripe.length;c++){const at=c<P.pods?55:c===P.pods?160:230;let pick=ripe[Math.floor(r()*Math.min(ripe.length,12+c*6))];
    if(used.some(u=>Math.hypot(u.x-pick.x,u.y-pick.y)<14)){pick=ripe[Math.floor(r()*ripe.length)]}
    used.push(pick);const n=1+Math.floor(r()*P.podsPer);
    for(let k=0;k<n;k++)pods.push({at,n:pick.o,ox:(r()-.5)*7,oy:3+r()*5,s:0.7+r()*0.5,lit:r()<0.7})}

  return {nodes,roots,pods,trunkTop,att,A};
}
function render(cv){
  const k=JSON.stringify([P.species,sp()?.mode==='leader'?P.age:0,P.seed,P.height,P.width,P.crownH,P.lean,P.light,P.gravity,P.density,P.gaps,P.roots,P.dead,P.pods,P.podsPer]);
  if(k!==key){tree=grow();key=k}
  const {nodes,roots,pods,trunkTop,A}=tree;
  const S=sp();BARK=(S?S.bark.map(hex):BARK0).map(c=>tone(c,P.bark));LEAF=(S?S.leaf.map(hex):LEAF0).map(c=>hueRot(c,P.hue));
  const BL=S?0.2:0,leafStyle=S?.leafStyle||'clump',barkStyle=S?.barkStyle||'',RS=(S?.rs||1.15)*(P.tscale||1),FL=(S?.flare??1)*(P.tscale||1);
  const lim=tree.leader?nodes.length:P.age<=100?Math.max(trunkTop+2,Math.round(A*P.age/100)):A+Math.round((nodes.length-A)*Math.min(1,(P.age-100)/130));
  const isDead=n=>P.snag?n.o>2:n.deadAt!=null&&P.age>=n.deadAt;
  const show=n=>n.o<lim&&!(n.gone&&isDead(n));
  // pipe model / Da Vinci: radius from the leaves above
  const rad=new Float32Array(nodes.length);
  for(let i=nodes.length-1;i>=0;i--){const n=nodes[i];if(!show(n)){rad[i]=0;continue}let s=0;for(const c of n.kids)s+=rad[c]**2.3;rad[i]=s?s**(1/2.3):0.5}
  const g=tree.leader?1+0.35*Math.max(0,P.age-100)/200:P.age<=100?1+0.6*(1-P.age/100):1+0.45*(P.age-100)/200;
  const img=new Uint8ClampedArray(W*H*4),z=new Float32Array(W*H).fill(-1e9);
  const put=(x,y,c,zz=0)=>{x|=0;y|=0;if(x<0||y<0||x>=W||y>=H)return;const i=y*W+x;if(zz<z[i])return;z[i]=zz;img[i*4]=c[0];img[i*4+1]=c[1];img[i*4+2]=c[2];img[i*4+3]=255};
  // The sun (Dec 17): where it is in the sky sets the light on every surface and the shadow on the ground.
  // Screen: east is right, north is up (behind the tree). Light always comes from above, more so at midday.
  const t=(P.sun-6)/14,az=Math.PI*(0.5+t);let el=Math.max(0.12,Math.sin(Math.PI*t)*1.05);
  let sunE=Math.sin(az),sunN=Math.cos(az); // east and north parts of the direction toward the sun
  // (Dec 19) the grown land is lit from the upper left (north-west), as maps are, so hills read clearly; its trees match:
  // lit from the upper left, shadows falling to the lower right
  if(P.lightNW){sunE=-0.7071;sunN=0.7071;el=0.7}
  const Lf=[sunE*0.8,-(0.45+0.5*Math.sin(el))];{const l=Math.hypot(Lf[0],Lf[1]);Lf[0]/=l;Lf[1]/=l}
  const L=[-Lf[0],-Lf[1]];
  // Shading in 3D (Dec 17): a point's screen offset from the middle of its branch or leaf dome gives its
  // surface direction: sideways is east/west, up the screen is up, and the middle bulges toward you (south).
  // So at midday, with the sun in the south behind you, the front of the trunk is lit and the shadow falls away.
  const S3={e:Math.cos(el)*sunE,n:Math.cos(el)*sunN,u:Math.sin(el)};
  const lit=(ax,ay)=>{const r2=Math.min(1,ax*ax+ay*ay);return ax*S3.e-ay*S3.u-Math.sqrt(1-r2)*S3.n};
  const rampN=(R,v)=>R[Math.round(Math.max(0,Math.min(1,v))*(R.length-1))];
  const ramp=(R,v,x,y)=>{v=Math.max(0,Math.min(0.999,v))*(R.length-1);const f=v-Math.floor(v);return R[Math.floor(v)+(f>bay(x,y)?1:0)]||R[R.length-1]};
  const TX=S&&P.stamps?BARKTEX[P.species]:null;
  const seg=(x1,y1,x2,y2,r1,r2,R,zz,a1=0,a2=0)=>{
    const dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy||1,ln=Math.sqrt(l2),m=Math.max(r1,r2)+1;
    for(let y=Math.floor(Math.min(y1,y2)-m);y<=Math.max(y1,y2)+m;y++)for(let x=Math.floor(Math.min(x1,x2)-m);x<=Math.max(x1,x2)+m;x++){
      const px=x+.5,py=y+.5;let t=((px-x1)*dx+(py-y1)*dy)/l2;t=Math.max(0,Math.min(1,t));
      const qx=x1+dx*t,qy=y1+dy*t,rr=r1+(r2-r1)*t,d=Math.hypot(px-qx,py-qy);
      if(d>rr)continue;
      const nx=(px-qx)/(rr||1),ny=(py-qy)/(rr||1);
      const u=(nx*dy-ny*dx)/ln;let ridge;
      if(TX){const tx=Math.max(0,Math.min(TX.w-1,Math.floor((Math.asin(Math.max(-1,Math.min(1,u)))/Math.PI+0.5)*TX.w))),ty=((Math.floor(a1+(a2-a1)*t)%TX.h)+TX.h)%TX.h;ridge=TX.d[ty*TX.w+tx]*0.4}
      else if(barkStyle==='ridged'){const w=Math.sin(u*7.5+Math.sin(y*0.35+x*0.2)*1.2);ridge=w>0.55?-0.22:w*0.09}
      else if(barkStyle==='plated'){const col=Math.floor((u+1)*1.6),row=Math.floor((y+col*2.7)/4.5),h=Math.sin(col*12.9+row*78.2)*43758.5%1;ridge=((y+col*2.7)%4.5<1)?-0.2:Math.abs(h)*0.18-0.04}
      else ridge=Math.sin(u*5.5+(x*0.7+y*1.3)%3)*0.08;
      const bv=0.45+BL+0.42*lit(nx,ny)-0.05+ridge-(d/rr>0.86&&lit(nx,ny)<0?0.18:0);put(x,y,TX?rampN(R,bv):ramp(R,bv,x,y),zz+(1-d/(rr+.01)))}};
  // ground shadow (light from top-left: shadow falls down-right)
  const sh={x:96+P.lean*0.5+16,y:GY+1,rx:P.width*0.36*Math.min(1,P.age/60+.2),ry:7};
  // roots
  const rk=Math.min(1,P.age/70)*(1+0.5*Math.max(0,P.age-100)/200);
  const TS=P.tscale||1,rb=(rad[1]||rad[0]||1)*RS*g;for(const rt of roots){const n=Math.max(2,Math.min(rt.pts.length,Math.round(rt.pts.length/1.5*rk*Math.sqrt(TS))));for(let i=1;i<n;i++){const a=rt.pts[i-1],b=rt.pts[i];const w=Math.min(rt.w*(1-i/n)*rk*g*TS,rb*0.5*(1-i/n))+0.4;seg(a[0],a[1],b[0],b[1],w+0.3,w,BARK,-5,i*2,i*2+2)}}
  // leaves: clumps on thin living nodes; back half drawn darker, behind the wood
  const lr=rng(P.seed*31+7);const clumps=[];
  // Oaks (Dec 17): leaves gather into a few big domed groups at the ends of the limbs, each lit as one
  // mass (bright top-left, shadowed underside), with open gaps between groups where the limbs show.
  if(S?.groups&&!tree.leader){
    const cnt=new Float32Array(nodes.length);
    for(let i=nodes.length-1;i>=0;i--){const n=nodes[i];if(!show(n)||isDead(n)){cnt[i]=0;continue}let c=0;for(const k of n.kids)c+=cnt[k];cnt[i]=c||1}
    const G=Math.max(3,cnt[0]*(0.018+P.gaps/1500)),roots=[];
    const walk=i=>{if(cnt[i]<=G&&i>trunkTop){if(cnt[i]>=2)roots.push(i);return}for(const k of nodes[i].kids)if(cnt[k])walk(k)};walk(0);
    const groups=[];
    for(const g of roots){const sub=[g];for(let q=0;q<sub.length;q++)for(const k of nodes[sub[q]].kids)if(cnt[k])sub.push(k);
      const tips=sub.filter(i=>!nodes[i].kids.some(k=>cnt[k]));let sx=0,sy=0;for(const i of tips){sx+=nodes[i].x;sy+=nodes[i].y}const cx=sx/tips.length,cy=sy/tips.length-2;
      let rr=0;for(const i of tips)rr=Math.max(rr,Math.hypot(nodes[i].x-cx,nodes[i].y-cy));
      groups.push({cx,cy,rx:Math.max(7,Math.min(24,rr*0.8+P.leaf*1.1))})}
    // leafy groups along limbs that would otherwise run bare through the crown
    const limbs=nodes.filter(n=>show(n)&&!isDead(n)&&n.o>trunkTop&&cnt[n.o]&&rad[n.o]*RS<3.2);
    for(let k=limbs.length-1;k>0;k--){const j=Math.floor(lr()*(k+1));[limbs[k],limbs[j]]=[limbs[j],limbs[k]]}
    for(const n of limbs){if(groups.some(g=>Math.hypot(g.cx-n.x,g.cy-n.y)<g.rx*0.95+9))continue;groups.push({cx:n.x+(lr()-.5)*4,cy:n.y-2,rx:6+P.leaf*0.9+lr()*4})}
    for(const G0 of groups){const cx=G0.cx,cy=G0.cy;
      const rx=G0.rx*Math.min(1,0.45+P.age/160),ry=rx*0.82,back=lr()<0.28,gz=(back?-30:10)+lr()*8;
      const per=P.leaf*(S&&P.stamps?0.95:0.8),n=Math.round(Math.PI*rx*ry/(per*per*1.7));
      for(let k=0;k<n;k++){let ox,oy;do{ox=lr()*2-1;oy=lr()*2-1}while(ox*ox+oy*oy>1);
        clumps.push({x:cx+ox*rx,y:cy+oy*ry,r:per*(0.75+lr()*0.45),z:gz+(1-Math.hypot(ox,oy))*3,s:lr(),k:Math.floor(lr()*97),f:lr()<0.5,gx:ox,gy:oy,back})}}
  }
  else for(const n of nodes){if(!show(n)||isDead(n)||(n.o<=trunkTop&&!tree.leader))continue;if(tree.leader?!n.tuft:rad[n.o]>(S?.clumpRad??2.4))continue;if(lr()>(tree.leader?(S&&P.stamps?0.4:0.62):(S?.clumpP??0.8)*(S&&P.stamps?0.85:1)))continue;
    clumps.push({x:n.x+(lr()-.5)*4,y:n.y+(lr()-.5)*3,r:P.leaf*(0.6+lr()*0.7)*Math.min(1,0.5+P.age/150),z:lr()*2-1,s:lr(),side:n.side||0,k:Math.floor(lr()*97),f:lr()<0.5})}
  // a pine tuft: needles radiating out and up from the twig, lit from the top-left
  const tuft=(c,front)=>{const n=14+Math.floor(c.r*2);for(let k=0;k<n;k++){const a=-Math.PI/2+(c.s*7+k*2.399)%(Math.PI*1.7)-Math.PI*0.85,len=c.r*(0.55+((k*0.618+c.s)%1)*0.6);
      const ca=Math.cos(a),sa=Math.sin(a);for(let t=0.5;t<len;t+=0.7){const x=Math.round(c.x+ca*t),y=Math.round(c.y+sa*t*0.85);
      const v=0.5+0.42*lit(ca*0.8,sa*0.8)+t/len*0.12-(front?0:0.3);put(x,y,ramp(LEAF,v,x,y),(front?20:-20)+c.z-t/len)}}};
  // stamp a leaf cluster: scaled to the clump, flipped (pine twigs point back toward the trunk), darker at the back
  const st=S&&P.stamps&&STAMPS[P.species];
  const stamp=(c,front)=>{const t=st[c.k%st.length];const sc=Math.max(0.45,Math.min(1.05,c.r*2/t.w*(tree.leader?1.25:1.1)));
    let flip=c.f;if(tree.leader&&c.side&&t.stem)flip=(t.stem===c.side);
    const R=Math.ceil(16*sc);
    for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){let sx=Math.floor(t.cx+x/sc),sy=Math.floor(t.cy+y/sc);if(flip)sx=Math.floor(t.cx-x/sc);
      if(sx<0||sy<0||sx>31||sy>31)continue;const i=(sy*32+sx)*4;if(t.px[i+3]<100)continue;
      const l=(t.px[i]*0.3+t.px[i+1]*0.59+t.px[i+2]*0.11-t.lo)/(t.hi-t.lo||1);
      const ox=x/R,oy=y/R,v=c.gx!=null?l*0.5+0.3+0.38*lit(c.gx+ox*0.25,c.gy+oy*0.25)-(c.gy>0.35?0.12:0)+(1-c.y/H)*0.06-(c.back?0.3:0):l*0.8+0.12+0.18*lit(ox,oy)+(1-c.y/H)*0.08-(front?0:0.32);
      const X=Math.round(c.x+x),Y=Math.round(c.y+y);put(X,Y,ramp(LEAF,v,X,Y),(front?20:-20)+c.z-(Math.abs(x)+Math.abs(y))/(R*2))}};
  const clump=(c,front)=>{if(st)return stamp(c,front);if(leafStyle==='tuft')return tuft(c,front);const R=c.r;for(let y=Math.floor(c.y-R-1);y<=c.y+R+1;y++)for(let x=Math.floor(c.x-R-1);x<=c.x+R+1;x++){
      const dx=(x+.5-c.x)/R,dy=(y+.5-c.y)/R*1.15,d=Math.hypot(dx,dy);
      const edge=0.78+0.3*Math.sin(x*1.7+y*2.3+c.s*20)*Math.cos(x*0.9-y*1.1);
      if(d>edge)continue;
      const K=S?.contrast||1;let v=c.gx!=null?0.5+0.4*lit(c.gx+dx*0.3,c.gy+dy*0.3)-(c.back?0.3:0):0.55+0.45*K*lit(dx,dy)+(Math.sin(x*3.1+y*1.7+c.s*9)*0.12)-(front?0:0.28*K)-(c.y>tree.trunkTop?0:0)+(1-y/H)*0.1;
      put(x,y,ramp(LEAF,v,x,y),(front?20:-20)+c.z-d)}};
  for(const c of clumps)if(c.back!=null?c.back:c.z<0)clump(c,false);
  // wood (each node knows how far along the wood it is, for wrapping the bark)
  const along=new Float32Array(nodes.length);for(const n of nodes)if(n.p>=0)along[n.o]=along[n.p]+Math.hypot(n.x-nodes[n.p].x,n.y-nodes[n.p].y);
  const r0=(rad[1]||rad[0])*RS*g,FLK=(S?.flare??1)*0.45*Math.min(rk,1.3)*(0.45+0.55*(P.tscale||1)),flen=Math.max(r0*2.2,14*Math.sqrt(P.tscale||1)+4);
  for(const n of nodes){if(!show(n)||n.p<0)continue;const p=nodes[n.p];const r1=rad[p.o]*RS*g,r2=rad[n.o]*RS*g;
    // root flare: in proportion to the trunk, over a stretch that grows with the tree (was a fixed 18 px, which
    // made small oaks bulb-shaped)
    const fl=q=>{if(n.o>40&&!tree.leader)return 0;const a=along[q];return r0*FLK*Math.pow(Math.max(0,1-a/flen),2)};
    seg(p.x,p.y,n.x,n.y,Math.max(0.5,r1+fl(p.o)),Math.max(0.5,r2+fl(n.o)),isDead(n)?DEAD:BARK,0,along[p.o],along[n.o])}
  for(const c of clumps)if(c.back!=null?!c.back:c.z>=0)clump(c,true);
  // doorway hollow in the trunk base
  if(P.hollow&&P.age>45){const hw=Math.max(3,rad[2]*0.5*g),hh=Math.min(P.height*0.45,22,hw*3.2)*Math.min(1,(P.age-45)/40);
    for(let y=Math.floor(GY-hh);y<GY;y++)for(let x=Math.floor(W/2-hw);x<=W/2+hw;x++){const ty=(GY-y)/hh,ax=(x+.5-W/2-((nodes[3]?.x||96)-96)*0.5)/hw;
      if(ty>0.72&&ax*ax+((ty-0.72)/0.28)**2>1)continue;if(Math.abs(ax)>1)continue;
      const c=night?ramp(GLOW,0.35+0.5*(1-Math.abs(ax))*(1-ty*0.6),x,y):ramp(BARK,0.02+0.1*(1-ty),x,y);put(x,y,c,60)}}
  // pods
  for(const pd of pods){const n=nodes[pd.n];if(!show(n)||P.age<pd.at)continue;
    const px=n.x+pd.ox,py=n.y+pd.oy,s=pd.s*Math.min(1,(P.age-pd.at)/30+.3),h=6*s+1,w=2.6*s+.6;
    for(let y=Math.floor(n.y);y<py;y++)put(Math.round(n.x+pd.ox*(y-n.y)/(py-n.y)),y,BARK[1],40);
    for(let y=Math.floor(py);y<py+h;y++)for(let x=Math.floor(px-w-1);x<=px+w+1;x++){const ty=(y+.5-py)/h,ww=w*Math.sin(Math.PI*Math.min(1,ty*1.25))*1.0;const dx=(x+.5-px);
      if(Math.abs(dx)>ww)continue;const v=0.5+0.55*lit(dx/ww*0.9,(ty-.5)*1.8);
      put(x,y,night&&pd.lit?ramp(GLOW,0.25+v*0.7,x,y):ramp(POD,v,x,y),41)}}
  // compose: grass, shadow, tree
  const shade=new Uint8Array(W*H);{const len=Math.min(2.2,0.55/Math.tan(el)),dx=-sunE*len,dy=sunN*len*0.45;
    for(let y=0;y<GY+2;y++)for(let x=0;x<W;x++){if(!img[(y*W+x)*4+3])continue;const hgt=GY-y;
      for(let k=0;k<2;k++){const X=Math.round(x+dx*hgt+k*Math.sign(dx)*0.5),Y=Math.round(GY+dy*hgt*1.0-1);if(X>=0&&X<W&&Y>=0&&Y<H)shade[Y*W+X]=1}}
    // soften: fill single-pixel holes so the shadow reads as one shape
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(!shade[i]&&shade[i-1]+shade[i+1]+shade[i-W]+shade[i+W]>=3)shade[i]=2}}
  if(P.bare){ // (grove: just the tree, and its shadow on a canvas three trees wide)
    const ctx=cv.getContext('2d'),out=ctx.createImageData(W,H),o=out.data;
    for(let i=0;i<W*H;i++)if(img[i*4+3]){o[i*4]=img[i*4];o[i*4+1]=img[i*4+1];o[i*4+2]=img[i*4+2];o[i*4+3]=255}
    ctx.putImageData(out,0,0);
    const SW=W*3,sc=cv._sh||(cv._sh=document.createElement('canvas'));sc.width=SW;sc.height=H;const sg=sc.getContext('2d'),so=sg.createImageData(SW,H),sd=so.data;
    const len=Math.min(2.2,0.55/Math.tan(el)),dx=-sunE*len,dy=sunN*len*0.45;
    for(let y=0;y<GY+2;y++)for(let x=0;x<W;x++){if(!img[(y*W+x)*4+3])continue;const hgt=GY-y;
      for(let k=0;k<2;k++){const X=Math.round(x+W+dx*hgt+k*Math.sign(dx)*0.5),Y=Math.round(GY+dy*hgt-1);if(X>=0&&X<SW&&Y>=0&&Y<H)sd[(Y*SW+X)*4+3]=255}}
    sg.putImageData(so,0,0);return}
  const ctx=cv.getContext('2d'),out=ctx.createImageData(W,H),o=out.data;
  const gr=rng(5);const GR=[hex('#40682f'),hex('#467034'),hex('#4d7839')];
  for(let i=0;i<W*H;i++){const x=i%W,y=(i/W)|0;let c=GR[1];const h=Math.sin(x*12.9898+y*78.233)*43758.5453%1;if(h>0.86)c=GR[2];else if(h<-0.86)c=GR[0];
    let sd=shade[i]?0.68:1;
    // moss around the base
    const mx=(x-96)/(16+P.width*0.08),my=(y-GY)/5;if(!S&&mx*mx+my*my<1&&rk>0.4){const m=ramp(MOSS,0.4+Math.sin(x*1.3+y*2.1)*0.3,x,y);c=m}
    let col=img[i*4+3]?[img[i*4],img[i*4+1],img[i*4+2]]:[c[0]*sd,c[1]*sd,c[2]*sd];
    if(night){const lit=img[i*4+3]&&(col[0]>150&&col[1]>70&&col[2]<120);if(!lit){col=[col[0]*0.38,col[1]*0.42,col[2]*0.62+12]}}
    o[i*4]=col[0];o[i*4+1]=col[1];o[i*4+2]=col[2];o[i*4+3]=255}
  // glow halo at night
  if(night){for(const pd of pods){const n=nodes[pd.n];if(!show(n)||!pd.lit||P.age<pd.at)continue;const px=n.x+pd.ox,py=n.y+pd.oy+3;
    for(let y=Math.floor(py-10);y<py+12;y++)for(let x=Math.floor(px-10);x<px+10;x++){if(x<0||y<0||x>=W||y>=H)continue;const d=Math.hypot(x-px,y-py)/11;if(d>1)continue;const i=(y*W+x)*4,k=(1-d)**2*0.45;
      o[i]=Math.min(255,o[i]+255*k);o[i+1]=Math.min(255,o[i+1]+150*k);o[i+2]=Math.min(255,o[i+2]+60*k)}}}
  ctx.putImageData(out,0,0);
}
// The sizes each species reaches (the forest simulation uses these too)
const MAXH = { oak: 200, pine: 236 };
// Draw tree t ({sp, seed, H, R, base, lean, dead, age}) into a canvas; returns {cv, key}
export function treeArt(t, old = null) {
  // Seedlings (Dec 17): the grower can't make a tree this small (an oak under about 30 px shot a one-pixel
  // leader up the whole canvas), so a seedling is grown at 30 px and drawn shrunk to its height
  if (t.H < 30 && !t.dead) {
    const s = Math.max(0.2, t.H / 30), k = "s" + Math.round(t.H / 3) + "," + t.sp + "," + t.seed + "," + artVersion;
    if (old && old.k === k) return old;
    const big = treeArt({ ...t, H: 30, R: Math.max(6, t.R / s), base: 0 }, old?.big || null);
    const cv = old?.cv || document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
    const w = Math.round(W * s), h = Math.round(H * s);
    g.drawImage(big.cv, Math.round(W / 2 - w / 2), Math.round(GY - GY * s), w, h);
    return { cv, k, big };
  }
  const hh = Math.round(t.H / 3) * 3, rr = Math.round(t.R / 3) * 3, bb = Math.round(t.base / 3) * 3, ln = Math.round(t.lean / 4) * 4, dead = t.dead ? 1 : 0;
  const k = [hh, rr, bb, ln, dead, artVersion].join(",");
  if (old && old.k === k) return old;
  const cv = old?.cv || document.createElement("canvas"); cv.width = W; cv.height = H;
  const save = JSON.parse(JSON.stringify(P)); tree = old?.tree || null; key = old?.key2 || "";
  setP(t, hh, rr, bb, ln, dead);
  render(cv);
  const out = { cv, k, tree, key2: key };
  for (const q in P) delete P[q]; Object.assign(P, save);
  return out;
}
function setP(t, hh, rr, bb, ln, dead) {
  const age = t.sp === "pine" ? Math.min(100, 8 + t.age * 2.2) : 100;
  Object.assign(P, { species: t.sp, seed: t.seed, bare: 1, hollow: 0, pods: 0, snag: dead, tscale: Math.max(0.18, Math.pow(t.H / MAXH[t.sp], 0.9)), dead: t.age > 120 ? 1 : 0, lean: ln, light: Math.sign(ln) * 20, gaps: t.sp === "oak" ? 18 : 10,
    width: Math.max(14, Math.min(W - 12, rr * 2)), gravity: 24, lightNW: 1, density: t.sp === "oak" ? 55 : 50, leaf: t.sp === "oak" ? 7 : 5, roots: t.sp === "oak" ? 4 : 0, stamps: 1, sun: 15, hue: 0, bark: 0 });
  if (t.sp === "pine") { const af = age / 100, f = 0.22 + 0.78 * af ** 0.8, Ht = Math.min(236, hh); P.height = Math.max(6, bb / f); P.crownH = Math.max(8, (Ht - bb) / f); P.age = age; }
  else { P.height = Math.max(4, bb, hh * 0.26); P.crownH = Math.max(8, Math.min(190, hh - bb)); P.age = age; P.density = Math.round(30 + 30 * Math.min(1, t.H / 120)); }
}

// ---- the tree's skeleton, for the decay (Dec 17) ----
// The same branches the grower draws for tree t, as a list of nodes: x (right of the trunk base) and up (above the
// ground) in px, r (branch radius in px, the same pipe-model thickness the drawing uses), p (parent index, -1 for
// the base), kids, and leafy (a thin living node that carries leaves). Pines also mark which nodes are needle tufts.
const skelCache = new Map();
export function treeSkeleton(t) {
  const hh = Math.max(30, Math.round(t.H / 3) * 3), rr = Math.round(t.R / 3) * 3, bb = Math.round(t.base / 3) * 3, ln = Math.round(t.lean / 4) * 4;
  const k = [t.sp, t.seed, hh, rr, bb, ln, t.sp === "pine" ? Math.min(40, t.age | 0) : 0].join(",");
  if (skelCache.has(k)) return skelCache.get(k);
  const save = JSON.parse(JSON.stringify(P)), saveTree = tree, saveKey = key;
  setP({ ...t, H: hh }, hh, rr, bb, ln, 0);
  const tr = grow(), S = sp(), RS = (S?.rs || 1.15) * (P.tscale || 1), nodes = tr.nodes;
  const lim = tr.leader ? nodes.length : P.age <= 100 ? Math.max(tr.trunkTop + 2, Math.round(tr.A * P.age / 100)) : tr.A + Math.round((nodes.length - tr.A) * Math.min(1, (P.age - 100) / 130));
  const show = n => n.o < lim;
  const rad = new Float32Array(nodes.length);
  for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]; if (!show(n)) { rad[i] = 0; continue; } let q = 0; for (const c of n.kids) q += rad[c] ** 2.3; rad[i] = q ? q ** (1 / 2.3) : 0.5; }
  const g = tr.leader ? 1 + 0.35 * Math.max(0, P.age - 100) / 200 : P.age <= 100 ? 1 + 0.6 * (1 - P.age / 100) : 1 + 0.45 * (P.age - 100) / 200;
  const idx = new Map(); const out = [];
  for (const n of nodes) if (show(n)) { idx.set(n.o, out.length); out.push(n); }
  const res = out.map(n => ({ x: n.x - W / 2, up: GY - n.y, r: Math.max(0.5, rad[n.o] * RS * g), p: n.p >= 0 && idx.has(n.p) ? idx.get(n.p) : -1, kids: [], leafy: (tr.leader ? !!n.tuft : rad[n.o] <= (S?.clumpRad ?? 2.4)) && n.o > tr.trunkTop }));
  res.forEach((n, i) => { if (n.p >= 0) res[n.p].kids.push(i); });
  for (const q in P) delete P[q]; Object.assign(P, save); tree = saveTree; key = saveKey;
  const sk = { nodes: res, sp: t.sp, H: hh, trunkTop: idx.get(tr.trunkTop) ?? 0 };
  if (skelCache.size > 300) skelCache.clear();
  skelCache.set(k, sk); return sk;
}
