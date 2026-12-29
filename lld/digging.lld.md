# Digging

> server/Game.js

**companion:** `lld/contract.js`

A driller draws a path, and the rig takes it a cell each half second. The page grades the path as it's drawn and the server decides, so the two have to agree on what a step costs and what it needs. The rock can still change under a rig on its way, so each step is paid for as it's taken.

`Subject` is the game. A map is drawn in the claim: `#` is tritanium, `K` quadium, `~` lava, `.` open. The rig starts with 25 health, 25 fuel, a hold of 20 and the drill for tritanium.

## One price for a step

The page once worked out its own fuel cost, at a third of the server's, and a path shown as affordable ran dry halfway. Now both ask `stepFuelCost`.

- the fuel that is just enough on the page is just enough on the server, with each step priced at the hold the rig carries into it
  - new _Companion({ Game: Subject, map: [".....", ".....", "#####", "#####", "#####", "#####"] }) captures full then full.drive([2, 2], [2, 3], [2, 4]) then wait 2s then full.me.stats.totalConsumedFuel captures spent then new _Companion({ Game: Subject, map: [".....", ".....", "#####", "#####", "#####", "#####"], rig: { fuel: spent + 0.001 } }) captures enough then enough.preview([2, 2], [2, 3], [2, 4]) captures enoughSays then enough.drive([2, 2], [2, 3], [2, 4]) then new _Companion({ Game: Subject, map: [".....", ".....", "#####", "#####", "#####", "#####"], rig: { fuel: spent - 0.001 } }) captures short then short.preview([2, 2], [2, 3], [2, 4]) captures shortSays then short.drive([2, 2], [2, 3], [2, 4]) then wait 2s -> enoughSays === "fine" && enough.at === "2,4" && shortSays === "insufficient_fuel" && short.at === "2,3"

## What a step costs

**module:** `utils/movement.js`

- rock costs more the denser it is, and always more than open ground
  - Subject.stepFuelCost({ fuelEfficiency: 1, cargo: 0, maxCargo: 20 }, { ground: {} }) captures open then Subject.stepFuelCost({ fuelEfficiency: 1, cargo: 0, maxCargo: 20 }, { ground: { type: "white" } }) captures light then Subject.stepFuelCost({ fuelEfficiency: 1, cargo: 0, maxCargo: 20 }, { ground: { type: "black" } }) captures dense -> open.toFixed(2) === "0.30" && light.toFixed(2) === "1.38" && dense.toFixed(2) === "2.58"
- a full hold adds a fifth to any step, and efficiency divides it
  - Subject.stepFuelCost({ fuelEfficiency: 1, cargo: 20, maxCargo: 20 }, { ground: {} }) captures laden then Subject.stepFuelCost({ fuelEfficiency: 3, cargo: 0, maxCargo: 20 }, { ground: {} }) captures efficient -> laden.toFixed(2) === "0.36" && efficient.toFixed(2) === "0.10"

## A bad path is refused whole

Nothing on a refused path is dug, however good its first cells are.

- a rig cuts rock as hard as its drill and no harder, and one cell too hard refuses the path
  - new _Companion({ Game: Subject, map: [".....", ".....", "#####", "##K##", "#####"] }) captures contract then contract.drive([2, 2], [2, 3]) then wait 2s then contract.map.join() captures untouched then contract.drive([1, 2], [1, 3]) then wait 2s -> untouched === ".....,.....,#####,##K##,#####" && contract.at === "1,3"
- a step is to one of the eight cells around the rig // the check once let through two cells in a line, so a crafted path could skip every other cell: no fuel spent and no rock dug
  - new _Companion({ Game: Subject, map: ["..#..", ".....", "#####"], at: [0, 1] }) captures contract then contract.drive([2, 1]) then wait 1s then contract.at captures jumped then contract.drive([1, 0]) -> jumped === "0,1" && contract.count("invalidMovement") === 1 && contract.at === "1,0"

## The hold

- a full hold stops the digging and not the driving
  - new _Companion({ Game: Subject, map: [".....", ".....", "#####", "#####"], rig: { cargo: 20, hull: { white: 40 } } }) captures contract then contract.drive([2, 2]) then contract.at captures dug then contract.drive([3, 1]) -> dug === "2,1" && contract.at === "3,1" && contract.me.hull.white === 40
- any room at all is room for one more tile: the hold reads full, and the ore over its limit is kept
  - new _Companion({ Game: Subject, map: [".....", ".....", "KKKKK", "#####"], rig: { cargo: 19.5, hull: { white: 39 }, configuration: { vehicle: "T1", drill: "T10", engine: "T1" } } }) captures contract then contract.drive([2, 2]) -> contract.me.cargo === 20 && contract.me.hull.black === 1 && contract.me.hull.white === 39
- pure mineral weighs a tenth of what its rock does
  - new _Companion({ Game: Subject, rig: { hull: { white: 10 } } }) captures rock then rock.game.updatePlayerCargo("me") then new _Companion({ Game: Subject, rig: { hull: { mineral_white: 10 } } }) captures pure then pure.game.updatePlayerCargo("me") -> rock.me.cargo.toFixed(2) === "5.00" && pure.me.cargo.toFixed(2) === "0.50"

## Running out

- a step the rig can't pay for isn't taken: it stops on the cell it last paid for, the rock ahead is still there, and everyone hears it once
  - new _Companion({ Game: Subject, map: [".....", ".....", "#####", "#####", "#####"], rig: { fuel: 2 } }) captures contract then contract.drive([2, 2], [2, 3]) then wait 2s -> contract.at === "2,2" && contract.cell(2, 3).ground.type === "white" && contract.me.moving === false && contract.count("playerMovementInterrupted") === 1
- a rig that dies driving into lava stops there, and the pool it died in lies still
  - new _Companion({ Game: Subject, map: [".....", ".....", "#~~~#", "#####"], rig: { health: 8 } }) captures dead then dead.drive([2, 2], [3, 2]) then wait 2s then new _Companion({ Game: Subject, map: [".....", ".....", "#~~~#", "#####"] }) captures alive then alive.drive([2, 2]) then wait 2s -> dead.me.health === 0 && dead.at === "2,2" && dead.map[2] === "#~~~#" && alive.map[2] !== "#~~~#"

## Falling

A rig grips whatever rock touches it, a wall or a ceiling as well as a floor. Digging a tunnel through solid rock never drops it. It falls when the rock around it goes, or it's left in the middle of a cavern.

- any rock among the eight cells around it holds a rig up, and with none it falls until some does
  - new _Companion({ Game: Subject, map: ["..#..", ".....", ".....", ".....", ".....", "#####"], at: [1, 1] }) captures contract then contract.game.checkForPlayerFalls() then contract.at captures held then contract.cell(2, 0) captures ceiling then Object.assign(ceiling, { ground: {} }) then contract.game.checkForPlayerFalls() -> held === "1,1" && contract.at === "1,4"
- lava and gas are no floor and no way through: a rig falls into a pool, not past it to a cave below, and pays what driving in costs // it once landed in the cave, through the pool's rock floor
  - new _Companion({ Game: Subject, map: [".......", ".......", ".......", "#~~~~~#", "#######", ".......", "#######"], at: [3, 1] }) captures contract then contract.game.checkForPlayerFalls() -> contract.at === "3,3" && contract.me.health === 13
- the first cell of a fall is free, and each one after it costs 2 health
  - new _Companion({ Game: Subject, map: [".....", ".....", ".....", "#####"], at: [2, 1] }) captures short then short.game.checkForPlayerFalls() then new _Companion({ Game: Subject, map: [".....", ".....", ".....", ".....", ".....", "#####"], at: [2, 1] }) captures long then long.game.checkForPlayerFalls() -> short.at === "2,2" && short.me.health === 25 && long.at === "2,4" && long.me.health === 21
