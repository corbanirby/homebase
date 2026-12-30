# Homebase Game Design

Started Nov 2, 2026 by Corban Irby. **This file is the main copy of the design** (moved here from a Claude doc on Nov 17, 2026); edit it here and commit it with the code.

The decisions made so far, topic by topic. Current progress and what's next are in the status notes (Homebase project in Claude) and the git log.

## Already built

- Playable at https://corbanirby.github.io/homebase/ (GitHub Pages; the old Netlify site is no longer the main one).
- **Ramtarug is species #1**, with hand-made pixel sprites for baby, adolescent, adult and elder, in 8 directions each. Creatures face the way they walk, and younger stages are drawn smaller.

## 1. Core game loop

- **The story:** you start in the modern real world. Someone gives you an ultra-rare pod; picking your starter means picking which pod, and which biome, you get.
- **Your homebase is inside that pod:** a private world in your starter's biome, where you raise creatures, grow plants and build. Only you can change it.
- **Starting kit:** two creatures of one species, plus seeds of the plant they eat.
- **Starters:** pick one of three random species from anywhere in the world, excluding local species, so it feels rare.
- **The shared world is a giant pod grown over the real Earth.** A door in your homebase leads there, and you come out wherever you are by GPS. The door appears at that spot, and you walk back to it to go home.
- **The shared world** starts with a base layer generated from real map data (parks become grassland, rivers become water), drawn with pixel tiles. Players build on top of it over time.
- **Main goal:** a strong ecosystem, which gives you a strong battle team. Alongside that: building your homebase, adding art to the game and leaving your mark on the shared world.
- **Build order:** finish the homebase first (no server needed). Then a single-player test version of the shared world. Then move it onto servers for sharing.

## 2. Time

- **Real time.** The game saves when you leave and works out what happened when you return, like Animal Crossing. No limit on how long you can be away.
- **Lifespan varies by species** and is a trade-off: short-lived species grow up, breed and level fast; long-lived ones are slow but end up stronger. Roughly a week for insects, about 4 weeks for Ramtarug, months for rare long-lived species. Each creature's lifespan gene shifts it a bit.
- **Everything keeps running while you're away:** plants grow, creatures eat, heal, age, breed, lay eggs, and eggs hatch. You get a short report when you return. Very long absences are reported as highlights.
- **Living ecosystem:** creatures feed themselves from the plants you've grown. A balanced homebase runs fine without you; an overcrowded one loses its weakest. Imbalance is punished, not absence.
- **One clock for every creature,** including those you carry. Pods slow aging but don't stop it.
- **Day and night follow your real local time.**

## 3. Environments and regions

- **Habitat and type are separate.** Habitat is where a creature lives, what it eats and what it needs at home. Type is its battle element. They often match but don't have to.
- **Biomes:** grassland, forest, rainforest, swamp, lake and river, coast and ocean, desert, mountain, tundra, volcano, cave and city, each with its own food plants.
- **Creatures shape their environment,** each type helping and harming something. Poison kills most plants but lets toxic ones grow; fire burns plants but enriches the soil; water feeds nearby plants but can flood dry-land ones.
- **Every region should feel like a different game:** real climate (latitude, elevation, season, weather), native species lists per region, a regional look for the terrain, and migration with the seasons. Ice creatures in Atlanta would be rare; you'd go north in winter to find them.
- **Your homebase climate is yours to choose,** so an Atlanta player can raise ice creatures in a snow homebase.
- **Shared-world creatures have limited influence:** a released creature that fits the local climate can spread; one that doesn't stays rare or dies out there.
- **Ramtarug** is a poison creature native to the coastal-plain swamps of south Georgia and Florida (around the Okefenokee), so it is not local to Atlanta. It eats moss and reeds.
- **Ramtarug wades (Dec 22):** it's a swamp ram. Grown ones (not babies) step into the shallows, the water next to land, but never deep water; Shoalclaw stays the only swimmer. They wade to eat algae (now on Ramtarug's menu, shared with Shoalclaw), to rest in the shallows on hot afternoons (high sun in a warm climate, most after noon; little in winter), and that keeps them safe from Duskhowl, which can't hunt in the shallows (only Possumbra reaches in from the edge). A wading Ramtarug is drawn as it is with water round its legs; a swimming Shoalclaw is drawn faded under the surface.

## 4. Life cycle

**Breeding and eggs**

- Mainly two sexes. Every species lays eggs.
- Incubation time and clutch size depend on species. Eggs need the right climate to hatch, can be eaten by other creatures, and can be carried, traded or gifted. Hidden traits are a surprise at hatching.

**Death**

- Carcasses stay for a day or two: they fertilize nearby plants, feed scavenger species, and leave materials like bones and horns for building. One generic remains sprite per body size.
- A family tree records every creature that lived in your homebase.

**Fainting**

- A fainted creature doesn't recover on its own. It has a timer (around 24 hours, varying by species) to be nursed back at your homebase with healing plants, or at a healer in the shared world. Healers are both game-placed and player-built.
- **Risk zones:** dangerous parts of the shared world where losing carries a real risk of death.

**Pods**

- Pods are **miniature worlds**, grown from plants at your homebase. Baseball-sized on the outside, roomy inside. Creatures feel safe in them, like a dog in a crate.
- **Your homebase pod is the mother plant.** You carry a living vine grown from it across your chest, and awake pods root into it. **It heals your team (Nov 30):** standing at the mother plant, the Act button reads "Heal at the mother plant" whenever anyone on your vine or in your pack is hurt, poisoned, tired or carrying a status; one press restores full health and stamina and clears every status. Otherwise the button is "Go out".
- **Inside space** depends on the plant and how well it was grown: small, medium, large or huge. Any creature fits any pod, but **size fit and biome fit affect the catch rate.**
- A pod that catches a creature becomes its own. It **grows with its creature**, so there's nothing to manage.
- **Pods are reusable.** Only a pod attacked during a catch is destroyed. When a creature dies or is released, its pod returns to a dormant seed and can be given to another creature.
- **Empty pods don't dry out.**
- **The vine holds 6 equipped pods, always.** Only those creatures can battle; choosing your 6 is the strategy.
- **Backpack pods** stay sealed and asleep: safe, unable to battle, aging slowed. New catches beyond 6 go here. **Backpack capacity is what you upgrade.**
- **Swapping between backpack and vine** only happens at healing places, including your homebase.
- **At your homebase,** creatures come out and live in the ecosystem; their pods become dens planted around the mother plant.
- A fainted creature can rest in its pod, which slows the timer but doesn't heal it.

**Pod doorways**

- A pod **unfolds into an arched doorway**, and creatures walk in and out through it. Nobody shrinks or transforms.
- **The doorway's size shows the pod's inner space**, so the size fit is visible at a glance: a dragon stooping at a small arch is a poor fit.
- When catching, the doorway opens in front of the wild creature, and it walks in, hesitates at the threshold, attacks the doorway, or runs off.
- **The mother plant unfolds the same way** into a doorway for you, to enter the shared world and return.
- Art needed: one unfolding-doorway animation, scaled for each size, with color variants per biome. Creatures walking in reuse their existing sprites.

**Catching**

You open a pod in front of the wild creature, and it decides. The catch chance is hidden; you read its mood from hints like "it eyes the pod curiously".

| Creature's choice | Its turn |
| --- | --- |
| Goes in | Caught, and the battle ends |
| Hesitates | Then attacks your creature |
| Attacks the pod | Pod destroyed, then it also attacks your creature |
| Flees | The battle ends with no catch |

What sways it: low HP, temperament (the aggression gene), a pod from its biome, a lure of its favorite food, being a baby, your lead being the same species, and later your karma.

## 5. Progress across generations

- **Inherited genes:** babies inherit their parents' stat genes, so a well-bred line is born stronger.
- **Mentoring:** young creatures living near experienced adults and elders gain experience every day, up to **70% of the best mentor's level**. Elders make the best mentors, which gives them a real role.
- **Daily life:** a safe, balanced homebase lets creatures grow on their own up to the mentor limit. The same rule applies in the shared world: creatures left alone in quiet areas grow strong.
- **Battles are the only way past the limit.** Each generation can climb a bit higher than the last.
- **Generations work like ranked seasons:** you climb, your champion ages and passes on, and the next generation starts at 70% rather than zero. A lineage rank could track how high a family line has ever reached, with leaderboards later.

**Moves**

- Creatures can know many moves but bring **4 into battle**, chosen from everything they know. Nothing is forgotten. The 4 can only be changed at healing places.
- Each move has **3 mastery levels**, earned by using it in battle; each adds a little power and accuracy.
- **Only fully mastered moves can be taught.** Mentors teach their mastered moves to the young, which is how move choices carry into the next generation.

**Life stage and level**

- Level and life stage are separate. Stage scales stats, in roughly these amounts, varying by species:

| Stage | Stats | Gains experience |
| --- | --- | --- |
| Baby | About 50% | Fastest: 2× XP from every win |
| Adolescent | About 80% | Faster: 1.5× XP |
| Adult | 100% | Normal |
| Elder | Strength and speed fade to about 85% | Slower: 80% XP; best mentor |

- **No level cap.** (November 29: changed from "babies level slowly" to the young learning fastest. It's bonus XP on each win; the level curve is the same at every stage, so the XP bar doesn't jump when a creature grows up. Creatures that fought and went back to the bench get the same bonus. After a win the log lists each one that fought, "Bulk gained 32 XP.", then "Maple grew to level 8!" for each that levelled, and each of those gets its own full level-up screen (every stat before and after, moves learned), one after another.)
- **Leveling doesn't affect aging.** Lifespan follows real time only.

## Battle

**Six stats:** HP, Attack (physical moves), Defense (against physical), Elemental (type moves), Resistance (against type moves) and Speed (turn order and a small dodge chance).

**Each stat** = species base × genes × level × life stage × condition.

- **Condition:** a well-fed, healthy, happy creature fights up to about 10% better; a hungry or stressed one about 10% worse. A good homebase makes a stronger team.
- **Habitat advantage:** a small bonus when battling in its own habitat.
- **A move's type decides damage.** A creature's own type decides what it's weak to when defending, plus a bonus for using moves of its own type.
- **Water habitats:** freshwater, saltwater and brackish water are separate habitats but one Water type in battle.

**13 types:** Normal, Fire, Water, Plant, Electric, Ice, Earth, Air, Bug, Poison, Metal, Spirit and Fungus. Spirit covers ghosts, curses, dark and mystical creatures. Air is creatures of the sky (birds, bats, flyers) plus wind powers. Dragon is a rarity or lineage, not a type. Matchups don't have to mirror: each attack is judged on its own logic.

| Type | Strong against (2×) | Weak against (½) | No effect on | Hit hard by | Resists | Immune to |
| --- | --- | --- | --- | --- | --- | --- |
| Normal | None | Metal | Spirit | Spirit | None | None |
| Fire | Plant, Bug, Ice, Metal, Fungus | Water, Earth, Fire | None | Water, Earth | Plant, Bug, Ice, Metal, Fire, Fungus | None |
| Water | Fire, Earth, Metal, Poison | Plant, Water, Fungus, Ice | None | Electric, Plant, Poison | Fire, Earth, Water, Ice | None |
| Plant | Water, Earth | Fire, Metal, Plant, Air, Bug | None | Fire, Poison, Bug, Ice, Air, Fungus | Water, Earth, Electric, Plant, Spirit | None |
| Electric | Water, Air, Metal | Plant, Electric | Earth | Earth | Air, Metal, Electric | None |
| Ice | Plant, Air, Earth | Fire, Metal, Water, Ice | None | Fire, Metal | Ice, Water, Air | None |
| Earth | Fire, Electric, Poison | Water, Plant, Fungus, Bug | Air | Water, Plant, Ice | Fire, Poison | Electric |
| Air | Bug, Plant | Electric, Ice, Earth, Metal | None | Electric, Ice | Bug, Plant, Fungus | Earth |
| Bug | Plant, Fungus | Fire, Air, Poison, Metal | None | Fire, Air, Poison, Fungus | Spirit, Earth, Plant | None |
| Poison | Plant, Bug, Water, Fungus | Earth, Poison, Spirit | Metal | Earth, Water | Bug, Poison | None |
| Metal | Ice | Fire, Electric, Metal | None | Fire, Water, Electric | Ice, Plant, Bug, Air, Spirit, Metal, Normal | Poison |
| Spirit | Normal, Spirit | Metal, Bug, Fungus, Plant | None | Spirit | Poison | Normal |
| Fungus | Plant, Bug | Fire, Fungus, Air | None | Fire, Poison, Bug | Water, Earth, Fungus, Spirit | None |

**Balance notes:** Fire hits many types hard, balanced by fragile fire species and the damage fire does to plants in the homebase. Plant has 6 weaknesses; its upside may come later from the pod side of the game. Metal is a fortress with one strength, balanced by heavy, slow species.

**Still open:** can a creature have two types (for example a lichen-like Plant and Fungus)?

## 6a. Building your homebase

- **Biomes emerge from creatures and plants, through succession.** Each patch has three core conditions: **temperature, wetness and soil** (rich, poor, sandy, rocky or mineral-rich), plus **salt** near water (fresh, brackish, salt). These shift with what lives there: water creatures and wetland plants make it wetter, fire creatures warm and dry it, ice creatures cool it, trees shade it and hold moisture, poison creatures turn it boggy. The mother plant only hosts.
- **Disturbance is an event, not a condition:** fire, floods, overgrazing and trampling push a patch back in succession.
- **To add a biome,** plant that biome's plants and bring its creatures; they slowly convert the area. Patches grow, shrink and compete at their edges.
- **Light land shaping by hand:** dig a pond, clear a patch, move rocks. Large changes happen naturally.
- **Paths form where you walk**, like real desire paths, and make movement faster. Creatures make their own game trails.
- **Materials are wood and ore.**
  - **Wood** regrows if managed. Cutting too many trees dries the area, erodes soil, destroys habitat and pushes it toward scrub or grassland.
  - **Ore** is finite at home; new deposits form only very slowly through geology (volcanic patches, long-lived Earth creatures). The best deposits are in remote parts of the shared world, and a mined-out site there slowly refills if left alone. Mining scars land, and runoff pollutes water downhill for a while.
- **Metal creatures eat ore, and when one dies its remains slowly break down into a small new deposit where it fell, so ore cycles instead of disappearing. Fungus creatures speed this up. Mining is the only true drain, and the homebase's ore limits how many Metal creatures it can support.**
- **Structures:** built from wood and ore (fences, pens, nests, huts, bridges, gates, tools), or grown from seed as living structures like hedges.
- **Fences are simple:** one fence, built from wood or grown as a hedge, keeps creatures apart. Contented creatures stay home; unhappy ones wander off.
- **Economy:** earn cash by selling eggs, creatures, pods, produce, seeds and ore; spend it at stores on seeds, backpack upgrades and later decorations.
- **No player crafting skills.** Progress lives in your creatures and ecosystem.
- **Later:** shed feathers, scales and antlers as decorations; visitors to your homebase.
- **Shared world only:** elevation comes from real map data.

**No wild visitors in the homebase (for now).** It stays a closed, safe world, and every new creature comes from the shared world. Training at home is **sparring** between your own creatures. Pressure and surprise come from **natural events:** drought, storms, disease spreading through a species, hard winters, an overgrown plant taking over. Visitors could return later as a reward for a rich ecosystem.

**Similar games to learn from:** Viva Piñata (gardens that attract and support creatures), Niche (genetics and generations), Equilinox and Terra Nil (succession and biomes from conditions), Slime Rancher (home ranch plus expeditions), Eco (shared-world consequences of overharvesting), Pikmin Bloom (gentle real-world walking).

## How wild creatures are found

- **Homebase:** every creature is a real individual, visible, with its own genes, age and life.
- **Shared world:** each zone has a steady mix of natives plus any populations you started (Dec 4); it remembers **numbers, not individuals** (for example "about 40 Ramtarug, average level 12, growing"). That's what lets the world be endless.
- **The world is mostly quiet and empty-looking,** like real nature. **Most encounters are hidden:** walking through cover draws an encounter from that area's real population. Rare creatures are rare because there are only a few.
- **Occasionally a creature steps out into view,** then reacts by temperament: runs away (shy), attacks you (aggressive, starting a battle), or hides again. If a rare one hides again, you know roughly where, and searching that patch raises your odds.
- **Catching or defeating lowers an area's numbers;** releasing raises them; areas left alone grow and strengthen.
- **Ways to influence what you find:** habitat (species live in certain cover), signs (tracks, rustling, ripples), lures of favorite food, and time of day (nocturnal species at night). Unwanted encounters can be fled.

## Prototype build plan

Built in stages, each one playable and tested before the next. Placeholder art (simple shapes drawn in code) is used wherever a sprite isn't ready yet.

**View: low top-down** (the classic Pokémon and Stardew Valley angle) replaces the current isometric map, in stage 0. It matches how PixelLab draws the creature sprites, makes hiding in reeds and tall grass simple, and suits a D-pad.

**Early sprites to make:** the player character (8 directions, walking), swamp terrain tiles (marsh grass, mud, shallow water, tall reeds), two food plants for Ramtarug in 3 growth stages, and the mother plant. Later: egg and nest, pods (empty, sleeping, fainted), the door unfolding, remains, tracks and rustling grass.

**Temporary shared world: Atlanta (decided November 8).** Until GPS placement exists, the shared world is a generated Atlanta: the Chattahoochee and its rocky shoals, creeks with hardwood forest, loblolly pine stands, red clay, granite outcrops (Stone Mountain, Arabia Mountain), kudzu fields and powerline-cut meadows. Your starting creatures are not local.

| Creature | Type | Based on | Lives in | Eats |
| --- | --- | --- | --- | --- |
| Kudzoon | Plant | Kudzu | Kudzu fields, forest edges | Sunlight and soil; spreads fast |
| Thrummet | Bug / Air | Cicada | Hardwood forest | Tree sap; babies live underground |
| Scuffinch | Air | Brown thrasher | Undergrowth, meadows | Bugs from leaf litter |
| Flintback | Earth / Fire | Fence lizard on granite | Granite outcrops | Bugs |
| Shoalclaw | Water / Earth | Chattahoochee crayfish | River shoals, creeks | Algae and debris |
| Glimmerwick | Electric / Bug | Firefly | Meadows, creek edges at dusk | Nectar and dew |
| Possumbra | Spirit / Normal | Opossum | Everywhere | Almost anything |
| Clattershell | Metal / Earth | Armadillo | Pine stands, red clay | Grubs and roots |
| Duskhowl | Normal (baby, adolescent) · Normal / Spirit (adult) · Spirit (elder) | Coyote | Wide-ranging | Hunts smaller creatures |

- All nine start with placeholder art.
- A caught creature goes onto the vine until it is full, then into the bag. The bag holds 6 creatures (12 carried at most); with a full bag you can't catch.
- Bag and vine swaps happen only at certain places: springs and shoals in the world, and at your door.
- If your whole vine is beaten you're sent home, and the creatures recover over time (for now).
- Babies and adolescents can fight, weaker by the life-stage percentages.
- Creatures you carry still get hungry. You harvest food at home, carry it in the bag and feed them from their card. Stocking a pod with food comes with pods (stage 7).

**Breeding decisions (November 9).**

- No nests for now: eggs are laid on the ground in a sheltered spot that suits the species. Built nests can come with structures later (faster hatching, safety from egg-eaters).
- Every species' egg looks the same, so what's inside is a surprise. Eggs laid at home show their parents.
- You choose pairs with Choose mate on a creature's card; a bonded pair breeds only with each other. Unpaired adults can pair up on their own unless Don't breed is on. Fences can separate groups later.
- The card shows family: parents, mate, children and generation.
- Each gene has two copies, one from each parent. At birth one is picked at random to show; the other stays hidden and can be passed on. Each copy has a small chance (5%) to mutate.
- Same species only; no cross-species breeding or breeding groups for now.
- Siblings and parents can pair, with no penalty for now.
- Eggs can be carried out (each takes a creature slot in the bag) and keep developing while carried.
- Newborns start at level 1; only the starting pair begins at level 5.
- Population limits wait until after stage 6.

**Death decisions (November 10).**

- Old age comes in a window near the end of life that condition can influence: from 95% of lifespan the chance rises, about half are gone by 100%, none live past 112%.
- How long a creature survives on an empty stomach depends on its species (about half a day for small insects, a day for Ramtarug, up to about 4 days for Kudzoon).
- Creatures on the vine are in a light hibernation: they age normally but get hungry at a quarter of the speed.
- Remains lie about two days, help nearby plants, leave richer ground and feed scavengers (Possumbra, Duskhowl). Bones for building wait until building exists.
- Eggs on ground that doesn't suit them fail after about three times their hatching time.
- Every creature that dies is kept in a Remembered list, with its family links.
- Population is capped by food: a new homebase feeds about 6 Ramtarugs, rising as plants spread or are planted; hungry creatures don't breed, since breeding needs Good condition (crowding and smaller clutches for hungry mothers are ideas for later). Predation (in Atlanta's numbers and, with fences, at home) comes later.

**Pod decisions (November 10).**

- **One kind of pod (Nov 29):** pods used to come in 3 sizes × 4 lands, which only nudged catch odds; now every pod is the same, grows on one pod plant (most land, at home and in the wild), and catch odds come only from the creature (species, health, statuses, stage, fatigue). Pods are their own seeds: plant an empty pod to grow a pod plant. A plant that grows well gives more pods each time you pick it (1 to 3). Old pods and pod plants were converted.
- Pods carry the biome they grew in; marsh pods suit creek and shoal creatures best.
- Empty pods are kept separately and take no bag space.
- Vine creatures are awake: they age normally and get hungry at a quarter of the speed. Bag creatures sleep fully in their pods: no hunger, aging at half speed.
- Until the full catching scene (stage 8), a refused catch sometimes (1 in 4) means the creature attacks the pod and breaks it.
- You can pack up to 3 food items in a creature's pod; on the vine it eats them by itself when hungry.
- Creatures can be released in the wild but not at home.
- **Released creatures live on (Dec 1; zones Dec 4):** a creature you release lives in that zone as itself (name, level, look). It ages and dies of old age in time. It acts like any wild creature (it may run, hide or charge), but its name shows over its head so you can spot it. You can catch it again (it comes back with its name); beat it in battle and it's gone. Its family record shows whether it's still out there or died. Its wild offspring are just the population number, with no family link.
- **Released creatures grow (Dec 13):** each day it lives wild it gets the XP of about 3 wins against creatures at its zone's level (plus its life stage's XP bonus), learning moves as it levels: fast below the zone's level, slowly above it. Below the zone's level it risks losing a fight and dying (cause "a battle in the wild"): about 1% a day for each level it's short, up to 10%; at or above the zone's level it's safe. Example (zone around 24): a level-15 climbs about 2 levels a day and passes the zone in about a week; about a third don't make it. A level-5 reaches about 24 in a week but about half die. A level-25 or higher is safe and gains about 1 level a day.
- ~~**Wild numbers can die out (Dec 1):** each species' number in an area grows toward what the land holds, faster the more there are (it takes parents), and some move in from the 4 areas next door where the land suits them. Land that can't hold a species loses it (about half a day). At zero a species is gone from that area until neighbours move back in or you release one there, so beating or catching too many can wipe a species out locally. This applies to Atlanta's own species too (an emptied area refills from next door in about a week).~~ Replaced Dec 4 by zones with steady natives (see Zones below).
- **Species from elsewhere can take hold:** a released non-native species can live wherever the land suits it. Ramtarug (Okefenokee swamps) can live on creek, shoal and river land in Atlanta (my guess, for Corban to adjust: creek 0.6, shoal 0.4, river 0.3); anywhere else its number dies away.

**Progress:** stage 0 is done (November 5) and stages 1 and 2 are done (November 6) and stages 3 and 4 are done (November 8), with Atlanta as the temporary shared world, stage 5 is done (November 9) and stages 6 and 7 are done (November 10) and stage 8 is done (November 11). The door and placeholder shared world moved up to stage 4, so battles keep working once the homebase holds only your own creatures.

| # | Stage | What it adds |
| --- | --- | --- |
| 0 | **Foundations** (done) | Split the game's single code file into parts (world, creatures, plants, battle, saving) so it can grow. New save format built around real-world timestamps. Low top-down map. |
| 1 | **Homebase land** | A small homebase map with the three conditions (temperature, wetness, soil) per patch, a simple succession rule that slowly changes the ground, the mother plant at the center, and the player walking around. Walking speed raised by about 50%. |
| 2 | **Plants and seeds** | Start with seeds of Ramtarug's food plants. Plant them, watch them grow through stages, spread and get eaten. Plants push the land's conditions. Soft collision: creatures step aside when you walk into them, you slow slightly but are never blocked, and creatures keep a little space from each other. (Dec 22: each creature takes up room by its body size, about three-quarters of how wide it's drawn, so two adult Ramtarug stand side by side instead of on top of each other and a Duskhowl needs more room than a Scuffinch. Overlaps are pushed apart within a moment. When picking a spot to rest, graze or bask, they pass over places others already hold, bigger neighbours counting more. Still allowed close: a baby by its mother, eggs and pupae, creatures in the air or up a tree, tiny ones, and a creature in the water next to one on the bank. They don't shove: a creature walking somewhere goes round anyone standing in its way. If someone is already at its spot or blocking the way close to it, it settles where it is, or picks another open spot if it's still far off. At bedtime big creatures leave the shelter tiles beside each other free, and one that can't get through the crowd to its shelter sleeps where it is. A creature doesn't flick round: a new way to face has to hold for a quarter of a second before it turns (longer for a big turn), and one stepping round another keeps to the same side.) |
| 3 | **Creatures at home** | Start with a male and a female Ramtarug; no wild creatures at home. They eat, get hungry, age through the four life stages in real days, and have a condition score. Time keeps running while the game is closed, with a "while you were away" report on return. **New homebase controls:** joystick, an Act button (plant, harvest, inspect, enter the door), a Creatures menu to choose which 6 go on your vine, and a Bag for seeds, items and spare pods. FIGHT and CATCH leave the homebase. |
| 4 | **The door and a placeholder shared world** (moved up so battles keep working) | The door unfolds from the mother plant into an endless, quiet, generated world (grass, reeds, trees, water). Areas track population numbers; hidden encounters are drawn from them; creatures occasionally step out and run, attack or hide. |
| 5 | **Breeding and eggs** | Adults pair up and lay eggs in nests; eggs incubate and hatch. Babies inherit stat genes and one move from each parent. |
| 6 | **Death and remains** | Old age and hunger cause death. Remains fertilize nearby plants for a day or two. A simple family tree records every creature. |
| 7 | **Pods and the vine** | Each creature has its own pod. The vine holds 6; the rest go in the backpack. Swapping happens at the homebase. Pod size and biome fit matter for catching. |
| 8 | **Battle stats** | Six stats (HP, Attack, Defense, Elemental, Resistance, Speed) from species base × genes × level × life stage × condition. Species base stats; two new genes for Elemental and Resistance; genes multiply per-level growth. Habitat advantage. Springs heal a little (once an hour) instead of fully. Roaming wild creatures no longer show level or sex. |
| 9 | **Moves** | A full original move list with names, types, power and effects, each physical or elemental. Species learn moves at set levels. Know many, bring 4, changed at healing places. Three mastery levels from use. |
| 10 | **Bond** | Each creature's bond with you: what builds it and what it changes, including whether a fainted creature stays with you or runs off into the wild. |
| 11 | **Tree creation tool** (moved ahead of the pod scene Dec 17) | Grow trees (the mother tree first) from math instead of painting each one: space colonization branching, Da Vinci tapering, light, wind, gravity, dead limbs, pods, a seed and an age up to ancient. Prototype: `docs/concepts/tree-grower/` (Dec 16). Next: settle the look (a painted finish over the grown shape), then grow the mother tree, and maybe every tree, in the game from its seed and real age. |
| 12 | **Mentoring and sparring** | Young creatures gain experience at home up to 70% of the best mentor's level. Sparring between your own creatures. Mastered moves can be taught. |
| 13 | **Economy** | Cash from selling eggs, creatures, pods and produce. A store selling seeds and backpack upgrades. |
| 14 | **Climbing levels by catching** (to discuss first) | Today the catch chance ignores how strong your creature is, so level-20s can catch 30s, those catch 40s, and so on, skipping training. Options raised Dec 9: catching gets much harder above your lead's level; creatures caught above your level don't obey until their bond grows; a player level that sets what you can catch or command; raised creatures stronger than wild ones of the same level (bond bonus, move mastery). Ties to Bond (10), Catching (11) and Mentoring (12). |
| 15 | **How creatures interact with each other** (to discuss first; **up next, Dec 20: the other stages wait while we work on this**) | Added Dec 10 by Corban; details to come. Dec 20 (Corban): it includes **a food chain**, species by species who eats whom (Duskhowl already hunts at home; ideas: the coming blue jay raids eggs and catches bugs, Flintback hunts Glimmerwick), so a busy homebase has natural checks. Hunters only keep numbers down if they stay rare, so it goes with crowding (stage 17). Discussion steps (Dec 20): 15.1 who eats whom · 15.2 hunting at home · 15.3 how prey stays alive · 15.4 eggs and young · 15.5 competing (food fights, pecking order, territory) · 15.6 living together (groups, mixed-species partners, friends and rivals) · 15.7 scavenging and remains · 15.8 the same rules out in the world · 15.9 what you see and what you control · 15.10 balance with crowding (see the list under Stage 15 below). |
| 16 | **Signs in the world, and training stats** (signs moved here Dec 10 from the behavior pass; training stats added Dec 14 by Corban) | Signs: tracks, rustling, ripples, song, eyeshine, glow. Then training stats, an EV-style system that includes what a creature eats shaping its stats: creatures grow chosen stats through what they eat and do (Pokémon EVs: up to +63 points per stat at level 100, about +20–45%, with a total cap so only about two stats max out). To discuss: what earns it (diet, battles, training), and how it stacks with bond's +8% and genes. |
| 17 | **Overcrowding at the homebase** (started Dec 20) | Added Dec 13 by Corban, after a Day 34 homebase reached 121 creatures and 7 eggs: the land is packed and the names pile on top of each other. What should keep numbers in check, and what crowding should do. Dec 20, after a Day 41 homebase reached 215 with 17 starving and the phone lagging: done so far, crowding slows breeding and the game draws a crowd much faster (see Overcrowding below). Considered and not chosen: young ones leaving home on their own; a bigger homebase (more room only means more creatures). The food chain is part of stage 15. |
| 18 | **Catching: the pod scene** (in discussion Dec 15; moved here Dec 17 from stage 11, after the tree tool) | The pod scene: it walks in, hesitates, attacks the pod or flees, with a hidden chance and its own moment of drama and anticipation. Fainting and running off were built in stage 10; nursing moved to stage 18. |
| 19 | **Nursing** (to discuss first; moved here Dec 15 from stage 11) | A fainted creature needs healing leaves from a healing plant and rest in its pod at home within about a day, or it dies (the hard option, for now). Open questions: whether the mother plant still revives fainted creatures, which plant heals, how the leaves are fed, whether the timer runs on trips and while the game is closed, and healers in the world. |

**Later:** wood and ore, fences and structures, natural events (drought, storms, disease), real-time day and night, more species, real map data, servers.

## Still to discuss

6. Building your homebase and the shared world
7. Player-made sprites and in-game currency, with admin approval
8. Shared-world maps: generated from real map data or hand-designed for real places like Piedmont Park
9. Movement: real GPS walking like Pokémon Go, or enter once and explore with the D-pad, with places like Piedmont Park as dungeon-like areas
10. Busy versus empty places: partly settled by topic 5 (creatures left alone grow strong); still to decide how player-released creatures fit in
11. **Level spread within a zone** (raised Dec 9). Decided Dec 9: wild creatures of every age come in at the zone's level ±10% (the old life-stage factor, baby 0.6 to elder 1.1, is gone, since the young are already weaker). Also decided and built Dec 9: levels are blended across zone borders: a wild creature's level (and the level shown at the top) comes from the zone levels of every tile within 6 of the spot, nearer tiles counting more (`levelAt` in outside.js). Deep inside a zone it's that zone's level; across a border it ramps over about a dozen tiles instead of jumping. Zones still grow and get knocked down on their own as before.
   **Smoother borders (Dec 26, Corban: hunting one zone and not the next left 30–40 level jumps):** the level where you stand is blended over 14 tiles (was 6), so a change spreads over about 28 tiles of walking; a battle won or a creature caught knocks the neighbouring zones down a third as much as its own zone (strong ones roam across); and each day a zone moves about a quarter of the way toward the average of its neighbours. In a test, hunting a level-50 zone right down to 1 left its neighbour at 23, and walking between their centres ramped 7 → 22 over 21 tiles.
12. **Death and spirits** (Corban's ideas, Dec 9; discuss before building anything). Losing creatures you care for is heartbreaking. Ideas: a creature becomes a spirit when it dies (maybe can't gain levels); a spirit could enter an egg to be reborn; maybe only for creatures with a strong bond. A creature that dies on your vine shouldn't just vanish: carry its remains home to bury. Mentoring (stage 12) also softens losses by passing on levels and moves.
13. **Climbing levels by catching**: moved to the development list as stage 14 (Dec 9).

## Later list

- Karma (good and evil) and finishing creatures in battle, allowed only in risk zones or by agreement
- Opening story and intro dialogue, like a Pokémon intro
- Looking inside pods
- Traps: leave a lured trap and come back for it; other players could steal it
- Genes changing appearance (on hold). Colors and sizes can vary for free in code; shape changes need new PixelLab art.

## Related

- The creature gene catalog is in the separate doc "Homebase Creature Genes".

## Choosing a new move after battle (built Dec 14)

When a creature that already uses four moves learns a new one from a battle (the lead or one on the bench), a screen after its level-up shows the new move (type, power, effect) and offers to swap out one of its four in that slot, or keep its current moves. Either way it still knows the new move and can switch at a healing place.

## Running from battle (decided and built Dec 13)

Pokémon-style escape. If your creature's Speed (with stat stages and fatigue) is at least the wild one's, running always works. Otherwise the chance is (your Speed × 128 ÷ its Speed + 30 × earlier failed tries this battle) ÷ 256: about half the Speed ratio on the first try, then about +12% per failed try. A failed try ("Couldn't get away!") costs your turn and the wild creature attacks. Tangled still can't run (unless the tail was dropped). Examples against a creature twice as fast: 25%, 37%, 48%, 60%, 72%.

## Status effects (decided November 14)

Not built as one system. Each status goes in when the first species that uses it gets its moves (stage 9, species by species).

### Time

- One clock for battle and world: **1 turn = 5 minutes**. After battle, turns left become time; entering a battle turns time left back into turns (rounded up).
- Time runs for every carried creature, in or out of the fight: on the vine at normal speed, in the bag at half, at home at double. Benched creatures keep ticking.
- Statuses carry into the next battle.
- Lingering damage **can kill while you're away**. A creature in its pod at the mother plant is safe (taking it home stops the dying). May soften later if too harsh.
- Each status gets its own real-world cure later (plant cures, later stage). Washing does not cure everything; springs don't cure statuses. For now: time, and home rest at double speed.

### Stacking

- Unlimited different statuses at once.
- **Same status again = a new copy with its own clock.** All copies count down together; the level is how many are running (max 3; a 4th replaces the oldest). Example: poison at turn 0 and turn 1 → level 2 until turn 24, then level 1 for one more turn.
- Statuses without levels add their turns to the end instead: **Wet, Mute, Festering**. A second **Disable** locks another move. **Knocked down, Leech, Berserk**: a second hit does nothing.
- Poison creatures can't be poisoned (other type immunities decided as we go). Poison stays at 2% a turn for 24 turns per copy (one \~48%, two \~96%, three \~144%): several poisonings means go home and heal.

### Losing turns

Action-stealers roll **in succession**, in this order, and the first that triggers stops the action: Knocked down → Asleep → Paralysis → Fear → Confusion (acts, but may hit itself). **Every active status ticks down each turn** whether it triggered or not. No cap; counters to come with moves. Berserk isn't a turn-stealer: it takes the choice of move, but the creature always acts.

### The list (draft numbers)

| Status | In battle | Turns | Mainly from |
| --- | --- | --- | --- |
| Burn | 2/3/4% damage a turn, Attack −25/35/45% | 12 | Fire |
| Poison | 2% a turn per copy (2/4/6%) | 24 | Poison, Fungus |
| Bleed | 4/6/8% each turn it acts; outside battle only bleeds on the vine | 8 | Normal, Metal, Bug |
| Paralysis | 25/35/45% to lose its action | 6 | Electric |
| Fear | hesitates 20/30%, Elemental −25%; level 3 **Panic**: wild flees, yours tries to swap out or cowers | 4 | Spirit |
| Tangle | can't flee or swap, Speed −20/35%; level 3 **Bound**: can't dodge or use physical moves | 4 | Plant, Bug |
| Frost | Speed −40/60%, can't dodge; level 3 **Frozen**: loses 1 action, then back to Frost 1 | 6 | Ice |
| Wet | its Fire moves −25%; Paralysis and Frost twice as likely to land | 6 | Water (later also creeks, rain) |
| Leech | loses 3% a turn to the leecher, which keeps drinking even resting on the bench (the vine stays connected; decided Nov 30), as long as the leecher hasn't fainted and the victim is the one fighting | ends with battle | Plant, Bug |
| Knocked down | loses next action, +25% damage taken until up; can't be knocked down again for 2 turns | 1 | Earth, Normal, Metal |
| Confusion | 33/45/55% to hit itself | 4 | Air, Spirit |
| Mute | no elemental moves | 3 | Normal, Air |
| Disable | locks one move **you choose from moves you've seen it use**; a wild creature disables your strongest | 3 | Metal, Electric |
| Festering | no healing of any kind | 12 | Bug, Fungus, Poison |
| Berserk | uses its strongest physical move automatically, Attack +30%, Defense −20%; also triggers on its own from a high **Temper** gene when badly hurt | 3 | Fire, Normal |
| Blind | physical accuracy −30/40/50% | 4 | Earth, Air |
| Drowsy | Speed −20%; falls asleep after 2 / 1 turns / at once (level 3), loses 1–2 actions, wakes early if hit | 4 | Fungus |
| Fatigued | from running out of stamina (below) | until stamina is back to \~30% | — |

### Stamina (instead of PP)

- A **stamina bar that starts full and goes down**. Maximum and refill rate by species (Clattershell and Duskhowl high, Glimmerwick and Thrummet low), plus a new **Stamina** gene (Winded / Average / Tireless, about ±10%).
- **One shared pool** for physical and elemental moves: light moves 0–5, normal about 10, heavy about 25. A separate Focus pool for elemental moves may be discussed later.
- **Hidden in battle.** Messages instead: "…is tiring" (about 25% left), "…is exhausted!" (0, now Fatigued), "…got its second wind" (recovered). The card shows a word outside battle: Fresh, Winded, Exhausted.
- No penalties until empty. **Fatigued**: only light moves; Attack, Elemental and Speed −20%; much easier to catch.
- Recovers a little each turn it doesn't attack, faster on the bench, and after battle on the same clock (vine normal, bag half, home double); slower when hungry.

### Catching

Only the best helpful status counts; every harmful one applies.

| Effect | Statuses |
| --- | --- |
| ×2 | Fatigued, Asleep, Frozen, Bound |
| ×1.5 | Drowsy, Paralysis, Tangle, Knocked down |
| ×1.2 | Confusion, Blind |
| Harder | Fear ×0.7, Panic ×0.4 (may flee), Berserk ×0.6 (may break the pod) |
| None | Burn, Poison, Bleed, Frost 1–2, Wet, Leech, Mute, Disable, Festering |

Damage statuses help only by lowering health, and they come home with the creature. Stage 18's pod scene shows them as mood hints.

### Later

Helpful lingering statuses (Well-fed, Rested, Warmed up); plant cures per status; Marked (with predation); a Focus pool.

## Moves (stage 9, decided November 16)

### Rules for every species

- Moves are designed **species by species**. Each move has a type, a kind (physical, elemental or support), power, accuracy, stamina cost, and any effect.
- **Each type can have both physical and elemental moves**; a species' moves should suit its stats.
- **Learnsets:** each species learns moves at set levels; some also need a life stage. A move is learned on the first level-up where both are met (a level-25 baby learns a level-23 adolescent move at its first level-up after growing up).
- Creatures remember every move they learn and **bring 4** into battle, swapped at home, your door, springs and shoals.
- **Newborns** know the species' level-1 moves plus one move inherited from each parent (nothing is replaced).
- **Mastery:** Novice → Practiced → Mastered with use; each step adds about 10% power and accuracy. Mentors teach only mastered moves (stage 12); mastered moves are likelier to pass to eggs.
- **Status chance and length are set by the move**, not the status: the status decides what happens each turn, the move decides how likely and for how many turns.
- **Status moves should be fairly rare:** each species has one signature status plus one or two others, with low chances on side effects. Most damage moves are clean hits.
- **Stat ups and downs last the battle, and stay with a creature when it's switched out and back in**; statuses run on their own clocks.
- **Stat stages (to try):** ±4 cap; up = (4 + n) ÷ 4, down = 4 ÷ (4 + n). +1 = 1.25×, +2 = 1.5×, +4 = 2×; −1 = 0.8×, −2 = 0.67×, −4 = 0.5×. Opposite stages cancel. Moves can change one or two stages, or several stats at once, and trade-off moves can raise some stats while lowering others. Gentler than Pokémon's ±6 (×4 / ×0.25) because ours survive switching.
- **Critical hits:** 5% base chance, ×1.5 damage. Message: "A critical hit!" Precise moves (claws, fangs, stingers) can have a higher crit chance, set per move (none of Ramtarug's). Hitting a knocked-down creature doubles the crit chance. Not yet: armoured species taking fewer crits. A crit ignores the target's Defense or Resistance boosts and the attacker's own drops (changes in the attacker's favour still count).
- **Elders vary by species:** elder-only moves (none, one, or several), when the elder stage starts and how long it lasts, and which stats rise or fall (instead of the current flat −15% Attack and Speed).
- No turn bar (speed = turn order and dodge only). Existing creatures get moves from their species list.
- Leveling is flat 100 XP a level for now; a rising curve may come once a few species have moves.

### Ramtarug (Poison)

A pink swamp ram with warning spots; horns nubs as a baby, curled by adolescence, full spirals as an adult; elders fade pale with a white beard. Signature status: Poison. Even stats, so a mix of physical and elemental. **Elder stats:** Defense and Resistance +10%, Attack and Speed −15%. Starters (level 5) know only Bump, so they can't hurt Possumbra or Duskhowl until Sour Spit at level 7 (kept on purpose).

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Bump | Normal | Physical | 35 | 100% | 3 | — |
| 7 | — | Sour Spit | Poison | Elemental | 30 | 100% | 4 | 30% Poison, 4 turns |
| 10 | — | Warning Spots | Poison | Support | — | 90% | 6 | Foe's Attack down; 10% Fear, 3 turns |
| 17 | — | Mud Kick | Earth | Physical | 50 | 95% | 8 | 10% Blind, 3 turns |
| 23 | Adolescent | Ram | Normal | Physical | 65 | 95% | 10 | 5% Knocked down |
| 29 | Adolescent | Foul Bite | Poison | Physical | 60 | 100% | 10 | 30% Festering, 8 turns |
| 36 | Adult | Swamp Gas | Poison | Elemental | 60 | 90% | 12 | 40% Poison, 16 turns |
| 40 | Adult | Toxic Hide | Poison | Support | — | — | 12 | Defense up for the battle; anything that hits it has a 30% chance of Poison for 6 turns, for 10 turns |
| 46 | Adult | Skullcrack | Normal | Physical | 100 | 85% | 25 | 30% Knocked down |
| 52 | Elder | Old Ram's Stand | Normal | Support | — | — | 15 | Clears one of its own statuses; Defense and Resistance up |

### Scuffinch (Air) — built November 16

Based on the brown thrasher (Georgia's state bird): rust-brown, streaked cream breast, yellow eye, long curved bill, long tail. Flicks leaf litter with its bill, sings over a thousand songs (each phrase twice), fiercely defends its nest. Fast, physical, fragile; short-lived (21 days), so its moves come earlier. Signature status: Blind. **Stamina 0.8. Elder:** Speed −20%, Attack −10%, Elemental +10%, Resistance +5%.

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Peck | Air | Physical | 35 | 100% | 3 | 12% crit |
| 5 | — | Leaf Flick | Normal | Physical | 25 | 100% | 4 | 20% Blind, 2 turns |
| 9 | — | Wing Attack | Air | Physical | 45 | 100% | 5 | — |
| 14 | — | Double Phrase | Air | Elemental | 25 ×2 | 95% | 8 | Hits twice; each hit can crit |
| 20 | Adolescent | Dirt Scuff | Earth | Physical | 55 | 95% | 9 | 10% Blind, 3 turns |
| 26 | Adolescent | Borrowed Song | Air | Support | — | 100% | 10 | Uses the last elemental move the foe used, with its own Elemental |
| 32 | Adult | Hedge Dive | Air | Physical | 80 | 90% | 14 | 25% crit |
| 36 | Adult | Dawn Chorus | Air | Support | — | — | 8 | Clears Drowsy, sleep and Fear from the whole team (bench too); can't get drowsy for 5 turns |
| 40 | Adult | Scolding Call | Normal | Support | — | 90% | 8 | Foe's Attack down; 20% Mute, 3 turns |
| 44 | Adult | Nest Fury | Normal | Physical | 90 | 90% | 22 | 25% crit; its own Defense drops after |
| 50 | Elder | Thousand Songs | Air | Elemental | 70 | 95% | 15 | 30% Confusion, 3 turns |

Sprite (when PixelLab is connected): baby a fluffy nestling with a stubby tail; adolescent sleeker with streaks coming in; adult full colour, long tail; elder greyer, duller eye, ragged tail.

**Notes from this session:** each species can space its levels differently; some species may change drastically between stages or skip adolescence (insects); generic move names like Peck and Wing Attack are fine.

## Life stages and wild area levels (decided November 16)

- **Life stage strength:** baby 70%, adolescent 85%, adult 100% (was 50/80/100). A same-level baby is then about 3× weaker than an adult in a fight, like Pokémon's first evolution stage against its last (was about 8×).
- **The temporary Atlanta is now 256×192 tiles** (about 2 minutes to walk across; 2–3 minutes to the far corner with detours). Still a stand-in for GPS placement.
- **Area levels:** each 16×16 area (each zone since Dec 4) has a **potential** (about 3 near your door, up to **50** in remote wild land: forest, river, granite, pines) and a current **level**.
  - Left alone, it grows about **2 levels a day** up to its potential, then **half a level a day for the next 20**, then each further 10 takes twice as long as the last. **No cap**, everywhere.
  - Each battle won or creature caught there knocks it down (1 level + 3%).
  - Wild creatures spread around the area's level by age: babies \~60%, adolescents \~80%, adults \~100%, elders \~110%.
  - New worlds start areas at half their potential. The header shows "Around Lv N" for the area you're in.

### Kudzoon (Plant) — built November 16

"The vine that ate the South": a slow, tough smotherer that keeps growing, lulls foes with grape-scented blooms, and is hard to put down. Signature status: Tangle (with Leech and Drowsy). Stages: seedling → runner → flowering mound → woody crown. **Lives 40 days; elder from 70% of its life** (days 28–40). **Elder:** HP +10%, Defense and Resistance +15%, Speed −20%, Attack −5%. **Stamina 1.2.**

**Look (Nov 27):** seedling bulb → leafy-capped bulb → kudzu mound → woody crown on roots, always creeping, never walking. Like real kudzu, which mostly spreads by rooting runners and only flowers now and then, an adult Kudzoon is in flower only while it's ready to breed (Good condition; a female not resting after a clutch).

**A Foot a Day (species trait):** each round it stays in, it gains 6% of its current HP, with no cap, and can go over its max. Lost when swapped out. A hurt Kudzoon grows slower.

**Blanket the Hills (first battlefield effect):** Overgrown for 5 turns: Plant moves +25%, non-Plant creatures 20% slower, Tangle 1.5× as likely.

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Vine Whip | Plant | Physical | 35 | 100% | 3 | — |
| 6 | — | Creeping Runner | Plant | Support | — | 95% | 5 | Foe's Speed down; 30% Tangle, 3 turns |
| 11 | — | Taproot | Plant | Elemental | 35 | 100% | 6 | 50% Leech, 8 turns |
| 16 | — | Leaf Fold | Plant | Support | — | — | 6 | Resistance up; heals 10% |
| 22 | Adolescent | Smother | Plant | Elemental | 60 | 95% | 10 | 30% Tangle, 4 turns |
| 30 | Adult | Grape Bloom | Plant | Support | — | 90% | 8 | 40% Drowsy, 4 turns |
| 34 | Adult | Blanket the Hills | Plant | Support | — | — | 14 | Overgrown field, 5 turns |
| 40 | Adult | Strangle | Plant | Physical | 70 | 95% | 14 | ×1.5 power vs Tangled; 30% Tangle, 4 turns |
| 44 | Adult | Topple | Normal | Physical | 85 | 85% | 20 | 15% Knocked down |
| 48 | Adult | Deep Crown | Plant | Support | — | — | 15 | 3 turns: survives one knockout at 1 HP; heals 5% a turn |
| 54 | Elder | Woody Crown | Plant | Support | — | — | 15 | Defense and Resistance up 2; heals 25% |

Statuses it brought: Tangle (can't flee or swap, Speed −20/35%; Bound at 3: no physical moves, can't dodge), Leech (the leecher drains 3% a round, even from the bench), Drowsy (Speed −20%; asleep after 2/1/0 rounds), Asleep (loses 1–2 actions; wakes when hit).

For the diet stage: at home it enriches poor soil but smothers nearby plants if unchecked.

**Damage now scales with level** (built with Kudzoon): damage × (18 + 8 × attacker's level) ÷ 58, matching how health grows, so fights take about the same number of hits at any level (about 11 Bumps between equal adults at level 5 or 50).

## Moves for the remaining seven species (drafted November 16, built November 17)

Built November 17 with the decisions below. Each has a concept, a signature status, any new mechanic, and a learnset. Statuses still to arrive: Burn (Flintback), Bleed (Shoalclaw, Duskhowl), Paralysis (Glimmerwick), Wet (Shoalclaw), Berserk (Duskhowl). Frost waits for an Ice species.

### Thrummet (Bug/Air) — the cicada

Spends most of its life as a nymph underground, then climbs out, splits its skin, and drones in the treetops for a short loud adulthood. **Stages: no adolescence** — nymph (baby, 0–70% of life) → winged adult (70–95%) → elder. Wing moves need the adult stage. Signature: **Confusion** from its deafening drone. **New mechanic: stamina drain** (its drone wears the foe out). Stamina 0.9. Elder: Speed −20%, Elemental +10%.

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Pierce | Bug | Physical | 35 | 100% | 3 | 12% crit |
| 6 | — | Sap Tap | Bug | Elemental | 30 | 100% | 5 | Heals half the damage it deals |
| 11 | — | Dig In | Earth | Support | — | — | 5 | Defense up (the nymph in its burrow) |
| 16 | — | Mud Burst | Earth | Physical | 50 | 95% | 8 | Bursts up through the soil |
| 22 | Adult | Molt | Bug | Support | — | — | 10 | Sheds its skin: clears all its statuses and stat drops |
| 26 | Adult | Drone | Air | Elemental | 50 | 95% | 8 | Foe loses 15 stamina; 20% Confusion, 3 turns |
| 32 | Adult | Wing Whir | Air | Physical | 60 | 100% | 9 | — |
| 38 | Adult | Chorus Swell | Bug | Support | — | — | 10 | Its Elemental up; foe loses 10 stamina |
| 44 | Adult | Seventeen Years | Bug | Elemental | 95 | 90% | 24 | 30% Confusion, 3 turns |

### Flintback (Earth/Fire) — the fence lizard on hot granite

Basks on sun-hot rock until it's fast and fiery, bobs push-ups to warn rivals, and drops its tail to escape. Signature: **Burn**. **New mechanics:** a second battlefield effect (Hot Rocks) and a decoy (Tail Drop). Stamina 1.0. Elder: Speed −15%, Elemental +10%, Resistance +5%. **Looks (sprites, November 30):** it heats up as it grows: a big-eyed, plain baby with a few sparks; an adolescent fence lizard with blue belly patches and sparks crackling on its spines; an adult engulfed in flames along its back and tail; an elder gone coal-black with glowing red cracks. Founder parts: rough spiny flint scales, dark wavy bands, blue belly patches, sparks on the spines that catch fire as it grows, narrow fierce eyes, clawed feet, long tail, lean (hidden: plain belly, stub tail). **Elder Resistance raised to 1.05 (November 30)** so the coal-black elder is hard to burn through.

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Flint Strike | Fire | Physical | 35 | 100% | 3 | 10% Burn, 3 turns |
| 5 | — | Push-Ups | Normal | Support | — | 95% | 5 | Its Attack up; foe's Attack down |
| 10 | — | Grit Spray | Earth | Elemental | 40 | 95% | 6 | 10% Blind, 2 turns |
| 15 | — | Bask | Fire | Support | — | — | 6 | Speed and Elemental up |
| 21 | Adolescent | Hot Stone | Earth | Physical | 60 | 95% | 10 | 20% Burn, 4 turns |
| 27 | Adolescent | Tail Drop | Normal | Support | — | — | 10 | Once a battle: its dropped tail takes the next hit for it, and it can then flee even if tangled |
| 33 | Adult | Flint Flash | Fire | Elemental | 70 | 95% | 12 | 30% Burn, 6 turns |
| 38 | Adult | Hot Rocks | Fire | Support | — | — | 14 | Field, 5 turns: Fire moves +25%, Burn 1.5× as likely, Plant creatures 20% slower |
| 44 | Adult | Granite Slam | Earth | Physical | 90 | 90% | 20 | — |
| 50 | Elder | Old Coal | Fire | Elemental | 100 | 90% | 24 | 40% Burn, 8 turns |

### Shoalclaw (Water/Earth) — the Chattahoochee crayfish

Armoured, heavy-clawed, slow; stirs up silt, digs mud chimneys, and flips backward with its tail to escape. Signature: **Bleed** from its claws. Brings **Wet**. **New mechanic: an escape move** that swaps out even when tangled. Short life (18 days). Stamina 1. **Moults (decided and built November 30):** like a real crayfish it grows by moulting. Baby until about 11% of its life, then no adolescent: it becomes a small adult and grows through **five adult sizes**, each drawn bigger (0.72 → 1.0) with more HP (×0.85, 0.92, 1.0, 1.07, 1.15), then elder (drawn bigger still). Each new size after the first starts with a **moult of 3 hours**: soft, pale and bluish, labelled "Moulting", Defense ×0.4; it can still fight. **Losing its claw:** a critical hit on a Shoalclaw (not a baby) snaps off its big claw: Attack ×0.8 and its claw moves (Pinch, Claw Clamp, Crushing Claw, Old Pincer) at 60% power, drawn without the claw. It grows back at its next moult. Becoming an elder counts as a moult (3 hours soft), so a claw lost in the last adult size comes back then. An elder still moults, just rarely: one that loses its claw moults once more a day later (3 hours soft) and gets it back (decided November 30). **Looks:** realistic olive-brown creek crayfish with one big red-brown crusher and one small claw, raised in battle; baby pale and see-through; elder heavy and tired, claw resting on the ground, coated in slimy algae. Founder parts: stalk eyes, long antennae, mismatched claws, olive crayfish shell that gathers algae, fan tail, stocky (hidden: two even claws). The adolescent-stage moves (Mud Chimney, Tail Flip) are learned as an adult.0. Elder: Attack +10%, Defense +10%, Speed −20%.

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Pinch | Normal | Physical | 35 | 100% | 3 | 12% crit |
| 5 | — | Silt Cloud | Water | Elemental | 30 | 100% | 4 | 20% Blind, 2 turns |
| 9 | — | Riffle Splash | Water | Elemental | 45 | 100% | 6 | 50% Wet, 6 turns |
| 14 | — | Claw Clamp | Water | Physical | 55 | 95% | 9 | 30% Bleed, 4 turns |
| 19 | Adolescent | Mud Chimney | Earth | Support | — | — | 8 | Defense up 2 |
| 24 | Adolescent | Tail Flip | Water | Support | — | — | 8 | Swaps out at once, even if tangled; the next creature comes in free |
| 26 | Adult | New Shell | Water | Support | — | — | 0 | Moults on the spot (Nov 30): full health, clears statuses and stat drops, regrows a lost claw, and makes it a little bigger for good (+1% HP and +1% size each time, no limit); then it is soft (Moulting, Defense ×0.4) for 3 hours. Can't be used while still soft. Doesn't change its natural adult sizes. Named so it isn't confused with Scuffinch's Molt. |
| 29 | Adult | Riverbed Rake | Earth | Physical | 70 | 95% | 12 | 10% Knocked down |
| 34 | Adult | Crushing Claw | Water | Physical | 85 | 90% | 18 | 25% crit; 30% Bleed, 5 turns |
| 40 | Elder | Old Pincer | Normal | Physical | 100 | 85% | 22 | 40% Bleed, 6 turns |

### Glimmerwick (Electric/Bug) — the firefly

Tiny, fast, fragile, all light. Flashes in patterns, and like the predatory firefly that fakes other fireflies' flashes, lures prey in. Signature: **Paralysis**. **New mechanic: a trait** — Afterglow: when it faints, the creature that beat it has a 50% chance of Paralysis. Very short life (14 days), levels fast. Stamina 0.7. Elder: Speed −20%, Elemental +5%. **Life cycle (decided and built November 30):** like a real firefly, most of its life is the larva. Glowworm (baby) 5 days, **Bug/Earth** (changed Dec 13 from Electric/Earth: a glowworm is an insect from the start): it glows, hunts snails in the soil, and being grounded makes it immune to Electric moves. Its Electric moves (Glint, Static Touch) don't get the own-type bonus until it grows up. Pupa (the adolescent stage) 2 days, **Bug/Earth**: sealed in a mud cell, a slow wall, stats HP 0.45, Attack 0.20, Defense 0.95, Elemental 1.02 (unchanged), Resistance 1.05, Speed 0.25. Adult 5 days and elder 2 days, Electric/Bug. Stage ends as shares of its life: 5/14, 7/14, 12/14. **The pupa doesn't move (decided November 30):** like a real one it lies on its back in a little soil cell and stays where the glowworm was. On soft ground (loam, sandy, rich, leaf litter) it is buried and hidden; on hard ground (clay, rock, pavement, the water's edge) it builds a mud dome on the surface. You can still pick it up and take it to battle, but a pupa can't dig, so once taken out of its cell it lies exposed on the surface wherever it's set down until it hatches. Exposed pupae and mud domes can be eaten by any bug-eater; buried ones only by diggers: Clattershell (best; armadillos dig up larvae and pupae), Possumbra (roots through leaf litter) and Scuffinch (scratches leaf litter, so only shallow ones under litter). Buried pupae, yours or wild, show only as a faint glow at dusk and night. **Looks:** glowworm G1 (flat segmented crawler, pale-edged plates, two tail lights), adult A1 (realistic, hovering, bright lantern), elder E2 (frayed wings, faded shield, lantern mostly grey); pupa lying on its back in its mud cell, one view (it never turns). The game makes the lantern blink like a real firefly (about a half-second flash every 5 to 6 seconds, each one a little out of step); glowworm a steady faint glow, pupa very dim, elder weak and flickering, Flash Pattern a burst. **As built:** a pupa doesn't eat or get hungry (real pupae don't feed). Home soil: rocky or mineral ground or water makes a mud dome; thick plants (lush ground) count as leaf litter; other soil buries it. In Atlanta: clay, granite and the creek banks make domes; pine needles and kudzu are litter; grass and meadow bury it. A bug-eater goes after a pupa the way a Possumbra raids an egg: only when very hungry with nothing else to eat, sniffing at the spot for about an hour first (a warning), then eating it (no fight). A wild pupa stays still and is found by stepping on it ("You uncover a wild Glimmerwick pupa!"). The Act button skips your own buried pupae. There's no day and night yet, so buried pupae glow faintly all the time. Saves: a Glimmerwick that the new timing would put back into an earlier stage is aged just enough to stay in its stage.

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Glint | Electric | Elemental | 30 | 100% | 3 | 10% Paralysis, 2 turns |
| 4 | — | Flash Pattern | Electric | Support | — | 90% | 4 | 30% Blind, 2 turns |
| 8 | — | Static Touch | Electric | Elemental | 45 | 100% | 6 | 20% Paralysis, 3 turns |
| 12 | — | Night Swarm | Bug | Elemental | 20 ×3 | 90% | 8 | Hits 3 times |
| 17 | Adolescent | False Signal | Electric | Support | — | 90% | 8 | Lures it in: foe's Defense and Resistance down |
| 22 | Adult | Glowworm Drift | Bug | Support | — | — | 6 | Speed up; next hit on it 50% to miss |
| 27 | Adult | Heat Lightning | Electric | Elemental | 80 | 90% | 14 | 30% Paralysis, 4 turns |
| 33 | Elder | Last Light | Electric | Elemental | 110 | 95% | 25 | Spends itself: it loses half its current health |

### Possumbra (Spirit/Normal) — the opossum that plays dead

Calm, hardy scavenger: hisses with fifty teeth, plays dead so convincingly that foes lose interest, shrugs off snake venom, grooms off ticks. Signature: **Fear**. **New mechanics:** Play Dead (a wild Possumbra may end the battle by fooling you; yours makes the foe waste its next attack) and a trait — Venom-Proof: can't be poisoned. Stamina 1.1. Elder: HP +10%, Resistance +10%, Speed −15%.

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Nip | Normal | Physical | 35 | 100% | 3 | — |
| 5 | — | Fifty-Tooth Hiss | Normal | Support | — | 90% | 5 | Foe's Attack down; 30% Fear, 3 turns |
| 10 | — | Moonless Stare | Spirit | Elemental | 45 | 100% | 6 | 15% Fear, 3 turns |
| 15 | — | Tail Grip | Normal | Physical | 45 | 95% | 7 | 25% Tangle, 2 turns |
| 21 | Adolescent | Play Dead | Spirit | Support | — | — | 10 | Foe's next attack misses; a wild Possumbra may slip away (ends the battle) |
| 27 | Adolescent | Tick Groom | Normal | Support | — | — | 8 | Heals 15%; clears Leech and Bleed |
| 33 | Adult | Scavenge | Spirit | Support | — | — | 10 | Heals 30% |
| 39 | Adult | Graveyard Shift | Spirit | Elemental | 75 | 95% | 14 | 25% Fear, 4 turns |
| 46 | Elder | Death Scent | Spirit | Elemental | 90 | 95% | 20 | 30% Fear, 4 turns; 30% Festering, 6 turns |

### Clattershell (Metal/Earth) — the armadillo

Slow, heavily plated, digs for grubs, and when startled leaps straight up, three or four feet. **Looks (sprites, November 29):** grows into its iron and rusts with age: a soft, big-eyed baby with no metal, an adolescent with a metal head plate and a few studs, an adult in riveted grey iron bands, and a bulky elder rusted orange-brown all over with moss in the creases. Founder parts: long armoured snout, pointed ears, banded iron plates, banded tail, big digging forelegs, stocky (hidden copies: stub tail, lean build). Details in `docs/sprites.md`. **Type by stage (November 29):** baby and adolescent are plain Earth; it becomes Metal/Earth as an adult and stays Metal/Earth as an elder. Signature: **Knocked down**. **New mechanics: a two-turn move** (Burrow: digs in one turn, erupts the next and can't be hit meanwhile) and **a move that grows each time it's used in a row** (Clatter Roll). Stamina 1.2. Elder: Defense +10%, Speed −20%.

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Root Out | Earth | Physical | 35 | 100% | 3 | — |
| 6 | — | Ball Up | Metal | Support | — | — | 5 | Defense up 2 |
| 11 | — | Startle Leap | Normal | Physical | 45 | 95% | 7 | 30% Knocked down |
| 17 | — | Plate Bash | Metal | Physical | 55 | 100% | 8 | — |
| 23 | Adolescent | Burrow | Earth | Physical | 80 | 100% | 14 | Two turns: underground (can't be hit), then erupts |
| 29 | Adolescent | Clatter Roll | Metal | Physical | 40 | 90% | 8 | Power doubles each time in a row (up to 4 times) |
| 35 | Adult | Grub Feast | Earth | Support | — | — | 10 | Heals 25% |
| 41 | Adult | Iron Hop | Metal | Physical | 90 | 90% | 20 | 30% Knocked down |
| 48 | Elder | Ironhide | Metal | Support | — | — | 15 | Defense and Resistance up 2; heals 15% |

### Duskhowl (Normal/Spirit) — the coyote, rare

**Type by life stage (Nov 25):** a natural coyote while young (Normal), part shadow as an adult (Normal/Spirit), all shadow as an elder (Spirit). Young ones' Spirit moves lose the same-type bonus; the elder's Normal attacks do.

The apex hunter: strong, long-lived, rare. Runs prey down, yip-howls at dusk, and in a frenzy stops thinking. Signature: **Bleed** and **Fear**; brings **Berserk** (also from a high Temper gene when badly hurt). **New mechanic: Stalk** (its next hit is a sure critical hit). Stamina 1.3. Elder: Attack −10%, Elemental +10%, Resistance +10% (the old pack leader).

| Level | Stage | Move | Type | Kind | Power | Acc | Stamina | Effect |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | — | Snap | Normal | Physical | 40 | 100% | 3 | 12% crit |
| 7 | — | Yip Call | Spirit | Support | — | 90% | 5 | Its Attack up; 20% Fear, 2 turns |
| 13 | — | Hamstring | Normal | Physical | 55 | 95% | 9 | Foe's Speed down; 20% Bleed, 4 turns |
| 19 | — | Stalk | Spirit | Support | — | — | 8 | Its next hit is a critical hit |
| 26 | Adolescent | Dusk Howl | Spirit | Elemental | 65 | 95% | 12 | 30% Fear, 3 turns |
| 33 | Adult | Run Down | Normal | Physical | 75 | 95% | 14 | ×1.5 power against a slower foe |
| 40 | Adult | Frenzy | Normal | Support | — | — | 12 | Goes Berserk for 3 turns; Attack up 2 |
| 47 | Adult | Shadow Lope | Spirit | Physical | 95 | 90% | 22 | 30% Bleed, 5 turns |
| 55 | Elder | Pack Leader's Call | Spirit | Support | — | — | 15 | Your whole team's Attack up (bench included) |

### Draft decisions (November 17)

- **Shared generic moves:** plain actions are reused across species (each with one small quirk); unique moves are kept for signature behaviour. Pool so far: Bump (35, plain), Bite (40, 5% Fear), Peck (Air, 35, 12% crit), Pinch (35, 10% Bleed 2 turns), Scratch (35, 10% crit, 5% Bleed), Dig (two turns: underground, can't be hit, then erupts), Splash (Water), and basic Electric moves usable by any Electric creature (names to pick, e.g. Zap and Shock).
- **Type can change by life stage:** Thrummet is Bug/Earth as a nymph and Bug/Air as an adult (type chart and own-type bonus follow the current type).
- **Life-stage strength can vary by species** (70/85/100% is the default).
- **Thrummet:** Mud Burst → **Emergence**; **Molt** becomes an Air move.
- **Flintback:** as drafted, for testing.
- **Shoalclaw:** Riffle Splash → **Splash**. Mud Chimney name still open.
- **Glimmerwick:** Glint and Static Touch become basic shared Electric moves. **Flash Pattern:** support, 85% accuracy, 100% Blind for 2 turns (no damage).
- **Clattershell:** Ball Up → **Brace** (Defense up 2); Burrow → shared **Dig**; Clatter Roll and Creek Walk removed; Startle Leap → **Pounce**; Grub Feast → **Grub**; Iron Hop → **Heavy Landing**. Root Out name still open.
- **Duskhowl:** Shadow Lope → **Moon Chase**.
- **Possumbra:** Scavenge becomes Normal. Play Dead to do more (proposed: next attack misses, full stamina back, foe's Attack down, a wild foe may wander off).

**Built November 17 (6a9cefa):** all seven drafts above with the decisions listed, for playtesting. Shoalclaw's Defense move is **Mud Fort**; Clattershell starts with shared **Bump**; Glimmerwick's basic moves are shared **Zap** (30, 10% Paralysis) and **Shock** (45, 20% Paralysis). Play Dead as proposed (next attack misses, stamina back, foe's Attack down, a wild foe may wander off; a wild Possumbra may slip away). A wild Shoalclaw's Tail Flip lets it escape. Hot temper: below 25% health, a creature with Temper above 0.75 may go Berserk (60%, once a battle). Burns and bleeding can kill on trips, like poison. Stats are untouched, pending the Stats pass.

## To work on: Stats

A dedicated pass on creature numbers, before or alongside building the remaining species:

- **Base stats per species and per life stage:** each stage gets its own six base stats instead of one strength multiplier plus elder tweaks (e.g. Thrummet's nymph tough and slow, its adult fast and fragile). This also covers type changing by stage.
- **Leveling speed by species and life stage:** e.g. short-lived species level fast, long-lived slowly; babies learn quickly, elders slowly.
- **Overall strength by species:** stat totals from weak (fast-leveling, common) to strong (slow-leveling, rare); draft placement: Glimmerwick weak and very fast, Shoalclaw/Scuffinch below average and fast, Possumbra/Flintback/Ramtarug average, Clattershell/Thrummet/Kudzoon above average and slow, Duskhowl strong and very slow.
- **Rarity by species, land type and life stage:** each species gets a rarity tier (absent, very rare, rare, uncommon, common) for each kind of land, replacing the single habitat weights; elders rarer in the wild than adults; rare species favour high-level areas.
- **XP curve:** whether each level should cost more than the last.

## Appearance genes (built November 17)

- **Art first, genes to match.** Each species' look is designed by hand (PixelLab sprites); its part genes are written from the finished sprite. Keep each species to two or three standout features. The Atlanta species stay close to their real animals with creature proportions and one invented touch tied to their type; stranger creatures come later through breeding, mutation and new species splitting off.
- **Colour from genes (live):** two genes, Main colour and Accent colour (0.6–1.4, 1 = the species' usual). Each species names its sprite's colour ramps by hue band and how far each may turn (`palette` in `species.jsx`); the game recolours those pixels per creature. Ramtarug's magenta runs between violet and orange-red (±45°), its spots ±38°. Greys and whites stay put. Every species' ranges were widened 1.5× on Nov 25 for more variety. Placeholder art uses the same rules.
- **Size from genes** already scales a creature on the map and in battle.
- **Part genes (in the background):** head, eyes, pupils, ears, crown, mouth, back, ridge, tail, covering, pattern, feet, build. Two copies each; the higher-ranked copy shows; children get one copy from each parent; 2% mutation per copy. Each species has a founder set written from its sprite. Ramtarug: wide flat head, big round eyes, bar pupils, round ears, curled horns, wide smile, plain back, dorsal plates, leaf tail, smooth skin, spots, padded paws, stocky. Scuffinch (November 18): narrow, fierce eyes, bare head, long curved bill, folded wings with white bars, long upright tail, feathers, fine streaks; it can carry a small crest tuft or spots hidden, and nothing else. Thrummet (November 20, from the adult): big bulging red eyes, clear veined wings folded like a roof, a pale-blue shimmer on the wing edges, short antennae, hard insect shell, black markings, six jointed legs; it can carry big digging forelegs (its nymph's) hidden, and nothing else. Its colour genes turn the olive body (main) and the red eyes with orange wing veins (accent, which also covers the nymph's tan shell); the blue shimmer stays put. Wild creatures and starters carry a different hidden copy about a third of the time. Bird parts (bill, crest tuft, folded wings, long upright tail, feathers, fine streaks) and insect parts (bulging red eyes, roofed wings, wing shimmer, antennae, shell, black markings, jointed legs, digging forelegs) only turn up hidden where a species lists them, so they never appear on Ramtarug. The Genes & family page lists what it shows and what it carries hidden. Parts don't change the drawing yet.
- **Later:** pick one or two parts per species worth seeing and generate sprite variants for them; use the distance from the species' founder (not a single parent) as the breeding limit and the start of speciation; rare colour morphs (e.g. leucistic, melanistic).

## Behavior stage (planned; merges with Diets and food web)

**Behavior stage plan (Nov 30), in small parts:** 1 Day and night · 2 Daily rhythms (who is active when; nocturnal species and night-only encounters) · 3 Resting and shelter · 4 Flyers at home · 5 Flyers in the wild (flushing) · 6 Reacting to you (approach, freeze, flee, hide, charge; real escapes: playing dead, push-ups and tail drop, startle leap, tail flip, stalking) · 7 Signature habits at home (digging, mud chimneys, push-ups, song, drone) · 8 Family and groups (built Dec 7) · ~~9 Signs in the world, then diet shaping stats~~ (moved to stage 16, Dec 10). The behavior pass ends at part 8; next is stage 10, Bond.

**Part 1, Day and night (decided and built Nov 30; `src/world/sky.js`):**
- **Real time with Atlanta's real sun and moon.** Out in Atlanta it's Atlanta's sky now; at home it's Atlanta's sky at the same time on your own clock (your 9pm looks like Atlanta's 9pm).
- **Darkness follows the moon:** a dark blue layer, from about 0.5 on a full moon (0.68 a half moon; made brighter Nov 30 since the moon isn't up all night) to 0.86 with no moon (a floor: shapes still show faintly). While a creature lights the way for you, the whole night is a little lighter: 0.46 / 0.63 / 0.8 (Dec 6). **Moonlight is blue (Dec 6):** the night is a blue filter multiplied over the world (after Corban's reference picture), so colours stay rich: grass a deep teal-green, water a deep blue, trees dark silhouettes. No moon: a deep navy filter; more moonlight makes it paler and cooler. The edges of the view fall away into deeper dark (a vignette). Dusk and dawn fade in and out between the sun 6° up and 12° down. Battles darken a little too.
- **Headlamp:** a warm yellow beam the way you face, about 5 tiles, fading smoothly to dark (was 3 tiles; changed Nov 30), plus a little light on yourself.
- **Your door out in Atlanta** shines into the dark, about 3 tiles, fading to dark (the homebase's green-white light).
- **Glowing creatures give light:** a Glimmerwick's lantern (blinking), an adult Flintback's flames, an elder's red coal, a buried pupa's faint glow.
- **Eyeshine:** a nocturnal creature (Possumbra, Duskhowl) out in the dark, within about 8 tiles, shows two glowing eyes on the side it faces.
- **Follow me:** out in Atlanta, a creature's card has **Follow me**: it comes out of its pod and walks a step behind you, off to the side. It still counts as on your vine (it fights with you); one at a time; tap again to send it back in its pod. Letting it out to forage ends it.
- **Field moves:** moves a creature can use outside battle whether or not they're among its 4. For now: **Light the way**, with Glimmerwick's **Flash Pattern** (a big yellow-green light, blinking) or Flintback's **Flint Strike** (warm firelight that grows with it: small sparks as a baby, bigger as an adolescent, a big blaze as an adult, a dim red coal as an elder).
- **Light at the homebase (Nov 30):** the mother plant glows at night, lighting about 15 tiles around it, bright close by and fading smoothly to dark (a soft green-white, gently pulsing). Each den glows faintly (about 1.6 tiles), so a busy homebase is brighter in the middle. Flintbacks living at home light the yard around them (an adult is on fire anyway). Later: glowing fungus plants (foxfire, jack-o'-lantern mushrooms) and built lights (lanterns, torches, a fire pit).
- **Glimmerwick light (Dec 1):** glowworms and pupae give no light. A grown Glimmerwick (adult or elder), at home or in the wild, only blinks its tail at night, as by day; its blink shows through the dark. Its real light (about 4 tiles) is on only when it's lighting the way for you in Atlanta, or at home when you use its light-the-way move from its card (on until you put it out), or for about 30 minutes after you pet it. The light-the-way move only shows once it's grown.
- Testing: `?sky=22:30` sets Atlanta's clock time, `?moon=0..1` the moonlight.
- **Light the way, softer (Dec 6):** a creature lighting the way cuts the dark at 0.75 instead of 0.95, so its circle isn't so bright against the night.

How each species moves, rests, forages, hides and reacts to you, built after the Stats pass. Includes real diets, whole-plant eating and predation (from the Diets and food web plans), plus:

- **Flying and perching (decided November 18):** flyers move between trees and perches instead of walking. Perched, they're drawn up in the tree; flying, they cast a shadow on the ground below. Water and thickets don't block them.
  - Each flyer has its own habits: **Scuffinch** forages on the ground, hides in thickets, flies low and short between cover, and sings from a high perch. **Thrummet** adults live up in the trees and drone there. **Glimmerwick** drifts through the air at dusk.
  - **Encounters:** a perched bird flushes as you approach. By temper it dives at you (Scuffinch's nest defence), flies to another tree, or stays and sings. Birds are caught on the ground, or baited down.
  - **Life stages:** babies can't fly (nestlings stay in the nest, nymphs underground), which also makes young birds the easier catch; elders fly less.
  - **At home:** birds need trees to perch in.
  - **Battle:** everyone stays standing for now; airborne effects in battle (e.g. Air creatures harder to reach with Earth moves) may come later.
- Other behaviours to cover: Possumbra playing dead outside battle, Clattershell digging, predators hunting prey.


## Playtest changes (Nov 18)

- **Statuses were too weak** (short and rarely landing), so every status move was retuned. The move tables above show the first drafts; `src/battle/movelist.js` has the current numbers. The rule:
  - Support moves (no damage): 70–100% chance, 4–6 turns.
  - Damaging moves known for their status (Sour Spit, Taproot, Hot Stone, Splash…): 40–60%, 5–8 turns.
  - Damaging moves with a status as a side effect: 25–35%, 4–6 turns.
  - Basic shared moves (Bite, Pinch, Scratch, Zap, Flint Strike): 10–15%, 3 turns.
  - Knocked down is unchanged (one turn; Ram, Skullcrack, Topple and the like keep their chances). Statuses a creature puts on itself are unchanged.
- **Peck is Air** (only birds learn it).
- **Packing creatures:** at home, a creature's card has "Take in your bag next trip". It takes its pod and a bag spot (shared with packed eggs), comes off the vine, and is in your bag when you go out: to release it somewhere, bring a spare, and so on.
- The info bar at the top while out is gone; the bag button shows the bag count.

## Levels and experience (decided and built November 20)

Compared with Pokémon first (see the chat): Homebase's flat 100 XP per level, with wins paying more as foes got stronger, made levelling *speed up* with level (about 2.6 levels per even fight at level 30).

- **Level stays a counter** that only goes up. Wild creatures still show their level in battle: learning which ones are dangerous is part of the fun.
- **XP curve:** a level costs about (1 + level ÷ 4) wins against an evenly matched foe (Nov 29, eased from 2 + level ÷ 5 so early levels come quicker; they meet around level 20): 1.25 at level 1, 2.25 at 5, 3.5 at 10, 6 at 20, 8.5 at 30, 13.5 at 50. Saves keep how far each creature was into its level. One tuning number (`winsPerLevel` in `src/creatures/leveling.js`) speeds it all up or down once we know how much people play.
- **Growth groups by species** multiply that: fast 0.75× (Glimmerwick, Shoalclaw, Scuffinch), medium 1× (Ramtarug, Flintback, Possumbra), slow 1.3× (Kudzoon, Thrummet, Clattershell), very slow 1.6× (Duskhowl).
- **XP for a win comes from the foe's real strength**, not its level: its stat total turned into "the level an average adult would need for these stats" (so species, life stage, genes and condition all count), split evenly among the creatures that fought. (Nov 21: the extra half-to-double scaling by your own strength was dropped; the level curve already makes weak foes pay little to strong creatures and strong foes a lot to young ones, and the scaling made a strong finisher cut everyone's share.)
- **Genes keep their ±25% range.** The XP-rate gene narrows to 0.85–1.15 (was 0.5–1.5). Size counts a quarter on HP (was half). Breeding already passes one copy of each gene from each parent (never an average).
- Older saves keep their levels and how far each creature was into its level.
- **Names are unique** among your creatures. About 1 in 5 babies is named after a parent with a number (Pip II, Pip III…); when all 36 names are taken, numbered ones carry on. Older saves with two of a name get the later ones numbered. Renaming by hand is still free.
- **Hint names:** a creature with a standout gene (top or bottom 5% of its range) has an even chance of a name that hints at it; the most extreme gene wins (about 3 in 10 wild creatures). A Dart is always fast, but not every fast one is a Dart. Lists (high / low): Speed Dart, Flick, Zip, Swift, Zephyr, Skitter, Jett / Dawdle, Plod, Mosey, Tarry, Lolly, Puddle. Size Boulder, Bulk, Moose, Bruno, Hefty, Goliath / Runt, Wee, Button, Pipsqueak, Teeny, Peanut, Smidge. Strength Knuckle, Rocco, Butch, Thump, Bash / Twig, Wisp, Noodle, Feather, Dandy. HP Oak, Hardy, Burl, Tuff, Bjorn / Petal, Dewey, Bubbles, Crumb, Tinsel. Elemental Blaze, Storm, Torrent, Sparky, Flare, Volta / Fizzle, Dudley, Puff, Sputter. Resistance Bastion, Warden, Brick, Tortuga / Patch, Tatters, Nicky. Lifespan Sage, Methuselah, Everett, Grandby / Mayfly, Blink, Comet, Flit. Temper Fury, Scrap, Rowdy, Ruckus, Spike / Mellow, Lulu, Pax, Honey, Dozy. Babies named after a parent skip this; renaming by hand overrides it.
- **Ordinary names:** 156 (plant, earth and creature-like), none of them hint names.

## Species tiers and stats by life stage (decided and built November 20)

- **Each species has its own six stats for each life stage** (`stageStats` in `species.jsx`), replacing the flat baby 70% / adolescent 85% and the separate elder changes. 1.00 = an average adult stat; genes (±25%) and condition still multiply on top. The old `base` now only sets walking speed.
- **Tiers** (multiply the whole species): Glimmerwick 0.8; Shoalclaw, Scuffinch 0.9; Ramtarug, Flintback, Possumbra 1.0; Kudzoon, Thrummet, Clattershell 1.1; Duskhowl 1.3 (1.6× from weakest to apex; Pokémon is about 2×, but our genes vary far more than IVs).
- **Shapes** were stretched 1.5× from the earlier drafts so roles read clearly (Clattershell a wall, Thrummet adults the fastest, Glimmerwick a glass cannon, Duskhowl the apex).
- **Stage totals:** baby 70%, adolescent 85%, elder 95% of the adult total; Thrummet's nymph 85% (it's a nymph for 70% of its life). Each stage leans toward its look (Kudzoon's runner is quick, its woody crown barely moves; Shoalclaw's elder has the huge claw).
- **Something like EVs** (what a creature does shaping its stats): not now. Planned as diet (Behavior stage) and training with a mentor (Mentoring stage): visible, capped around +10%.

| Species | Stage | HP | Atk | Def | Elem | Res | Spd | Total |
|---|---|---|---|---|---|---|---|---|
| Ramtarug | baby | 0.89 | 0.69 | 0.69 | 0.69 | 0.69 | 0.54 | 4.19 |
| Ramtarug | adolescent | 0.91 | 0.85 | 0.85 | 0.85 | 0.85 | 0.79 | 5.10 |
| Ramtarug | adult | 1.08 | 1.00 | 1.00 | 1.00 | 1.00 | 0.92 | 6.00 |
| Ramtarug | elder | 1.04 | 0.82 | 1.06 | 0.96 | 1.06 | 0.76 | 5.70 |
| Kudzoon | baby | 1.06 | 0.59 | 0.75 | 0.81 | 0.93 | 0.48 | 4.62 |
| Kudzoon | adolescent | 1.17 | 0.74 | 0.81 | 1.02 | 1.02 | 0.84 | 5.60 |
| Kudzoon | adult | 1.50 | 0.87 | 1.23 | 1.20 | 1.20 | 0.60 | 6.60 |
| Kudzoon | elder | 1.29 | 0.82 | 1.27 | 1.13 | 1.36 | 0.40 | 6.27 |
| Thrummet | baby | 0.88 | 0.92 | 1.14 | 1.06 | 0.84 | 0.77 | 5.61 |
| Thrummet | adult | 0.85 | 1.01 | 0.75 | 1.35 | 0.93 | 1.70 | 6.59 |
| Thrummet | elder | 0.87 | 1.03 | 0.95 | 1.32 | 0.95 | 1.16 | 6.28 |
| Scuffinch | baby | 0.60 | 0.74 | 0.40 | 0.55 | 0.55 | 0.93 | 3.77 |
| Scuffinch | adolescent | 0.64 | 0.86 | 0.58 | 0.64 | 0.64 | 1.24 | 4.60 |
| Scuffinch | adult | 0.76 | 1.08 | 0.69 | 0.76 | 0.76 | 1.36 | 5.41 |
| Scuffinch | elder | 0.75 | 1.01 | 0.68 | 0.86 | 0.82 | 1.02 | 5.14 |
| Flintback | baby | 0.52 | 0.68 | 0.58 | 0.83 | 0.62 | 0.97 | 4.20 |
| Flintback | adolescent | 0.69 | 0.82 | 0.88 | 1.01 | 0.76 | 0.94 | 5.10 |
| Flintback | adult | 0.80 | 0.94 | 1.02 | 1.28 | 0.87 | 1.09 | 6.00 |
| Flintback | elder | 0.76 | 0.90 | 1.11 | 1.10 | 0.95 | 0.88 | 5.70 |
| Shoalclaw | baby | 0.60 | 0.84 | 0.59 | 0.50 | 0.60 | 0.65 | 3.78 |
| Shoalclaw | adolescent | 0.72 | 1.02 | 0.91 | 0.61 | 0.72 | 0.61 | 4.59 |
| Shoalclaw | adult | 0.83 | 1.17 | 1.17 | 0.70 | 0.83 | 0.70 | 5.40 |
| Shoalclaw | elder | 0.77 | 1.36 | 1.09 | 0.65 | 0.77 | 0.49 | 5.13 |
| Glimmerwick | baby | 0.49 | 0.34 | 0.39 | 0.85 | 0.62 | 0.66 | 3.35 |
| Glimmerwick | adolescent | 0.42 | 0.37 | 0.42 | 1.02 | 0.67 | 1.17 | 4.07 |
| Glimmerwick | adult | 0.52 | 0.45 | 0.52 | 1.25 | 0.82 | 1.25 | 4.81 |
| Glimmerwick | elder | 0.51 | 0.45 | 0.51 | 1.05 | 0.93 | 1.11 | 4.56 |
| Possumbra | baby | 0.72 | 0.57 | 0.62 | 0.72 | 0.99 | 0.57 | 4.19 |
| Possumbra | adolescent | 0.91 | 0.72 | 0.79 | 0.91 | 1.04 | 0.72 | 5.09 |
| Possumbra | adult | 1.08 | 0.85 | 0.92 | 1.08 | 1.22 | 0.85 | 6.00 |
| Possumbra | elder | 1.10 | 0.79 | 0.86 | 1.00 | 1.26 | 0.67 | 5.68 |
| Clattershell | baby | 0.81 | 0.75 | 1.02 | 0.51 | 1.18 | 0.35 | 4.62 |
| Clattershell | adolescent | 0.95 | 0.88 | 1.43 | 0.59 | 1.38 | 0.38 | 5.61 |
| Clattershell | adult | 1.09 | 1.00 | 1.82 | 0.68 | 1.58 | 0.43 | 6.60 |
| Clattershell | elder | 1.03 | 0.86 | 1.90 | 0.64 | 1.49 | 0.35 | 6.27 |
| Duskhowl | baby | 0.98 | 0.93 | 0.85 | 0.79 | 0.79 | 1.12 | 5.46 |
| Duskhowl | adolescent | 1.15 | 1.30 | 1.00 | 0.93 | 0.93 | 1.32 | 6.63 |
| Duskhowl | adult | 1.39 | 1.57 | 1.21 | 1.12 | 1.12 | 1.39 | 7.80 |
| Duskhowl | elder | 1.31 | 1.47 | 1.14 | 1.16 | 1.22 | 1.11 | 7.41 |

## Rarity and catch difficulty (decided and built November 20)

- **Rarity by land type** (`found` in `species.jsx`; tiers 1 common, 0.5 uncommon, 0.25 rare, 0.1 very rare). Kudzoon: kudzu common; forest rare; clay, meadow very rare. Thrummet: forest common; pine rare; kudzu very rare. Scuffinch: meadow common; forest uncommon; kudzu, clay rare. Flintback: granite common; clay rare; pine very rare. Shoalclaw: shoal, creek common; river rare. Glimmerwick: meadow common; creek uncommon; forest rare. Possumbra: forest, kudzu, pine uncommon; meadow, clay, creek rare. Clattershell: pine, clay common; forest very rare. Duskhowl: meadow, forest, pine, clay, kudzu very rare. (The older `biomes` likings still set habitat and pod fit.)
- **Overall rarity** (stronger species are scarcer): Glimmerwick, Scuffinch, Shoalclaw ×1; Kudzoon, Thrummet, Flintback, Clattershell ×0.7; Possumbra ×0.5 (halved Nov 25); Duskhowl ×0.15 (halved Nov 25), and never in areas below level 15. Measured: Duskhowl is about 1 in 140 wild creatures in level 15+ areas.
- **Elders are scarcer in the wild:** they count at 40% near home, rising to full in areas of level 40+. About 4% of wild creatures are elders in low areas, 7% in level-45 areas. The young-only zone by the door stays.
- **Catch difficulty** multiplies the catch chance: easy ×1.25 (Glimmerwick, Scuffinch, Shoalclaw), normal ×1 (Possumbra, Flintback, Kudzoon, Ramtarug), hard ×0.75 (Thrummet, Clattershell), very hard ×0.45 (Duskhowl). Babies ×1.2, elders ×0.8, a fatigued creature ×1.25. The pod scene stays for stage 11.
- **Level and statuses (Dec 1):** its level counts on its own, whatever you bring: ×1.2 at level 1, ×1 at level 10, then down evenly to ×0.6 at level 50. Its statuses: only the most helpful one counts. Asleep, Knocked down, Tangle, Paralysis ×1.5; Drowsy, Confusion, Fear, Blind ×1.25; Berserk and Wide awake ×0.75; Poison, Burn, Bleed, Festering and Leech no change (they already help by wearing its health down). All factors multiply; the chance stays between 3% and 95%.
- **Young ones are easy at full health (Dec 1):** a level 1 barely survives a hit, so its chance at full health starts high: a normal level 1 is 40% untouched, sliding evenly to the usual 5% start by level 20 (about 30% at level 5, 20% at 10, 12% at 15). Wearing it down still raises it toward the top.
- This finishes the Stats pass.

### Stage 15: how creatures interact — discussion steps (Dec 20)

**Step 1 so far (Dec 20, Corban).** Kudzoon is kept in check by **browsing and pests**, not hunting. Ramtarug (the ram: goats and sheep are what eat real kudzu) browses Kudzoon's leaves, taking fullness; Possumbra doesn't eat Kudzoon. Leaf beetles live on Kudzoon: each drains a little fullness an hour, they breed on it and hop to neighbours, so packed Kudzoon carry many and a lone one few; when Kudzoon fall, the beetles die back. Decided: browsing and beetles **can kill a Kudzoon if its hunger goes all the way down**; **beetles show** on a Kudzoon (specks on its leaves, a count on its card); **you can pick beetles off a Kudzoon with Act** into the critter jar. **Built Dec 21** (`src/sim/kudzoon.js`, the same step at home and while away): a hungry Ramtarug (under 70% full) within 8 tiles of a Kudzoon browses it, up to about 0.4 of a full bar an hour, taken from the Kudzoon. Leaf beetles (up to 40 on one Kudzoon) come up from leaf beetle colonies in the soil around it (and rarely from anywhere); each takes 0.0025 of a full bar an hour; they breed 12% an hour on a Kudzoon over 15% full (slowing as it fills) and die back 25% an hour on one below; they hop to Kudzoon within 3 tiles, more where Kudzoon are packed. Hungry insect-eaters that eat leaf beetles pick up to about 20 an hour off a Kudzoon within 8 tiles. Beetles show as specks on its leaves, its card shows the count (red from 10: an outbreak), and Act next to it picks them off into the jar. **Turned down Dec 21 (Corban: "They are all starving and there is nothing i can do for them"):** browsing is now a nibble: only a Ramtarug under half full, about 0.06 of a bar an hour, and it leaves a Kudzoon under 40% full alone unless it's starving itself (was up to 0.4 an hour down to nothing); each beetle takes 0.0008 an hour (was 0.0025), so 10 take about a third of a sunny Kudzoon's gain and a full 40 more than all of it. Also fixed in the simulator: it always ran the hours just before you opened it, so a run started at night never saw the sun (Kudzoon starved); it now keeps its own day and night. **Eggs as chances (Dec 22, Corban).** Elders still can't breed; babies and adolescents can't; a female still rests after laying; you can still switch breeding off. Otherwise courting is open to any condition (it used to need Good), and crowding and territory no longer stop courting. Her **fertility gene sets how many eggs she can make** (her rolls, within the species' range, e.g. Ramtarug 2–4) and **her life sets the chance of each**: 90%, times condition (Good or better ×1, Fair ×0.55, Poor or weak from hunger ×0.2), crowding (down to ×0.2 at the most crowded; not for territorial species) and territory (×0.2 without ground, for the four territorial species), **never below 25%**. An empty clutch means she didn't lay this time: no rest, so the pair can court again. (Kept on purpose, Dec 22: a Ramtarug with 3 rolls averages about 0.58 eggs a day in good times and about 0.26 in hard ones, about 45% as many; resting after an empty try too would make it about 28%.)

**Kudzoon's sun at home doubled (Dec 22, Corban: "Make kudzoon eat the sun twice as fast in the homebase"):** about 2 meals a day on poor soil, nearly 4 on rich, at home and while you're away from home; out on the vine and basking on a trip are unchanged.

**Experience from fights at home (Dec 22, Corban: "Since it doesnt happen often and has real risk i wanted it more than the real world").** Counted in wins against the other side's strength: **food fight** winner 2, loser 1 (was a quarter each); **hunt** the hunter that wins 3; **prey that fights a hunter off** 3, the hunter 1; **a guardian that drives a hunter off** 2, the hunter 1; **Kudzoon lashing back** paid like a food fight (winner 2, loser 1). (A battle out in the world pays 1, shared among those who fought.)

**Kudzoon lashes back (Dec 22, Corban picked this of four defences: shaking beetles off, turning bitter, lashing back, creeping away):** the first time a Ramtarug browses a Kudzoon they tussle with the battle rules to half health (like a food fight, and paid like one). If the Kudzoon wins, the Ramtarug backs off hurt and never browses that one again; if not, it may browse it from then on. Tested: at equal levels (15) the Kudzoon wins every time; a level 30 Ramtarug always gets past a level 5 Kudzoon. (Not built yet. The rest of the chain, accepted Dec 20 "for now": Scuffinch and the blue jay catch Thrummet adults, Glimmerwick is toxic to whatever eats it, Possumbra eats Shoalclaw and eggs, Clattershell eats eggs on the ground, Duskhowl hunts Possumbra, Scuffinch, Flintback and young Ramtarug; scavengers as before.) Also decided and built: the **critter jar holds 30** (was 10), and **at home you scoop a critter with Act** ("Scoop up leaf beetle") instead of picking it up by walking over it; out in the world walking over still scoops.

**Shoalclaw and water (Corban, Dec 21: yes).** Shoalclaw can walk into water (drawn a little faded underwater) to forage and hide; **algae grows in the shallows** (water tiles next to land) as well as on wet banks; water is safe from land hunters (Duskhowl won't follow), but Possumbra can catch Shoalclaw at the water's edge. **Built Dec 21:** while a Shoalclaw moves, water counts as passable for it; in the water it's drawn faded with a ripple. Shallows are water tiles next to land; algae grows only there (and is now on a new homebase, about 6 patches); you can plant algae in the shallows. A creature in deep water is safe from every hunter; in the shallows only a Possumbra can take it.

**Algae in the water (Dec 26, Corban).** You can plant algae in the shallows at home, facing the water from the bank (Seeds → Algae clumps: "Good spot" on water next to land, "Too deep" further out). Out in the world, algae grows in open water and creeks right next to dry land (about 1 in 8 such tiles, besides the algae on wet banks); you gather it from the bank.

**Step 2, hunting at home (Corban, Dec 21).** Hunters don't wait until starving: they hunt **below 50% full**. **Your own creatures can hunt each other**, with levels a big factor; a hunt is a fight the prey can win: **it can defend itself and the hunter retreats hurt**. **No warning** before a hunt; instead, ways to protect favourites (they're usually trained to higher levels anyway, which itself protects them), such as **keeping one safe in its pod** at home. **Storing in a pod on the mother plant (Corban, Dec 21):** a stored creature hangs on the mother plant as a pod, safe from hunters, fights and weather, and isn't simulated or drawn (helps a big collection run fast). It **still ages**, but doesn't eat, get hungry or breed. Decided (Dec 21): it **can die of old age in its pod** (shown in the report like any death, with a warning on its card when it's getting old so you can take it out for its last days); it **heals slowly** like resting; **bond stays unchanged**; the mother plant holds **any number** (the plant shows a cluster of pods and a count; since stored ones don't breed and still age, numbers can't run away, and they don't count toward crowding, so storing is also a way to thin a busy homebase). **Built Dec 21:** "Store in its pod on the mother plant" at the top of a creature's Care tab at home; the creatures panel lists them under "Stored on the mother plant" (asleep, healing, or "Very old" in its last stretch) with Take out (at home; it climbs out by the mother plant). Its den is drawn sealed with a soft glow. Heals from nothing to full in 6 hours (twice as slow as resting on the land). Code: `src/creatures/storage.js`.
**How a hunter picks prey (Corban, Dec 21: yes).** It doesn't know levels. First easy food: remains, then other food it eats (critters, fruit, eggs), and only then a hunt. Then the easiest-looking prey by what it can see: smaller than itself (species, life stage, body size), hurt, young or old, alone (away from its herd or parents), asleep, close, and its usual prey in the food chain. Level then decides the fight, so a small well-trained creature can beat it off. **It learns from losing, for life:** a hunter never again goes after a creature that beat it.
**Built Dec 21** (`src/sim/hunting.js`, used at home and while you're away): hunters below half full with no easy food (remains, plants they eat, 3+ critters they eat within 12 tiles) pick prey by how easy it looks (smaller than itself up to 15% bigger; hurt, young or old, asleep and close make it easier; guarded young look much harder; Clattershell is a lesser choice for Duskhowl), stalk it about 10 minutes with no warning, then fight with the battle rules to the end. Prey can only slip away in the first two rounds. Win: it eats (2–6 meals by the prey's size). Lose: retreats hurt, no hunting for 2 hours, and never again goes after that creature (or the guardian that beat it). Guarded young: the hunter fights the strongest grown one within 4 tiles first. Hunters and prey: Duskhowl takes Possumbra, Scuffinch, Flintback, young Ramtarug and now and then Clattershell; Scuffinch takes grown Thrummet (even perched: it's a bird); Possumbra takes Shoalclaw and unguarded eggs; Clattershell takes unguarded eggs. A dug-up Glimmerwick pupa poisons whoever eats it (half its health, little food) and it never eats one again. While you're away, a hungry hunter tries about once every 2 hours. Seen in testing: at level 20 a Duskhowl beats a level 5 Possumbra about 9 times in 10 but loses to a level 20 one every time, and beats a level 25 grown Ramtarug guarding its young every time; species strengths may want a look once we see it play.

**Herds and territory (Corban, Dec 20).** (Step 3) **Herds guard their young:** Ramtarug keep together as a herd at home; a young one within about 4 tiles of grown ones is guarded, so a hunter has to get through the grown ones first (like a parent coming in from the bench in the wild), and a starving hunter usually turns to a loner instead; when a hunter shows up the herd bunches round its young. The same for Possumbra mothers (young on their back) and Duskhowl packs. (Step 5) **Territory limits breeding** for territorial species: each claims a spot and chases off rivals of its own species, which spreads them over the land; with no free territory left, newcomers have nowhere to settle and don't breed (in place of the general crowding rule for those species). Which species (Dec 21, Corban: yes): **Flintback** holds a sunning rock and about 4 tiles round it (males chase rival males; females can share); **Scuffinch** pairs hold a patch of about 5 tiles; **Shoalclaw** holds a burrow at the water's edge, about 2 tiles (so the shoreline caps how many); **Duskhowl** holds a range for the whole pack, one pack per homebase. Ramtarug (herds; rams butting heads over mates could come later), Possumbra, Clattershell, Thrummet, Glimmerwick and Kudzoon don't, and keep the general crowding rule. **Built Dec 21** (`src/sim/territory.js`, herding in `family.js`): stronger ones claim first; a Flintback male needs rocky or stony ground within 3 tiles and no other holder within about 6, and his mate shares it; a Scuffinch male holds a patch with no other within about 8, his mate shares it; a Shoalclaw needs a bit of shore (land next to water) within 3 tiles and no other burrow within 2; Duskhowl: the highest-level paired female and her mate lead the pack. Only holders court (for these four the general crowding rule is off), and a rival male on someone's ground moves off it. Cards show it under Ground. Herds: grown Ramtarug more than 6 tiles from the herd drift back (when not hungry); when a hunter stalks a young Ramtarug, Possumbra or Duskhowl, grown ones of its kind within 8 tiles hurry to it.

**Critters stay critters; swarms fight as one (Corban, Dec 20).** Critters stay the small food-chain layer (counts per tile, food, the jar), not each a creature. A **swarm** (e.g. "a swarm of 50 leaf beetles") fights as one creature: its count is its health and strength, each hit knocks some out and it hits weaker as it shrinks; moves that hit an area do extra; insect-eaters eat some each turn and heal a little; beaten, it scatters and leaves critters to scoop. Where you meet one (home outbreak on a Kudzoon, a disturbed colony in the world, or both) is still open. **Catching a swarm:** each turn you open the pod it pulls in a share of what's left (about a quarter; asleep or paralysed doubles it; tired or a better pod helps), and the same pod keeps filling turn after turn with **no limit**, while the swarm hits back. Each turn you keep filling, the pod may **burst like a normal pod breaks**, more likely the fuller it is, and everything inside escapes back into the swarm; you can stop and keep what's in it, or **open a new pod**, which starts a separate swarm. Below about a quarter of its starting count the rest scatter and the battle ends. A caught swarm is **one creature with a count** ("Leaf beetle swarm, 31"), with levels like any creature, and **one slot on the vine** whatever its size. **At home** it lives on one spot as a colony, feeding on the plants around it (it can strip them), breeding when fed and dwindling when hungry, and your insect-eaters will eat it. You can **combine** two swarms of a kind (freeing a pod), **divide** one (needs an empty pod), scoop some into the jar or tip jar critters back in, and **move it** with Act like carrying an egg. Considered: an ant swarm that only lasts if you catch its queen (open).

**The Homebase simulator (Dec 20, Corban: "Should we make a tool to simulate and see what happens over time?").** A page built from the game's homebase code (`tools/homebase-sim`): pick who starts on a fresh homebase land, then run days and weeks fast, several runs at once; charts of each species' numbers, hatchings, deaths from hunger and old age, creatures weak from hunger, food plants and eggs. Settings: crowding on or off and its limits, how wet and warm the land is. Each step is the game's own away catch-up, so hunting and food fights (only while you play) aren't in it yet; they go in as stage 15 is decided. First runs (40 days, 3 runs each): the starting pair grows to about 15–20 Ramtarug and swings with hunger; 2 of every species: Thrummet and Glimmerwick die out within days, Scuffinch and Flintback boom to about 55 and 45 on critters by day 25 and then crash together (the critters run out), leaving Kudzoon and Shoalclaw; 20 of every species: most die out in the first week and Kudzoon, fed by the sun with nothing to compete for, climbs past 130.

Already decided before this stage: predation at home (Nov 23: only when nearly starving, only prey it can beat, a simulated battle with a warning first; only Duskhowl hunts so far), food fights (short scuffles to half health, winner eats first and stays dominant about a day), critters and who eats them, scavengers at remains (Possumbra, Duskhowl), a hungry Possumbra may eat eggs, family groups and packs (part 8), crowding slows breeding (Dec 20).

1. **Who eats whom.** The food chain species by species: who hunts whom, who raids eggs, who only scavenges, who eats nothing alive. Size and level limits (a hunter only takes prey smaller or weaker than itself?). Where the coming blue jay (air) and squirrel (normal) fit.
2. **Hunting at home.** When a hunter hunts (only when starving, as now, or whenever it's hungry?), how it picks prey, how often, the warning you get, whether your own creatures hunt each other, and whether that can kill a favourite.
3. **How prey stays alive.** Alarm calls that warn others, herding together, running for cover or a shelter, playing dead, outrunning, parents and groups defending, being too big or too tough to bother with.
4. **Eggs and young.** Egg raiding, nest guarding, how exposed young ones are, what happens to orphans.
   **Decided and built Dec 26 (Corban):**
   - **Raiders take eggs whenever they're hungry.** Possumbra and Clattershell go for eggs below 60% full, easy food or not, eggs within about 8 tiles first (before, they only raided below half full with no bugs about, so almost never). Also while you're away.
   - **A guarded egg isn't safe, just harder.** A guard is a parent within 2 tiles or, for Ramtarug, any grown one of the herd within 4. The raider has to beat the guard in a scuffle to half health (nobody dies; Corban asked whether it should be to the death — scuffle for now, open to change). Win and it eats the egg; lose and it backs off and never tries that guard again. Winner 2 wins' experience, loser 1.
   - **Shoalclaw lay in a burrow at the water's edge** (land next to water, within about 8 tiles) instead of carrying their eggs, so a Possumbra can raid them. Eggs already carried in old saves stay carried until they hatch.
   - **Orphans:** a baby Ramtarug, Duskhowl or Possumbra with both parents gone is taken in by a grown one of its kind (a female first, the nearest): it follows, rides (Possumbra) and is fed and guarded by its foster parent. Other species fend for themselves.
   - **Babies look much easier to hunters:** ×2.5 (adolescents stay ×1.5), and ×1.6 more with no parent or foster parent within 4 tiles.
5. **Competing.** Food fights (already in), a pecking order that lasts, territory (a favourite spot defended), what crowding does to tempers.
6. **Living together.** Groups and herds at home, mixed-species partners (one eats the other's ticks, one warns the other), friends and rivals between particular creatures, play.
   **Decided and built Dec 26 (Corban: "Everything looks good")** (`src/sim/together.js`):
   - **Partner species.** *Scuffinch at grazing Ramtarug:* a grazing Ramtarug stirs up bugs; a Scuffinch beside it eats them (a few a bite, and it goes to one within about 10 tiles first) — **Dec 28 (Corban):** the stirred-up bugs are the real ones in the colonies on the Ramtarug's tile and the 8 around it (crickets, beetles, and the worms and grubs near the surface), not free food; a grazing Ramtarug only counts when there are at least 3 there. (Before, they came from nowhere, so 110 Scuffinch never went hungry and the crickets were barely eaten.) and picks pests off the Ramtarug (a little health back), like cattle egrets and oxpeckers. *Clattershell digging:* where a Clattershell has just eaten worms and grubs, the rest stay turned up for two hours (at least 80% in reach of everyone; kept only while the game runs). *Scuffinch alarm:* when a hunter starts stalking, a grown Scuffinch awake within 6 tiles of it scolds ("… sounds the alarm!"); everything within 5 tiles of the prey is on alert for 10 minutes: hunters find it less than half as easy to pick, and on alert it slips away half the time at the start of a hunt.
   - **Friends and rivals,** across species too (not predator and prey). Resting or eating within 1.5 tiles of each other builds a tie (about an hour side by side makes friends); every food fight pushes the two toward rivals. Friends rest next to each other, share food instead of fighting over it, and a grown friend within 3 tiles steps in when one is hunted (as a herd guardian does). Rivals keep away from each other's spots and always fight over food. The card shows "Friends" and "Rivals".
   - **Play:** young ones of the same kind (and grown Duskhowl) now and then chase each other for about 20 seconds, taking turns; each gets a quarter of a win's experience and they grow closer.
   - **Herd lookout:** three or more grown Ramtarug within 4 tiles are a herd; while it sleeps, one stays awake as lookout, taking turns every two hours. A sleeping Ramtarug with a lookout in its herd is about a third as easy to hunt.
   - **Warming to you:** a creature that's friends with one of 4+ hearts slowly gains bond too (about a heart in 40 hours), up to 4 hearts.
   - (Orphan care also counts babies with no known parents, such as caught wild babies.)
7. **Scavenging and remains.** Who eats remains and in what order, fights at a carcass.
8. **Out in the world.** The same rules for wild creatures: wild hunters keeping wild numbers in check, your released or lost creatures joining in, how it shifts an area.
9. **What you see and what you control.** Report lines, warnings, seeing it happen on screen, the family tree; ways to protect a creature (keep it in its pod, fences or separate areas, a guard creature).
10. **Balance.** Numbers, so hunters stay rare, prey isn't wiped out, and together with crowding a busy homebase settles at a size the land can feed.

## Behavior stage: diets and the food web (in discussion, Nov 22–23)

Three layers of food: **plants → critters → creatures** (plus remains and eggs for scavengers).

**Critters (decided Nov 23):** small generic animals (not creatures: no stats, no catching). They live as colonies per tile, like plants: populations grow toward a cap set by the ground, spread to neighbouring tiles that suit them, and surface now and then so you can see them (more often where there are more). Insect-eaters chase and eat surfaced ones.
- **Six types:**

| Critter | Lives in | Eats | Effect at home | Eaten by |
|---|---|---|---|---|
| Earthworms | rich damp soil | decay (remains, dead leaves) | plants grow faster | Scuffinch, Clattershell, Possumbra |
| Leaf beetles | leaf litter under trees | decay | recycles litter | Scuffinch, Flintback, Possumbra |
| Snails | damp, shady ground | your plants | pest: nibbles plants | Glimmerwick larvae, Possumbra, Shoalclaw |
| Crickets | meadow grass | grass and seeds | mild pest | Scuffinch, Flintback |
| Grubs | under grass and roots | roots | pest: stunts plants | Clattershell (digs), Scuffinch, Possumbra |
| Ants | dry, sunny ground, clay | seeds and scraps | creatures avoid nests (they bite) | Flintback, Clattershell |

- **Pests are real:** snails, crickets and grubs damage your plants; insect-eaters keep them down.
- **Wiped out stays wiped out:** a colony eaten to zero stays gone unless critters spread in from a neighbouring tile. Gone from your whole homebase means bringing more from the world.
- **Collecting:** scoop up a surfaced critter in the world into a **critter jar** carried in your bag; release them at home on suitable ground to start a colony, or hand-feed them to an insect-eater.

**Eating and plants (decided Nov 23):**
- **Whole meals:** a creature eats a full meal at once, then doesn't eat again for a while (instead of nibbling constantly).
- **Grazers eat the leafy top, not the roots:** the plant drops back to a sprout and regrows. Grazed again while still a sprout, it dies, so too many grazers strip a patch for good.
- **Sap and nectar** (Thrummet, Glimmerwick adults) don't eat the plant: each tree has a sap flow and each flower patch a nectar flow that refills slowly; extra feeders go hungry. Many Thrummet nymphs on one tree's roots slow its growth and can stop its sap. Glimmerwick larvae eat snails, so they're limited by snails too.
- **Bringing plants home:** wild plants give something to take, like scooping critters: acorns or a sapling from hardwood trees, wildflower seeds, a clump of algae from creeks and shoals, pine seedlings, kudzu cuttings. Plant them at home on land that suits them. Trees grow slowly (several days before they give sap).

**Fights at home (decided Nov 23):**
- **Predation:** a predator hunts only when very hungry (nearly empty), with no other food it eats nearby, and only prey it's strong enough to beat. It's a simulated battle with the real rules, off screen, with a warning first; faster prey can escape partway. If the predator wins the prey dies and is eaten; if not, the predator stays hungry and hurt. A hungry Possumbra may eat eggs.
- **Food fights:** when food runs short, two hungry creatures that eat the same thing may scuffle: a short simulated battle that stops when one gives up at about half health (no fainting, no deaths). The winner eats first; the loser heals at home as usual. Temper decides who starts fights. The winner stays dominant at that food for about a day. Both get a quarter of the XP that fight would pay in the wild. You see a note ("Rune and Clover fought over the moss: Rune won").

**Food budget (decided Nov 23; starting numbers to tune in play):**
- A **meal** fills half a stomach. Appetite by size: small 0.6 meals a day (Glimmerwick, Scuffinch, Shoalclaw, Thrummet); medium 1 (Ramtarug, Flintback, Possumbra); large 1.5 (Clattershell); Duskhowl is a **gorger** (Nov 29): 0.5 meals a day, so a full one goes about 4 days, feasting on a kill or remains and then fasting, like a real coyote. Kudzoon needs one sunny tile of decent soil each instead.
- The metabolism gene narrows from 0.4–1.6× to 0.75–1.25×.
- What sources produce: bog moss patch 0.5 meals a day (2 patches per Ramtarug); cattail 0.5 a day in bigger, slower meals; a mature hardwood tree's sap 1.2 a day (about 2 Thrummets); a wildflower patch's nectar 0.6 a day (1 Glimmerwick adult); a critter colony on one tile about 5 critters a day without shrinking, 10 critters to a meal (about 1 Scuffinch per tile); a creature eaten as prey 2–6 meals by size.
- (Before this: full to empty took 2 days and a moss patch gave a fifth of a stomach every 2 days, so each creature needed about 5 patches.)

**Diet shaping stats** (the EV-like idea): moved to after the Behavior stage.

**Built so far (Nov 23):**
- *Part 1 (meals and grazing):* appetite by size (`appetite` in `species.jsx`); metabolism gene 0.75–1.25 (older saves squeezed); whole meals (about 3 seconds at a plant, then it has eaten as much as it needs); plants have a `food` value (bog moss 0.5, cattail 0.75 of a stomach when full); grazed bare, a plant drops back to young and regrows; eaten bare while young, it dies. Food fights at home as decided (temper 0.5+ starts a scuffle; calm pairs: the calmer backs down; winner dominant at that food for a day; loser avoids that plant for an hour; a quarter of the wild XP to both). For now every species still grazes moss and cattail until parts 2–4 give them their real food. Fights don't happen during the catch-up while you're away.
- *Part 2 (critters):* `src/sim/critters.js`. Colonies per homebase tile (cap 20 of each kind, set by the ground's fit: soil, wetness, warmth, what grows there; decay-eaters also need dead leaves or nearby remains, pests need plants). They breed toward the cap (rates 0.6–1.2 a day), crowded colonies spread to a neighbouring tile, a tile eaten below one is empty. Snails take 0.002 and crickets 0.001 of a plant's food per critter per hour; grubs slow growing plants; worms add 0.0004 per worm per hour. Ant nests (8+) keep creatures from settling there. Insect-eaters (`critters` in `species.jsx`: Scuffinch worms/beetles/crickets/grubs; Flintback beetles/crickets/ants; Clattershell worms/grubs/ants; Glimmerwick and Shoalclaw snails; Possumbra worms/beetles/snails/grubs) forage a tile with 3+ of their kinds: 10 critters = a meal. Critters surface now and then (up to 10 at home, 6 near you outside, each for 10–20 seconds); walk over one to scoop it into your critter jar (10). Out in Atlanta they surface by land type (forest beetles/worms/snails; meadow crickets/grubs/ants; kudzu beetles/snails/crickets; clay ants/crickets; pines ants/beetles; granite ants; creek snails/worms; shoals and river snails). From the planting panel, let a kind go on the tile you're standing on; from a creature's card, feed it critters from the jar. **A new homebase (or an older save) starts with a thin native set of earthworms, crickets and snails**; leaf beetles, grubs and ants you bring.
- *Part 3 (plants to bring home):* five new home plants, grown from what you gather in Atlanta and planted from the planting panel like moss: **hardwood tree** (acorns, from forests; about 6 days to grow; not grazed; sap in part 4), **loblolly pine** (seedlings, from pine woods; about 5 days), **wildflowers** (seeds, from meadows; nectar in part 4; grazers nibble them), **algae** (clumps, from creek and river banks; grows at the wet edge; Shoalclaws graze it), **kudzu** (cuttings, from kudzu thickets; grows and spreads fast and slowly smothers other plants next to it, trees three times more slowly; Ramtarugs and Possumbras eat it). Trees give 1–2 when gathered, the rest 2–3; wild ones regrow in a few days.
- *Part 4 (real diets; `src/creatures/diet.js`):* each species now eats its own food, by life stage. Ramtarug grazes moss, cattail, kudzu, wildflowers. Kudzoon doesn't eat: it fills up in the open (about 1 meal a day on poor soil, nearly 2 on rich, very little under trees), only while the sun is up at home (none at night, less at dawn and dusk; changed Dec 3, with the daytime rate doubled so a day's total is about the same: about 0.87× in December, 1.24× in June), slowly enriches poor or sandy soil where it sits (about 2 days a step), and smothers plants right next to it. Thrummet drinks tree sap (hardwood or pine; a grown tree's sap refills in a day, 1.2 meals, about 2 Thrummets; nymphs feeding at the roots wear a tree so its sap refills more slowly). Scuffinch: earthworms, leaf beetles, crickets, grubs, and wildflower seeds. Flintback: leaf beetles, crickets, ants. Shoalclaw: algae, snails, remains. Glimmerwick: larvae hunt snails, the rest sip wildflower nectar (a grown patch's nectar refills in a day, 0.6 meals, about 1 Glimmerwick; sipping doesn't hurt it). Possumbra: moss, cattail, kudzu, wildflowers, earthworms, beetles, snails, grubs, remains. Clattershell: earthworms, grubs, ants, and cattail roots. Duskhowl: remains for now (hunting in part 5). **With nothing it eats at home, a hungry creature scrounges moss or cattail at half the value**, so it stays alive (hungrier) until its home has the right food. Hand-feeding (and packing food in its pod) only works with food it eats: plants it grazes, or critters from the jar (changed Nov 24; it used to take any food). Sap and nectar drinkers, Kudzoon and Duskhowl can't be fed by hand. The card's Care tab shows what it eats.
- *Part 5 (predation):* at home, a hunter (Duskhowl) below 20% full, with no remains around, eyes the nearest creature of another species it's at least as strong as (a warning floats up: feed it and it stops); about an hour later it attacks: a battle off screen to the end. The prey slips away 20% of rounds if it's faster (4% if not). A kill: the prey dies of "a predator's attack" (remains left for scavengers), the hunter fills by 2/4/6 meals for a small/medium/large prey and earns the XP. A miss: the hunter is hurt and won't try again for 2 hours. Hunters only scrounge moss when nearly starving (below 10%). A Possumbra below 20% full with nothing else to eat eyes an egg and eats it an hour later (+1 meal). Not during the catch-up while you're away. In Atlanta, Duskhowl numbers follow the prey in each area (20%–130% of what the land holds), and areas with Duskhowls hold a little less prey (down to 75%).
- *Feeding in the wild (Nov 24, replaced Nov 25 by foraging below):* at a wild plant in Atlanta, a "Let them feed" button appears next to Act when creatures on your vine eat it. Sap drinkers drink at trees and nectar sippers at wildflowers to full without using the plant up; grazers share one plant's worth of food and the plant is gone until it regrows. Bag creatures (asleep) don't feed.
- *Letting one out to forage (Nov 25):* out in Atlanta, a creature's card has **Let out to forage** (several at once since Nov 29, as long as one stays on your vine; not when full or badly hurt). It walks to the nearest food it eats within 8–16 tiles (farther for faster creatures): a plant it grazes (uses the plant up), a tree's sap or a flower's nectar (fills it, plant untouched), ground with critters it eats (digs up 6–12), or remains. It eats, then catches up with you and goes back in its pod; "Call back" brings it straight back. Nothing in range: it comes back with "found nothing". A banner shows what it's doing, how far and which way.
  - **Trouble:** while it's out, a nearby wild predator that's at least about as strong may stalk it (a fight to the end, so it can die), or an aggressive wild creature after the same food may pick a fight (until one gives up at half health). Rounds play out on the map about every 5 seconds with health bars over both. Walk within about a tile and a half and Act becomes **Help!**: a real battle starting from where the fight stands, your creature in front. A chased creature can slip away.
  - **Basking (Dec 8):** a Kudzoon can't forage, so its card has **Let out to bask** instead (in daylight, same rules otherwise). It stays right where you set it down and fills up much faster than at home: about an hour of game time from empty to full in open sun (12× the home rate), half that with a tree next to it, nothing at night. It stays put, full or not, until you call it back. Wild creatures can bother it: a hunter may stalk it, and an aggressive one nearby may come to take its sunny spot (a fight until one gives up at half health; Help! works as usual). It gets XP for winning those fights, as foragers do. The warm light shows on it while it basks. **While the game is closed** it keeps basking at the home sun rate ×1.2 (middling ground; with a tree next to it, the home under-canopy rate ×1.2), by each hour's daylight, and nothing bothers it.
  - **Hunters:** a let-out Duskhowl eats remains if any are near, otherwise goes after the nearest wild creature it eats and can beat; if it wins it eats (2–6 meals by the prey's size) and leaves remains. The prey may slip away.
  - **Remains in the wild:** a wild creature that dies in a battle or a fight out there leaves remains where it fell, for about two days, for scavengers (Possumbra, Shoalclaw, Duskhowl). Yours killed out there leave remains too.
  - Each set of remains is one meal (decided Nov 25): the first scavenger to eat from them finishes them and they're gone (otherwise they fade after two days). You can't pick them up or carry them (decided Nov 25): scavengers have to be let out to find them.
  - For the Bond stage: how far it roams, whether it always catches up and comes back.

- **Trees stay put (Nov 29):** gathering at a wild oak or pine no longer removes the tree. You pick up what's fallen under it (1–2 acorns or pine cones), and more falls in about a day; the tree keeps its sap for Thrummet.

## Shadows (Dec 1)

- Each creature casts its own silhouette as its shadow: its outline flattened onto the ground at its lowest point and leaned back, so the shadow meets every foot, tail and claw from any view (a flat oval couldn't, since the battle views are diagonal). Creatures stay where they were always drawn.
- One lying flat (the glowworm) casts its whole outline nudged down and right, so all of it, tail included, touches the ground.
- Flying adults (Thrummet, Glimmerwick) cast theirs further below them and fainter.

## Behavior: favourite spots (Dec 2)

- Each species likes certain ground at home, on top of the wetness that suits it; the Habitat bar is now how much it likes where it is (half wetness, half its likes). Likes: Ramtarug wet ground with reeds near water; Kudzoon rich soil in open sun, and kudzu (changed Dec 3 to what it feeds on: soil richness 40%, open sun 30%, kudzu 30%; a hungry Kudzoon looks for a new spot about 12 tiles around instead of 6, its way of going to eat); Thrummet trees and shade; Scuffinch meadow and tall grass, wildflowers, open ground; Flintback bare rock and stony ground, warm and dry; Shoalclaw the water's edge, sandy or rocky banks, algae; Glimmerwick glowworm damp shaded ground under trees near water, adult tall grass and tree edges near water (night meadow flights come with daily rhythms); Possumbra cover (trees, pines, kudzu); Clattershell soft soil to dig, pines; Duskhowl edges where cover meets open ground, away from the busy middle.
- A creature looks around (about 6 tiles it can walk to) for the spot it likes best, less for crowding (others' spots), a long walk or an ant nest; mates like being near each other. It remembers that spot as its favourite and mostly stays there, resting nearly still: now and then it turns to look another way (one eighth of a turn, like south to south-west), and once in a while takes a step or a short potter. Hungry, it leaves to eat, then goes back. It looks again every so often and moves if a clearly better spot turns up or its spot stops suiting it.
- **Night flight (Dec 2):** a grown Glimmerwick (adult or elder) at dusk and through the night is always in the air around its spot: slow drifting loops and curves within 2–3 tiles, bobbing a little, never settling, its tail blinking as it goes. By day it rests in the grass like the others. (The first piece of daily rhythms.)
- Its card says what it likes and whether it has a favourite spot.
- In Atlanta, wild creatures drift toward the land their kind is most often found on, and linger there.

## Zones and wild populations (decided and built Dec 4)

- **Zones instead of 16×16 squares:** wild Atlanta is split by land type into 126 zones: open meadow, tall grass, hardwood forest, pine woods, kudzu tangle, granite outcrop, red clay, creek and river. Edges are smoothed so zones follow the land (a creek takes 2 tiles of bank with it); patches under 80 tiles join a neighbour, and patches over 1,000 tiles are cut into parts of about 750.
- Each zone has a numbered name inside the game ("Hardwood forest 12"); only the plain name shows, in the header next to Atlanta. Real place names come later, with a real map.
- **Levels:** each zone has a potential and a level that grows and gets knocked back exactly as the areas did (potential from the zone centre's distance to your door and how wild its land is). Old saves start each zone from the old levels of the land it covers.
- **Natives stay steady:** each zone has a fixed mix of its native creatures, from how well its land suits each species. Battling and catching don't thin them out (you can't choose who you meet, so fighting everything keeps the same mix anyway, and busy places never empty out).
- **Only released creatures change the wild:**
  - A released creature lives in its zone. Each time a wild creature turns up in that zone, the chance it's that one is 1 out of the zone's head count: at least 20 (about 1 in 20 in most zones; the biggest zones count up to about 38).
  - Releasing a species native to the zone adds only that one creature.
  - A species that isn't native there starts a population only when a released adult male and female of it are both living in the same zone (each pair starts one once). It starts at 2.
  - On land that suits it (my threshold: average rarity tier over the zone of at least 0.05; Ramtarug on creek zones is about 0.09) it roughly doubles every week while small, up to about a fifth of what you meet in the zone, and slowly spreads (2% a day) into neighbouring zones of the same kind that suit it.
  - On land that doesn't suit it, it fades away over about a week.
  - Beating or catching one of that population takes one away; natives are unaffected.

## Food chart (Dec 28; keep this up to date when food rules change)
Times at average metabolism (the gene makes it up to 25% faster or slower). "Empty" is starving; from then it loses health and dies after the fast time. Everyone goes looking for food at 60% full. A stomach is 1.0; a "meal" is half of one.

| Species | Eats | Full → empty | Empty → dies | Empty → full takes about |
|---|---|---|---|---|
| Ramtarug | moss, cattail, kudzu, wildflowers, algae; Kudzoon leaves | 48 h | 24 h | 2 moss patches (or 1⅓ cattail, 2 kudzu, 2½ algae, 3⅓ wildflower) |
| Kudzoon | sun and soil | 48 h (+ beetle drain) | 96 h | ~7 h full sun on rich soil; ~16 h poor soil; never under cover |
| Thrummet | oak or pine sap (any grown tree, planted or the land's own) | 80 h | 12 h | sap of 1⅔ oaks or 2 pines |
| Scuffinch | worms, beetles, crickets, grubs; wildflowers | 48 h | 24 h | 20 bugs, or 3⅓ wildflowers |
| Flintback | beetles, crickets, ants | 48 h | 36 h | 20 bugs |
| Shoalclaw | algae, snails, remains | 80 h | 24 h | 2½ algae, 20 snails, or 2 remains |
| Glimmerwick | adults nectar; larvae snails and earthworms | 80 h | 12 h | nectar of 3⅓ wildflowers; larvae 20 bugs |
| Possumbra | moss, cattail, kudzu, wildflowers; worms, beetles, snails, grubs; remains; eggs | 48 h | 48 h | 2 moss, 20 bugs, 2 remains or 2 eggs |
| Clattershell | worms, grubs, ants (digs: reaches all); cattail; eggs | 32 h | 48 h | 20 bugs, or 1⅓ cattail |
| Duskhowl | prey, remains | 60 h | 72 h | 1 kill (any size fills it), or 2 remains |

| Food | One gives | Comes back |
|---|---|---|
| Bog moss / cattail / kudzu / algae / wildflower (grazed) | 0.5 / 0.75 / 0.5 / 0.4 / 0.3 | regrows in 48 / 72 / 24 / 36 / 48 h |
| Wildflower nectar | 0.3 | refills in 24 h (flower stays) |
| Oak / pine sap | 0.6 / 0.5 | refills in 24 h (tree stays) |
| A bug | 0.05 | colonies up to 20 of a kind a tile; at half full a tile regrows about 6 crickets or ants, 5 beetles, 4 worms or snails, 3 grubs a day; Kudzoon leaf beetles 12%/h up to 40 |
| Remains / egg | 0.5 | when something dies (rots in 2 days) / lays |
| Kudzoon sun | up to 0.16/h (rich soil, full sun, at home) | daylight |
Worms and grubs are mostly underground: non-diggers reach 15% of worms by day, 35% at dawn, 45% at night, 10% of grubs (80% where a Clattershell just dug).

**Changes Dec 28 (Corban):** Scuffinch now empties in 48 h (was 80; a small songbird burns through food fast). Glimmerwick larvae eat earthworms too (real firefly larvae do). Thrummet drink from any grown tree in the homebase, including the land's own trees (a tree tile: pine on sandy ground, oak elsewhere; each refills in a day; how much each has left is saved with the game, so a reload doesn't refill them). Out in the world, pod plants are about a tenth as common, and wild plants take longer to come back after picking: food plants 4 days (was 2), pod plants 7 days (was 3). **Bugs spread (Dec 28, Corban):** each day about a fifth of a tile's bugs wander, one at a time, to the neighbouring tiles that suit them (in proportion to how many there are, like leaf beetles between Kudzoon), replacing the old "move only when crowded" rule. Eating can still clear a tile (under one left and it's gone); an emptied tile fills back in from its neighbours, and an area eaten bare stays bare until they creep back (in a test, 15 beetles on one tile held 5 tiles after 10 days). **Snails** now also live on damp grass and under trees, not just marsh (about twice as much homebase ground suits them). **Releasing bugs from the jar:** they crawl off to the nearest ground that suits them within 4 tiles, and a big jarful spreads over several tiles instead of piling onto one (any that don't fit stay in the jar).

**Finding bugs: remembered spots (Dec 28, Corban).** No sensing range: a bug-eater learns the ground it walks over (the bugs it could get on the tile under it) and keeps its 8 best spots (tile, how many, when). Older memories count for less and are forgotten after two days; a tile it finds bare is forgotten at once. Hungry, it goes to what it remembers or the tile it's on, and **one bug is enough** to eat (was 3). With nowhere it knows, it forages: off to somewhere 3–7 tiles away, learning the ground as it goes. A youngster starts with its mother's spots. Away time works the same way, hour by hour (remembered spots, or ground within 6 tiles, the closest; it's moved to where it ate); an hour it finds nothing, it forages 3–7 tiles off in some direction and looks again the next hour. Beetles on a Kudzoon and bugs stirred up by a grazing Ramtarug are still seen within about 10 tiles. **Glimmerwick larvae hunt by scent (Dec 28, Corban):** like real firefly larvae following slime trails, they know of snails and earthworms within about 5 tiles (only the reachable ones: most worms are underground, more come up at night when larvae are out). They don't share where food is; a larva's glow is a warning to predators. A pupa doesn't get hungry.

**Eating takes time (Dec 28, Corban).** A creature at its food takes a bite every 30 seconds and keeps eating until it's full, the food runs out or it's disturbed (before: a whole meal in about 3 seconds). Grazing a meal (half a stomach) takes about 20 minutes, sap or nectar about 5, remains about 10; bugs come a few a minute where they're thick (up to 3 a bite) and slowly where they're thin (by chance, now and then); two bites with nothing and it moves on. A creature with its head down eating is a little easier to hunt (×1.2). More time at the food means more food fights, and longer for Scuffinch to join a grazing Ramtarug.

**Eating while you're away (Dec 28, Corban).** Away time runs in 15-minute rounds (one round for a 15-minute absence; past the first two days away, one round an hour so a long absence still loads quickly). Each round every hungry creature eats what it could get through in that time, **the hungriest first**; if another already ate at the same food that round, they **food-fight** for it (friends share; a scuffle to half health, winner 2 wins' experience and loser 1, and they lean toward rivals), and the loser goes without that round. Foraging moves scale with the round (about 1–2 tiles in 15 minutes). Only remembered spots and ground within 6 tiles are looked at.

**Hurt creatures and fights (Dec 28, Corban).** Health carries over from fight to fight and heals over time (empty to full in 3 hours, plus a little with each meal). A creature below 60% health won't start or accept a food fight: it backs off and eats elsewhere, with no experience for either and no effect on rivals or who eats first (at home and while you're away). Any scuffle ends when one side drops to half of the health it **started** with (was half of full health, so a creature already at half gave up before throwing a blow and lost automatically). Hunts still go to the end: a hurt creature is easier prey.

**What creatures know of (Dec 28, Corban: yes to all four).** Only bugs used to be found; now: (1) **plants and flowers** (grazing, nectar, scrounging) within about 10 tiles, or ones it remembers eating at (its last 8, forgotten after 3 days); with none, a plant-eater forages (off 3–7 tiles to look), at home and while you're away; (2) **trees for sap** anywhere (easy to see); (3) **hunters** know of prey within about 12 tiles (a Duskhowl 15 at night, hunting by nose), and egg raiders take eggs they come across within about 8; (4) **remains** within about 15 (they smell).

**Free food check (Dec 28):** nothing else gives food from nowhere; bugs caught out in the world (no colonies tracked there) stay unlimited, since that's your own effort (Corban: leave it).

**Critters list and map (Dec 28, Corban: 1 and 2).** At home the Creatures menu has a 🐛 Critters button: one row per kind with how many there are, ▲▼ the change over about a day (from an hourly note kept in the save), how many tiles they live on, for worms and grubs how many are near the surface now and how many underground, and who eats them; plus the leaf beetles on your Kudzoon. Tap a kind to see it across the land: tiles with them shade yellow (few) to red (many); empty ground is dimmed, with a small pale dot where the ground would suit them (where to release them). ✕ on the key hides it. No count in the header.

## Creatures menu (decided and built Dec 23)
- **Species / All:** the list shows one row per species, with how many, ♀/♂, eggs and babies, and how many are hungry or starving. Tap a species to see all of yours of that kind (‹ back to return). All shows everyone in one list. Out in the world there's no grouping: the list is just the ones with you.
- **Care / Stats:** Care is the fullness and health view. Stats is a table: name, sex, stage, level, age, then HP, Attack, Defence, Element, Resist and Speed. Tap a heading to sort by it. Care sorts by vine first, level, age, condition or name.
- **Moving creatures:** the menu shows the vine (6) and the bag (6) as rows of slots. Tap a slot, then a creature, to put it there; whoever was in the slot swaps to where the newcomer came from (or back into the homebase). Tap a slot with someone in it, then another slot, to move it across. A picked slot also offers Card and Take off. Out in the world it offers just Card (no release button there, so it can't happen by accident: release from the creature's card); moving between vine and bag out there is done by tapping slots at a rest spot.
- **Where:** at home, anywhere. The bag at home is what you pack for your next trip, now grown creatures as well as eggs; each grown one needs its own pod. Out in the world, only at your door, a spring or the shoals, as before. Eggs ride only in the bag.

## Kudzoon on the vine (decided and built Dec 5)

- Kudzoon soaks up sunlight through its pod while it's on the vine out in the world, so you can leave it out on a trip and take a break. It feeds at a quarter of its home rate (the vine makes it a quarter as hungry), following Atlanta's real daylight, with no soil bonus (counted as middling soil).
- Measured: about even on a December day (0.50 full → 0.49 after 24 hours), a slow gain in June (0.50 → 0.56), and a slow drain at night (0.50 → 0.45 over 8 dark hours). Over a week of December it drifts from 0.50 to about 0.46.
- In the bag it still sleeps with no hunger at all.

## Mother plant light (Dec 6)

- At night the mother plant's light is gentler in the middle (about 55% of what it was right at the plant) and reaches further out at more strength, with the same total light as before. Its green tint follows the same flatter fade.

## Scuffinch flying and perching (decided and built Dec 6)

Real brown thrashers live mostly on or near the ground (foraging in leaf litter, slipping into thickets, flying low and short); males sing from the top of a tall tree in spring; they rest low in dense cover. The Scuffinch follows that, with treetop perching all year so you see it. Code: `src/sim/birds.js`.

- **Who flies:** adolescent, adult and elder Scuffinch, all the same. Babies stay on the ground. Flying uses the 2-frame flight drawings; perched, the standing ones.
- **By day:** it lives on the ground around its favourite spot as before. Every 20–60 minutes (first time 2–20 minutes in), if not hungry, it flies to the top of a tree within 8 tiles and perches out on the canopy for 3–10 minutes, then flies back down.
- **Long walks fly:** heading back to its spot or to food more than 6 tiles away, it flies there low and short instead of walking.
- **Hungry by day:** it comes straight down from a perch to eat.
- **Night:** at dusk it flies to the nearest tree within 12 tiles and roosts tucked into the leaves (the leaves drawn over its lower half) until morning. No tree near: it stays on the ground.
- **At home:** walking up does nothing. Act on a perched bird ("Call … down") brings it down beside you; it stays down a couple of minutes before going about its day.
- **In the wild,** when you come within 4 tiles of one on the ground it decides once, by temper:
  - Timid (aggression under 0.35): flies to a tree 3–10 tiles away, away from you, and perches.
  - Middling: half hide in cover (a rustle), half fly to a tree.
  - Aggressive (over 0.7): flies up into a tree within 5 tiles, then 1.5 seconds later dives at you; the dive starts the battle ("dives at you from the tree!"), with no extra advantage.
  - A perched or roosting wild bird flies on to another tree when you come within 3 tiles. It's out of reach up there (no Battle on Act); Scuffinch are caught on the ground or after a dive.
  - No tree around: it falls back on running, hiding or charging on foot, like other creatures.
- Only trees that are drawn (standing out within the tree gap) count as perches.

## Daily rhythms (Behavior part 2, decided and built Dec 6)

Each species has an active time, from its real animal (`active` in species.jsx, `awakeTime`):
- **Day** (daylight 0.5 and up): Kudzoon, Scuffinch, Flintback, Thrummet.
- **Night** (daylight under 0.5): Shoalclaw, Glimmerwick, Possumbra, Ramtarug (like swamp amphibians).
- **Dusk to dawn** (daylight under 0.85, so also twilight): Clattershell, Duskhowl.

**At home:** outside its active time a creature sleeps where it is (still, no pottering), with small z's drifting up from it, and is half as hungry. It wakes when its time comes round, when it gets hungry (to go and eat), or for 30 minutes after you pet it. A Scuffinch roosting in a tree counts as asleep. (Catching up while you're away doesn't halve hunger for sleep yet.)

**In the wild:**
- Outside its active time a species turns up a quarter as often, and the ones you meet are asleep, lying still.
- Moving within 4 tiles of a sleeping one may wake it (each step a chance, up to 6% right next to it, less further off; standing still makes no sound). Woken, it reacts to you by its temper (charge, run, hide, or for birds fly to a tree or dive).
- Reach it while it's still asleep (Battle with Act, or step into its cover) and the battle starts with it **Drowsy** (3 turns): "You sneak up on a sleeping wild …. It wakes up drowsy!"
- Creatures you released appear awake.

## Resting and shelter (Behavior part 3, decided and built Dec 7)

When its rest time comes, a creature goes to a shelter that suits its real animal, within 8 tiles (one near its favourite spot preferred; not one another creature has taken), and sleeps there. No shelter near: it sleeps where it is. Code: `src/sim/shelter.js`.

| Species | Shelter |
|---|---|
| Kudzoon | none: sleeps where it is (rooted) |
| Scuffinch | roosts in a tree (birds.js); no tree: reeds, tall grass or kudzu |
| Flintback | stone or granite (tucked into a crack) |
| Thrummet | baby and adolescent dig into the ground (burrow); grown ones cling to a tree trunk (drawn a little way up it), or cover with no tree |
| Shoalclaw | marsh, reeds or sand next to water |
| Glimmerwick | reeds or tall grass |
| Possumbra | curled at the foot of a tree; no tree: cover |
| Clattershell | digs a burrow (dirt, clay, grass, pine needles, sand) |
| Duskhowl | tall grass, kudzu or reeds |
| Ramtarug | reeds or marsh next to water |

- Cover hides a sleeper's lower half as usual. In a burrow only the mound and hole show, with z's.
- At home petting still wakes it, and it comes out.
- **In the wild** sleeping creatures you meet in the open are found in their shelter near there. One in a burrow doesn't hear you and can't be battled: Act shows "A burrow" ("Something's asleep down there. A creature that knows Dig could reach it."). With a creature on your vine that knows **Dig** (as a field move), Act says "Dig it out (name)": your digger leads the battle and the wild one starts drowsy ("You dig a sleeping wild … out of its burrow. It wakes up drowsy!"). At its active time it comes out by itself.

## Thrummet in the trees (Behavior part 4, decided and built Dec 7)

Grown Thrummet (adult and elder; a dog-day cicada) live up in the trees, the other way round from the Scuffinch (same code: `FLIERS` in `src/sim/birds.js`).
- By day it clings to a standing tree's trunk, below the leaves, for 10–30 minutes, then flies on to another tree within 10 tiles.
- It only comes down to eat (hungry by day), and flies back up 1–3 minutes after landing.
- Perched by day it drones now and then: sound waves pulse out from it.
- At dusk it flies to a tree within 12 tiles and sleeps on the trunk until morning (no tree: its shelter from part 3).
- Walks over 6 tiles become flights; at home Act calls one down, like the Scuffinch.
- In the wild it reacts to you like the Scuffinch (timid ones fly to another tree, middling ones hide or fly, aggressive ones fly up and dive at you), landing on trunks.
- **Flight drawings (Dec 7):** a real 2-frame flap from Corban's slow-motion cicada video: wings raised high in a V / wings swept down and spread, body tilted head-up, legs hanging, wing membranes see-through (veins solid). The frames flip every step (fast buzz) instead of every 4 like the Scuffinch. Moving about on the ground (hovering), it flaps too.

## Reacting to you (Behavior part 6, decided and built Dec 7)

A wild creature that notices you (within 4 tiles) reacts the way its real animal would, on the map, before any battle. Code: `src/sim/reactions.js` and the wild loop in `outside.js`.

| Species | Reaction |
|---|---|
| Possumbra | Timid and middling: falls over and plays dead (drawn on its side) for 20–40 s, then gets up and wanders off. Act on it then and the battle starts with it playing dead: its first turn is a free Play Dead (your first attack misses). Aggressive: hisses ("Hss!") and charges. |
| Flintback | Stops and bobs push-ups for 3 s ("!"); if you're still within 4 tiles, bold ones charge and the rest run. Nearly caught while running (you within 1.5 tiles), it drops its tail (left wriggling on the ground, "tail drop!") and dashes off at double speed; in a battle after that it has no tail to drop. |
| Shoalclaw | Flips backward fast to the nearest water within 8 tiles, still facing you, and is gone ("splash"). No water: runs. |
| Clattershell | Surprised within 2 tiles (or woken that close): leaps straight up, then runs. Otherwise by temper. |
| Duskhowl | Aggressive, at night: notices you from 10 tiles and stalks you, 6–8 tiles behind, quiet, for up to a minute, then charges ("!"): the battle starts with its Stalk ready (first hit a sure critical): "A wild Duskhowl has been stalking you!" Otherwise it slips away. |
| Kudzoon, Glimmerwick, Ramtarug | Freeze (a Glimmerwick's glow goes out); within 2 tiles they hide, run or charge by temper. |
| Scuffinch, Thrummet | Fly off or dive (part 4/5). |
| Others | By temper (charge, run, hide); a calm one (aggression under 0.5) is sometimes curious first and steps toward you for up to 3 s. |

Caught creatures don't keep these map-only marks (a dropped tail, Stalk ready).

## Signature habits at home (Behavior part 7, decided and built Dec 7)

Every 3–10 minutes, a creature that's awake, fed and idle at home does what its real animal is known for. They're for looks only: none changes stats or the land. Code: `src/sim/habits.js`.
- **Clattershell** roots in the ground for grubs (earth flying); it leaves a patch of dug earth for 30 minutes.
- **Shoalclaw**, next to water, builds a mud chimney over 15 seconds; the chimney stands 3 days, one per Shoalclaw.
- **Flintback** bobs push-ups now and then, and when another creature comes within 2.5 tiles (at most once a minute).
- **Scuffinch** sings (♪ ♪ floating up); perched on a treetop it sings now and then too.
- **Duskhowl** yip-howls once each evening at dusk ("Yip-yip… ow-oooo!").
- **Thrummet** drones up in its tree (part 4).
- **Kudzoon** basks (added Dec 8): in daylight it turns its leaves full to the sun for 20 seconds, with warm light slanting down on it.
Dug earth and chimneys are saved with the homebase (`props`).

## Young ones smaller in battle (Dec 7)

In battle a creature's size now goes by how tall its own drawing is, so a baby stands about 60% as tall as its adult and an adolescent about 80% (the same shares as on the map). Before, babies were drawn at about 82% of the frame size, and a round baby drawing (like the Scuffinch chick, which nearly fills its frame) looked almost as big as its adult.

## Family and groups (Behavior part 8, decided and built Dec 7)

Based on what the real animals do. Code: `src/sim/family.js` (home), `familyOf` in `src/sim/outside.js` (wild), the wild bench in `BattleScreen.jsx`.

**At home**
- **Young stay close:** babies stay within about 3 tiles of their mother (their father if she isn't home) and follow her. Adolescents roam, but drift back when more than 7 tiles off.
- **Leaving home:** when a young one grows up, it leaves its parents to find a place of its own ("X leaves Y to find a place of its own"), and from then on grown parents and grown children settle at least about 5 tiles apart.
- **Carried young:** Possumbra babies ride on their mother's back for the whole baby stage; Shoalclaw babies cling under their mother for the first half of it. A rider goes where she goes, sleeps when she sleeps, and eats when she eats. If it gets quite hungry (under 30%) it climbs off to find food, and climbs back on once it's fed and next to her.
- **Eggs:** Scuffinch parents take turns sitting by their eggs (2 hours each); a Duskhowl mother stays by hers (and sleeps there); a Shoalclaw mother carries her eggs under her tail until they hatch (always the right climate). Clattershell, Flintback and the rest leave their eggs. An egg with a parent within 2 tiles, or carried, is safe from egg raiders (Possumbra).
- **Parents feed young:** a fed Scuffinch or Duskhowl parent takes food to a hungry baby of its own, and a Duskhowl father takes food to the mother while she sits on the eggs. It comes out of the parent's own fullness (it gives up to 0.3 of a full bar and is that much hungrier). Those babies, and the Duskhowl mother on her eggs, wait to be fed rather than look for food unless they drop under 20%. (While you're away, babies still feed themselves as before.)
- **Group displays:** one Duskhowl howling sets the rest off, one after another. Grown Glimmerwick within 6 tiles of each other flash in step (like synchronous fireflies). Thrummet perched within 8 tiles of each other drone together, each joining a moment after the one before.

**In the wild**
- **Families spawn together:** a grown Possumbra mother carries 1–3 young on her back half the time (a Shoalclaw mother 1–3 under her, 4 times in 10). Duskhowl are always in a pair or pack of 2–4 (a young one is never without a grown one). Grown Scuffinch go in pairs (a male and a female), grown Thrummet in choruses of 2–4. Clattershell, Flintback, Ramtarug, Glimmerwick and Kudzoon go alone. Group members keep near the first one.
- **Reacting together:** when one of a group runs, the rest that haven't reacted run too. When one of a Duskhowl pack charges, the pack's grown ones charge too.
- **Protective parents, like a trainer's team:** battle a young one and the grown members of its group within 10 tiles wait on the wild side's bench (dots under its health bar). When you beat or catch the young one, its parent comes in next ("rushes in to defend its young"). Battle a grown Duskhowl and the rest of its pack's grown ones are on the bench the same way. If the one in front slips away or loses interest, the next still comes in. XP counts for every one you beat, even if you then flee or lose. Beat or catch a mother carrying young and they jump off and run.

**Kudzoon (idea from Corban, Dec 7, not built):** a Kudzoon slowly spreads kudzu over time at its favourite spot, until the kudzu swallows a tree and so on. Kudzoon keeps hatching from eggs.

## Bond (stage 10, under discussion Dec 12)

First answers from Corban (Dec 12); each part still to be discussed in depth before building:

- **Scale:** 0–100 per creature, shown as 5 hearts on its card for now (may be hidden later). It can build past 100 up to **120** as a reserve (decided Dec 13): the extra counts for nothing itself but cushions a faint, and shows as a thin gold bar under the 5 hearts. Hatched at home starts at 2 hearts; caught starts at 0–1 heart by temper.
- **Builds it:** battles fought together (the main way); hand-feeding (favourite foods can come later); walking together on your vine, counted in steps rather than time. Petting doesn't count (could get annoying). Nursing it back after fainting doesn't count, since fainting lowers bond.
- **Lowers it:** fainting in battle (the main way); going hungry or starving in your care; neglect, kept minimal.
- **Numbers (Dec 12):** 0–100, 20 per heart. Hatched at home 40; caught 5–20 by temper (timid higher). Battle won: +2 for each creature that fought, +1 more if the foe was at or above its level. Walking on your vine: +1 per 300 steps. Hand-feeding: +1 a meal, up to +3 a day. **Fainting: −20** (a whole heart); how far it runs off is decided by its bond *before* the −20 comes off. **Running from a battle counts as a loss: −2** for each creature that fought (the only way to lose without fainting). Starving: −1 for each hour its fullness sits at empty. Neglect: −1 a week with no battle, trip or hand-feeding, never below the last full heart it earned.
- **Fainting (decided Dec 12):** in battle it just faints as now and your next creature comes in; when the battle ends you see it bolt off across the map (later idea from Corban: it runs off mid-battle and you choose to keep fighting or flee and chase it). How far, by its bond before the −20: 5 hearts stays with you; 4 runs 6–10 tiles (still in view); 3 about 15–25 (a screen away); 2 about 30–40; 1 about 45–55; 0 about 60+. It hides in cover or a shelter, in roughly a random direction (its card doesn't say where). Every 5 minutes it isn't found it moves about 5 tiles on, each time in a new random direction (so it drifts: about 15–20 tiles farther after an hour, about 80 after a day). While hiding it heals at about a third of the home rate (from 5% to about half over the day); healed past half it's no longer fainted but stays hidden and wary until found. Walk to it and press Act to bring it back (still hurt: nursed at home as usual). If you go home without it, it stays out there for you to come back for. Not found within a day: it goes wild (like a released creature, so you might meet and catch it again). While hiding it can be found by a wild hunter: a fight to the end with whatever health it has, so it can survive.
- **Lost creatures, more (Corban, Dec 20).** (1) The creatures panel has a **Lost** list: each lost one's name, species and level, whether it's running off, hurt and hiding, or healed and hiding, any hunters it fought off, and how long until it goes wild (under 3 hours in red). It doesn't say where. (2) **Hunters can find it while you're away from it** too: at home, out somewhere else (over 30 tiles from you), and with the game closed. Every 5 minutes there's a 1-in-100 chance something from that area passes close by; if it's an awake hunter, it's the same fight to the end as when you're near. The danger goes with how many hunters live there: next to none near the door, about 5% a day where Duskhowl are most common (to tune). Deaths and going wild show in the Lost report as before. (3) Drifting stays as it is (5 tiles every 5 minutes in a new direction, also while the game is closed), so a lost one can end up several screens from where it hid.
- **Finding lost creatures (Corban, Dec 20: hiding and drifting made them very hard to find, worse in a strong area; "Lets try 1-3").** (1) **Call out:** out in the world, when there's nothing else for Act to do and one of yours is lost, Act becomes "Call out". Every lost one hiding within earshot answers: its cover thrashes, it cries its name, and if it's off screen a pulsing arrow at the screen's edge points the way the cry came from (for 6 seconds). Earshot goes by bond: 10 tiles a heart, 5 at none. (2) **Coming home:** once it has healed, each 5-minute move heads toward your door with a chance of its hearts ÷ 5 (none at 0 hearts, 4 in 5 at 4), otherwise it wanders as before; within 3 tiles of the door it's home again, by the mother plant, with a line in the report. A healed 4-heart one about 40 tiles out tends to be home within an hour. (3) **Running for safety:** when it bolts it picks, of a dozen ways it could go, the one where the wild creatures are weakest (tested: it ends up in areas about level 3 where a random direction averages about level 8), so it doesn't run deeper into a strong area.
- **Overcrowding (Corban, Dec 20: "Once you get to 200 creatures in your homebase its too much for the phone… Lots of creatures are starving").** (1) **Crowding slows breeding:** the more creatures and eggs per tile of homebase land, the slower pairs court and the smaller the clutch. Up to 1 per 20 tiles nothing changes (about 38 on a new homebase's 32×24 land); from there it falls off evenly to no courting at all at 1 per 4 tiles (about 190). Clutches shrink to as little as 40% of normal, never under 1 egg. So numbers level off near what the land can feed instead of booming and crashing into starvation. (2) **Drawing a crowd:** with over 60 creatures on screen, only the ones within 4 tiles of you (and the one Act would reach) show their names; names and hunger marks are drawn from a cache; and the see-through window around you uses a small layer instead of a whole-screen one per tree. Measured at phone resolution with 215 creatures: from about 50–65 ms a frame (15–20 a second) to a steady 60 a second, drawing about a third as much.
- **Egg chances (Dec 22–23, Corban):** each egg in a clutch is a roll; the chance per roll is 0.9 × condition (Good 1, Fair 0.55, Poor 0.2) × crowding (down to 0.2) × territory (0.2 without ground for a territorial species). **No floor (Dec 23):** the 25% floor was too high (it undid the territory brake on Scuffinch), so it's gone; the chance is never zero but can be a few percent. An empty clutch doesn't rest the female.
- **Worms and grubs underground (Dec 23, Corban):** most earthworms and grubs live underground. Only a digger reaches all of them: **Clattershell** (the armadillo). Possumbra isn't a digger (real opossums root through leaf litter and turn over logs but don't dig for worms). Everyone else gets the share near the surface: earthworms 15% by day, 35% at dawn (5–8am) and 45% at night (they come up after dark, as real ones do); grubs 10% all the time. Beetles, crickets, snails and ants stay above ground. The colonies are the same size; it's what can be eaten that changes, so a bug-eater needs more ground to feed. (Rain bringing worms up can come when the homebase has rain.)
- **Leaf beetles as a meal (Dec 25, Corban):** insect-eaters that eat beetles (Scuffinch, Flintback, Possumbra) treat the beetles on a Kudzoon as a normal meal when they get hungry, and go for them first when a Kudzoon with 3+ is within about 10 tiles; they pick from beside it. The same happens while you're away. (Before, they only did so below half full, which never happened because they refilled from the soil at 60%.) Beetle breeding stays at 12%/h for now; halving it is the next step if needed. **Critter jar holds 100** (was 30). You can pick beetles off the Kudzoon following you out in the world, and reach a Kudzoon at home from its edge. A follower takes its place behind you only while you walk, so turning to face it doesn't send it round behind you.
- **Where Kudzoon beetles come from (Dec 28, Corban):** they climb on from the leaf-beetle colonies in the ground on the Kudzoon's tile and the 8 round it (about 1% an hour for each beetle there, 1 or 2 at a time), and leave those colonies; with no leaf beetles nearby, none arrive (before, they also appeared from nowhere, about once in 10 days). A crowded Kudzoon (over 30) drops some back into the ground round it (about 30% of the excess an hour, whole beetles), so the two feed each other. Breeding (12%/h up to 40), dying off when the Kudzoon is starving, and hopping between Kudzoon are unchanged.
- **Brakes on numbers (Dec 26, Corban):** crowding now slows egg-laying for territorial species too (Scuffinch, Shoalclaw, Flintback), on top of territory. A hungry hunter skips hunting for remains only when the remains are within about 12 tiles (before, a body anywhere in the homebase stopped every hunt, so with creatures starving Duskhowl almost never hunted). A hunter only goes after prey it can hurt with a move it knows: Possumbra (Spirit/Normal) is safe from a Duskhowl until it learns Dusk Howl at 26, since Bite and Hamstring are Normal.
- **Young Duskhowl (Dec 26, Corban):** adolescents hunt too, but only small prey (Scuffinch, Flintback), as real coyote pups start on small things; before, only grown ones hunted and Duskhowl eat nothing else, so an adolescent (a long stage for a slow grower) could only wait for remains. The pack also brings food to hungry adolescents (any grown Duskhowl that's fed, for any adolescent within 12 tiles), not just parents to babies.
- **Duskhowl hunger (Dec 26, Corban):** a Duskhowl now goes from full to empty in about 2½ days (was 4), so a grown one hunts about once a day; a kill still fills it (feast then fast). Scavengers (Duskhowl, and any creature that eats remains) eat remains they come across within about 6 tiles whenever they're below 90%, not only when hungry.
- **More than one chasing you (Corban, Dec 20: "if more than one creature is chasing you another creature can join the battle onto the bench while you're in the battle").** When a battle starts, any other wild creature charging you within 12 tiles comes after it: it catches up after a round per 2.5 tiles it was away (at least 1) and joins the wild side's bench ("The wild Thrummet catches up and joins in!"), coming in after the ones already there, like a parent or packmates. The battle opens with "A wild … is chasing you too!". If the battle ends before one catches up, it's still out there where it was (no longer charging).
- **Foraging and basking (decided Dec 12):** one roll per outing, when it's done and should come back (for basking, when you call it back): the chance it wanders off instead is 0% at 5 hearts, 2% at 4, 4% at 3, 7% at 2, 10% at 1, 15% at 0. Wandering off works like running off after fainting ("X wandered off": it hides nearby, drifts 5 tiles every 5 minutes, Act next to it brings it back, gone wild after a day) except that it isn't hurt. Coming back on its own: +1 bond, +2 if it won a fight while out. How far it looks for food doesn't depend on bond (every creature can roam as far as now).
- **Following (decided Dec 13):** when you come home through the door, awake, idle creatures with 3+ hearts within about 10 tiles walk over, show a heart, and go back to what they were doing. On trips every follower keeps the same distance behind you whatever its bond (too close looks odd), but it can run ahead of you for a distraction, or to chase a wild creature to battle it or hunt it. Distractions come more often at lower bond (about every 10 minutes at 4 hearts, every 2 at 0; none at 5), drawn from what the species does: food it eats (stops to eat), remains (scavengers), a wild creature (curious ones go to look, hunters stalk prey, timid ones hide), its off-hours (slows, wants to sleep), its favourite spot (water or mud for Shoalclaw and Ramtarug, sun for Kudzoon). A distracted one with 3+ hearts comes back on its own after a few seconds; below that, walk to it and press Act ("Call X"). Get more than about 15 tiles from a distracted one and it has wandered off (as with foraging).
- **Battle (decided Dec 13):** all six stats by hearts: 0 −3%, 1 no change, 2 +2%, 3 +4%, 4 +6%, 5 +8% (stacks with condition's ±10%). At 5 hearts, once per battle, a 10% chance to hold on at 1 health instead of fainting ("X holds on for you!").
- **Obedience (decided Dec 13):** a creature's own level sets the hearts it needs to always obey: under 20 none, 20–29 two, 30–39 three, 40–49 four, 50+ five. Short of that, each turn it may disobey: half a heart short about 25%, one heart short 50%, two short 90%, three or more 100%, smoothly in between (by bond points, not whole hearts). Only the moves you pick are affected; switching and opening a pod still work. Disobeying: 40% it uses a different one of its 4 moves ("X ignores you and uses Bite!"), 40% it does nothing (varied: "X won't listen", "X snaps at you", "X turns its back on you"), 20% it gives itself a status that fits its temper: aggressive → Berserk, timid → Fear, middling → Confusion; outside its active hours, any temper gets Drowsy. Never runs away (too annoying).
- **Death and spirits:** later.

**Built Dec 13** (`src/creatures/bond.js`, `src/sim/lost.js`, `src/sim/follow.js`): everything above except death and spirits. Choices made while building:
- Old saves: creatures with parents (hatched here) start at 40, the rest (starters, ones you caught before Bond) at 30.
- Hearts on the Care tab, filling by fifths of a heart, with the gold reserve bar past 100.
- A lost creature isn't on your list or card while it's lost (it lives in `state.lost`). Out there you see it bolt off; once hidden in cover you see its spot rustle now and then (in the open it just sits there). Act next to it: "Bring X back" (onto your vine, or into your bag if the vine is full). Lost ones keep drifting, healing and counting toward going wild while you're home or away.
- A distracted follower runs ahead to the thing; eating gives it 10% fullness; one that chases a wild creature starts a battle with itself leading ("X runs at a wild Y!"). Act next to a waiting one: "Call X".
- Greeting: for 45 seconds after you come home, eligible creatures walk over; a heart floats up when they reach you.
- Disobeying with only one move known: it just won't listen.
- **Hearts get harder to earn (Dec 14, after the whole team reached 5 hearts in a day):** gains count fully up to 1 heart, then half as much for each heart after: 1→2 ½, 2→3 ¼, 3→4 ⅛, 4→5 1/16, and 1/32 into the reserve above 100. In bond points earned at full rate: 20 for the first heart, 40, 80, 160, 320 for the next four (620 from 0 to 5 hearts, was 100), and 640 more to fill the reserve to 120. Losses (fainting, running, starving, neglect) are not scaled.

## While-you-were-away report (Dec 13)
- The list scrolls and the Continue button always stays in view.
- Lines are grouped: hunger warnings first, then deaths, then one line each for eggs hatched, eggs laid ("3 mothers laid 10 eggs: …"), new pairs, and growing up (one line per stage). The "Your creatures grazed N times" line is gone, and so are the plant and land lines (seeds sprouted, plants grew to full size, spread to new spots, wilted in the wrong spot, patches of land grew taller, patches thinned out, worn paths grew back over): the report is for your creatures.
- Fix: while you're away, a hungry Kudzoon in shade now creeps out to the sunniest open spot within 8 tiles, as it does while you play (it used to stay put and could starve under trees).

## The pod scene (stage 18, in discussion Dec 15; was stage 11)

- **Where:** leaning towards playing it in the battle scene itself; still exploring the visual options.
- **The catch chance is hidden:** no "% to catch" before you try. You only see how close it was after you try, through our own scene of drama and anticipation (our answer to a Pokéball's shakes, not a copy of it).
- **Fleeing:** too annoying as a common result. Maybe a very small chance, and you could find the same one again. Open: whether a wild creature you run from (or that runs from your pod) stays on the map as the same individual.
- **Pods:** there's only one pod type for now, so no choosing between pods yet.
- **During the scene you just watch** (no lures or actions for now).
- **Art:** a sprite list for the pod scene, and the mother plant (mother tree) concept, are being worked out now.

## Tree creation tool (stage 11, plan agreed Dec 17)

- **Plan:** (1) species presets in the grower, starting with the trees already in the game (oak, pine), compared against the painted oaks; (2) per-species leaf-cluster stamps from PixelLab in place of shaded blobs; (3) bark patterns per species; (4) a "photo → species profile" step that measures a species from a photo (palette, crown outline, trunk-to-crown proportions, bark and leaf samples) rather than converting the photo into the sprite; (5) the mother tree as its own special species; (6) light and shadows that follow the sun in the game.
- **A species is how it grows plus what it's made of:** shape type (one leader like pine or spreading limbs like oak), branch angle, response to gravity and light (weeping, stiff, layered), proportions and taper, crown outline, size, limb loss and old-age look; then leaf clusters, bark, seasonal colours and extras (acorns, cones, flowers, Spanish moss). Each tree of a species still varies by its seed.
- **Step 1 built Dec 17 (in the grower, not the game yet):** species presets. White oak grows by branch competition with a short thick ridged trunk forking into limbs, open rounded clumps and strong top light; loblolly pine grows one straight leader with rings of near-flat branches that sag then turn up at the tips, needle tufts, plated reddish bark, bare self-pruned lower trunk with dead stubs, a cone when young and a flat top when old. Palettes were measured from the painted oaks and pines, shown beside the grown trees for comparison. Remaining gap to the painted trees: leaf texture (step 2's stamps) and lighter, more detailed bark.
- **Step 2 built Dec 17 (in the grower):** leaf stamps. 12 oak leaf clusters and 11 pine needle tufts (32×32) made in PixelLab using crops of the painted oaks and pines as the style reference (`docs/concepts/tree-grower/stamps/`). The grower places them on the grown branches, scaled to each clump, recoloured through the species palette (keeping each stamp's own light and dark, lit from the top-left, darker at the back), and pine tufts flipped so their twigs point back to the trunk. A checkbox turns stamps off to compare. Remaining gap: the oak crown reads as one dense mass where the painted oaks have big separate clump groups with shadowed gaps and visible limbs.
- **Oak growth-pattern fix (Dec 17):** oak leaves now gather into domed groups instead of an even spread: the crown is split into groups at the ends of the limbs (each a few percent of the tree's twigs; the gaps slider makes them bigger and fewer), and bare stretches of limb get smaller groups of their own. Each group is lit as one mass (bright top-left, shadowed underside, about a quarter of them set back and darker), with open gaps between groups where the limbs show, as in the painted oaks.
- **Step 3 built Dec 17 (in the grower):** bark. The light and dark of the painted oak and pine trunks (with their side lighting taken out) is wrapped round every branch and root as a texture, recoloured through the species bark palette, in clean bands instead of dithering, with a darker shaded edge. Trunks now match the painted widths: oak about 17 px at mid-trunk, 28 near the base and 38 at the ground (painted 19, 27, 41), with wider buttress roots; pine about 8 px (painted 9).
- **Sun-driven light and shadows (Dec 17, in the grower):** Corban noticed the light and the shadows disagreed (the shading was lit from the right while the ground shadow fell to the right; in the game the painted trees are lit from the right too, while creature shadows lean right as if lit from the left). The grower now has a sun slider (hour of day): morning sun from the east (right), midday from the south, evening from the west, always from above; every surface is shaded for that sun and the tree casts its own silhouette along the ground away from it, long in the morning and evening, short at midday. For the game (to decide): grown trees can be re-shaded as the sun moves (cached per sun position, redrawn every half hour or so), creature shadows can follow the same sun, but painted sprites have their light baked in (creatures, painted trees) and can only be flipped to the nearer side.
- **3D shading (Dec 17, after Corban's midday note):** surfaces are now shaded as if round, not flat: a point's place across a branch or leaf dome gives its direction (sideways is east/west, up the screen is up, the middle bulges toward the viewer, south). At midday, with the sun in the south behind the viewer, the front of the trunk is lit and the shadow falls away north, so they agree; morning lights the east (right) side and evening the west (left).
- **Step added Dec 17 (Corban: yes): sun-driven light and shadows in the game.** First part: creature shadows and a moving shadow under the painted trees follow the real sun (direction and length, fading at night); then grown trees re-shaded as the sun moves once they replace the painted ones.
- **Decision (Corban, Dec 17): keep the Atlanta map, make a new map for grown trees.** The generated Atlanta stays as a place you can go to, with its painted trees. A new map gets the grown trees, with a door that leads to the Atlanta map. Once the new map is finished, the homebase door moves to the new map. Before building the map: how trees grow next to each other (it shapes how each one grows).
- **How trees grow together (Corban's answers, Dec 17):** (1) grow the forest from seeds rather than place it; (2) let it keep changing as you play (trees die, gaps fill); (3) start with oak and pine only; (4) the new map starts as a blank canvas where you plant some oak and pine seeds and see what happens.
- **Grove mode built Dec 17 (in the grower):** oaks and pines grow together a year at a time on a blank field. Each tree has a height, crown size, crown base and vigor; light comes from the sky minus taller neighbours whose crowns overlap it (more from the south). Pines race for full sun and only sprout in open light; oaks grow slower but survive and sprout in shade. Crowns spread until they nearly touch a neighbour of similar height (crown shyness) and lean toward open space; shaded lower branches die so the crown base only rises (forest trees tall and narrow, field trees wide and low). Starved or old trees die, stand as leafless snags a few years, then fall. Seeds: acorns drop close, pine seeds blow further, and sprout where the ground gets enough light. Each tree is then drawn by the grower fitted to its numbers (trunk thickness scaled to its size) and redrawn only when they change. A test run from 4 oaks and 4 pines: pines fill the open field within 30–60 years, oaks hang on underneath, and by about year 250 the oaks outnumber the pines as the old pines die and only oaks can sprout in the shade (Georgia's pine-to-hardwood succession, without being scripted).
- **Oak bases fixed (Dec 17):** the root flare was a fixed 18 px stretch regardless of the tree's size, and roots didn't shrink with the tree, so small and medium oaks in the grove came out bulb-shaped with huge root spikes. Now the flare is in proportion to the trunk over a stretch that grows with the tree, roots scale with it, and an oak always keeps at least a quarter of its height as clear trunk.
- **Open question (Corban, Dec 17): what stops oaks taking over completely?** In real Georgia forests: disturbance (fire, storms, lightning, ice, beetles, beavers, people) keeps opening big sunny gaps that pines need; soil and moisture (dry sandy ridges and poor soil favour pine, moist rich ground favours oak); pine seeds travel far to reach new openings. To decide which of these the new map has.
- **Disturbance and soil (Corban, Dec 17: all of them, but natural weather shouldn't happen too often).** Built in the grove: about once in 30 years a ground fire (kills young trees, young oaks most; big pines survive), once in 70 a windstorm (tall trees blow over, opening gaps), once in 18 lightning on the tallest tree (kills or scars it), once in 45 an ice storm (limbs snap, crowns shrink), once in 45 pine beetles (a patch of big pines dies). Ground runs dry on one side (pines grow and sprout better) and wet on the other (oaks do). Six 600-year test runs from 4 oaks and 4 pines: without weather the oaks take over and the pines fade to 0–12; with weather and soil both persist in most runs. Creatures and the player as disturbances come with the map. Still to decide: how fast tree years pass in the game.
- **Tuning (Corban, Dec 17):** lightning strikes a random tree (a tall one a little more likely) instead of always the tallest; every event happens about twice as often (lightning ~9 years, fire ~15, ice ~22, beetles ~22, windstorm ~35). To keep both species alive at that pace: a fire needs a grown stand to carry it (at least 4 trees past a third of full height), and a burned young oak usually sprouts again from its roots, as real oaks do. Six 600-year runs: both species persist in all six.
- **Game pace (Corban, Dec 17): 1 real day = 1 tree year.**
- **Seeing yourself behind a tree (Corban, Dec 17; built in the game):** instead of the whole tree fading, a round window is cut through the tree around you so the rest of the tree stays solid. Made larger with a gradient the same day (Corban): 100 px radius (40, then 64, then 100 "to see what's next to you"); every tall thing standing in front of you that reaches into the window is cut (painted trees, young trees and tree plants, hedges, the mother plant), not just the one you're behind, clear in the middle and fading back to the tree toward the edge. Inside the window trees are 90% see-through (Corban), so you can barely still see them. Applies to the painted trees now and to the grown forest later.
- **Seeing the sky (Corban's question, Dec 17):** the camera looks down, so the sky shows only indirectly. Options: its reflection in water (sky colour, drifting clouds, the moon at night), cloud shadows crossing the ground, weather in the air (rain, snow, falling leaves), flying creatures and birds passing over, and a sky band at the far edge only if the camera ever tilts (the HD-2D idea). To decide.
- **The ground first (Corban, Dec 17):** grow the land on its own before adding trees; erosion tied to ground cover (later, tree roots); floods and moving creeks later. **Ground grower** prototype built (`docs/concepts/ground-grower/`): hills from a seed (with an optional ridge), then each year rain drops run downhill, picking up soil where they speed up and dropping it where they slow, so slopes wear down, valleys fill, gullies and creeks form along where water gathers, lakes fill hollows and drain when an outlet is cut, and rock shows through where the soil runs out (rock wears 8x slower than soil). Ground cover slows it. From the same numbers come wetness (how much water gathers), soil depth and sun (slopes facing south, down the screen, get more). **What stops it all turning to rock (Dec 17, after Corban saw 71% bare rock by year 1,571):** new soil forms all the time (rock weathers into soil, fastest under a thin layer and slowing as soil deepens; roots and rot speed it up, and plants add rotted leaves on top), and the land can only wear down to the level of the river it drains into (base level; the map's border is held there), so valleys stop deepening and the land settles. Now soil stays: after 3,000 years no bare rock with ground cover; with no cover, soil runs thin and a few spots go bare. Without uplift the hills slowly lower over thousands of years (like Georgia's old, worn-down Piedmont). Views to choose a look from: soft shading, Pokémon-style ledges (cliff faces below higher ground to the north), or both (ledges only where steep). **Look chosen (Corban, Dec 17): both** — soft shading everywhere, ledges where the ground is steep. Colours are placeholders for real ground tiles.
- **Trees on the ground (Corban, Dec 17): the ground keeps changing at its real pace next to the trees (one step = one year for both); the ground shapes the trees and the trees shape the ground; start from a few seeds.** **Land grower** prototype built (`docs/concepts/land-grower/`):
  - The land is grown first (its long past squeezed into a few hundred rain steps), then runs at its real pace: the hills barely move in a few hundred years, but topsoil does.
  - Ground → trees: each spot's wetness, soil depth and sun set how well a seed takes and how fast a tree grows. Pines take dry, thin, sunny ground (and can root in a rock crack); oaks want deeper, wetter soil. Nothing grows in creeks or lakes.
  - Trees → ground: fallen leaves and needles rot into dark topsoil under crowns (much less under grass); crowns and roots hold the soil, so rain moves almost nothing under forest; forests drink water, so creeks run smaller; a fire burns the grass and part of the topsoil and leaves the ground bare to wash away for a few years until it greens again.
  - Changes to the grove rules to fit a whole map (for Corban to check): fires happen in one part of the map, around a grown stand, instead of everywhere; lightning strikes scale with how many grown trees stand there; jays and squirrels carry about 1 in 5 acorns far (80–400 px) and bury them; light on the forest floor comes from every crown nearby, so a closed stand is shady between crowns too (oak seedlings get by in that shade, pine seedlings need an opening); seedlings sprout at least about 3 m apart; up to 600 trees.
  - Test runs from 3 oaks + 3 pines (600 years, 4 runs): pines spread first and fill the map within about 150 years; oaks spread slowly and gain over the centuries (from about 50 to 350 of about 600 trees by year 600, depending on the run). Fires keep opening gaps where pines come back, so pines stay common.
  - Views: trees from above (crowns, to read the forest's pattern), as in the game (the whole map at game scale is a wall of trunks; it's meant to be walked around in), or hidden; ground as Land, Wetness, Soil depth, Topsoil, Sun.
- **Water (Corban, Dec 17): wet and dry years and floods, with only the species we have; floodplain trees (sycamore, river birch, willow, water oak) later.** Built in the Land grower:
  - Each year's rain: most years near normal (about ±18%), a drought about one year in 12 (half the rain or less), a very wet year about one in 10. More rain moves more soil.
  - Droughts: seedlings on dry ground can dry out (loblolly seedlings a little more than white oak's, which have a deep taproot), every tree grows slower where water runs short, and pine beetles are twice as likely in a dry year. Creeksides and hollows keep their water.
  - Floods: in a very wet year creeks spill over the low ground beside them, from a few metres to about 20 m out in the biggest floods. Young trees in the water mostly drown (big ones rarely); seeds don't take there that year; the water leaves fresh silt (new soil), shown as pale mud for a couple of years.
  - Corrected with this: white oak does best on moist but well-drained slopes, not soggy bottoms (before, the wetter the better), which also keeps most oaks out of the floods. In reality loblolly ("loblolly" means a muddy hollow) handles wet ground better than white oak.
  - Test runs (600 years from 3 oaks + 3 pines): oaks reach about 35–140 of roughly 550 trees.
- **Scale (Dec 17):** the grown trees match the painted trees in the game (oak up to 200 px, pine up to 236 px tall). Next to the player (44 px tall, so about 24 px a metre, a 32 px tile about 1.3 m), a grown oak is about 8 m tall and a pine about 10 m; real ones are about 25 and 30 m, so trees are drawn about a third of real size, as most top-down games do. The forest's numbers (crown widths, spacing, how far seeds go) are worked out at the trees' own scale (about 0.135 m a pixel), so the Land grower's map is about 175 × 130 m in tree terms but only about 52 × 39 m (40 × 30 tiles) when you walk it. Open: which scale to keep, and how big the real map should be.
- **Scale chosen (Corban, Dec 17): keep the trees at their size (about a third of real next to the player) and spread the map out instead.** The grown land is 120 × 90 tiles (about 155 × 115 m by the player's scale).
- **Rock (Corban, Dec 17): yes to rocks and rock formations; first hard and soft rock, boulders next.** Built in the Ground grower, the Land grower and the game's grown land:
  - The rock underneath comes in bands running northeast, some harder and some softer, like the Piedmont's gneiss and schist; soft bands wear into valleys. One to three bodies of granite sit in it.
  - Granite wears away about 5 times slower and turns into soil about 25 times slower, and most soil washes off its smooth surface, so it stands up as a bare grey dome or flat outcrop with ledges round its edge (like Stone Mountain, Arabia and Panola, at a small scale). Pines can root in its cracks; little else grows there.
  - Where a creek crosses granite it runs shallow over the rock (a shoal), drawn paler.
  - The Ground grower has a Rock view showing the hard and soft rock.
  - A grown land made before this keeps its shape (no domes); New land shows the rock.
  - Fixed (Corban: after 4,000 to 5,000 years everything turned to water): the map's border is where creeks leave for the river, so it's now held at its height and soil carried there is gone downstream. Before, soil piled up along the border until it dammed the land into one lake (94% water by year 5,000 with heavy rain). Now water stays at about 2 to 3% through year 5,000 in wet and dry settings.
  - **Boulders (built Dec 17):** granite weathers underground into rounded cores, left on the surface where soil washes away. They sit in clusters of 1 to 3 round the rim of an outcrop (most of them), loose on bare granite, on steep slopes with thin soil, in creek beds over harder rock, and as the odd field stone. Every 20 years a few more come out where the soil has worn thin. About 60 to 150 on a land, more with more granite. Granite boulders are light grey and round; gneiss ones darker, browner and banded. Each is drawn from its own seed (pixel art with lichen spots and a soft shadow), sized about 10 to 56 px across. You bump into them, no tree grows on one, and the doorway stays clear. A grown land made before this gets its boulders the next time you go in.
  - Next for rock (later): gravel, scree and pebbles, for looks.
- **Trees spread out to the player's scale (Corban, Dec 17, after 500 years left the land too dense to walk):** trees stand about 3 times as far apart for their size as before, and oak crowns grow out to fill the gaps instead.
  - Oaks spread like open-grown oaks: crowns up to about 340 px wide on a 200 px tall tree (about 1.7 times as wide as tall), on a tree canvas twice as wide as the painted trees' (384 × 256). Pines stay narrow, so pine woods are open, with sun on the ground between them.
  - A seedling can't take hold close to a grown tree (its roots have the water and soil): within about 0.6 of a pine's height or 0.4 of an oak's. Acorns now drop under the crown (jays and squirrels still carry about 1 in 5 far), pine seed blows further, and fires, beetle outbreaks and storms cover more ground to match.
  - The Land grower tool now uses the same spacing and storms as the game (Corban, Dec 17: the tool was still too dense; the game's density is fine). Also fixed there: a tree's crown base never rose (the line was commented out by mistake), so its crowns stayed down to the ground.
- **Tool and game in sync (Corban, Dec 17):** the Land grower tool is now built from the game's own grown-land code (`tools/land-grower`, `npm run tool:land`), so it has the game's map (120 x 90 tiles of 32 px; before, its creeks and hills were a quarter of the size next to the trees), ground, forest rules, tree art and ground painter. It shows the whole land at 8 px a tile with trees as crowns from above, plus a close-up at the game's size wherever you tap.
- **Helping the oaks (Corban, Dec 17; real Piedmont forests turn from pine to oak and hickory within 100 to 200 years):**
  - A seedling bank: an oak seedling in deep shade stays small (under about 18 px) and can wait up to about 70 years, then shoots up when a gap opens. Pines can't do this.
  - Acorns sprout in the shade and litter under pines: a big pine's root zone holds back an oak seedling only about a third as far as a pine seedling. (Oaks' wider root zone, 0.5 of their height, keeps oaks from crowding each other.)
  - Ice storms snap pines (about 1 in 8 tall pines broken, some killed) and trim their crowns hard; oaks only lose some limbs.
  - Fires kill young pines more easily (up to about 40 px tall, 60% of them); young oaks still burn back and sprout again from their roots.
  - Test run in the game (from 3 oaks + 3 pines): pines first; oaks pass them by about year 500 to 800 (year 800: about 460 oaks, 260 pines), with the woods about as dense as before.
- **Ground cover (Corban, Dec 17; built in the game and the Land grower):** three layers on each tile.
  - Grass and herbs (broomsedge): the first thing on open ground, golden on dry ground and green on moist, drawn with little tufts; shaded out under a closed canopy; back within a couple of years after a fire.
  - Briars and shrubs (blackberry, sumac): in patches, thickest at forest edges in part shade, scattered in full sun; come in over about 10 to 15 years; burned back by fire, shaded out as the canopy closes. Briar thickets slow you down, like wading a creek.
  - The forest floor's own plants (ferns where it's moist, dogwood and holly where it isn't): grow slowly in shade.
  - What they do: hold soil (bare ground washes, covered ground doesn't), add to the topsoil, carry fire further (grass and briars), and keep pine seedlings out (pine seed needs bare ground: grass a little, briars and the forest floor a lot; acorns get through better). Floods and droughts set them back.
  - A new land starts as an open field: grass wherever it can grow and a few briar patches. The Land grower has a Cover view (grass gold, briars green, forest floor blue-green).
  - Measured: tree numbers about the same as before (pines first, oaks gaining); drawing stays at about 60 frames a second on a phone-sized screen.
- **Boulders over time (Corban, Dec 17: "have all the boulder changes"; built in the game and the Land grower).** Their size stays (granite wears a few millimetres a thousand years), but:
  - Soil piling up round one (at the foot of a slope) sinks it, drawn lower in the ground, and in the end buries it; soil washing away brings it back out. A sunk boulder is easier to step over.
  - On a steep slope, once the soil under it washes out, it can roll down until the ground flattens, more often in a wet year.
  - A creek in flood shifts small stones in its bed 1 to 3 tiles downstream.
  - A big tree's roots growing over one split it in two.
  - Each shows in the land's log. In a 1,500-year test run (about 95 boulders): about 30 split by roots, about 40 buried, 4 rolled, and small creek stones shifted in most big floods; the count stayed about the same, since new ones also come out as soil wears thin.
- **Fallen trees and logs (Corban, Dec 17; built in the game and the Land grower).**
  - A dead tree stands as a snag (a pine about 5 to 15 years, an oak 10 to 30) until its base rots through and it falls. One blown over in a storm goes down at once, downwind, tipping up its roots: a mound of bare soil where pine seed can take hold.
  - It lies as a log as long as the tree was tall (up to about 7 tiles), pointing the way it fell (toward its more open side when it rots and falls). Fresh logs keep snapped branch stubs; then they go grey, mossy with mushrooms, and soft and flat into a low brown mound. A pine log rots away in about 20 to 40 years, an oak log 40 to 60.
  - Logs hold soil and add to the topsoil as they rot; fire burns them faster; seed can't take hold on a fresh log.
  - Walking (Corban chose option B): a big log (over about 60 px long) that's still firm blocks you; small or well-rotted logs you can step over, slowly.
  - Test (400 years from 3 oaks + 3 pines): about 80 logs on the land at various stages and about 60 snags.
  - **Fallen crowns (Corban, Dec 17: why no branches?):** a fallen tree brings its crown down at the top end: limbs either side pointing toward the tip (an oak's long and spreading, a pine's short, in whorls) with twigs. A live tree blown over keeps its leaves, green the first year and brown the next. A snag that stood dead for years has lost its twigs and smaller branches, so only its big limbs come down. Twigs and leaves go within a few years, then the smaller branches; the big limbs last until about halfway through the log's life. A fresh fallen crown is a tangle that slows you.
  - **Water and logs and boulders (Corban, Dec 17):** water now meets logs and boulders as small raised bumps (a big fresh log about as high as a boulder; a rotting log lower each year). Rain runs around them and drops its soil behind them, building little steps of soil uphill of logs on slopes; in a creek they back water into a pool, and a logjam can turn the creek. A log's pool drains away as it rots. Ground height, soil and erosion are otherwise unchanged. Test: water on the land about 2 to 4% (as before), with small pools beside logs in creeks.
  - Ideas for later (Corban's to decide): snags and logs as homes and hiding places for creatures; bugs in rotting wood (firefly larvae live in damp rotting logs); nurse logs (seedlings on old logs).
- **Tree decay tool (Corban, Dec 17: the fallen tree should keep the shape of the tree that fell).** `docs/concepts/tree-decay/` (`tools/tree-decay`, `npm run tool:decay`; the code is `src/grown/decay.js`, with the grower's `treeSkeleton`). It takes a tree's own grown skeleton and ages it:
  - Standing dead: leaves brown at once and drop; the wood greys and loses bark in plates; each piece of wood lasts by its thickness (twigs a few years, a 2 px branch about 15 to 20, big limbs decades; oak wood lasts about half again as long as pine), and what breaks off lies at the foot of the tree for several years; the top often snaps off (pines sooner).
  - The fall: the skeleton tips over the way it falls. The grower draws trees flat, so each limb gets its own depth; lying down, the side it fell toward is crushed against the ground (its smaller branches break), and the rest sticks up or spreads along the ground. Snapped stubs stay on the trunk.
  - Lying: branches keep breaking and rotting by thickness (faster where they touch the ground); the trunk greys, grows moss, sinks and widens, and crumbles from the top end into a low mound. A tree blown over alive keeps its leaves (green, then brown) and stands its root plate up.
  - **Propped and hung trees (Corban, Dec 18: limbs don't always get crushed).** A falling tree lands on the limbs on that side: thin ones snap, but a thick one can hold it propped at an angle (the force of the fall breaks any that would hold it steeper than about 70°, and thinner ones mostly break; the thicker, the better the chance of holding). A limb bearing the weight gives way far sooner than it would rot on its own (in roughly a third of its remaining life), then the tree drops to the next one, and in the end lies flat. Oaks, with big limbs, often end up propped for some years; pines mostly go flat. A tree that catches in a neighbour's crown leans there (about 40° in the tool) for several years, until its branches let go, then drops. The tool has a "Catches on a neighbour" switch and shows how far over the tree lies.
  - **In the game and the Land grower (Corban, Dec 19: "keep going, fine-tune later").** Every snag and log is now drawn by the tree decay from its own tree's skeleton (the old invented log drawing is gone). A falling tree can catch on a real neighbour: a live tree at least about half its height standing in the way it falls, between a fifth and most of its height away (half the time); it hangs there for 3 to 13 years, or until that neighbour dies, and you can walk under it except near its base. A trunk that lands across a boulder or an older log rests raised there until that log rots away. Dead trees' drawings change once a year and are redrawn one a frame, so walking stays smooth. Test (400 years): about 140 logs and 100 snags on the land; 14 trees had hung in a neighbour, 26 lay across a boulder or log.
  - Next, once the look is settled: replace the game's snags and logs (and the Land grower's) with this, so every dead tree decays from its own shape.
- **Showing high and low ground (Corban, Dec 19: still hard to see; chose D).** The grown land's ground is now lit from the upper left (north-west), as maps are; lit from the south it read as flipped. Slopes are shaded more strongly (never darker than 60%), high ground is a little paler and warmer and low ground a deeper green, and the brown ledge blocks are drawn only on real cliffs (very steep), not on every steep slope. Trees in the grown land match: lit from the upper left, shadows falling to the lower right (boulders and plants already were). Hills casting shadows was tried and left out (it added little).
- **Stones in creeks (Corban, Dec 19).** Mostly the creek uncovers them: Piedmont soil is weathered rock full of stones, and where a creek cuts down the fine soil is carried off and the stones stay (a lag), with bedrock showing where it has cut right through; some roll or slide in from the banks; floods move them downstream. Built: creek beds show gravel and cobbles through the water, more where the creek has cut deeper, and slabs of cracked bedrock where it has cut through; a creek undercutting its bank now and then lets a boulder beside it slide in (more in wet years); boulders rolling downhill can stop in a creek (not a lake).
- **Creek valleys and running water (Corban, Dec 19: "creeks would develop after 5000 years… pools like a flat swamp instead of running waters. Running water should erode. How long does it take for ground to move upwards?").** Uplift is far slower: the Piedmont rises and wears down only about 0.01–0.03 mm a year (5–15 cm in 5,000 years); active mountains rise about 5–10 mm a year. A creek also cuts rock only a few centimetres to tens of centimetres in 5,000 years, so valleys come from the land's long past (hundreds of thousands of years), not from the years we watch. Built:
  - **The land's past carves the valleys.** Each creek's bed is cut down to the balanced slope real creeks settle into (steep where small, gentler downstream, slope about k/√area), worked out from its outlet at the border upward; the banks slump in after it, so creeks sit in V valleys that widen downstream. Granite doesn't cut. Creeks also cut their beds while the past runs (stream power: more water and a steeper bed cut faster), and still water in a pond doesn't cut, only its outlet.
  - **The border lets creeks out.** Where a creek leaves the map, the border follows its bed down (never up), so it can't end in a sill; elsewhere the border holds its height as before.
  - **What made the swampy pools (fixed):** fallen logs dammed water at full height (now a log backs water up only a little; it seeps under and around); flood silt was about a hundred times too thick; washed-off topsoil (mostly leaf rot) and rock broken loose were counted whole as new soil, which over thousands of years made soil from nothing that filled the valleys; and little hollows left by rain held puddles because soil only crept on steep slopes (now it creeps a little on every slope).
  - **In the real-pace years**, creeks keep their beds clear (soil that washes in is carried on); they don't visibly cut rock.
  - Measured (Land grower, 5,000 years): before, standing water grew from 0.1% to about 6–7% of the land and slopes flattened; now it stays under 1% with a branching creek network and the valleys keep their shape. New lands only: a land already grown keeps its shape.
  - The Ground grower's years run at the fast "long past" pace (much stronger rain each year), so its 5,000 years smooth the land far more than 5,000 real years would.
- **Ground grower runs the deep past (Corban, Dec 19: "Should ground grower just go through time faster? Like 100 or 1000 years per second? Land grower staying the same").** Each step is now 1,000 years, with a speed control up to 100,000 years a second (the map redraws about 8 times a second while it runs). Added uplift: the land rises very slowly against the river at the border, about as fast as it wears down (~0.02 mm a year in the Piedmont), with a slider; without it a million years wears the land flat, with it the hills and valleys settle into a balance (heights hold steady from about 500,000 years on). Creeks cut every other step, strong enough that the land stays cut by valleys. The Land grower is unchanged: real-pace years.
- **Later (Corban, Dec 17): two new creatures, a blue jay (air) and a squirrel (normal).** They're the acorn carriers: real jays and squirrels bury thousands of acorns and forget many, which is most of how oaks spread.
  - Windstorms tear through a strip of the land (300 to 800 px wide) instead of the whole map at once.
  - Test run, 500 years from 3 oaks + 3 pines: about 600 trees (before: over 3,000), mostly pines; oaks stay few (15 to 25), each with a huge crown. Forests grown before this change are cleared when you next go in (the land is kept).
  - Fixed: young oaks under about 30 px tall shot a one-pixel trunk up the whole screen; seedlings are now grown at 30 px and drawn shrunk.
- **The grown land in the game (Corban, Dec 17): a second door at the homebase, a few steps east of the mother plant, leads to the grown land, where you grow the land and walk around in it.**
  - The first time you go through, the land is grown from a random seed (its long past of rain); then it's saved apart from the main save (`homebase-grown-v1`).
  - One real day is one year for its trees and ground. A panel there lets you grow it faster (1 or 10 years a second), plant an acorn or pine seed where you stand, plant a few of each around the land, or start over with new land.
  - You bump into tree trunks (thicker on bigger trees) and can't walk into lakes; creeks are wadeable but slow. Trees in front of you get the same round see-through window as at home. The doorway stays clear of trees.
  - For now: your creatures stay home while you're there (the homebase is caught up when you come back, like a trip to Atlanta), there are no wild creatures, and no night or sun-driven shadows yet. The ground's colours are still placeholders for real ground tiles.



- **Idea (Corban, Dec 17): every leaf its own few pixels (the Noita inspiration).** Leaves change colour with the seasons, die, drop and drift down one by one, and lie on the ground as litter that rots into the soil. To discuss: deciduous vs evergreen species, leaf litter feeding the land (like remains do), creatures eating or hiding in it, wind gusts, and phone speed (simulate only trees on screen; most leaves derived from the tree's seed, only falling ones as live pieces).
- **Idea (Corban, Dec 17): photograph a real tree to get its seed.** Later in the game, a photo of a tree in real life gives you a seed of that species for your homebase, and maybe its shape, so your tree resembles the one you photographed. Fits each real region having its own plants. To discuss: identifying the species from the photo, whether the photo must be taken where you are, and how it fits the economy.

## Updates and What's new (Dec 28)

- Every build writes `version.json` with its id and notes for players, made from the commit messages of changes to the game itself (`src/`, `public/`); tool and doc changes are left out. So commit messages are the update notes: write them for players.
- The game checks for a newer version when it opens, when you come back to the tab, and about once an hour.
- A banner, "A new version of Homebase is ready · Reload", shows at most once every 12 hours; ✕ hides it for 12 hours. Reload saves first.
- Otherwise the new version loads quietly when you next come home through the door (after the Back home note), or when you come back to the tab after half an hour or more. Never mid-battle. It goes straight back into the game, not the title screen. Only one quiet reload per new version.
- After an update, a What's new card lists the changes since the version this browser last ran (up to 15, newest first). The pause screen has a 📜 What's new button with the last 3 days of changes.

## Who eats first at food (Dec 28)

- At any food, a clearly bigger eater (about 1.4× the body size), or a hunter about the same size or bigger, chases off smaller ones that come within about 2 tiles: no fight, no experience, a note like "Toby chases off Pinch". The smaller one leaves that food alone for 30 minutes. Friends and family aren't chased.
- A smaller one never attacks a much bigger one over food. Creatures of about the same size use the food-fight rules.
- A carcass feeds up to 4 at once, eaten from around its edge (within about 1.2 tiles). Same-size eaters there share it; a fifth waits its turn (the smallest gives way).
- A scavenger chased off a carcass with plenty left waits about 3 tiles away and moves back in once nothing bigger is eating there; if it's nearly gone, it looks elsewhere.
- Fix: a carcass used to vanish after the first bite (left over from "one meal"); now it lasts until its food is eaten.
- A carcass is worth meals by the size of what died: small 1, medium 2, large 4 (a meal is half a stomach). The same out in the world, where a let-out scavenger now eats what it needs and leaves the rest. It fades as it's eaten. (Older remains in saves keep what they had.)
- Same-species chasing is fine (Corban): a much bigger Duskhowl can chase a small unrelated one off; pack mates who are friends or family share.
- While you're away, scavengers eat remains each round in the same order (hunters and the biggest first, up to 4, the outranked go without), and before, nothing ate remains while you were away. At other food, a newcomer a holder outranks goes without; one that outranks the holder eats too.

## Remembering where it looked (Dec 29)

- While hungry, a bug-eater remembers the tiles it checked that had no bugs (up to 40). Ground within about 2 tiles of a checked tile counts as searched, so when it picks where to forage next it heads for the place with the least searched ground around it, farther out (up to about 10 tiles) if everything close is checked.
- The list is cleared once it isn't hungry any more (bugs breed and spread, so empty tiles don't stay empty).
- The same while you're away: each round it searches and finds nothing, that spot goes on the list and it heads somewhere at least 3 tiles from anywhere it already looked.
- Tested: hungry Scuffinch on bare ground covered about 20% more ground in the same time.
- Fixes (Dec 29, Corban: hungry Scuffinch stood in one spot looking around): a weak one (below 15%) still walks off to search, at its slow weak pace (before, "too weak to do much" meant it stood still until it starved: 31 of 40 weak Scuffinch stood still in a test, now none). It only picks forage tiles it can walk to (not across water). One out foraging steps round others instead of settling behind them. One pushed inside a tile it can't be on can walk out.
- The creature card (Care) has a "Now" line at home: what it's doing right now and why (eating what, going to eat what and how far, searching and how many empty spots it's checked, waiting its turn, up a tree), plus how many food spots it's keeping away from and whether it's too hurt to fight for food.
- Fix: a hurt one (below 60% health) used to back off even when the food had plenty for both; now it shares like anyone else and only backs off when they'd fight.
- Fix (Dec 29): habits (a Scuffinch's song and the rest) and greetings were timed in game steps, which restart at 0 when the game loads, so one saved mid-song could "sing" for hours after a reload, freezing whenever it was fed to 60%. Stale ones now end; and a hungry creature drops whatever habit it's in and goes to find food.
- (Dec 29, Corban: hungry Scuffinch should be looking for crickets and worms) a bug-eater searches for bugs before scrounging plants it doesn't normally eat (like bog moss); it scrounges only when desperate (below 30%) or after a good search turns up nothing (12 empty spots checked). Its own plant food (wildflowers for Scuffinch) it still goes to as before.
- Fix (Dec 29, Corban: Pepper stood in one place looking around): a Scuffinch parent sitting by its eggs (2-hour turns) never left them, however hungry; one whose mate wasn't there guarded nonstop and starved by the nest. Now a hungry parent (below 60%) leaves its eggs to feed and comes back once fed, leaving them unguarded meanwhile. A Duskhowl mother still waits for her mate to bring food if he's around.
- The card's "Now" line says why when a hungry one isn't searching: sitting by its eggs, bringing food to its young, following its mother, waiting to be fed, or nowhere it can walk to search from where it is.
- Fix (Dec 29, Corban: Sparky "going to eat bog moss (1 tile), blocked", flying between trees): one held up on its way to a plant (by another creature on it, or the ground) now eats from about a tile away; and held up on the way to the same food twice, it leaves that food alone for 10 minutes and picks another, instead of re-picking the same blocked one forever.
- Fix (Dec 29): a bug-eater that gives up on a spot after two empty bites now leaves that spot alone for 10 minutes and counts it as searched, instead of going straight back to the one or two bugs it keeps missing.
- The "Now" line's "about to look for food" also says when it last looked and what it found (to track down any that still stand still).
- How often: a hungry one with no food it knows of picks a new place to search as soon as it reaches the last one (checked every 2 seconds), or after a minute if it can't get there.

## How critters breed: eggs and hiding places (Dec 30)

- Each colony has adults (what gets eaten) and eggs in the ground that nothing can eat except a digging Clattershell (it digs up a tenth of the eggs of the kinds it eats per bite, each worth a fifth of a bug). Adults lay eggs; eggs hatch over the kind's hatch time and join the adults if the tile has room; adults die of age; eggs spoil about 3% a day (20% on ground that no longer suits them).
- Hatch time / adult life / eggs laid per adult a day / egg room (times the adult room): crickets 10 days / 30 / 16.4 / 4; earthworm cocoons 21 / 60 / 15.1 / 6; snails 14 / 60 / 10.3 / 4; leaf beetles 7 / 30 / 8.5 / 3; grubs 21 / 60 / 8.8 / 4; ants 7 / 30 / 11.9 / 3 (only while some adults are left).
- Tuned (Corban chose the full version, worried it would make things too easy) so an undisturbed tile gives about the same bugs a day as before, and a few bugs on a new tile multiply about as fast as before. What changes: a tile eaten hard still has eggs, and refills within about a week once the eating stops, instead of staying bare.
- Hiding places: part of every colony is hidden and out of reach: about 10% on bare ground, 25% in short grass, 45% in tall grass or thicket, plus 10% leaf litter under trees; snails another 10% on wet ground; ants 80% (in the nest); worms and grubs are already mostly underground (plus a little litter). Scuffinch sweep litter aside (15% less under trees), Clattershell dig (hidden share ×0.3), Flintback wait and watch (×1.3), Possumbra rummage (×0.8).
- Tested with 60 Scuffinch on a fresh homebase, 20 days: 17 left (old rules 12) and 723 bugs (old 869); thinned to 10, both recover alike. With nothing eating, bugs grow a little slower than before (3,900 against 5,200 after 20 days).
- (Dec 30, Corban) Grubs and leaf beetles are one animal: leaf beetles lay eggs (24 a day each, up to 6× the tile's room for grubs) that hatch as grubs over about a week; grubs grow in the soil about a week and come up as leaf beetles if there's room (8 in 10 make it); beetles live about a month. Per perfect tile, the most it can give without running down: about 1.6 beetles a day or 10 grubs (before: 5 and 3). So beetles are scarcer, grubs plentiful; and (option 3) twice as many grubs are near the surface (20%), so Scuffinch, Possumbra and others share the grubs, not only Clattershell. Eating grubs means fewer beetles later.
- Fix (Dec 30): a tile with only eggs left threw away its hatchlings every step while there was less than half a bug, so emptied tiles never refilled in play. Now part-grown numbers are kept while eggs (or grubs) remain behind them. With that, 60 Scuffinch on a fresh homebase for 20 days: 26 left (old rules 12), bugs 286 (old 869): kinder to a crowd than before, though more than half still starve.
- Old saves get an egg store of three eggs per adult. The Critters list shows the eggs (cocoons for worms) in the ground and how long they take to hatch.

## Lean times and acorns (Dec 30)

- Replaces scrounging moss or cattail (which every species did, so a Flintback could graze moss). A creature falls back on lean-times food only once it has really looked for its own: 12 empty spots checked, or below 30% full (hunters below 10%). Same rule at home and while away.
- Each species' lean food, from its real animal: Scuffinch cattail seed heads and snails; Flintback snails and earthworms (a lizard never eats plants); Clattershell crickets and snails; Duskhowl crickets, grubs, wildflowers and acorns; Shoalclaw moss and cattail. Ramtarug and Possumbra already eat nearly everything; Thrummet, Glimmerwick and Kudzoon can't switch and starve without their own food.
- Lean food is worth full value (Corban, Dec 30: the 50% limit is what makes it lean) and only fills a creature to 50%: alive but still hungry, so it keeps looking, and its own food comes first whenever it finds some. (Corban, Dec 30: instead of a lean-food breeding rule, breeding now needs a creature to be fed: see below.)
- Acorns: grown oaks drop acorns under them, the oaks on the land itself (tree tiles not on sandy ground) and grown oaks you planted. A full oak's acorns are one meal (half a stomach) and fill back over two days; what's left is saved (state.acorns). Scuffinch, Possumbra and Ramtarug eat them; Duskhowl in lean times.
- The card's Eats line adds "lean times: …"; the Now line shows "(lean times)".
- (Dec 30, Corban, revised) Breeding needs a creature at 40% full or more: only then does it pair up and court, and a female lays only at 40% or more (a hungry one holds her clutch until she's fed). Before, condition was half fullness, so a half-starved creature in a habitat it liked laid at the full rate. The card says "Not breeding: too hungry (needs to be 40% full)" or "Will lay eggs once she's fed".
- Lean times (revised the same day): below 35% full a creature looks for its own food and its lean food alike, whichever it finds nearest (above 35%, only its own; hunters still only below 10%). Lean food is full value but only fills it to 35%, under the breeding line, so a flock living on scraps doesn't grow. (Replaces "12 empty spots or below 30%" and the 50% limit.)
- It still remembers 40 empty tiles it searched; it also remembers spots with its lean-times bugs (a tile with only those isn't "empty"), ranked below its own food, at home and while away.
- Tested: 60 Scuffinch on a fresh homebase for 20 days ended with 1–3 left (a fresh homebase has few snails and little cattail for them) and 380–450 bugs; before the breeding rule about 20 were left, mostly young.

## Hinohi, the 2027 starter (Dec 30, in progress)

- Hinohi (from 丁未 hinoto-hitsuji, 2027's yin-fire sheep): anyone who starts a new game in 2027 starts with one. Not a rare catch.
- Look (in progress): a chibi, round, mochi-like sheep in a soft kawaii pixel style (Corban: keep this style, it stands out from the Heroes III look on purpose). Cream fleece, small cocoa-brown face with rosy cheeks, curled brown horns. The fire is subtle: its round pompom tail is a small soft flame, and nothing else burns.
- Standing set done (Dec 30): `public/sprites/hinohi/adult/` (8 directions, still like the other creatures), from PixelLab character 71656571 (made from Corban's pick, take 1: eyes open, plum blossom on its right). Not in species.jsx yet.
- Battle (Dec 30, Corban): a wild Hinohi shows the curled-up pose (take A, which already faces south-west) as `adult/battle-south-west.png`; your own Hinohi shows its standing north-east. Any species can now have its own battle pose: `battlePose:["south-west"]` in species.jsx and a `<stage>/battle-<dir>.png`.
- Poses: a standing set in 8 directions for walking (south first, then the others from it as one PixelLab character); the curled-up sleeping pose for battle (south-west and north-east only, a new per-species battle-pose option) and for sleeping at home.
- Type: Fire only (Corban, Dec 30).
- Moves (Dec 30, Corban): Bump and Ram (shared Normal moves); Ember (elemental 25, may burn 15%) and Roast (elemental 60, may burn 20%), new shared Fire moves any Fire creature can be given (Roast is a medium move between Ember and Flintback's Flint Flash); and its own Kotatsu (makes the foe drowsy, 80%) and Hatsuhinode 初日の出 (the year's first sunrise: elemental 100, and it shakes off one of its own bad statuses). Learning levels with the life stages. Whether Flintback also learns Ember or Roast: not decided.
- Life stages and habits: later.

## Look and feel ideas for later (saved Dec 15)

Not scheduled: the game's structure comes first.

- **HD-2D look (from a video Corban shared, in the style of Octopath Traveler):** a low, tilted 3D camera over a flat ground plane, with every sprite (creatures, player, rocks, each grass tuft) standing upright facing the camera; hundreds of separate grass sprites that sway and part as you walk through, kicking up a few particles; a sun light with sprites casting real shadows; soft cloud shadows drifting across the ground; tilt-shift blur at the top and bottom of the screen so it reads as a miniature diorama; vignette, a little bloom, warm yellow-green color grading with blue shadows, and the world fading into darkness at the far edge.
- **The full version** needs a 3D renderer (most likely Three.js, still in the browser on GitHub Pages): a big rewrite of the drawing code, and phone speed with hundreds of creatures and grass needs care.
- **A cheap first step in the current 2D canvas** to see how much of the mood it gives: drifting cloud shadows, a vignette and color grading, and a light tilt-shift blur. Tilting the whole canvas in perspective is possible but makes sprites lean back instead of standing up.
- **Camera tilt without HD-2D (mock-up Dec 17, `docs/concepts/tilt/`):** the SNES "Mode 7" trick: the flat ground is redrawn in perspective row by row (far rows squeezed toward a horizon, near rows bigger), while trees, creatures and you stay upright sprites, scaled by distance and drawn far to near. An in-between tilt (Corban's ask) shows a thin band of sky at the top. A mild tilt keeps the horizon off screen (more depth, things far away get smaller); a strong tilt shows a band of sky with clouds and haze over distant trees. All 2D (a canvas redrawn per row), no 3D engine; costs: the ground needs drawing every frame in perspective, taps and walking need converting between screen and ground, and more of the world is on screen at once.
- **A mathematical 2D world: No Man's Sky meets Noita (saved Dec 17).** Everything past what's built from real map data generated from seeds (the same place builds the same way for every player, and nothing has to be stored), and the ground itself simulated as material: water flows and pools, fire spreads through dry grass, mud dries, digging and burrowing creatures change the land, kudzu really swallows a tree. Homebase already has the start of it (land succession, plants spreading, creature paths). The hard parts: simulating only near the player and catching up the rest (as the homebase already does while you're away), how many cells a phone can update each frame, and a shared world that has to simulate the same for everyone or run on a server.
