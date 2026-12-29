# Lava, gas and explosives

> server/Game.js

**companion:** `lld/contract.js`

Lava and gas lie still until something opens a way for them, and then they move on their own while the driller is still driving. The two are one rule turned upside down.

`Subject` is the game. A map is drawn in the claim: `#` is tritanium, `~` lava, `%` gas, `.` open. The rig starts with 25 health.

## Which way they go

- lava runs down and to the sides, and gas up and to the sides
  - new _Companion({ Game: Subject, map: [".....", ".....", "..~..", ".....", ".....", "#####"], at: [0, 0] }) captures lava then lava.game.spillLava({ x: 2, y: 2 }) then wait 10s then lava.reached("spillLava").map(({ y }) => y) captures lavaRows then new _Companion({ Game: Subject, map: ["#####", ".....", ".....", "..%..", ".....", "....."], at: [0, 5] }) captures gas then gas.game.dissipateGas({ x: 2, y: 3 }) then wait 10s then gas.reached("dissipateGas").map(({ y }) => y) captures gasRows -> Math.min(...lavaRows) === 2 && Math.max(...lavaRows) === 4 && Math.max(...gasRows) === 3 && Math.min(...gasRows) === 1
- neither flows into the other
  - new _Companion({ Game: Subject, map: ["####", "#~##", "#%##", "####"], at: [3, 3] }) captures over then over.game.spillLava({ x: 1, y: 1 }) then wait 5s then new _Companion({ Game: Subject, map: ["####", "#~##", "#%##", "####"], at: [3, 3] }) captures under then under.game.dissipateGas({ x: 1, y: 2 }) then wait 5s -> over.map[2] === "#%##" && over.reached("spillLava").length === 0 && under.map[1] === "#~##" && under.reached("dissipateGas").length === 0

## What wakes them

They wake from the side they'd flow out of. So a driller can go over a pool, or under a cloud, and it's digging under the one or over the other that lets it at them.

- a rig passing under lava lets it down, and one passing over leaves it
  - new _Companion({ Game: Subject, map: ["#####", "##~##", "#.###", "#####"], at: [1, 2] }) captures under then under.drive([2, 2]) then new _Companion({ Game: Subject, map: ["#####", "#.###", "##~##", "#####"], at: [1, 1] }) captures over then over.drive([2, 1]) then wait 5s -> under.me.health === 22 && over.me.health === 25 && over.map[2] === "##~##"
- a rig passing over gas lets it up, and one passing under leaves it
  - new _Companion({ Game: Subject, map: ["#####", "#.###", "##%##", "#####"], at: [1, 1] }) captures over then over.drive([2, 1]) then new _Companion({ Game: Subject, map: ["#####", "##%##", "#.###", "#####"], at: [1, 2] }) captures under then under.drive([2, 2]) then wait 5s -> over.me.health === 22 && under.me.health === 25 && under.map[1] === "##%##"
- driving into lava costs 10 and into gas 5, and having either reach the rig costs 3
  - new _Companion({ Game: Subject, map: ["#####", "#.~##", "#####"], at: [1, 1] }) captures lava then lava.drive([2, 1]) then lava.me.health captures burned then new _Companion({ Game: Subject, map: ["#####", "#.%##", "#####"], at: [1, 1] }) captures gas then gas.drive([2, 1]) then gas.me.health captures choked then new _Companion({ Game: Subject, map: ["#####", "#.~##", "#####"], at: [1, 1] }) captures reached then reached.game.spillLava({ x: 2, y: 1 }) then new _Companion({ Game: Subject, map: ["#####", "#.%##", "#####"], at: [1, 1] }) captures drifted then drifted.game.dissipateGas({ x: 2, y: 1 }) -> burned === 15 && choked === 20 && reached.me.health === 22 && drifted.me.health === 22
- byzanium that lets gas out costs the rig that dug it 3, as gas that reached it, and not 5 more for driving in
  - new _Companion({ Game: Subject, map: [".....", ".....", "##G##", "#####"], rig: { configuration: { vehicle: "T1", drill: "T10", engine: "T1" } } }) captures contract then contract.driveUnlucky([2, 2]) then contract.count("dissipateGas") captures early then wait 5s -> early === 0 && contract.count("dissipateGas") > 0 && contract.me.health === 22

## How they end

Gas once spread too far and stayed too long. What bounds it now bounds lava too.

- lava comes to rest only in a cell with rock on both sides and below; anywhere else it runs on until it's gone, so opening a pool is a way to be rid of it
  - new _Companion({ Game: Subject, map: ["####", "#~##", "#~##", "#~##", "####"], at: [3, 4] }) captures shaft then shaft.game.spillLava({ x: 1, y: 1 }) then wait 30s then new _Companion({ Game: Subject, map: ["#######", "#.....#", "#~~~~~#", "#######"], at: [6, 3] }) captures pool then pool.game.spillLava({ x: 3, y: 2 }) then wait 30s -> shaft.map.join() === "####,#.##,#.##,#~##,####" && pool.map[2] === "#.....#"
- gas never comes to rest: once it's let out, it's gone, even from a sealed pocket
  - new _Companion({ Game: Subject, map: ["#####", "#...#", "#%%%#", "#####"], at: [4, 3] }) captures contract then contract.game.dissipateGas({ x: 2, y: 2 }) then wait 30s -> contract.map.join() === "#####,#...#,#...#,#####"
- one cell of either spreads to 15 at the most, however open the cavern
  - new _Companion({ Game: Subject, map: Array.from({ length: 31 }, () => ".".repeat(31)), at: [0, 0] }) captures contract then contract.cell(15, 15).hazards.push({ type: "gas" }) then contract.game.dissipateGas({ x: 15, y: 15 }) then wait 30s then contract.reached("dissipateGas").length captures gas then contract.cell(15, 15).hazards.push({ type: "lava" }) then contract.game.spillLava({ x: 15, y: 15 }) then wait 30s then contract.reached("spillLava").length captures lava -> gas >= 13 && gas <= 15 && lava >= 13 && lava <= 15

## Explosives

A charge that explodes clears the way and loses the ore. One that implodes costs more and brings the ore back.

- what an explosion reaches is destroyed, and what an implosion reaches is in the hold of whoever set it
  - new _Companion({ Game: Subject, map: Array.from({ length: 11 }, () => "#".repeat(11)), at: [5, 5], rig: { items: { timed_charge: 1 } } }) captures blast then blast.game.useItem("me", "timed_charge") then wait 3s then new _Companion({ Game: Subject, map: Array.from({ length: 11 }, () => "#".repeat(11)), at: [5, 5], rig: { items: { gravity_charge: 1 } } }) captures pull then pull.game.useItem("me", "gravity_charge") then wait 2s -> blast.map[5] === "##.......##" && !blast.me.hull.white && pull.map[5] === "#.........#" && pull.me.hull.white === 49
- a blast does a rig no harm of its own: what hurts is the fall, when it takes the rock the rig was holding
  - new _Companion({ Game: Subject, map: Array.from({ length: 12 }, () => "#".repeat(15)), at: [4, 4], rig: { items: { timed_charge: 1 } } }) captures near then near.game.useItem("me", "timed_charge") then near.game.players.update("me", me => ({ ...me, position: { x: 7, y: 4 } })) then wait 3s then new _Companion({ Game: Subject, map: Array.from({ length: 12 }, () => "#".repeat(15)), at: [4, 4], rig: { items: { timed_charge: 1 } } }) captures inside then inside.game.useItem("me", "timed_charge") then wait 3s -> near.at === "7,4" && near.me.health === 25 && inside.at === "4,6" && inside.me.health === 23
- fuel or a charge caught in a blast goes off in turn, and what it brings in goes to whoever started it
  - new _Companion({ Game: Subject, map: Array.from({ length: 12 }, () => "#".repeat(15)), at: [3, 5], rig: { items: { timed_charge: 1 } } }) captures contract then contract.cell(6, 5).items.push({ name: "oil" }) then contract.game.useItem("me", "timed_charge") then wait 3s then contract.count("explodeBomb") captures first then wait 200ms then contract.count("explodeBomb") captures second then new _Companion({ Game: Subject, map: Array.from({ length: 12 }, () => "#".repeat(15)), at: [3, 5], rig: { items: { timed_charge: 1 } } }) captures chained then chained.cell(6, 5).items.push({ name: "gravity_charge", placed: true }) then chained.game.useItem("me", "timed_charge") then wait 4s -> first === 1 && second === 2 && chained.me.hull.white > 0
- an implosion collects the fuel it reaches, and sets off only the charges, a void one among them // fuel once did both, and a void implosion neither
  - new _Companion({ Game: Subject, map: Array.from({ length: 12 }, () => "#".repeat(15)), at: [4, 5], rig: { items: { gravity_charge: 1 } } }) captures contract then contract.cell(5, 5).items.push({ name: "oil" }) then contract.cell(4, 6).items.push({ name: "void_implosion", placed: true }) then contract.game.useItem("me", "gravity_charge") then wait 3s -> contract.me.items.oil === 1 && contract.count("explodeBomb") === 0 && contract.count("explodeImplosion") === 2
- a charge that another sets off takes its detonator with it, whoever holds it // the detonator once stayed, for a second blast with nothing there to go off
  - new _Companion({ Game: Subject, map: Array.from({ length: 12 }, () => "#".repeat(15)), at: [4, 5], rig: { items: { remote_charge: 1, void_implosion: 1, timed_charge: 1 } } }) captures contract then contract.game.useItem("me", "remote_charge") then contract.game.useItem("me", "void_implosion") then Object.keys(contract.me.items).filter(name => name.includes("detonator")).length captures held then contract.game.useItem("me", "timed_charge") then wait 4s -> held === 2 && !Object.keys(contract.me.items).some(name => name.includes("detonator"))
- a charge that has been set stays where it is when a rig drives over it, and a loose one is picked up // it went back into the pocket of whoever drove over it, and its detonator kept pointing at an empty cell
  - new _Companion({ Game: Subject, map: [".....", ".....", "#####"], at: [0, 1] }) captures contract then contract.cell(1, 1).items.push({ name: "remote_charge", placed: true }) then contract.cell(2, 1).items.push({ name: "remote_charge" }) then contract.drive([1, 1], [2, 1]) then wait 1s -> contract.me.items.remote_charge === 1 && contract.cell(1, 1).items.length === 1 && contract.cell(2, 1).items.length === 0

## The outpost

The outpost is on the same rock and under the same rules, with 9 health and nobody to drive it out of the way.

- it loses 1 health to a blast and 2 to an implosion
  - new _Companion({ Game: Subject, map: Array.from({ length: 11 }, () => "#".repeat(11)), at: [5, 5], outpost: [5, 8], rig: { items: { timed_charge: 1 } } }) captures blast then blast.game.useItem("me", "timed_charge") then wait 3s then new _Companion({ Game: Subject, map: Array.from({ length: 11 }, () => "#".repeat(11)), at: [5, 5], outpost: [5, 9], rig: { items: { gravity_charge: 1 } } }) captures pull then pull.game.useItem("me", "gravity_charge") then wait 2s -> blast.outpost.health === 8 && pull.outpost.health === 7
- rock under any of its three cells holds it up, and unlike a rig it pays 1 health for every cell it falls, the first included
  - new _Companion({ Game: Subject, map: [".....", ".....", "##..#", "#####"], at: [4, 0], outpost: [2, 1] }) captures held then held.game.spacecoFall() then held.outpost.position.y captures stood then new _Companion({ Game: Subject, map: [".....", ".....", "#...#", "#...#", "#####"], at: [4, 0], outpost: [2, 1] }) captures contract then contract.game.spacecoFall() -> stood === 1 && contract.outpost.position.y === 3 && contract.outpost.health === 7
- it stops at the bottom row when there's no rock left to land on // it fell a row at a time past the end of the map, until the server ran out of stack
  - new _Companion({ Game: Subject, map: ["....", "....", "...."], at: [3, 0], outpost: [1, 0] }) captures contract then contract.game.spacecoFall() -> contract.outpost.position.y === 2 && contract.outpost.health === 7
