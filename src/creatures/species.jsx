import { useState, useEffect } from "react";

import { placeholderSprite } from "./placeholderArt.js";

// ─── Species & sprites ────────────────────────────────────────────────────────
// Each species has art for four life stages, eight directions each. Ramtarug has
// hand-made sprites; the Atlanta species use code-drawn placeholders for now.
//   types:        battle types (from the 13)
//   lifespanDays: real days for a creature with average lifespan genes
//   habitat.wet:  [too dry below, ideal, too wet above] for the patch it stands on
//   eats:         plant species it grazes at home (for now every species grazes moss and cattail)
//   diet:         what it eats in the wild, for when those foods exist
//   biomes:       how much it likes each kind of Atlanta land (0–1), which sets wild populations
//   sizeMul:      drawn size compared with an average creature
//   temper:       range of the aggression gene for wild ones (low runs or hides, high charges you)
//   fastHours:    how long it survives on an empty stomach before starving to death
//   scavenger:    eats remains
//   learnset:     moves learned at a level, some only once it reaches a life stage (stage 9)
//   elder:        how its stats change as an elder (default: Attack, Elemental and Speed −15%)
//   stamina:      how much stamina it has compared with an average creature
//   found:        how often it turns up on each land type in Atlanta: 1 common, 0.5 uncommon, 0.25 rare, 0.1 very rare
//   rarity:       how scarce the species is overall (1 common, 0.7 uncommon, 0.3 rare); minAreaLevel: not found in areas below it
//   catchK:       how easy it is to catch (1.25 easy, 1 normal, 0.75 hard, 0.45 very hard)
//   appetite:     how much it eats: small 0.6, medium 1, large 1.5 meals a day (a meal fills half its stomach);
//                 gorger 0.5 (feast and fast: a full one goes about 4 days)
//   critters:     the critters it eats (earthworms, leaf beetles, snails, crickets, grubs, ants)
//   stageStats:   battle stats per life stage, compared with an average adult (1.00): hp, atk, def, ele (Elemental), res (Resistance), spd.
//                 Species tier and stage strength are built in (decided Nov 20: tiers 0.8 Glimmerwick … 1.3 Duskhowl).
//   base:         the older single set of stats; now only sets walking speed
const HOMEFOOD = ["bogmoss", "cattail"];
export const SPECIES = {
  ramtarug: { no:1, name:"Ramtarug", active:"night", growth:"medium", catchK:1, appetite:"medium", stageStats:{ baby:{hp:0.89,atk:0.69,def:0.69,ele:0.69,res:0.69,spd:0.54}, adolescent:{hp:0.91,atk:0.85,def:0.85,ele:0.85,res:0.85,spd:0.79}, adult:{hp:1.08,atk:1.0,def:1.0,ele:1.0,res:1.0,spd:0.92}, elder:{hp:1.04,atk:0.82,def:1.06,ele:0.96,res:1.06,spd:0.76} }, base:{hp:1.05,atk:1.0,def:1.0,ele:1.0,res:1.0,spd:0.95}, fastHours:24, path:"sprites/ramtarug", types:["Poison"], lifespanDays:28,
    habitat:{ wet:[0.22,0.55,0.95] }, eats:[...HOMEFOOD,"kudzu","wildflower","algae"], diet:"Moss and reeds", native:"Coastal-plain swamps (Okefenokee)", sizeMul:1, wildLand:{ creek:0.6, shoal:0.4, river:0.3 }, // not native; where it could live if released in Atlanta (swampy wet land)
    // Elders stop fighting fast and start enduring
    elder:{ def:1.1, res:1.1, atk:0.85, spd:0.85 }, stamina:1,
    // Colour ramps in its sprite: magenta body (turns between purple-pink and rose), orange spots (red-orange to gold)
    palette:{ main:{ hue:325, width:30, minSat:0.35, range:45 }, accent:{ hue:30, width:20, minSat:0.25, minVal:0.85, range:38 } },
    learnset:[ {lv:1,move:"bump"}, {lv:7,move:"sourspit"}, {lv:10,move:"warningspots"}, {lv:17,move:"mudkick"},
      {lv:23,stage:"adolescent",move:"ram"}, {lv:29,stage:"adolescent",move:"foulbite"}, {lv:36,stage:"adult",move:"swampgas"},
      {lv:40,stage:"adult",move:"toxichide"}, {lv:46,stage:"adult",move:"skullcrack"}, {lv:52,stage:"elder",move:"oldramsstand"} ] },
  kudzoon: { no:2, name:"Kudzoon", active:"day", growth:"slow", found:{ kudzu:1, forest:0.25, clay:0.1, meadow:0.1 }, rarity:0.7, catchK:1, appetite:"medium", stageStats:{ baby:{hp:1.06,atk:0.59,def:0.75,ele:0.81,res:0.93,spd:0.48}, adolescent:{hp:1.17,atk:0.74,def:0.81,ele:1.02,res:1.02,spd:0.84}, adult:{hp:1.5,atk:0.87,def:1.23,ele:1.2,res:1.2,spd:0.6}, elder:{hp:1.29,atk:0.82,def:1.27,ele:1.13,res:1.36,spd:0.4} }, base:{hp:1.15,atk:0.85,def:1.0,ele:1.05,res:1.05,spd:0.75}, fastHours:96, path:"sprites/kudzoon", bloom:true, palette:{ main:{ hue:110, width:25, minSat:0.25, range:38 }, accent:{ hue:295, width:28, minSat:0.25, range:60 } }, types:["Plant"], lifespanDays:40, habitat:{ wet:[0.15,0.45,0.85] }, eats:HOMEFOOD,
    diet:"Sunlight and soil; spreads fast", based:"Kudzu", biomes:{ kudzu:1, forest:0.25, clay:0.2, meadow:0.15 }, sizeMul:1.0, temper:[0.3,0.8],
    // Old kudzu crowns live for decades: a long life, and a long, tough elder stage (from 70% of its life)
    stageEnds:[0.107,0.286,0.70], elder:{ hp:1.1, def:1.15, res:1.15, spd:0.8, atk:0.95 }, stamina:1.2, trait:"footADay",
    learnset:[ {lv:1,move:"vinewhip"}, {lv:6,move:"creepingrunner"}, {lv:11,move:"taproot"}, {lv:16,move:"leaffold"},
      {lv:22,stage:"adolescent",move:"smother"}, {lv:30,stage:"adult",move:"grapebloom"}, {lv:34,stage:"adult",move:"blankethills"},
      {lv:40,stage:"adult",move:"strangle"}, {lv:44,stage:"adult",move:"topple"}, {lv:48,stage:"adult",move:"deepcrown"},
      {lv:54,stage:"elder",move:"woodycrown"} ] },
  thrummet: { no:3, name:"Thrummet", active:"day", flies:["adult","elder"], growth:"slow", found:{ forest:1, pine:0.25, kudzu:0.1 }, rarity:0.7, catchK:0.75, appetite:"small", stageStats:{ baby:{hp:0.88,atk:0.92,def:1.14,ele:1.06,res:0.84,spd:0.77}, adolescent:{hp:0.88,atk:0.92,def:1.14,ele:1.06,res:0.84,spd:0.77}, adult:{hp:0.85,atk:1.01,def:0.75,ele:1.35,res:0.93,spd:1.7}, elder:{hp:0.87,atk:1.03,def:0.95,ele:1.32,res:0.95,spd:1.16} }, base:{hp:0.85,atk:0.95,def:0.9,ele:1.05,res:0.9,spd:1.2}, fastHours:12, path:"sprites/thrummet", types:["Bug","Air"], lifespanDays:35, habitat:{ wet:[0.2,0.5,0.85] }, eats:HOMEFOOD,
    diet:"Tree sap", based:"Cicada", biomes:{ forest:1, pine:0.4, kudzu:0.2 }, sizeMul:0.6, temper:[0.2,0.6],
    // No adolescence: a long underground nymph (Bug/Earth), then a short loud winged adult (Bug/Air)
    stageEnds:[0.7,0.7,0.95], stageTypes:{ baby:["Bug","Earth"] }, elder:{ spd:0.8, ele:1.1 }, stamina:0.9,
    // Colour ramps in its sprite: olive body (main); red eyes, orange wing veins and the nymph's tan shell together (accent); the blue wing shimmer stays put
    palette:{ main:{ hue:50, width:12, minSat:0.3, minVal:0.2, range:38 }, accent:{ hue:10, width:20, minSat:0.28, minVal:0.3, range:30 } },
    learnset:[ {lv:1,move:"pierce"}, {lv:6,move:"saptap"}, {lv:11,move:"digin"}, {lv:16,move:"emergence"},
      {lv:22,stage:"adult",move:"molt"}, {lv:26,stage:"adult",move:"drone"}, {lv:32,stage:"adult",move:"wingwhir"},
      {lv:38,stage:"adult",move:"chorusswell"}, {lv:44,stage:"adult",move:"seventeenyears"} ] },
  scuffinch: { no:4, name:"Scuffinch", active:"day", growth:"fast", found:{ meadow:1, forest:0.5, kudzu:0.25, clay:0.25 }, rarity:1, catchK:1.25, appetite:"medium", critters:["worm","beetle","cricket","grub"], stageStats:{ baby:{hp:0.6,atk:0.74,def:0.4,ele:0.55,res:0.55,spd:0.93}, adolescent:{hp:0.64,atk:0.86,def:0.58,ele:0.64,res:0.64,spd:1.24}, adult:{hp:0.76,atk:1.08,def:0.69,ele:0.76,res:0.76,spd:1.36}, elder:{hp:0.75,atk:1.01,def:0.68,ele:0.86,res:0.82,spd:1.02} }, base:{hp:0.9,atk:1.1,def:0.85,ele:0.9,res:0.9,spd:1.3}, fastHours:24, path:"sprites/scuffinch", types:["Air"], lifespanDays:21, habitat:{ wet:[0.15,0.45,0.8] }, eats:HOMEFOOD,
    diet:"Bugs scratched out of leaf litter", based:"Brown thrasher", biomes:{ meadow:0.8, forest:0.6, kudzu:0.4, clay:0.3 }, sizeMul:0.7, temper:[0.45,1.0],
    // The old singer: slower, wiser
    elder:{ spd:0.8, atk:0.9, ele:1.1, res:1.05 }, stamina:0.8,
    // Colour ramps in its sprite: rust-brown back, wings and tail (turns between brown and brick red), cream breast (pale buff to warm cream); the yellow eye and white wing bars stay put
    palette:{ main:{ hue:9, width:12, minSat:0.4, range:21 }, accent:{ hue:28, width:12, minSat:0.1, minVal:0.8, range:22 } },
    learnset:[ {lv:1,move:"peck"}, {lv:5,move:"leafflick"}, {lv:9,move:"wingattack"}, {lv:14,move:"doublephrase"},
      {lv:20,stage:"adolescent",move:"dirtscuff"}, {lv:26,stage:"adolescent",move:"borrowedsong"}, {lv:32,stage:"adult",move:"hedgedive"},
      {lv:36,stage:"adult",move:"dawnchorus"}, {lv:40,stage:"adult",move:"scoldingcall"}, {lv:44,stage:"adult",move:"nestfury"},
      {lv:50,stage:"elder",move:"thousandsongs"} ] },
  flintback: { no:5, name:"Flintback", active:"day", growth:"medium", found:{ granite:1, clay:0.25, pine:0.1 }, rarity:0.7, catchK:1, appetite:"medium", critters:["beetle","cricket","ant"], stageStats:{ baby:{hp:0.52,atk:0.68,def:0.58,ele:0.83,res:0.62,spd:0.97}, adolescent:{hp:0.69,atk:0.82,def:0.88,ele:1.01,res:0.76,spd:0.94}, adult:{hp:0.8,atk:0.94,def:1.02,ele:1.28,res:0.87,spd:1.09}, elder:{hp:0.76,atk:0.9,def:1.11,ele:1.1,res:1.05,spd:0.88} }, base:{hp:0.9,atk:1.0,def:1.05,ele:1.15,res:0.95,spd:1.1}, fastHours:36, path:"sprites/flintback", palette:{ main:{ hue:212, width:22, minSat:0.35, range:30 }, accent:{ hue:28, width:20, minSat:0.5, range:30 } }, types:["Earth","Fire"], lifespanDays:24, habitat:{ wet:[0.05,0.25,0.6] }, eats:HOMEFOOD,
    diet:"Bugs", based:"Fence lizard on hot granite", biomes:{ granite:1, clay:0.3, pine:0.2 }, sizeMul:0.7, temper:[0.2,0.7],
    elder:{ spd:0.85, ele:1.1, res:1.05 }, stamina:1.0,
    learnset:[ {lv:1,move:"flintstrike"}, {lv:5,move:"pushups"}, {lv:10,move:"gritspray"}, {lv:15,move:"bask"},
      {lv:21,stage:"adolescent",move:"hotstone"}, {lv:27,stage:"adolescent",move:"taildrop"}, {lv:33,stage:"adult",move:"flintflash"},
      {lv:38,stage:"adult",move:"hotrocks"}, {lv:44,stage:"adult",move:"graniteslam"}, {lv:50,stage:"elder",move:"oldcoal"} ] },
  shoalclaw: { no:6, name:"Shoalclaw", active:"night", growth:"fast", found:{ shoal:1, creek:1, river:0.25 }, rarity:1, catchK:1.25, appetite:"small", critters:["snail"], stageStats:{ baby:{hp:0.6,atk:0.84,def:0.59,ele:0.5,res:0.6,spd:0.65}, adolescent:{hp:0.72,atk:1.02,def:0.91,ele:0.61,res:0.72,spd:0.61}, adult:{hp:0.83,atk:1.17,def:1.17,ele:0.7,res:0.83,spd:0.7}, elder:{hp:0.77,atk:1.36,def:1.09,ele:0.65,res:0.77,spd:0.49} }, base:{hp:0.95,atk:1.2,def:1.2,ele:0.85,res:0.95,spd:0.85}, fastHours:24, path:"sprites/shoalclaw", palette:{ main:{ hue:12, width:15, minSat:0.45, range:27 }, accent:{ hue:55, width:20, minSat:0.25, range:24 } }, types:["Water","Earth"], lifespanDays:18,
    // Moults (decided Nov 30): baby, then five adult sizes with a few hours' soft moult between each,
    // then elder (no adolescent). A critical hit can break off its big claw; it grows back at the next moult.
    stageEnds:[0.107,0.107,0.857], moults:5, clawless:true, habitat:{ wet:[0.5,0.85,1.0] }, eats:[...HOMEFOOD,"algae"],
    diet:"Algae and debris on the riverbed", based:"Chattahoochee crayfish", biomes:{ shoal:1, creek:0.8, river:0.3 }, sizeMul:0.7, temper:[0.4,1.0],
    elder:{ atk:1.1, def:1.1, spd:0.8 }, stamina:1.0,
    learnset:[ {lv:1,move:"pinch"}, {lv:5,move:"siltcloud"}, {lv:9,move:"splash"}, {lv:14,move:"clawclamp"},
      {lv:19,stage:"adolescent",move:"mudfort"}, {lv:24,stage:"adolescent",move:"tailflip"}, {lv:26,stage:"adult",move:"newshell"}, {lv:29,stage:"adult",move:"riverbedrake"},
      {lv:34,stage:"adult",move:"crushingclaw"}, {lv:40,stage:"elder",move:"oldpincer"} ] },
  glimmerwick: { no:7, name:"Glimmerwick", active:"night", flies:["adult","elder"], liesFlat:["baby"], growth:"fast", found:{ meadow:1, creek:0.5, forest:0.25 }, rarity:1, catchK:1.25, appetite:"small", critters:["snail"], stageStats:{ baby:{hp:0.49,atk:0.34,def:0.39,ele:0.85,res:0.62,spd:0.66}, adolescent:{hp:0.45,atk:0.20,def:0.95,ele:1.02,res:1.05,spd:0.25}, adult:{hp:0.52,atk:0.45,def:0.52,ele:1.25,res:0.82,spd:1.25}, elder:{hp:0.51,atk:0.45,def:0.51,ele:1.05,res:0.93,spd:1.11} }, base:{hp:0.75,atk:0.7,def:0.75,ele:1.35,res:1.0,spd:1.35}, fastHours:12, path:"sprites/glimmerwick", palette:{ main:{ hue:57, width:18, minSat:0.4, range:45 }, accent:{ hue:0, width:15, minSat:0.5, range:30 } }, types:["Electric","Bug"], lifespanDays:14,
    // Life cycle like a real firefly (decided Nov 30): glowworm 5 days (Bug/Earth since Dec 13, grounded), pupa 2 days
    // (Bug/Earth; doesn't move or eat, a slow wall), adult 5 and elder 2 (Electric/Bug). Its lantern glows (glow:true).
    stageEnds:[5/14,7/14,12/14], stageTypes:{ baby:["Bug","Earth"], adolescent:["Bug","Earth"] }, stageLabels:{ baby:"Glowworm", adolescent:"Pupa" }, pupa:true, glow:true, habitat:{ wet:[0.3,0.6,0.95] }, eats:HOMEFOOD,
    diet:"Nectar and dew", based:"Firefly", biomes:{ meadow:0.9, creek:0.7, forest:0.3 }, sizeMul:0.5, temper:[0.1,0.5],
    // Afterglow: whatever knocks it out may be left paralyzed
    trait:"afterglow", elder:{ spd:0.8, ele:1.05 }, stamina:0.7,
    learnset:[ {lv:1,move:"zap"}, {lv:4,move:"flashpattern"}, {lv:8,move:"shock"}, {lv:12,move:"nightswarm"},
      {lv:17,stage:"adolescent",move:"falsesignal"}, {lv:22,stage:"adult",move:"glowwormdrift"}, {lv:27,stage:"adult",move:"heatlightning"},
      {lv:33,stage:"elder",move:"lastlight"} ] },
  possumbra: { no:8, name:"Possumbra", active:"night", growth:"medium", found:{ forest:0.5, kudzu:0.5, pine:0.5, meadow:0.25, clay:0.25, creek:0.25 }, rarity:0.5, catchK:1, appetite:"medium", critters:["worm","beetle","snail","grub"], stageStats:{ baby:{hp:0.72,atk:0.57,def:0.62,ele:0.72,res:0.99,spd:0.57}, adolescent:{hp:0.91,atk:0.72,def:0.79,ele:0.91,res:1.04,spd:0.72}, adult:{hp:1.08,atk:0.85,def:0.92,ele:1.08,res:1.22,spd:0.85}, elder:{hp:1.1,atk:0.79,def:0.86,ele:1.0,res:1.26,spd:0.67} }, base:{hp:1.05,atk:0.9,def:0.95,ele:1.05,res:1.15,spd:0.9}, fastHours:48, scavenger:true, path:"sprites/possumbra", palette:{ main:{ hue:285, width:18, minSat:0.2, minVal:0.35, range:60 }, accent:{ hue:345, width:22, minSat:0.25, minVal:0.5, range:30 } }, types:["Spirit","Normal"], lifespanDays:20, habitat:{ wet:[0.15,0.5,0.9] }, eats:[...HOMEFOOD,"kudzu","wildflower"],
    diet:"Almost anything", based:"Opossum (plays dead)", biomes:{ forest:0.6, kudzu:0.6, pine:0.5, meadow:0.4, clay:0.4, creek:0.3 }, sizeMul:0.9, temper:[0.05,0.45],
    // Venom-Proof: can't be poisoned
    trait:"venomProof", elder:{ hp:1.1, res:1.1, spd:0.85 }, stamina:1.1,
    learnset:[ {lv:1,move:"bite"}, {lv:5,move:"fiftytoothhiss"}, {lv:10,move:"moonlessstare"}, {lv:15,move:"tailgrip"},
      {lv:21,stage:"adolescent",move:"playdead"}, {lv:27,stage:"adolescent",move:"tickgroom"}, {lv:33,stage:"adult",move:"scavenge"},
      {lv:39,stage:"adult",move:"graveyardshift"}, {lv:46,stage:"elder",move:"deathscent"} ] },
  clattershell: { no:9, name:"Clattershell", active:"dusk", growth:"slow", found:{ pine:1, clay:1, forest:0.1 }, rarity:0.7, catchK:0.75, appetite:"large", critters:["worm","grub","ant"], stageStats:{ baby:{hp:0.81,atk:0.75,def:1.02,ele:0.51,res:1.18,spd:0.35}, adolescent:{hp:0.95,atk:0.88,def:1.43,ele:0.59,res:1.38,spd:0.38}, adult:{hp:1.09,atk:1.0,def:1.82,ele:0.68,res:1.58,spd:0.43}, elder:{hp:1.03,atk:0.86,def:1.9,ele:0.64,res:1.49,spd:0.35} }, base:{hp:1.0,atk:0.95,def:1.45,ele:0.75,res:1.3,spd:0.6}, fastHours:48, path:"sprites/clattershell", palette:{ main:{ hue:18, width:16, minSat:0.45, minVal:0.3, range:27 }, accent:{ hue:358, width:20, minSat:0.15, range:33 } }, types:["Metal","Earth"], stageTypes:{ baby:["Earth"], adolescent:["Earth"] }, lifespanDays:32, habitat:{ wet:[0.1,0.35,0.7] }, eats:HOMEFOOD,
    diet:"Grubs and roots", based:"Armadillo", biomes:{ pine:1, clay:0.8, forest:0.2 }, sizeMul:0.9, temper:[0.2,0.6],
    elder:{ def:1.1, spd:0.8 }, stamina:1.2,
    learnset:[ {lv:1,move:"bump"}, {lv:6,move:"brace"}, {lv:11,move:"pounce"}, {lv:17,move:"platebash"},
      {lv:23,stage:"adolescent",move:"dig"}, {lv:35,stage:"adult",move:"grub"}, {lv:41,stage:"adult",move:"heavylanding"},
      {lv:48,stage:"elder",move:"ironhide"} ] },
  duskhowl: { no:10, name:"Duskhowl", active:"dusk", growth:"veryslow", found:{ meadow:0.1, forest:0.1, pine:0.1, clay:0.1, kudzu:0.1 }, rarity:0.15, minAreaLevel:15, catchK:0.45, appetite:"gorger", stageStats:{ baby:{hp:0.98,atk:0.93,def:0.85,ele:0.79,res:0.79,spd:1.12}, adolescent:{hp:1.15,atk:1.3,def:1.0,ele:0.93,res:0.93,spd:1.32}, adult:{hp:1.39,atk:1.57,def:1.21,ele:1.12,res:1.12,spd:1.39}, elder:{hp:1.31,atk:1.47,def:1.14,ele:1.16,res:1.22,spd:1.11} }, base:{hp:1.15,atk:1.25,def:1.05,ele:1.0,res:1.0,spd:1.15}, fastHours:72, scavenger:true, path:"sprites/duskhowl", palette:{ main:{ hue:20, width:18, minSat:0.55, minVal:0.6, range:45 }, accent:{ hue:15, width:25, minSat:0.2, range:21 } }, types:["Normal","Spirit"], stageTypes:{ baby:["Normal"], adolescent:["Normal"], elder:["Spirit"] }, lifespanDays:40, habitat:{ wet:[0.1,0.4,0.8] }, eats:HOMEFOOD,
    diet:"Hunts smaller creatures", based:"Coyote", biomes:{ meadow:0.3, forest:0.3, pine:0.3, clay:0.3, kudzu:0.2 }, sizeMul:1.3, temper:[0.55,1.0],
    elder:{ atk:0.9, ele:1.1, res:1.1 }, stamina:1.3,
    learnset:[ {lv:1,move:"bite"}, {lv:7,move:"yipcall"}, {lv:13,move:"hamstring"}, {lv:19,move:"stalk"},
      {lv:26,stage:"adolescent",move:"duskhowl"}, {lv:33,stage:"adult",move:"rundown"}, {lv:40,stage:"adult",move:"frenzy"},
      {lv:47,stage:"adult",move:"moonchase"}, {lv:55,stage:"elder",move:"packleader"} ] },
};
export const ATLANTA_SPECIES = Object.keys(SPECIES).filter(k => SPECIES[k].biomes);
export const DIRS8 = ["east","south-east","south","south-west","west","north-west","north","north-east"];
// Life stage by share of lifespan lived; scale shrinks the young since every
// stage's art fills the same 96px frame. For a 28-day Ramtarug that's about
// 3 days a baby, 5 an adolescent, 16 an adult and 4 an elder.
export const STAGES = [
  { id:"baby",       until:0.107, scale:0.6, label:"Baby" },
  { id:"adolescent", until:0.286, scale:0.8, label:"Adolescent" },
  { id:"adult",      until:0.857, scale:1.0, label:"Adult" },
  { id:"elder",      until:Infinity, scale:1.0, label:"Elder" },
];
// Where each stage ends, as a share of its life. Species can set their own (stageEnds:[baby, adolescent, adult]).
export const stageEnds=c=>SPECIES[c?.species]?.stageEnds||[STAGES[0].until,STAGES[1].until,STAGES[2].until];
// ─── Moults (Shoalclaw, decided Nov 30) ───────────────────────────────────────
// Its adult life is split into sizes (sp.moults); each new size starts with a few hours' moult,
// soft and pale with very low Defense. Each size is bigger, with more HP.
export const MOULT_MS=3*3600000;
export const INSTAR_SCALE=[0.72,0.8,0.87,0.94,1.0], INSTAR_HP=[0.85,0.92,1.0,1.07,1.15];
// Which adult size it's at (0 = the first); becoming an elder is one more moult (sp.moults); -1 before it's an adult
export function instarOf(c){
  const sp=SPECIES[c?.species]; if(!sp?.moults||!c||c.isEgg) return -1;
  const ends=stageEnds(c), f=(c.age||0)/(c.maxAge||1);
  if(f<ends[1]) return -1;
  if(f>=ends[2]) return sp.moults;
  return Math.min(sp.moults-1,Math.floor((f-ends[1])/(ends[2]-ends[1])*sp.moults));
}
// An elder that lost its claw still moults, just rarely: once, a day after losing it (decided Nov 30)
export const ELDER_REGROW_MS=24*3600000;
const elderRegrowAt=c=>c.clawLost!=null&&c.clawLostAt!=null&&instarOf(c)===c.clawLost&&c.clawLost===SPECIES[c.species]?.moults?c.clawLostAt+ELDER_REGROW_MS:null;
// New Shell (a move, decided Nov 30): it moults on the spot. Each one makes it 1% bigger and gives
// 1% more HP for good, on top of its natural sizes, with no limit.
export const EXTRA_MOULTS_MAX=Infinity, EXTRA_HP=0.01, EXTRA_SCALE=0.01;
export function moulting(c){
  if(c?.forcedMoultAt!=null&&(c.age||0)>=c.forcedMoultAt&&(c.age||0)-c.forcedMoultAt<MOULT_MS) return true;
  const i=instarOf(c); if(i<1) return false;
  const sp=SPECIES[c.species], ends=stageEnds(c), age=c.age||0;
  // Each new size, and becoming an elder, starts with a moult
  const start=(i>=sp.moults?ends[2]:ends[1]+(ends[2]-ends[1])*i/sp.moults)*(c.maxAge||1);
  if(age-start<MOULT_MS) return true;
  const t=elderRegrowAt(c);
  return t!=null&&age>=t&&age-t<MOULT_MS;
}
// Its big claw is gone: knocked off at this size and not yet grown back by a moult
export const clawGone=c=>{
  if(!c||c.clawLost==null||!SPECIES[c.species]?.clawless||instarOf(c)!==c.clawLost) return false;
  const t=elderRegrowAt(c); return t==null||(c.age||0)<t;
};
const labelled={};
export function lifeStage(c){
  const f=(c.age||0)/(c.maxAge||1), ends=stageEnds(c);
  const i=ends.findIndex(e=>f<e), st=STAGES[i<0?3:i];
  // A moulting species: each adult size is drawn bigger; the elder bigger still
  if(SPECIES[c?.species]?.moults&&(st.id==="adult"||st.id==="elder")){
    const n=instarOf(c), m=moulting(c), x=Math.min(EXTRA_MOULTS_MAX,c.extraMoults||0), k=c.species+"/"+st.id+"/"+n+"/"+m+"/"+x;
    return labelled[k]||(labelled[k]={...st,scale:(st.id==="elder"?1.08:INSTAR_SCALE[n])*(1+EXTRA_SCALE*x),label:m?"Moulting":st.label,instar:n,moulting:m});
  }
  // Some species call a stage something else (Glimmerwick: Glowworm, Pupa)
  const lab=SPECIES[c?.species]?.stageLabels?.[st.id];
  if(!lab) return st;
  const k=c.species+"/"+st.id; return labelled[k]||(labelled[k]={...st,label:lab});
}
// "a" or "an" before a stage's name
export const aStage=st=>(/^[aeiou]/i.test(st.label)?"an ":"a ")+st.label.toLowerCase();
// A pupa (Glimmerwick's adolescent stage) doesn't move or eat: it lies in its cell until it hatches
export const isPupa=c=>!!c&&!c.isEgg&&!!SPECIES[c.species]?.pupa&&lifeStage(c).id==="adolescent";
export function speciesOf(c){ return SPECIES[c.species]||SPECIES.ramtarug; }
const spriteCache={};
const spriteListeners=new Set();
export function spriteImage(sp,stage,dir){
  if(sp.art) return placeholderSprite(sp.art,stage,dir);
  const key=`${sp.path}/${stage}/${dir}.png`;
  let img=spriteCache[key];
  if(!img){
    img=new Image();
    img.onload=()=>spriteListeners.forEach(f=>f());
    img.src=(import.meta.env.BASE_URL||"/")+key+"?v="+(typeof __BUILD_ID__!=="undefined"?__BUILD_ID__:"dev");
    spriteCache[key]=img;
  }
  return img.complete&&img.naturalWidth?img:null;
}
// ─── Colour from genes ────────────────────────────────────────────────────────
// Each species names the colour ramps in its art (main body colour, accent) by hue band,
// and how far each may shift. A creature's Main colour and Accent colour genes (0.6–1.4,
// 1 = the species' usual) rotate those pixels' hue within that range, so every creature
// looks a little different and colours run in families. Greys and whites stay put.
const hueDist=(a,b)=>Math.abs(((a-b+540)%360)-180);
function inBand(h,s,v,band){
  if(!band) return false;
  return s>=(band.minSat??0.25) && v>=(band.minVal??0) && hueDist(h,band.hue)<=band.width;
}
function rgb2hsv(r,g,b){ r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn;
  let h=0; if(d){ if(mx===r) h=((g-b)/d)%6; else if(mx===g) h=(b-r)/d+2; else h=(r-g)/d+4; h*=60; if(h<0) h+=360; }
  return [h, mx?d/mx:0, mx]; }
function hsv2rgb(h,s,v){ const c=v*s, x=c*(1-Math.abs((h/60)%2-1)), m=v-c; let r=0,g=0,b=0;
  if(h<60)[r,g,b]=[c,x,0]; else if(h<120)[r,g,b]=[x,c,0]; else if(h<180)[r,g,b]=[0,c,x]; else if(h<240)[r,g,b]=[0,x,c]; else if(h<300)[r,g,b]=[x,0,c]; else [r,g,b]=[c,0,x];
  return [Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)]; }
// How many degrees a creature's colour genes turn its main and accent colours
export function colourShift(c){
  const pal=speciesOf(c).palette; if(!pal) return [0,0];
  const turn=(v,range)=>Math.round(Math.max(-1,Math.min(1,((v??1)-1)/0.4))*(range||0)/4)*4; // steps of 4°
  return [turn(c.dna?.mainColor,pal.main?.range), turn(c.dna?.accentColor,pal.accent?.range)];
}
const tintCache={};
// The creature's own sprite: the species' art with its colours turned by its genes
// A species with bloom:true has a flowering version of its adult sprites ("bloom"), shown
// while the creature is ready to breed (the game registers that test; see breeding.js).
let bloomTest=null;
export const setBloomTest=f=>{ bloomTest=f; };
// (Dec 30, Corban) battle: a species can have its own battle pose for a view (battlePose:["south-west"]),
// drawn as <stage>/battle-<dir>.png; it's used only in battle, its normal sprite everywhere else
export function creatureSprite(c,stage,dir,battle=false){
  const sp0=speciesOf(c);
  if(battle&&sp0.battlePose?.includes(dir)){ const im=spriteImage(sp0,stage,"battle-"+dir); if(im) return im; }
  if(sp0.bloom&&stage==="adult"&&bloomTest&&bloomTest(c)) stage="bloom";
  // A Shoalclaw that lost its big claw has its own drawings; a moulting one is drawn soft and pale
  const folder=sp0.clawless&&(stage==="adult"||stage==="elder")&&clawGone(c)?stage+"-clawless":stage;
  const soft=!!sp0.moults&&(stage==="adult"||stage==="elder")&&moulting(c);
  // (until the clawless drawing has loaded, the normal one stands in, without being remembered for it)
  const sp=sp0, alt=folder!==stage?spriteImage(sp,folder,dir):null, base=alt||spriteImage(sp,stage,dir), used=alt?folder:stage;
  if(!base||(!sp.palette&&!soft)) return base;
  const [dm,da]=sp.palette?colourShift(c):[0,0];
  if(!dm&&!da&&!soft) return base;
  const key=`${sp.name}/${used}/${dir}/${dm}/${da}/${soft}`;
  let out=tintCache[key];
  if(!out){
    const w=base.naturalWidth||base.width, h=base.naturalHeight||base.height;
    out=document.createElement("canvas"); out.width=w; out.height=h;
    const g=out.getContext("2d"); g.imageSmoothingEnabled=false; g.drawImage(base,0,0,w,h);
    const im=g.getImageData(0,0,w,h), d=im.data, pal=sp.palette;
    for(let i=0;i<d.length;i+=4){
      if(d[i+3]<10) continue;
      const [hh,ss,vv]=rgb2hsv(d[i],d[i+1],d[i+2]);
      const t=pal?(inBand(hh,ss,vv,pal.main)?dm:inBand(hh,ss,vv,pal.accent)?da:0):0;
      if(!t&&!soft) continue;
      let H=(hh+t+360)%360, S=ss, V=vv;
      // Fresh from a moult: soft, pale and a little blue
      if(soft){ H=200; S=ss*0.3+0.06; V=0.45+vv*0.55; }
      const [r,gg,b]=hsv2rgb(H,S,V); d[i]=r; d[i+1]=gg; d[i+2]=b;
    }
    g.putImageData(im,0,0);
    out.src=out.toDataURL();
    tintCache[key]=out;
  }
  return out;
}
// ─── Glow: Glimmerwick's lantern (decided Nov 30) ─────────────────────────────
// The game finds the lantern's yellow-green pixels in each sprite, and blinks them like a
// real firefly: a half-second flash every 5–6 seconds, each one a little out of step.
// Glowworm a steady faint glow, pupa very dim, elder weak and flickering, Flash Pattern a burst.
const lanternCache=new WeakMap();
export function lanternOf(img){
  if(!img) return null;
  let L=lanternCache.get(img); if(L!==undefined) return L;
  const w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
  const cv=document.createElement("canvas"); cv.width=w; cv.height=h;
  const g=cv.getContext("2d"); g.imageSmoothingEnabled=false; g.drawImage(img,0,0,w,h);
  const im=g.getImageData(0,0,w,h), d=im.data, lit=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){ const o=i*4; if(d[o+3]<10) continue;
    const [hh,ss,vv]=rgb2hsv(d[o],d[o+1],d[o+2]);
    if(hh>=50&&hh<=112&&ss>=0.15&&vv>=0.4) lit[i]=1; }
  // The near-white heart of a bright lantern
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=y*w+x, o=i*4; if(lit[i]||d[o+3]<10||Math.min(d[o],d[o+1],d[o+2])<200) continue;
    let n=0; for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++){ const xx=x+dx, yy=y+dy; if(xx>=0&&yy>=0&&xx<w&&yy<h&&lit[yy*w+xx]===1) n++; }
    if(n>=3) lit[i]=2; }
  // Drop stray specks (a yellow wing edge): keep clumps of 3 or more
  const seen=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){ if(!lit[i]||seen[i]) continue; const st=[i], comp=[]; seen[i]=1;
    while(st.length){ const j=st.pop(); comp.push(j); const x=j%w, y=(j/w)|0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const xx=x+dx, yy=y+dy, k=yy*w+xx; if(xx>=0&&yy>=0&&xx<w&&yy<h&&lit[k]&&!seen[k]){ seen[k]=1; st.push(k); } } }
    if(comp.length<3) for(const j of comp) lit[j]=0; }
  // (just the lantern, in its own colours, for drawing over the dark at night)
  const onlyCv=document.createElement("canvas"); onlyCv.width=w; onlyCv.height=h;
  const og=onlyCv.getContext("2d"), oim=og.createImageData(w,h);
  for(let i=0;i<w*h;i++) if(lit[i]) for(let k=0;k<4;k++) oim.data[i*4+k]=d[i*4+k];
  og.putImageData(oim,0,0);
  let n=0, sx=0, sy=0, sr=0, sg=0, sb=0;
  for(let i=0;i<w*h;i++){ if(!lit[i]) continue; const o=i*4; n++; sx+=i%w; sy+=(i/w)|0; sr+=d[o]; sg+=d[o+1]; sb+=d[o+2];
    // Unlit: the lantern goes a dull olive
    const [hh,ss,vv]=rgb2hsv(d[o],d[o+1],d[o+2]); const [r,gg,b]=hsv2rgb(lit[i]===2?70:hh,Math.max(ss,0.35)*0.6,vv*0.38); d[o]=r; d[o+1]=gg; d[o+2]=b; }
  if(!n){ lanternCache.set(img,null); return null; }
  g.putImageData(im,0,0);
  L={ dim:cv, only:onlyCv, cx:sx/n, cy:sy/n, r:Math.sqrt(n)*0.9+3, w, color:[Math.round(sr/n),Math.round(sg/n),Math.round(sb/n)] };
  lanternCache.set(img,L); return L;
}
const noise=k=>{ let x=Math.sin(k*12.9898+78.233)*43758.5453; return x-Math.floor(x); };
// How bright its lantern is right now (0 dark … 1 full flash)
// ─── Shadows (decided Dec 1) ─────────────────────────────────────────────────
// Each creature casts its own silhouette as a shadow: its outline flattened onto the ground at
// its lowest row and leaned back, so the shadow meets every foot, tail and claw whatever the pose
// or view. One lying flat on the ground (a glowworm) casts its whole outline, nudged down and
// right, so all of it looks to touch the ground. Built once per sprite, at sprite size.
const shadowCache=new WeakMap();
export function groundShadow(img,flat=false){
  if(!img||!(img.naturalHeight||img.height)||img.complete===false) return null; // (an image still loading; a recoloured canvas is ready)
  const key=flat?"f":"s"; let byImg=shadowCache.get(img); if(byImg?.[key]) return byImg[key];
  const w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
  let out=null;
  try{
    const cv=document.createElement("canvas"); cv.width=w; cv.height=h; const g=cv.getContext("2d"); g.drawImage(img,0,0);
    const d=g.getImageData(0,0,w,h).data, on=(x,y)=>d[(y*w+x)*4+3]>40, A=82;
    let top=-1,bot=-1;
    for(let y=0;y<h;y++){ let n=0; for(let x=0;x<w;x++) if(on(x,y)) n++; if(n>=2){ if(top<0) top=y; bot=y; } }
    if(bot>=0){
      if(flat){
        const sc=document.createElement("canvas"); sc.width=w; sc.height=h; const sg=sc.getContext("2d"), im=sg.createImageData(w,h);
        for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(on(x,y)) im.data[(y*w+x)*4+3]=A;
        sg.putImageData(im,0,0); out={cv:sc,dx:2,dy:3};
      } else {
        const hgt=bot-top+1, sq=Math.max(3,Math.round(hgt*0.28)), sw=w+sq+2;
        const sc=document.createElement("canvas"); sc.width=sw; sc.height=sq; const sg=sc.getContext("2d"), im=sg.createImageData(sw,sq);
        for(let y=0;y<sq;y++){ const sy=top+Math.min(hgt-1,Math.floor(y*hgt/sq)), lean=Math.round((sq-y)*0.9);
          for(let x=0;x<w;x++) if(on(x,sy)) im.data[(y*sw+x+lean)*4+3]=A; }
        sg.putImageData(im,0,0); out={cv:sc,dx:0,dy:bot+3-sq};
      }
    }
  }catch{ out=null; }
  if(out){ byImg=byImg||{}; byImg[key]=out; shadowCache.set(img,byImg); }
  return out;
}
// Ones that lie flat on the ground (the glowworm)
export const liesFlat=c=>!!speciesOf(c).liesFlat?.includes(lifeStage(c).id);
// Flying stages hover over their shadow instead of standing on it
// ─── Daily rhythms (decided Dec 6) ─────────────────────────────────────────────
// When each species is up and about, by its real animal: "day" (Kudzoon, Scuffinch, Flintback,
// Thrummet), "night" (Shoalclaw, Glimmerwick, Possumbra, Ramtarug) or "dusk" (out from dusk,
// through the night, to dawn: Clattershell, Duskhowl). `day` is the sky's daylight, 0 dark … 1 full day.
export const awakeTime=(c,day)=>{ const a=speciesOf(c).active||"day"; return a==="day"?day>=0.5:a==="night"?day<0.5:day<0.85; };
export const flies=c=>!!speciesOf(c).flies?.includes(lifeStage(c).id);
export function glowLevel(c,stage,now=performance.now(),burstUntil=0){
  const id=(c.id|0)+1;
  if(burstUntil>now) return Math.floor(now/130)%2?1:0.1;            // Flash Pattern: a quick burst
  if(stage==="baby") return 0.5+0.08*Math.sin(now/900+id);            // glowworm: a steady faint glow
  if(stage==="adolescent") return 0.22+0.05*Math.sin(now/1600+id);   // pupa: very dim, through its skin
  const P=5200+(id*977)%900, t=now+id*1337, cyc=Math.floor(t/P), ph=t-cyc*P, dur=550;
  if(stage==="elder"){
    if(noise(cyc+id)<0.3||ph>=dur) return 0.08;                       // weak, sometimes missed
    return 0.08+0.5*Math.sin(Math.PI*ph/dur)*(0.45+0.55*noise(Math.floor(now/70)+id));
  }
  return ph<dur?0.12+0.88*Math.sin(Math.PI*ph/dur):0.12;
}
// Draw a glowing creature: the dim sprite, the lit one over it by how bright it is, and a halo
export function drawGlowing(ctx,img,level,x,y,w,h){
  const L=lanternOf(img);
  if(!L){ ctx.drawImage(img,x,y,w,h); return; }
  const a0=ctx.globalAlpha;
  ctx.drawImage(L.dim,x,y,w,h);
  ctx.globalAlpha=a0*Math.max(0,Math.min(1,level)); ctx.drawImage(img,x,y,w,h); ctx.globalAlpha=a0;
  drawHalo(ctx,x+L.cx*w/L.w,y+L.cy*h/L.w,L.r*w/L.w*2.4,level,L.color);
}
export function drawHalo(ctx,gx,gy,R,level,color=[200,240,90]){
  if(level<0.1||R<1) return;
  const [r,g,b]=color, gr=ctx.createRadialGradient(gx,gy,0,gx,gy,R);
  gr.addColorStop(0,`rgba(${r},${g},${b},${0.55*level})`); gr.addColorStop(0.45,`rgba(${r},${g},${b},${0.22*level})`); gr.addColorStop(1,`rgba(${r},${g},${b},0)`);
  ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=gr; ctx.beginPath(); ctx.arc(gx,gy,R,0,Math.PI*2); ctx.fill(); ctx.restore();
}
// Preload every stage and direction so sprites never pop in mid-game
Object.values(SPECIES).filter(sp=>!sp.art).forEach(sp=>[...STAGES.map(st=>st.id),...(sp.bloom?["bloom"]:[])].forEach(st=>DIRS8.forEach(d=>spriteImage(sp,st,d))));
export function useSpritesLoaded(){
  const [,setV]=useState(0);
  useEffect(()=>{const f=()=>setV(v=>v+1);spriteListeners.add(f);return()=>spriteListeners.delete(f);},[]);
}
// Facing from movement on the top-down map; remembered while standing still
const facingById=new Map();
// Turn one step (an eighth of a turn) left or right where it stands, e.g. south to south-west
export function turnFacing(c,dir=Math.random()<0.5?-1:1){
  const cur=facingById.get(c.id)||"south-east", i=DIRS8.indexOf(cur);
  facingById.set(c.id,DIRS8[((i<0?0:i)+dir+8)%8]);
}
// (Dec 22, Corban: they flicked back and forth) A new way to face has to hold a moment before it
// turns: a quarter of a second for a small turn, longer for a big one, so jostling and stepping
// round others doesn't make it flip. A turn of one step (south to south-west) also needs the way
// it's going to be well into the new direction, not just over the line.
const faceCand=new Map();
const nowMs=()=>(typeof performance!=="undefined"?performance.now():Date.now());
export function facingOf(c){
  const sx=c.dcol, sy=c.drow, cur=facingById.get(c.id);
  if(Math.hypot(sx,sy)>0.004){
    const a=Math.atan2(sy,sx), f=a/(Math.PI/4);
    const i=((Math.round(f)%8)+8)%8, nd=DIRS8[i];
    if(!cur){ facingById.set(c.id,nd); return nd; }
    if(nd===cur){ faceCand.delete(c.id); return cur; }
    const ci=DIRS8.indexOf(cur), steps=Math.min((i-ci+8)%8,(ci-i+8)%8);
    // (one step over: only once it's clearly past the halfway line between the two)
    if(steps===1){ const off=Math.abs(((f-ci)%8+12)%8-4); if(off<0.75) { faceCand.delete(c.id); return cur; } }
    const t=nowMs(), k=faceCand.get(c.id);
    if(!k||k.dir!==nd){ faceCand.set(c.id,{dir:nd,since:t}); return cur; }
    if(t-k.since>=(steps<=1?250:steps===2?350:500)){ facingById.set(c.id,nd); faceCand.delete(c.id); return nd; }
    return cur;
  }
  return cur||"south-east";
}
// A plain egg: the same for every species
export function EggIcon({size=28}){
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-label="Egg" style={{flexShrink:0}}>
    <ellipse cx="12" cy="13" rx="7.5" ry="9.5" fill="#2a2420"/>
    <ellipse cx="12" cy="13" rx="6.3" ry="8.3" fill="#efe6cf"/>
    <rect x="8.5" y="7" width="2.5" height="2.5" fill="#fffaf0"/>
    <rect x="14" y="12" width="1.5" height="1.5" fill="#a08a6a"/><rect x="10" y="16" width="1.5" height="1.5" fill="#a08a6a"/><rect x="15" y="17" width="1.2" height="1.2" fill="#a08a6a"/>
  </svg>;
}
export function CreatureIcon({c,size=28,dir="south-east"}){
  useSpritesLoaded();
  if(c?.isEgg) return <div style={{width:size,height:size,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><EggIcon size={Math.round(size*0.7)}/></div>;
  const st=lifeStage(c), sp=speciesOf(c);
  const img=creatureSprite(c,st.id,dir);
  const px=Math.round(size*(0.75+0.25*st.scale));
  return <div style={{width:size,height:size,display:"flex",alignItems:"flex-end",justifyContent:"center",flexShrink:0}}>
    {img?<img src={img.src} alt={sp.name} width={px} height={px} style={{imageRendering:"pixelated",display:"block"}}/>:null}
  </div>;
}

export function SlotSprite({c}){
  useSpritesLoaded();
  const st=lifeStage(c), img=creatureSprite(c,st.id,"south-east");
  const w=Math.round((62+20*st.scale));
  return img?<img src={img.src} alt="" style={{width:w+"%",imageRendering:"pixelated",display:"block",marginTop:-4,pointerEvents:"none"}}/>:null;
}

