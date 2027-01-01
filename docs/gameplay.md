# How the game works

The game has four maps and six phases. The first map, the Campina, has a ranch, a bandstand, a lagoon, a marsh, a quarry and the stone circle of the last fight, and is the place of the first three phases. The Praia do Cajueiro is the place of the fourth, and the Sertão em Brasa of the fifth. The last one is a single fight, inside the Coração do Cajueiro. Who plays is a swordswoman, an archer of the ice, a vampire maid, a mage of the eclipse or a mage of the bonfire, who runs, rolls and fights through it while the camera follows. They train with three dummies at the ranch, one of which strikes back. A dummy does not fill the strongest move: neither a blow on it does, nor the cape of the Maga da Fogueira when it holds its blow. Its blows take health, which returns after a while without being hit: up to half in the field, and all of it at the ranch. One enemy in ten leaves a heart on the ground for 20 seconds, and the first wounded person who passes over it gets 25 of health. Without health they fall, and come back by the campfire, as "Falling and coming back" tells. The cashews of the wild trees are alive: they fall when somebody passes, wake up and attack. The ripe ones leap and the green ones throw nuts, always where a mark on the ground warns, and nobody follows them into the ranch. The dark ones, with a lit fuse, are bombs: they run to somebody, stop beside them, swell for a moment and blow up. Four mini bosses, each with a body of its own, guard side trails: the Caju de Pedra by the quarry, the Caju do Brejo west of the marsh, the Caju Dourado on the way from the quarry to the stone circle, and the Rainha Maturi by the lagoon. Nothing pushes or lifts them, with half of their health they roar and get faster, and they stay down until the phase ends. After the four trees are free and the ritual ends, the Cajuzão, the king of the cashews, grows in the ancient tree behind the stone circle and falls into it as soon as somebody enters. He never comes back.

## The maps

### The Campina

Every place has a reason to be there, and the trails join them, so nobody has to walk through the woods.

- **The water** comes out of the rock at the top of a cliff, east of the stone circle, and falls into a pool. The brook passes under the bridge, fills the pool of the marsh, leaves it on the other side and crosses the lagoon, where it turns the wheel of the mill. From the lagoon it goes into the forest and leaves the map. Where a trail crosses it, there are planks. It never stops on the way, and turns from blue to green little by little. Blue water is too deep to walk in. The green pool is shallow, so everybody can cross it, with or without the planks.
- **The marsh** is one field of black mud, wetter near the pool, with moss, reeds, palms and a fallen trunk that is sinking. No grass grows in it.
- **The quarry** is a round floor of dust with three steps of cut stone around it, from the northwest to the east, and grass on the highest one. In the steps there is a hole with the shape of the Caju de Pedra, where he came out. Ladders go up the steps, the hoist stands on the first one and a cart waits on its rails to the southwest. He lives in the middle of the floor, with his tree at the foot of the steps, so all of his fight has open ground, and nothing tall stands to the south, where the camera is.
- **The bandstand** is a place to rest between the brook and the quarry, away from the circle of every mini boss.
- **The ranch** has a fence all around it, with the house, the crop and the yard inside. It has two gates, with thicker posts: one on the main trail and one to the shore of the lagoon. Arrows fly over the fence. Riquinho, a small green bird, flies in a circle north of where everybody arrives and laughs at two cats, one all black and one black and white, who run after him, leap in turns and always miss. The three also live in the villages of the beach and of the backlands. They are only drawn: nobody hits them, and each page has its own moment of the chase. When somebody falls they stop playing and go for the body.
- **The stone circle** keeps all the slabs of the four ways to its middle. The others were lost in groups, near the border.
- **The woods** close where no trail goes. Close to the trails the fields stay open, so no crown hides a fight.

The feet, the paint of the ground, the plants and the small map read the same description of the ground, in `packages/game/src/map`.

### The Praia do Cajueiro

The coast at noon, open to the sea in the north. People arrive in the Vila dos Pescadores, in the east.

- **The sea** closes the north. The pier enters it, between canoes, parasols and rafts with their sails up. Close to the sand the water is shallow and clear.
- **The Mangue** is a field of dark mud, with pools and a bridge of planks. The Caju do Mangue lives there.
- **The Dunas**, in the south, keep some grass among the sand.
- **The Coqueiral**, in the west, is the floor of the last fight, inside a ring of palms. The Rei do Coqueiral waits among the leaves of the tallest one.

### The Sertão em Brasa

The dry land at the end of the day, with cracks in the red earth, cactuses and trees without leaves. People arrive in the Arraial, in the south-west.

- **The Açude**, the only wide water, still has its pier.
- **The Mandacarus** and the **Lajedo** are the places of the Caju Mandacaru and of the Caju do Lajedo.
- **The Cinzas** never stopped burning: fire shows through the cracks of the black ground. It hurts nobody.
- **The Terreiro de Fogo** is the floor of the last fight, between old stones. There the fire is only a faint light, so the marks of the attacks stay clear. The Boitatá sleeps on the great burning rock behind it.

### The Coração do Cajueiro

The inside of the oldest cashew tree: a round and dark floor of 14 meters, with the rings of the years in the wood and enormous roots around it. There is no village, no mini boss and no common cashew.

- **The altar**, in the middle, has five holes, one for each chestnut.
- **The fire**, at the south edge, is where people arrive and where who falls comes back.
- **The Caju Bravo** lives behind the north edge, and never leaves it.

### How the maps are kept

All of them are in the same world, 300 meters apart, so a point is enough to know in which one it is, and the rules never ask for the phase. Each one is a `Land` in `packages/game/src/map/lands`: its water, trails, trees, houses, fences and the places of its bosses. The page draws only the one of the phase. The Campina is ready when a match opens, and the others are made during the eight seconds of rest before them, a piece at a time, so nobody waits.

## The cashews of the trees

Each wild tree holds four of them in the first phase, five in the second and six from the third on, or one or two fewer where the ground has no room. The groups take turns, so about as many fight from far as come close. They all aim ahead of who runs, as the bosses do. The rollers are there from the start, the shields and the thorns come in the second phase, and the healers in the third.

| Cashew | Health | Damage | Speed   | What it does                                                                                         |
| ------ | ------ | ------ | ------- | ---------------------------------------------------------------------------------------------------- |
| Ripe   | 85     | 21     | 3.7 m/s | Leaps on who is up to 4.2 meters away                                                                |
| Green  | 55     | 18     | 3.1 m/s | Throws nuts from up to 8.5 meters, and backs off from who is close                                   |
| Bomb   | 45     | 34     | 5 m/s   | Lights its fuse at 1.7 meters, and blows up 0.7 seconds later                                        |
| Roller | 75     | 25     | 3.4 m/s | Closes into a ball, crosses up to 9.5 meters in a straight way, and then rests for 1.4 seconds       |
| Shield | 110    | 24     | 3.1 m/s | Runs with the shield ahead. It stops 80% of a common blow that comes from the front                  |
| Thorns | 60     | 14     | 3 m/s   | Spits three thorns, one in the middle and then one to each side, which poison who they hit           |
| Healer | 65     | 12     | 3.5 m/s | Gives 35% of their health back to the cashews up to 6 meters from it, or throws a nut if all is well |

The shield is no wall: a strong blow, a blow from the side or from behind, and any blow while it rests go through it whole. It turns slowly, so who goes around it finds its back. A heart over the head shows the healer from far. It warns for 1.1 seconds before it heals, and a strong blow stops it, as it stops any other attack. It never heals a boss, nor twice in a row.

How a group thinks:

- **It surrounds.** Each one walks to a side of its own, away from the friends that are already on the same side, so they close a circle instead of making a line.
- **It cuts the way.** It walks to where a runner is going, and not to where they are.
- **It calls.** Who sees somebody wakes up the ones on the ground up to 9 meters from it.
- **It moves between two throws.** Who fights from far walks to the side for a moment after each throw, always looking at who it fights.
- **It looks for help.** With less than 45% of its health, one of them runs to a healer that is up to 14 meters away.

The blast of a bomb reaches 2.3 meters around it. A roll or a sprint leaves it in time. Who cuts it down before the end gets coins and no blast, and a strong blow puts out the fuse, which has to burn again. A bomb that blows up is gone, gives no coins and does not hurt the other cashews. In the third phase it is faster than a common walk, and only the sprint leaves it behind.

## When a blow lands

A blow lands when its mark on the ground is full, on who is inside it on their own screen. Each page draws the enemies a little in the past, so the server waits until the person sees the blow, at most 0.4 seconds, and only then looks at where they are.

A roll is only a fast step. It takes somebody out of a mark, and protects from nothing on the way. After a blow, nothing else hurts for 0.35 seconds.

## The combo counter

From the second hit in a row on, a counter at the left of the screen shows how many there were, and a bar shows how much is left of the 3 seconds for the next one. Each foe that a blow reaches counts one, dummies too. The combo ends when the bar is empty or when the person takes a blow; a blow that the guard stops does not end it.

The number goes from gray to green at 5 hits, blue at 15, purple at 30 and orange at 50. Each person sees only their own combo, and it changes neither the damage nor the coins. The page counts it from the hits that the server tells.

## The bodies of the bosses

No boss is a cashew that grew. The four of the Campina and their king come from files. The Caju de Pedra is a stone giant with moss on its shoulders, 3 meters tall. The Caju do Brejo is a fat frog of mud under a leaf. The Caju Dourado is a gunman with a hat and a red scarf. The Rainha Maturi floats in a dress of leaves, and the Cajuzão is an old tree of 4.8 meters with a beard, antlers in flower and a red cape. In the second phase they burn and get horns, and in the third they are cold and get crystals. On the beach some of them come back with corals, and in the backlands with horns on fire, and new names.

Four bosses are built in code, in `apps/web/src/scene/enemies/body/made`, from simple shapes that follow the same bones as the others. The Caju-Caranguejo is a crab with the seed of the cashew on its shell, and has two claws bigger than its face. The Caju Mandacaru is a cactus with the hat of an outlaw. The Rei do Coqueiral is as big as the Cajuzão, with a coconut for a head, a crown and a cape of palm leaves. The Boitatá is a snake of fire from an old Brazilian legend. The Caju Bravo, of 9.6 meters, is an old fruit that grew out of the wall: his arms are two roots around the floor, with joints of their own in `rooted-joints.ts`.

Each body bends in its own way: the stone one stomps, the frog hops, the golden one struts. The eyes stay on who plays when the body leans, the cape arrives late, and after an attack the boss bends and breathes hard, which is the time to hit it. A defeated boss falls on its back for a second and a half.

## How the bodies move

The legs of every enemy follow the ground that passes, and not the clock: who is cold walks slowly, who retreats steps backwards, and who stops stands still. The ice holds a body in the middle of what it was doing. A blow makes a common enemy stagger, and the last one throws it over its back.

Who plays looks at the closest enemy that is awake, up to 9 meters away, throws the chest ahead to start a run and leans back to stop. Who is born again gets up where they lie, beside the campfire, and everybody cheers when the Cajuzão falls. Both are only seen: any order ends them at once.

## The attacks of the bosses

Each boss has five attacks or more, and never does the same one twice in a row. It picks one that reaches as far as somebody is, so staying close or far changes the fight. The mark on the ground is a thin red line with the shape of the blow. A light line grows inside it, and the blow lands when it touches the border, which then shines for an instant. The border turns light and thicker while a guard would meet the blow, and it is double when one blow takes 60 of health or more. A charge has one long mark: it is full when the body leaves, and fades behind it. If the ice or the last blow stops an enemy in the middle, what had not landed goes away.

| Boss             | Attacks                                                                                                                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Caju de Pedra    | Three jumps in the same place, each one over more ground; a roll in a straight way; both fists in front and then behind, and at once a roll over who they left dazed; three cracks that run away from it; stones that fall far, with the safe place beside it, and leave three rocks on the ground     |
| Caju do Brejo    | Three leaps after somebody; a slide that comes back by the same way and leaves a trail of mud; three spits of mud, each one aimed again, that stay on the ground; a croak that makes all the mud burst; a spin close to it and then far from it                                                        |
| Caju Dourado     | A leap from very high with a ring after it; three dashes, each one aimed again; rows of coins and then the ways between them; a cross that turns; a board of coins, first one half and then the other                                                                                                  |
| Rainha Maturi    | A straight shot that crosses the field, twice; land mines; a cage of thorns that closes; thorns that sweep like a fan; two rains of nuts; a burst against who is close                                                                                                                                 |
| Cajuzão          | Jumps that shake the middle, the outside and the middle again; two leaps with rings; two runs; four rays that turn around him; two circles of mines; fists in front and then behind; a hail of cashews in a spiral                                                                                     |
| Caju-Caranguejo  | One claw and then the other; three runs, each one aimed again; bubbles around somebody and then on them; three waves that leave it, each one farther; two cuts that cross where somebody is                                                                                                            |
| Caju Mandacaru   | Three lines of needles and then the ways between them; thorns close to it and then far; small cactuses in two circles, the one outside first; one arm in front and the other behind; two rolls with all its thorns                                                                                     |
| Rei do Coqueiral | Two rolls; coconuts that fall far and then closer; a leaf that turns around him; jumps that shake the outside, the middle and farther; roots in six ways and then in the six between them; two circles of mines; three leaps                                                                           |
| Boitatá          | Fire from one side to the other; three runs across the yard; rings that close from the outside; embers that fall along the way of a snake; the light of its eyes, ahead and then to both sides; five rays and then the five between them; a dive on somebody, with six flames that fall around it      |
| Caju Bravo       | In gold, as the Cajuzão: a fist and the ring around it, roots along a way, five rays that turn, a hail of cashews. In green, as the Rei do Coqueiral: coconuts, an arm across the whole floor, roots in six ways, mines. In red, as the Boitatá: fire, rings that close, embers, the light of his eyes |

| Boss             | Health | Damage | Speed   |
| ---------------- | ------ | ------ | ------- |
| Caju de Pedra    | 560    | 36     | 2.8 m/s |
| Caju do Brejo    | 460    | 26     | 3.9 m/s |
| Caju Dourado     | 500    | 32     | 3.6 m/s |
| Rainha Maturi    | 420    | 26     | 3.1 m/s |
| Cajuzão          | 1150   | 40     | 3.4 m/s |
| Caju-Caranguejo  | 480    | 29     | 3.8 m/s |
| Caju Mandacaru   | 540    | 32     | 2.9 m/s |
| Rei do Coqueiral | 1200   | 40     | 3.2 m/s |
| Boitatá          | 1250   | 40     | 3.9 m/s |
| Caju Bravo       | 1700   | 40     | Rooted  |

How a boss thinks:

- **It attacks in a row.** Two attacks come one after the other before it rests, and three from the third phase on. When it is angry, there is one more. Each one still has its own mark. The rest, when it bends and breathes hard, is the time to hit it.
- **It aims ahead.** The mark goes to where somebody is running to, up to 4 meters ahead of them. Who goes on in the same way gets hit, and who stops or turns when the mark shows up leaves it.
- **It closes the distance.** It runs one and a half times faster after who is more than 6 meters away. Only the sprint always leaves it behind.
- **It chooses.** The more people an attack would catch, the more often it comes. None is ever left out, so nobody knows the next one.
- **It does not forget who is far.** One in three attacks goes to the person who is farthest, among the ones that it can reach, and the others go to who is closest.

## The rocks and the great wave of the Caju de Pedra

The three stones that stay after his rain are in the way of everybody, him too. There are never more than four: another one breaks the oldest. If he rolls into one, it breaks, the roll ends there and he sees stars for 2 seconds. They do not go away with time, only when they break, or when the fight ends.

With half of his health comes his great moment. He leaps to the middle of his place, what was on the ground breaks, and three new rocks fall 7 meters around him, no matter how many people are there. Then he gathers strength for almost 5 seconds, or 4 from the second phase on, and a wave runs over the whole circle of the fight. Who has a rock between them and him is safe, and two people fit behind each one. It takes 80% of all the health of anybody else, and 90% from the second phase on, so it never kills who is whole. A roll or a guard at the right moment also avoids it, as any other blow.

- **The ground tells where it is safe.** The mark covers the whole place, except behind each rock. That clean part is exactly where the wave does not hurt.
- **Nobody can prevent it.** Nothing hurts him from the leap to the wave, and before the first one no blow takes his last point of health.
- **It has a price.** The wave breaks the rocks, and he is tired for 4 seconds: he does nothing, and every blow takes half as much again.
- **It comes back.** After he rests he fights for 20 seconds, and it is time for another one, for as long as the fight lasts.

## The mud and the great moment of the Caju do Brejo

Each spit leaves a pool where it lands, and the slide leaves three along its way. A pool stays for 12 seconds. Who is on it is poisoned for as long as they stay and 4 seconds more, and a roll passes over it without harm. There are never more than six: another one dries the oldest, and all of them go away with him.

When he croaks, every pool gets a mark bigger than itself, and 1 second later they all burst together, hurt, poison and disappear. After the first phase this comes a little faster. He croaks at once when a spit poisoned somebody. Who was already poisoned when it bursts also loses a tenth of the most health that they can have. This happens up to three times, the bar of health shows what is gone, and all of it comes back when he falls.

With half of his health comes his great moment: five leaps, each onto the next person of the group, and each one leaves a pool. Then the longest croak, and everything bursts.

- **The ground tells where it hurts.** The thin red line of a pool is exactly where the poison begins, and it breaks in pieces when the pool is about to dry. The mark of a spit or of a leap is as big as the pool that it leaves.
- **Nobody can prevent it.** Nothing hurts him from the first leap to the burst, and before the first one no blow takes his last point of health.
- **It has a price.** He falls on his back for 4 seconds: he does nothing, and every blow takes half as much again.
- **It comes back**, 20 seconds after he gets up, for as long as the fight lasts.

## What the bosses leave on a body

One or two special attacks of each boss, and three of the Cajuzão, leave something on who they hurt. A guard, or being out of the mark, avoids both. Only one lasts at a time, and after it nobody gets another for 2.5 seconds, so no boss holds somebody until the end.

| Effect     | From                                                                                                                | Lasts | What it does                                                                                              | On the body                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Atordoada  | Both fists of the Caju de Pedra or of the Cajuzão, the coconuts of the Rei do Coqueiral and the eyes of the Boitatá | 2.4 s | Walks at 45% of the pace, without the sprint. The roll and the skills still work                          | Stars over the head, and a dizzy walk                             |
| Envenenada | The mud of the Caju do Brejo, and the needles of the Caju Mandacaru                                                 | 4 s   | Takes 2 of health every half second, and always leaves 1. Staying on the mud renews it                    | Green, with bubbles                                               |
| Sangrando  | The fan of thorns of the Rainha Maturi, the dashes of the Caju Dourado and the claws of the Caju-Caranguejo         | 4 s   | Takes health every half second: 1 from who stops or walks slowly, 3 from who runs, and always leaves 1    | Falling drops, red stains behind it, and a red flash at each beat |
| Virou ouro | The leap of the Caju Dourado, and the rays of the Cajuzão                                                           | 1.1 s | Nobody moves, and nothing else hurts                                                                      | A statue of gold                                                  |
| Enraizada  | The cage of the Rainha Maturi, the small cactuses of the Caju Mandacaru and the roots of the Rei do Coqueiral       | 1.4 s | The feet stay, without the roll, the dash or the leap. The arms still fight, and a guard tears the thorns | Roots with thorns around the legs                                 |
| Congelada  | The hail of the Cajuzão, and the waves of the Caju-Caranguejo                                                       | 1.1 s | As the gold                                                                                               | A block of ice                                                    |

Everybody in the match sees them. Over the health, a plate takes the place of the name and says which one it is and how much is left, and the buttons of what the body cannot do get dark.

A mine waits on the ground for 9 seconds. It gets ready in 0.9 seconds, and after that who comes within 1.6 meters lights it: its mark fills in 0.6 seconds, and it blows up over 2.1 meters. One that nobody touched blows up by itself. All of them go away when their owner is defeated.

## The circle of a boss

A boss fights inside a circle of 22 meters around its place. While the fight lasts, a purple line on the ground shows it. The boss goes after anybody inside the line, and gives up as soon as nobody is there, or when the last one enters the ranch or falls. Then it walks back and gets 15% of its health back per second, unless somebody of the match is on the ground: then it keeps its wounds, and for 20 seconds more after the last one stands again, so there is time to run back from the village and going there does not undo the fight. While it heals, the line is green, a plate over the boss says "Recuperando vida", and so does its health at the top of the screen, also for who no longer sees the boss. Who enters the circle again and comes within its sight brings it back to the fight.

A common cashew has no line. It forgets who is 18 meters from it, or 22 from its tree.

## The goal

A match has six phases, and the last one is only the end of the story, told below. The other five are alike. In each one the four mini bosses fall first, in any order, their trees are freed, and the ritual of the altar calls the last boss: the Cajuzão in the first three, the Rei do Coqueiral on the beach and the Boitatá in the backlands. Eight seconds later everybody goes back to the ranch, or to the village of the next map, with full health, and the next phase begins: from the green Campina do Orvalho to the dry Campina do Poente and to the Campina do Luar, at night. In these three the ground and the trails are the same, but the light, the colors, the names and the horns or crystals of the cashews change, and there are more cashews in the trees. All the enemies get stronger: in the second phase 40% more health, 20% more damage and 8% more speed, in the third 75%, 40% and 15%, in the fourth 100%, 50% and 15%, and in the fifth 130%, 60% and 15%. Then come the Praia do Cajueiro and the Sertão em Brasa, each with a map, a new mini boss and a last boss of its own. They also get stronger with each person in the match, as the next table shows. The match is won when the last tree grows, after the Caju Bravo falls. A mini boss that fell stays down until the end of the phase. Under the health, the page shows who is missing and how far the next one is, starting with the weakest, or the tree or the altar that comes before it; a golden arrow around who plays and a diamond on the map point to it. Ten seconds after somebody plants his chestnut, the results open: the damage, the enemies and the falls of each person, and the coins that they received. The damage is only the health that enemies lost, so the dummies do not count. "Jogar de novo" starts another match for who is alone, and takes a group back to its room, where nobody is ready and each one may choose another hero. Anybody may ask for it, and who is still reading keeps the results open. Closing them leaves the person in the meadow, where nothing hurts anymore.

| People | Health of a boss | Health of a cashew | Damage    |
| ------ | ---------------- | ------------------ | --------- |
| 1      | The usual        | The usual          | The usual |
| 2      | 60% more         | 25% more           | 5% more   |
| 3      | 120% more        | 50% more           | 10% more  |
| 4      | 180% more        | 75% more           | 15% more  |

This changes as soon as somebody enters or leaves, and each enemy keeps the share of the health that it had. Who loses the connection counts while their place is kept. The coins are the same.

Who opens the game for the first time also learns seven steps at the ranch, one at a time: walk, sprint, hit, roll, guard, use a special blow and leave for the first boss. Doing something teaches it, in any order. Who plays with the fingers has only one speed, and no step about the sprint. With keys, a small plate over the skills always shows the Shift, and lights up while it works. "Pular dicas" skips the rest, and the account remembers it.

### The five chestnuts

The last boss of each phase leaves a chestnut when it falls. The group keeps it until the end, and the row under the goal shows the ones that it has, each one with its color. They are never lost, not even with a phase that starts again: the match knows them by the phase that it is in. The old tree of each map only shines and calls the last boss.

In the eight seconds of rest nobody presses anything. When the next phase is in the same map, the chestnut shines and the day passes in front of everybody. When it is in another one, Riquinho takes the chestnut and flies away with the two cats behind him. After the Boitatá, he goes into the hole of a trunk.

### The last phase

| Stage  | What happens                                                                                         | How long                  |
| ------ | ---------------------------------------------------------------------------------------------------- | ------------------------- |
| Altar  | Somebody comes up to 2.6 meters from the middle, and the five chestnuts go in, each with its color   | 6.9 s after they arrive   |
| Waking | Everything goes dark, two eyes open, the roots around the floor are his arms, and his name appears   | 6.5 s, and nobody is hurt |
| Fight  | Three parts, at the whole health, at two thirds and at one third, each with four attacks and a color | Until he falls            |
| Seed   | He shrinks to a chestnut, which flies to the altar and waits for somebody to come and plant it       | 3.2 to 16 s               |
| Bloom  | The sun comes in, a cashew tree in flower grows, and Riquinho and the cats arrive                    | 10 s                      |

Who falls comes back by the fire. When everybody falls, only the fight starts again, from the waking, with the chestnuts in their places. When he falls, who was on the ground stands up without spending a rebirth. The rules and the numbers are in `packages/game/src/finale`, and what everybody sees is in `apps/web/src/scene/finale`.

## The bound trees and the ritual

Each map is one single cashew tree, joined by its roots under the ground. The four mini bosses hold its strength, and without it the last boss does not wake up. The altar is the heart of the tree.

- **The bound tree.** Beside each mini boss stands a small cashew tree without leaves, inside a bark with the face of the boss: stone, dry mud, gold, thorns, the shell of a crab or a cactus. While the boss lives, a blow on it only makes it shine.
- **The bark breaks** after its boss falls. It loses its light, gets its first crack, and each blow opens it more, until it bursts. One person takes about 4 seconds with any hero, because a blow counts for the time since the last one of that person. Friends together are faster. A bark gives no coins, no strength for the strongest move and no combo, and wounds, fire and bats do nothing to it.
- **The tree blooms** at once and stays like this until the phase ends. A golden line of light runs over the ground from it to the altar, and lights one quarter of the sun there. So everybody counts the missing ones by looking.
- **The ritual.** With the four quarters, the sun pulses, a light rises from it, and the goal, the arrow and the map point there. The whole group on the sun takes 5 seconds, and 15 when somebody is missing. Who is on the ground counts as missing. When nobody is on it, it starts again from nothing.
- **The guests.** From the second phase on, common cashews fall around the altar during the ritual, one second after it starts and then every 5 seconds: 2 at the same time for who is alone, and 4, 6 and 8 for two, three and four people. They give no coins.
- **The last boss wakes up.** The light leaves the altar and runs to the great tree, which trembles and loses leaves for 3.6 seconds while the camera shows it. Then the boss appears and falls.

A lost phase brings the four barks back, with their bosses. The rules are in `packages/game/src/ritual`, and the drawings in `apps/web/src/scene/ritual`.

## Falling and coming back

Who falls is taken by the two cats and Riquinho to the campfire of the village where everybody starts. One second after the fall they appear beside the body, pull it along the ground, and three seconds later it lies beside the fire. There is only one of each, so they take one person at a time, from who fell first, and the others wait where they fell.

- **With friends**, one of them goes back to the village and stays beside who lies there for 5 seconds. A wound starts the time again. Who is beside two bodies helps the one who fell first, and two friends may help two people at the same time. Who was helped stands right there.
- **Alone**, who falls stands as soon as the cats lay them beside the fire. Who stays alone after the friends leave does the same.
- **Three returns** in each phase, of the whole group together.
- **Each return takes 10 of the most health**, counting only the falls of that person: 90, 80 and then 70, or 65, 55 and 45 for the Maga do Eclipse, and 70, 60 and 50 for the Maga da Fogueira. The lost part of the bar has purple lines, and nothing fills it until the next phase.
- **Nothing hurts** who has just stood up for 2 seconds.

While they are on the ground, a person watches the friends. First they see the cats take the body, and then the screen, the small map and the sounds follow a friend who stands. The left and the right, in any control, or the arrows on the screen change to another friend. When that friend falls, the next one takes the place. The server only sends what is around the watched friend to who is on the ground.

The suns under the goal tell how many returns are left. When somebody falls, everybody reads their name in the middle of the screen, the goal and the arrow point to the campfire, and the face of that friend turns gray. A light over the body beside the fire is seen from far away, with the circle where the friend has to stay and a ring that fills with their time.

**The phase is lost** when everybody is on the ground, or when who plays alone falls without any return left. Four seconds later it starts again from nothing: all the bosses and the barks of their trees are back, and the coins and the blessings of that phase are gone. What came from the other phases stays, and so does what is in the account. The three returns and the most health are whole again, as in a new phase. If the last boss falls in those four seconds, the phase is won.

Leaving the match and coming back is not a way to stand up or to heal: the server remembers who was on the ground, their health, their returns and their coins until the phase ends. The coins of a phase are paid once to each account, also with two windows open. The room waits up to two minutes for who is opening the page again, even when everybody else already left. The rules and the numbers are in `packages/game/src/rebirth`.

## The blessings

Each boss that falls offers two blessings to each person of the match, wherever they are, and each one keeps one of the two until the match ends. A fall and a new phase take nothing away, but a phase that is lost takes the ones of that phase. The same one again makes it stronger, up to the fifth level. The Caju Bravo offers none, because nobody is left to fight.

The blessings come in pairs that do something alike. Who takes one side of a pair never sees the other one again in that match. So a choice is either the two sides of a new pair or two blessings that the person already has, and one comes alone only when nothing else may get stronger.

| One side           | What each level gives                                                            | The other side     | What each level gives                                                                            |
| ------------------ | -------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------ |
| Trovão do Sertão   | Each tenth blow that hits calls a lightning of 8, also on who is 2.6 meters away | Brasa de São João  | Who takes a blow burns for 3 seconds, and loses 1 of health each half second                     |
| Fúria do Mandacaru | 7% more damage in every blow                                                     | Casca de Aroeira   | 5% less damage from every blow                                                                   |
| Vento da Campina   | 4% more speed, walking and sprinting                                             | Fôlego de Vaqueiro | The stamina comes back 15% faster                                                                |
| Mãos de Rendeira   | The waits of the skills are 5% shorter                                           | Seiva de Umbuzeiro | 2 of health for each enemy who takes the last blow                                               |
| Passo Leve         | The roll goes 6% farther, in the same time                                       | Gibão de Couro     | Takes one whole blow each 90 seconds at the first level, and 10 seconds sooner at each other one |
| Café Coado         | Each heart heals 5 more of who takes it                                          | Colheita Farta     | 2% more chance of a heart from each enemy who takes the last blow                                |

The match does not stop for the choice, and the choice has no end: it waits at the left of the screen, over what the person already has, so the middle stays free for the fight. On a phone it takes the corner of the goal. Another boss only puts one more behind it. The keys 1 and 2, a click, a touch and the cross of a gamepad choose. The cross does not walk meanwhile, and the stick does.

The ones that somebody has are over their name, one in each line: the drawing, one or two words and what it gives now, such as "Dano +21%". The yellow ring around the drawing fills with the level. In a short window they take two columns. While there is a choice only the rings stay, and so it is on a phone held sideways. On a phone held upright they are at the left, over the skills, and leave while there is a choice or a lesson. A very short phone has room only for the rings.

The fire and the lightning are blows too, so the fury changes them, but they light no other fire, call no other lightning and fill no power. The jerkin is the last thing in front of the body: what a guard or a barrier already takes whole does not spend it. It is ready again after a fall. The server draws the two, keeps them and refuses any other one. Who enters in the middle of a match, or opens the page again, chooses once for each boss that already fell. The rules and all the numbers are in `packages/game/src/blessings`.

## The stamina

The yellow bar under the health is the stamina. It holds 150 for who fights up close, the swordswoman and Margot, and 120 for who fights from far, the archer and both mages. A roll takes 30, a skill 18, and the guard or the leap of the archer 15. Attacks, the sprint and the strongest move take nothing. It starts to come back 0.7 seconds after the last move that took from it, 30 per second, also in the middle of a fight. So five rolls in a row are possible up close and four from far, and after them one in less than two seconds. A button without enough stamina gets dark, and does nothing until there is enough.

## The coins

Each enemy that is defeated gives coins to everybody who is in the match, whoever gave the last blow. They do not have to be picked up. The number rises from the enemy, and the total is under the goal of the match and at the top of the screens before it.

| Defeated         | Phase 1 | Phase 2 | Phase 3 | Phase 4 | Phase 5 | Phase 6 |
| ---------------- | ------- | ------- | ------- | ------- | ------- | ------- |
| Ripe cashew      | 2       | 4       | 6       | 8       | 10      | -       |
| Green cashew     | 3       | 6       | 9       | 12      | 15      | -       |
| Bomb             | 4       | 8       | 12      | 16      | 20      | -       |
| Roller           | 4       | 8       | 12      | 16      | 20      | -       |
| Thorns           | 4       | 8       | 12      | 16      | 20      | -       |
| Shield           | 5       | 10      | 15      | 20      | 25      | -       |
| Healer           | 6       | 12      | 18      | 24      | 30      | -       |
| Caju do Brejo    | 25      | 50      | 75      | 100     | -       | -       |
| Caju de Pedra    | 30      | 60      | 90      | -       | 150     | -       |
| Rainha Maturi    | 30      | 60      | 90      | 120     | 150     | -       |
| Caju-Caranguejo  | -       | -       | -       | 140     | -       | -       |
| Caju Dourado     | 40      | 80      | 120     | 160     | 200     | -       |
| Caju Mandacaru   | -       | -       | -       | -       | 200     | -       |
| Cajuzão          | 100     | 200     | 300     | -       | -       | -       |
| Rei do Coqueiral | -       | -       | -       | 440     | -       | -       |
| Boitatá          | -       | -       | -       | -       | 650     | -       |
| Caju Bravo       | -       | -       | -       | -       | -       | 900     |

Who fell or lost the connection for a moment receives them too. The coins of a phase wait beside the total, as "+45", and enter the account only when its last boss falls. Until then they are lost with the phase, or with who leaves the match, and the menu says so over "Sair da partida". Opening the page again in the same match keeps them. The server decides how many, and writes the ones that were paid in the account four times per second.

## The upgrades

"Melhorias", in the screens before a match, sells better moves for coins. Each hero has their own levels, and each of the five moves goes from level 0 to 5, one after the other. The roll has none.

| Level | Coins | Coins of the strongest move | Damage | Wait |
| ----- | ----- | --------------------------- | ------ | ---- |
| 1     | 60    | 90                          | +10%   | -6%  |
| 2     | 120   | 180                         | +20%   | -12% |
| 3     | 240   | 360                         | +30%   | -18% |
| 4     | 400   | 600                         | +40%   | -24% |
| 5     | 600   | 900                         | +50%   | -30% |

The attack and the strongest move have no wait, so they only win damage. What the Maga da Fogueira gives to her friends, health or protection, grows with the same share as the damage. The strongest one still fills with the usual damage of the blows, so no level fills it sooner. A match uses the levels that the person had when they entered it. A match that is won gives around 1,500 coins.

## The shop

"Loja", in the screens before a match, sells clothes and a drink for coins.

| For sale          | For             | Coins |
| ----------------- | --------------- | ----- |
| Noite de São João | The swordswoman | 900   |
| Flor de Mandacaru | The swordswoman | 600   |
| Asa-branca        | The ice archer  | 900   |
| Pitanga           | The ice archer  | 600   |
| Luar do Sertão    | Niri            | 900   |
| Rei do Cangaço    | Niri            | 900   |
| Carcará           | Niri            | 600   |
| Cajuína           | Any hero        | 60    |

The clothes only change how a hero looks, for everybody in the room and in the match. They are bought once, put on at once, and taken off or changed for nothing. Each hero remembers their own. There are none for Margot, for the two mages, for Caetano and for Raizen yet. In a match, everybody keeps the clothes that they came in.

A cajuína gives back 40 of health in the middle of a fight. The bag holds 3, and after one the next waits 20 seconds. It stays closed while nothing hurts and after a fall, so none is wasted. The button is only in the match while there is a drink in the bag.

## The heroes

The page "Heróis" shows who can be played, with the art, the moves and the keys of each one. A press on a face chooses that hero at once, until the match starts, and the account remembers it. In a room, "Trocar herói" opens the same page. The buttons are the same for all, except for the ones that only Niri has, and each hero has other moves behind them:

| Button     | Espadachim    | Arqueira                                                           | Margot                                                                  | Maga do Eclipse                                                      | Maga da Fogueira                                                                     | Niri                                                                                      | Caetano                                                           | Raizen                                                                                            |
| ---------- | ------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Left mouse | Three cuts    | Three shots of ice that make who they hit slow                     | Three blows of a giant axe, which leave who they hit bleeding           | Dardo Astral: darts, also while she walks. The third one is stronger | Fagulha: balls of fire, also while she walks. The third one sets who it hits on fire | Shurikens de Papel: three, five and then seven stars, also while he walks                 | Corte Nobre: four cuts, and the last one goes all around          | Cortes Relâmpago: four cuts of a dagger, and the last one marks who it hits                       |
| Right      | Furacão       | Nevasca: arrows fall together and freeze everybody on a place      | Arremesso: the axe goes and comes back, and leaves who it cuts bleeding | Selo Lunar: a circle that slows and seals who is inside              | Fogueira: a hearth that heals who is close and burns the enemies                     | Borboletas da Morte: twelve butterflies that land on the enemies and blow up              | Raio Branco: a thin ray through everybody, for 15 meters          | Adaga Dimensional: a dagger that marks who it hits or the place where it stops, with five charges |
| Q          | Investida     | Rajada: twenty arrows in one second, which follow the pointer      | Bote: a leap that leaves everybody dizzy, and hurts more who bleeds     | Constelação Abissal: five flames that look for the sealed ones       | Labareda: a tongue of fire along the ground, which hurts more who is on fire         | Sepultamento Branco: sheets close around who he points at, and blow up                    | Prisão de Luz: bars of light that hold who is inside              | Pião de Trovão: grows while the button is held, and goes 5 meters ahead                           |
| E          | Defesa        | Salto Glacial: leaps back and leaves ice that freezes who is close | Revoada: two bats that bite who is close and leave them bleeding        | Ruptura Umbral: slides away and leaves a hole that pulls enemies     | Manto de Brasas: covers the friends around her, and the cape takes the blows         | Dança das Folhas: he is a swarm of sheets that nothing hits, and cuts who he goes through | Passo Relâmpago: gone and back 8 meters ahead, with three charges | Salto Dimensional: appears at a mark, or behind who has it                                        |
| R          | Espada do Céu | Flecha Polar: a wide arrow that hurts 1.6 times more the frozen    | Noite da Morcega: a blow all around, and then a night that heals        | Eclipse Total: a beam through everybody, which breaks the seals      | Meteoro de Lava: a rock from the sky, which leaves lava on the ground                | Oceano de Selos: the ground is a sea of sheets that blow up without a stop                | Liberação Suprema: opens the Jardim do Imperador                  | Ascensão do Deus do Trovão: a supreme form with other moves                                       |

The archer shoots while walking, a little slower than a run. An arrow of who walks leaves its way a little and takes 20% less health. Who stands still shoots straight and takes 20% more, and the arrow leaves a wider light.

She fights from far, so her arrows take less health in each second than the swords do. She has no guard: she leaves with a leap or a roll.

The archer controls the place instead of hurting more. Who is cold walks at half of the speed and rests for longer, and who is frozen does nothing: 2.5 seconds with the Nevasca and 1.4 with the Salto Glacial. Common blows do not break the ice. It never holds a boss, which only gets cold: 4 seconds with the Nevasca and 3 with the Salto Glacial. So a boss goes on with its attack, and the Flecha Polar does not hurt it more.

Margot fights up close with a giant axe. She holds it with both hands, and rests it on her shoulder when she stands and runs. It is almost as long as she is tall, but only the numbers below say how far it reaches. These are her numbers without upgrades:

| Move             | Damage                        | Wait                     | More                                                                                  |
| ---------------- | ----------------------------- | ------------------------ | ------------------------------------------------------------------------------------- |
| Atacar           | 16, 17 and 33                 | None                     | Every blow leaves who it hits bleeding                                                |
| Arremesso        | 20 on the way out and 20 back | 8 s                      | It flies for 7.5 meters and leaves who it cuts bleeding                               |
| Bote             | 32, or 40 in who bleeds       | 7 s                      | Who is under it stays dizzy for 0.8 seconds. A boss does not. The wound goes on       |
| Revoada          | 3 for each bite, up to 36     | 14 s                     | Two bats for 6 seconds, up to 5 meters from her. Each bite leaves its victim bleeding |
| Noite da Morcega | 50 around her                 | Fills with 200 of damage | A night of 8 seconds, which lets her call the bats again at once                      |

Who bleeds loses 4 of health per second for 4 seconds. Another wound only starts the time again, and there is one for each enemy, also with four Margots in the room. The blood does not fill the strongest move.

While the axe is in the air her hands are empty, so for less than a second she can only run, roll and call the bats. The axe comes back to where she is, not to where she threw it. The bites fill the strongest move. Who calls the bats again sends the last two away, so nobody has more than two.

The Noite da Morcega gives back 10 of health, and 5 more for each enemy that it hits, up to 20. While it lasts:

- The bats and the blood hurt twice as much. Nothing else does.
- All her blows, the bats and the blood give back 15% of the health that they take.
- One night gives back up to 25 of health, together with the opening.
- Nothing fills the next one before it ends.

A thread of blood leaves each enemy that heals her, and the number shows when it arrives.

The Maga do Eclipse fights from far. She puts a seal on the enemies, and the other moves look for the seals. She hurts more than the other heroes and has 75 of health, while they have 100. These are her numbers without upgrades:

| Move                | Damage                                                      | Wait | More                                                                                                                                                                                                                 |
| ------------------- | ----------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dardo Astral        | 12, 12 and 20                                               | None | One each 0.35 seconds. The third one also takes 6 from who is up to 1.2 meters from where it hits. It breaks the shards of the seal                                                                                  |
| Selo Lunar          | 14 for a shard, or 8, 12, 16 and 24 in a boss               | 8 s  | A circle of 3 meters, up to 10 meters from her. It closes in 0.25 seconds, stays for 2, and who is inside walks at 70% of the speed                                                                                  |
| Constelação Abissal | 18 for each of five flames, and 3 for each drop of the fire | 6 s  | The flames share the sealed ones that she sees, up to 12 meters away, and one alone gets all five. With no seal, they open in a narrow fan. Who is hit burns for 1.5 seconds, once each 0.5                          |
| Ruptura Umbral      | 6 in each of four beats, and 12 when it implodes            | 6 s  | A slide of 4.6 meters. It leaves a hole of 2.5 meters for 2 seconds, which pulls everybody but the bosses and then implodes. Nothing hurts her in the first 0.18 seconds. Standing still, she goes back from the aim |
| Eclipse Total       | 32 in each of six blows, and 90 for each seal               | 45 s | A beam of 16 meters by 2.6, which goes through enemies and stops at the first thing that is solid                                                                                                                    |

The darts and the flames leave the sphere of the scepter, wherever the hand is, and the beam leaves the open left hand. That is only the drawing: the server throws every shot from the middle of the body.

`packages/game/src/balance` measures the heroes against the same boss, which stands still and does not strike back, for 30 and 60 seconds. The Maga do Eclipse has to stay between 10% and 30% over the average of the swordswoman, the archer and Margot. The swordswoman, who fights up close, may hurt more than she does, up to 15%. The guard of the swordswoman is not in that number, because it needs a blow to answer.

A seal lasts for 4 seconds, and each circle seals the same enemy only once. There is one seal for each enemy, whoever put it there.

A seal puts shards around the feet of who has it: one in a common enemy, which breaks from any side, and four in a boss, one on each side of the world. A dart breaks the shard of the side that it comes from, so the mage walks around a boss to break them all, and each one hurts more than the one before. The flames and the eclipse still find the seal after its shards are gone, and a new circle brings them back.

Another flame only starts the time of the fire again, and there is one fire for each enemy.

The Eclipse Total is the only strongest move that time makes ready, and not the blows. For the first 0.8 seconds she still aims, and a mark on the ground shows the exact width of the beam. Then the beam does not turn anymore. A sealed enemy that it touches carries a small eclipse, and all of them break together, once, when she closes the hand. She cannot walk during it, and blows still hurt her.

The Maga da Fogueira takes care of the group. She hurts less than the other heroes and has 80 of health. These are her numbers without upgrades:

| Move            | Damage                                                                   | For her and her friends          | Wait           | More                                                                                                                 |
| --------------- | ------------------------------------------------------------------------ | -------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------- |
| Fagulha         | 7, 7 and 11                                                              |                                  | None           | One each 0.4 seconds, also while she walks. The third one leaves a fire that takes 3 each half second, for 3 seconds |
| Fogueira        | 4 in each of eight beats                                                 | 3 of health in each beat         | 12 s           | A circle of 3 meters, up to 10 meters from her, for 4 seconds                                                        |
| Labareda        | 24, or 36 in who is on fire                                              |                                  | 6 s            | It runs for 9 meters and leaves fire on who it hits                                                                  |
| Manto de Brasas |                                                                          | Takes 25 of damage from each one | 12 s           | Up to 6 meters from her, for 4 seconds. Who strikes a covered person catches fire                                    |
| Meteoro de Lava | From 110 in the middle to 55 at the border, and 6 in each of eight drops |                                  | Fills with 400 | A circle of 4 meters, up to 12 meters from her. The lava stays for 4 seconds                                         |

Two hearths in the same place do not add up, and neither do two capes: the stronger one stays. The health that she gives, and the damage that her cape takes, fill the strongest move by half, and are the number "Cura e escudo" of the results. Her fire never hurts a friend.

In `packages/game/src/balance` she stays under the average of the swordswoman, the archer and Margot, and over 65% of it, because the health and the cape are what she brings to a fight.

On the ground, what is hers has a border of gold: a wreath of leaves and green crosses where it heals, and black rock where it hurts. The red marks are always of the enemies, and no mark of a friend covers them.

Niri, the Anjo de Papel, is made of paper, and his own body is the weapon: he folds stars, butterflies, copies of himself and wings out of it. He has 100 of health. He has more moves than the others, so with him F and C are moves: the drink is on G and the chat is on Y. These are his numbers without upgrades:

| Move                | Button     | Damage                            | Wait                     | More                                                                                                                                       |
| ------------------- | ---------- | --------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Shurikens de Papel  | Left mouse | 6 for each star                   | None                     | Three stars, then five, then seven, also while he walks or flies. The three throws take 1.46 seconds                                       |
| Borboletas da Morte | Right      | 10 for each one                   | 7 s                      | Twelve of them go after who is up to 14 meters away, each one after somebody else. They stay on the body and blow up 2 seconds later       |
| Sepultamento Branco | Q          | 100                               | 10 s                     | Holds who is up to 12 meters away for 3 seconds, and then blows up, also on who is up to 2 meters away. A boss only walks slower inside it |
| Dança das Folhas    | E          | 15 for each cut                   | 9 s                      | 2.5 seconds in which nothing hits him and he goes through everybody, with a cut each 0.5 seconds. An attack brings him back sooner         |
| Clone Explosivo     | F          | 60 for each clone                 | 13 s                     | Three of them run to the enemies and blow up when they get there                                                                           |
| Asas do Anjo        | Shift held | None                              | None                     | Flies over walls, water and enemies at 10 meters per second, and spends 24 of stamina each second. Every other move still works            |
| Papel Bombardeiro   | C          | 25 for each sheet                 | None                     | Up to 20 sheets, for 30 seconds, on the ground, on a wall or on somebody. The next one takes the place of the oldest                       |
| Detonação           | V          | The one of the sheets             | None                     | All of them at once. One that blows up also lights the ones beside it                                                                      |
| Oceano de Selos     | R          | 10 for each blast, 200 at the end | Fills with 900 of damage | 20 meters all around, for 10 seconds, with 5 blasts in each one. Who is on it walks 70% slower, and he flies for nothing                   |

A touch screen has no key to hold, so there he has a button that opens the wings and closes them. Flying protects him from nothing. When the stamina is over, or when he lets go over water or a wall, he glides back to the last place where he could stand.

**The body of origami.** Each time that he loses 10 of health, three butterflies leave the wound, go to the closest enemy and take 12 each. A blow that would make him fall turns him into a swarm instead: for 3 seconds nothing hits him, he goes where he wants, and he comes back with 35% of the health. It happens again only after 2 minutes, and a rebirth does not make it sooner.

The upgrades of the shop have five moves, and he has more: the clones grow with the right button, the sheets with the attack, and the butterflies of his body with E.

He is strong on purpose. In `packages/game/src/balance` he stays between 1.3 and 2.2 times the strongest of the others, except Caetano and Raizen.

The page flies its own person ahead of the server, from the same rules. The server still decides who was hit. What he leaves around is drawn in `apps/web/src/scene/paper`, and the wings and the swarm are a part of his body, so the friends who hide the effects of the team still see where he is.

Caetano is a swordsman whose katana lets go of a thousand pink cherry petals. The moves call them leaves. He has 100 of health, and no guard: he is safe while he steps, and each roll leaves something behind. What his buttons do depends on his stage, and the buttons change their name and picture with it. V goes from one stage to the next, at most once each 2 seconds, and a plate over the skills shows the transformation and how much is left of it. These are his numbers without upgrades:

| Stage               | Move                 | Button     | Damage                       | Wait                    | More                                                                                  |
| ------------------- | -------------------- | ---------- | ---------------------------- | ----------------------- | ------------------------------------------------------------------------------------- |
| Katana              | Corte Nobre          | Left mouse | 12, 14, 16 and 24            | None                    | The last one goes all around                                                          |
| Katana              | Raio Branco          | Right      | 45                           | 5 s                     | Through everybody, for 15 meters                                                      |
| Katana              | Prisão de Luz        | Q          | 10                           | 10 s                    | Holds for 3 seconds. A boss only gets slow                                            |
| Katana and leaves   | Passo Relâmpago      | E          | None                         | 4 s for each of 3       | 8 meters, and nothing hurts him on the way                                            |
| Katana              | Imagem Residual      | Roll       | None                         | 8 s                     | A copy stays for 3 seconds, and the enemies go after it                               |
| Leaves              | Corrente de Lâminas  | Left mouse | 18                           | None                    | A wave that goes through everybody                                                    |
| Leaves              | Controle Absoluto    | Right      | 7 each 0.2 s                 | None                    | The leaves follow the pointer and spend the stamina                                   |
| Leaves              | Explosão Celestial   | Q          | 65                           | 8 s                     | 5 meters around the place                                                             |
| Leaves              | Muralha Espiritual   | Roll       | None                         | 12 s                    | Takes 200 of damage, for 4 seconds                                                    |
| Jardim do Imperador | Mar de Lâminas       | Left mouse | 35                           | None                    | A wider wave, of swords                                                               |
| Jardim do Imperador | Tempestade Imperial  | Right      | 15 each 0.2 s                | None                    | As the leaves, but larger, and it tires nobody                                        |
| Jardim do Imperador | Esfera do Extermínio | Q          | 150 in ten cuts              | 7 s                     | Pulls who is around into it, for 2 seconds                                            |
| Jardim do Imperador | Execução Relâmpago   | E          | 40 and 40                    | 3 s                     | Behind the target, up to 12 meters away                                               |
| Garden and arena    | Proteção Imperial    | Roll       | None                         | 8 s                     | Nothing hurts him for 2 seconds                                                       |
| Arena               | Lâminas Flutuantes   | Left mouse | 35                           | None                    | The swords of the circle fly to the pointer                                           |
| Arena               | Espada Conjurada     | Right      | 60                           | 2.4 s                   | A wide cut                                                                            |
| Arena               | Crucificação         | Q          | 60                           | 8 s                     | Four swords hold somebody for 2 seconds. A boss only gets slow                        |
| Arena               | Dança Espiritual     | E          | None                         | 1.6 s                   | Goes to the sword that he points at                                                   |
| Arena               | Mil Espadas          | V          | 50 for each sword, up to 450 | Ends the transformation | Every sword falls on one place                                                        |
| Garden and arena    | Espada do Imperador  | R          | 600 on the line, 300 around  | Ends the transformation | 25 meters long, and 8 meters around the first one that it hits. A boss takes 20% more |

With the leaves he still fights with the katana: each cut throws a wave of petals, and its point shows them the way. It leaves his hand only in the Jardim do Imperador, where it falls through the floor. One press of the right button sends the petals, and another one calls them back, so nobody has to hold it. They also come back by themselves when he is tired.

The Liberação Suprema fills with 900 of damage. For 25 seconds he gives 40% more damage, moves 35% faster, waits half of the time and takes 30% less, and the leaves stop one thing that flies at him in each second. V opens the arena, once in each transformation, and leaves at least 12 seconds to use it. The waits of the table are the ones before that half.

With the Espada do Imperador he flies with two wings for up to 8 seconds, takes 80% less damage, and nothing slows or holds him. A press of the attack chooses where the last cut goes, and without it the cut goes by itself. Who is hit stays stunned for 3 seconds, bosses too. After it he has the katana again. Who falls in the middle of a transformation loses it.

The longer he goes without a wound, the more his pride gives him: 10% more damage after 3 seconds, 20% faster attacks after 6, 25% more energy after 9, and after 12 the next blow counts twice. A wound ends it, but a blow that the Muralha takes does not.

He is stronger than Niri on purpose. In `packages/game/src/balance` he stays between 1.1 and 1.6 times Niri.

Raizen is an assassin of lightning, the fastest hero and the hardest to play. He has only 80 of health and no guard. Everything that he does goes around his marks: a dagger on the ground, in the air or in somebody, with a golden half sun over it. The one that the next jump goes to has a circle around the sun. A mark lasts for 30 seconds, and he keeps up to 5 of them, or 10 in the supreme form. These are his numbers without upgrades:

| Form    | Move                 | Button     | Damage                          | Wait              | More                                                                                         |
| ------- | -------------------- | ---------- | ------------------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| Usual   | Cortes Relâmpago     | Left mouse | 10, 12, 15 and 25               | None              | The last one marks who it hits                                                               |
| Usual   | Adaga Dimensional    | Right      | 25                              | 3 s for each of 5 | Flies for 25 meters                                                                          |
| Usual   | Pião de Trovão       | Q          | 85, 115 after 1 s, 150 after 2  | 7 s               | Pushes after 1 second, bursts 4 meters around after 2, and hurts 50% more right after a jump |
| Usual   | Salto Dimensional    | E          | 35 in who has the mark          | 0.4 s             | Also goes to a dagger that still flies                                                       |
| Usual   | Execução Relâmpago   | V          | 55 in each mark, then 60 around | 12 s              | Goes through up to 5 marked enemies                                                          |
| Usual   | Retorno Instantâneo  | Roll       | 40 around the place he leaves   | 6 s               | Only in the 3 seconds after a jump                                                           |
| Usual   | Prisão Triangular    | None       | 12 each 0.5 s                   | 10 s              | Closes by itself between the last three daggers on the ground, up to 12 meters apart         |
| Supreme | Mil Cortes           | Left mouse | As the usual, plus two of 35%   | None              | Two golden copies of each cut                                                                |
| Supreme | Chuva Dimensional    | Right      | 30 for each of 7                | None              | A fan of daggers, and each one marks                                                         |
| Supreme | Pião Colossal        | Q          | 250                             | 7 s               | 6 meters around the place where he stops                                                     |
| Supreme | Relâmpago Absoluto   | E          | 50 around, once each 0.8 s      | None              | Tires nobody                                                                                 |
| Supreme | Massacre Celestial   | V          | 40 in each of 12 cuts, then 60  | 12 s              | Needs no mark                                                                                |
| Supreme | Intocável            | Roll       | 40 in who tries to hit him      | 6 s               | Every blow misses him for 2 seconds                                                          |
| Supreme | Julgamento do Trovão | R          | 20 cuts of 15, then 350         | Ends the form     | 30 daggers fall, and who is up to 10 meters away stays stunned for 3 seconds                 |

Each jump gives him a charge of Velocidade Divina for 5 seconds, and a plate over the skills counts them. With 1 he walks 10% faster, with 2 he cuts 20% faster, with 3 he gives 25% more damage, with 4 his skills wait 30% less, and with 5 the next cut hurts three times more and spends them all. When somebody with a mark is defeated, a dagger comes back at once.

The Ascensão fills with 4,000 of damage. For 20 seconds his hair is white, he gives 40% more damage, moves 50% faster, takes 40% less, and 15% of what he causes comes back as health. The Julgamento always gives the damage of the table.

He is the strongest hero on purpose. In `packages/game/src/balance` he stays between 1.3 and 2 times Caetano.

## Playing with friends

While the files arrive, a bar shows how much is ready, over the square of the ranch. It is the same picture that is behind the home, in `apps/web/assets/places/`, so nothing jumps when the game opens.

The game opens in the home, with the first phase, the friends and the hero of the person. "Jogar" asks how to play: "Sozinho" starts at once, in a match of their own that nobody else can enter, and "Em grupo" opens a room for up to four people. A room is seen as four flags, one for each person, with the color of the hero.

"Convidar", in an empty place, opens the window "Amigos". There "Convidar" calls a friend who is online, and "Copiar convite" copies the address that brings who is not in the list. Both open a room, if there is none. The address is also under the flags. Each friend presses "Estou pronto", and then the leader, who is the first one of the room, presses "Jogar" for everybody. If the leader loses the connection, the next person leads. Who opens the invite after the start goes straight into the match. The plate "Amigos", under the map, shows the invite again and leaves the match, back to the waiting room. Under it are the face, the class and the name of each friend.

The window "Amigos" also opens by its button at the top, and the first friends are in the home. A friend is added by their username, and the friendship begins when the other person accepts. Only then each one sees if the other is out of the game, online, in a room or playing. Who plays alone is only "online" for them, because nobody can go there. Who is called sees a note over the game, also in the middle of a match, and "Entrar" takes them to the room. The server keeps the call, so it is still there after a reload of the page, until who was called enters the room or presses "Agora não". It also ends when who called leaves the room, or closes the page and does not open it again in two minutes. A list holds up to 100 people, and each account can ask and call 40 times in five minutes.

The plate with the pencil, in the flag of each person in their own page, changes the name that the friends see. It has up to 14 letters, numbers, spaces and `. _ -`, and stays in the account.

The people of a room can write to each other, from the waiting room until the end of the match. C, or the button with the balloon, opens the field, and Enter sends. Before the match the field stays open for the next line, and in the match it closes, so the hands go back to the fight. Esc, an empty line or a press outside also close it, and what was not sent waits in it. While somebody writes, the keys are letters and move nobody, but the match goes on.

Each line shows up at the left for 10 seconds, and the open chat shows the last 50, also to who enters later or comes back. A line has up to 120 characters. The server says who wrote it, accepts five in a row and then one each two seconds, and gives the others back to the field. It keeps the lines only in its memory, never in the database or the log, and they end with the room. Who plays alone has no chat.

The game server decides everything, also for who plays alone: the page sends only what each person asked for, and guesses its own body until the answer comes. Who loses the connection has two minutes to come back to the same place. A match alone waits for them, and also stops while the page is hidden.

While the game is developed, the server lives in the same machine as the page, on port 4181. To play with somebody of the same network, run `bun run dev:network`, open the page by the address of the machine, such as `http://192.168.0.10:4180`, and send the invite from there.

To see how long each picture takes, open the page of development with `?painel` at the end of the address, also on a phone: `http://192.168.0.10:4180/?painel`. The published page does not have this panel.

## Controls

| To                                  | Keyboard and mouse      | Phone                                  | Gamepad              |
| ----------------------------------- | ----------------------- | -------------------------------------- | -------------------- |
| Walk                                | WASD or the arrows      | Hold the ground and drag               | Left stick or cross  |
| Attack, held for the combo of three | Left button, J or Enter | "Atacar"                               | X                    |
| Lock the aim on one foe             | Middle button or T      | Not available yet                      | Not available yet    |
| Sprint                              | Hold Shift              | Not available yet                      | Hold LT              |
| Roll                                | Space or K              | "Rolar"                                | A                    |
| Whirlwind                           | Right button or L       | "Furacão"                              | Y                    |
| Dash that cuts                      | Q                       | "Investida"                            | B                    |
| Guard, or quick shots               | E                       | "Defesa"                               | RB                   |
| Sky sword, filled by the blows      | R                       | "Espada do Céu"                        | RT                   |
| Drink a cajuína, from the shop      | F                       | "Beber cajuína"                        | LB                   |
| Change the stage, only Caetano      | V                       | The button with the leaves             | Right stick, pressed |
| Cut every marked foe, only Raizen   | V                       | "Execução Relâmpago"                   | Right stick, pressed |
| Choose a blessing                   | 1, 2 or a click         | Touch the card                         | Cross: up, down      |
| Watch another friend, on the ground | A and D, or the arrows  | The stick, or the arrows on the screen | Left stick or cross  |
| Invite friends, or leave the match  | "Amigos", under the map | "Amigos", under the map                | Not available yet    |
| Call friends to a room              | "Convidar" or "Amigos"  | "Convidar" or "Amigos"                 | Not available yet    |
| Write to the room                   | C, then Enter           | The balloon                            | Not available yet    |
| Open the menu                       | Esc, or the gear        | The gear                               | Not available yet    |
| Open the whole map, or close it     | M, or the small map     | The small map                          | Not available yet    |
| Zoom                                | Wheel, or + and -       | Not available yet                      | Not available yet    |

The mouse aims. An attack goes to the foe under it, or up to 1.2 meters from it. Farther than that, the attack turns by itself to who is near, and the direction of the mouse counts together with the distance. A light outline shows who the next attack would go to. The skills go exactly to the mouse. Without a mouse, each move turns to who is near. The guard turns by itself to the blow that is about to land, even from behind.

The middle button locks the aim on the foe under the mouse, or on the one closest to it among who is on the screen and up to 18 meters away. T does the same, and without a mouse it locks the aim on who is closest to who plays. Until the lock ends, every attack and skill goes only to that foe, wherever the mouse is, even when somebody else is closer. Who is on the way of a blade or an arrow is still hit. Four yellow corners show who is locked, and their health is at the top.

- The same button on another foe changes the lock. On the same foe, or more than 2.5 meters away from everybody, it ends it.
- The lock also ends when the foe dies or stays more than 22 meters behind, and when who plays falls. It never jumps to another foe by itself.
- A dash goes to the locked foe only when the person stands still or walks to them. Who walks away with it leaves the fight.
- The guard still turns first to the blow that is about to land, whoever gives it.
- The page says to the server only the name of the foe, and the server finds where they are, so the delay of the connection sends no blow to the wrong place.

The whirlwind, the dash and the sky sword are used when their button is released. Holding it shows on the ground how far the skill goes and marks who it would hit; the attack, Esc, a roll or sliding out of the button gives up. Using the whirlwind again while it blows ends it early, and its wait goes on. The mouse over the button of a skill also shows it.

The whole map starts dark in each match, and clears around where the person of the page walks. It keeps what they saw until the match ends.

## The sound

One theme plays in the screens before a match and in the field, and another one takes its place inside the circle of a boss that is fighting. When the Boitatá falls, the music stops for the tune of the victory. Behind the menu it goes on, lower. Under it are the birds of the farm, the water near the lagoon, the marsh and the sea, and the wind of the stone circle and of the Terreiro de Fogo.

Each blow sounds in the hand of who gives it and in the body of who takes it: cashews are light, bosses are heavy, and the ice cracks. What is far is lower, and what is on the left comes from the left. The own moves are heard at once, without waiting for the server, and the ones of the friends are lower. The rules are in `apps/web/src/audio`, and the files in `apps/web/assets/sounds`.

The browser only lets a page make noise after a touch or a key, so the first screen may start in silence. A browser without sound plays the game in silence, and a file that does not arrive only misses its own sound. The volumes stay in the account: 60% for the music and 80% for the rest, until somebody changes them.

## Menu and settings

Esc opens the menu, before and during a match. Alone, the match stops while it is open; with friends it goes on, and the menu says so. When a skill is being aimed or a window is open, Esc only closes that. In full screen the browser keeps the Esc to leave it, and leaving it also opens the menu.

In a window at least 700 pixels wide, the settings, the controls, installation and the updates open beside the list of the menu. In a narrower one, each page takes the whole menu, and Esc goes back one page. A press outside of the menu closes it.

On the published site, "Instalar jogo" offers the browser's installation prompt when available and instructions otherwise. The installed app hides that page. It still needs a connection to play.

"Atualizações", the last page of the list and the quietest, tells what changed in the game, by day and with the newest first. Nothing calls attention to it: no window opens and no number shows up. Its lines are in `apps/web/src/app/index.html`, and a change that players notice adds one there, in the words of who plays.

The settings have three tabs, and one is seen at a time. The arrows, Home and End go from tab to tab, and the last one stays open until the page closes:

- **Gráficos:** the quality of the graphics and what is under "Desempenho".
- **Som:** the volume of the music and of the other sounds, from 0% to 100%.
- **Tela:** the full screen, the size of the HUD, from 60% to 100%, the numbers of the damage, the shaking of the camera, the big cursor, the FPS and the ping.

In the quality, "Alta" smooths thin lines, "Média" draws fewer pixels and "Leve" also takes the shadows away. Each one shows a real picture of the game drawn with it, from `apps/web/assets/quality`.

Under "Desempenho", each part can also be chosen alone:

- **Efeitos do time:** off, the blows, the lights, the skills and the marks of the friends are not drawn. Their bodies, their health, the bonfires that heal, a thrown axe and what they hold in the air stay, and so does everything that an enemy does.
- **Sombras:** a quality brings its own choice, "Leve" without them and the others with them, and the person may change it after.
- **Enfeites do cenário:** grass, flowers, leaves, fireflies, embers and butterflies, which nobody can touch.
- **Nitidez da cena:** from 50% to 100% of the pixels of each side. The HUD is not part of the scene, so it stays sharp.
- **Limite de FPS:** none, 60 or 30.

The choices stay in the account, so they are the same in every device. Who asks the system for less movement starts without the shaking.
