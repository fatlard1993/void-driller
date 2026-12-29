# What SpaceCo pays and charges

> server/Game.js

**companion:** `lld/contract.js`

SpaceCo is the only shop, and its prices move in two ways. What it pays for a mineral falls with how much of it the contract has sold. What it charges for items, services and transport rises with its own growth, which every sale adds to; a vehicle, drill, engine or part stays at its listed price. The page shows a price before it's paid, so both sides work prices out the same way.

`Subject` is the game. The rig is beside the outpost, which has no market share yet, unless the claim says otherwise.

## Selling ore

- a load is sold whole at the price it opened at, and it's the next load that fetches a credit less for each whole thousand sold
  - new _Companion({ Game: Subject, at: [0, 1], rig: { hull: { black: 1999 } } }) captures contract then contract.game.spacecoSell("me") then contract.me.credits captures first then contract.game.players.update("me", me => ({ ...me, hull: { black: 1 } })) then contract.game.spacecoSell("me") -> first === 41979 && contract.me.credits - first === 20
- pure mineral is a market of its own, so flooding one leaves the other's price alone, and it's worth twice its rock
  - new _Companion({ Game: Subject, at: [0, 1], rig: { hull: { mineral_black: 1 } }, spaceco: { hull: { black: 5000 } } }) captures contract then contract.game.spacecoSell("me") -> contract.me.credits === 42 && contract.outpost.hull.black === 5000
- ore the market won't pay for stays in the hold // a sale once emptied the hold whatever it paid
  - new _Companion({ Game: Subject, at: [0, 1], rig: { hull: { white: 5, black: 1 } }, spaceco: { hull: { white: 9000 } } }) captures contract then contract.game.spacecoSell("me") -> contract.me.credits === 21 && contract.me.hull.white === 5 && !contract.me.hull.black

## Items and upgrades

- SpaceCo buys an item back at 70% of what it charges today, not of what was paid // the rest is its restocking fee
  - new _Companion({ Game: Subject, at: [0, 1], rig: { items: { spaceco_teleporter: 1 } }, spaceco: { xp: 100000 } }) captures contract then contract.game.spacecoSellItem("me", "spaceco_teleporter") -> contract.me.credits === 63
- an upgrade costs its listed price however far SpaceCo has grown, less a quarter of what the part it replaces is listed at
  - new _Companion({ Game: Subject, at: [0, 1], rig: { credits: 1000 }, spaceco: { xp: 100000, vehicles: ["T2"] } }) captures contract then contract.game.spacecoBuyUpgrade("me", "T2", "vehicles") -> 1000 - contract.me.credits === 441 - 68
- a new vehicle arrives whole, and any other upgrade adds room for health and no health: only a repair is a repair
  - new _Companion({ Game: Subject, at: [0, 1], rig: { credits: 5000, health: 3 }, spaceco: { vehicles: ["T2"], engines: ["T2"] } }) captures contract then contract.game.spacecoBuyUpgrade("me", "T2", "engines") then contract.me.health captures afterEngine then contract.game.spacecoBuyUpgrade("me", "T2", "vehicles") -> afterEngine === 3 && contract.me.health === contract.me.maxHealth && contract.me.maxHealth === 35

## Fuel and repairs

- fuel and repairs are sold by the whole credit, and the last part of one is charged as one // a request for less than a credit's worth was once served free
  - new _Companion({ Game: Subject, at: [0, 1], rig: { credits: 10, fuel: 10 } }) captures crafted then crafted.game.spacecoRefuel("me", 0.9) captures refused then new _Companion({ Game: Subject, at: [0, 1], rig: { credits: 10, fuel: 24.9, health: 24.9 } }) captures topped then topped.game.spacecoRefuel("me", 5) then topped.me.credits captures fueled then topped.game.spacecoRepair("me") -> refused.success === false && crafted.me.fuel === 10 && fueled === 9 && topped.me.fuel === 25 && topped.me.credits === 8 && topped.me.health === 25

## Where it serves

- SpaceCo deals only with a rig beside the outpost, whatever a page asks for // the page opens the shop only in reach, but the server never checked, so a crafted request could sell from anywhere
  - new _Companion({ Game: Subject, at: [0, 1], rig: { hull: { black: 1 } } }) captures beside then beside.game.spacecoSell("me") captures served then new _Companion({ Game: Subject, at: [1, 1], rig: { hull: { black: 1 } } }) captures away then away.game.spacecoSell("me") captures refused -> served.success === true && refused.success === false && away.me.credits === 0 && away.me.hull.black === 1
- a rescue is the exception: it comes to the rig, stops it, and takes its fare first // the fare was once taken unchecked, and every message about a rig in debt was then turned away as malformed
  - new _Companion({ Game: Subject, map: ["......", "......", "######", "######"], at: [4, 1], rig: { credits: 84 } }) captures poor then poor.game.spacecoRescue("me") captures refused then new _Companion({ Game: Subject, map: ["......", "......", "######", "######"], at: [4, 1], rig: { credits: 100 } }) captures rescued then rescued.drive([4, 2], [4, 3]) then rescued.game.spacecoRescue("me") captures fetched then wait 2s -> refused.success === false && poor.at === "4,1" && poor.me.credits === 84 && fetched.success === true && rescued.at === "0,0" && rescued.me.credits === 15 && rescued.me.moving === false && rescued.count("spacecoRescue") === 1

## The stock

- SpaceCo stocks up when the crew grows past its largest yet, and not when a driller leaves and another joins // stock once grew on every join, so a few rejoins listed the whole catalog on the first asteroid
  - new _Companion({ Game: Subject, spaceco: { shop: { oil: 2, battery: 0 }, drills: ["T2"] } }) captures contract then contract.game.addPlayer("Two") captures two then contract.outpost.shop.oil captures forTwo then contract.game.removePlayer(two.id) then contract.game.addPlayer("Two again") -> forTwo === 3 && contract.outpost.shop.oil === 3 && contract.outpost.shop.battery === 0 && contract.outpost.drills.length === 2

## Moving on

The ship takes everyone on the contract, whoever paid. What each driller brings is their own affair.

- one fare moves every rig, and each keeps its ore and credits; items come only with those who insured them, for one trip
  - new _Companion({ Game: Subject, at: [0, 1], rig: { credits: 105, items: { transport_insurance: 1, oil: 2 } }, spaceco: { hull: { white: 120 } } }) captures contract then contract.join("other", [3, 1], { credits: 7, hull: { black: 3 }, items: { oil: 2 } }) then contract.game.spacecoBuyTransport("me", "L2: Surface Prospects") captures left then contract.game.players.get("other") captures other -> left.success === true && contract.game.world.name === "L2: Surface Prospects" && contract.me.credits === 0 && contract.me.items.oil === 2 && !contract.me.items.transport_insurance && other.credits === 7 && other.hull.black === 3 && !other.items.oil
- the ore a contract has sold follows it, so it counts toward every later asteroid, and only rock counts: pure mineral opens nothing
  - new _Companion({ Game: Subject, at: [0, 1], rig: { credits: 1000 }, spaceco: { hull: { white: 119, mineral_white: 500 } } }) captures short then short.game.spacecoBuyTransport("me", "L2: Surface Prospects") captures refused then new _Companion({ Game: Subject, at: [0, 1], rig: { credits: 1000 }, spaceco: { hull: { white: 120 } } }) captures enough then enough.game.spacecoBuyTransport("me", "L2: Surface Prospects") captures left -> refused.success === false && left.success === true && enough.outpost.hull.white === 120
