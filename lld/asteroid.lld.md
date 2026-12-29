# A new asteroid

> server/generateAsteroid.js

**companion:** `lld/contract.js`

An asteroid is rolled once, when the contract arrives, and then only dug. It's made in layers, each placed by what the ones before it left: the rock's shape, its caves and tunnels, the colors, then lava and gas, aliens, items and crystals. A site's plan in `constants/worlds.js` gives a range for each, so a site keeps its character and never repeats.

`_Companion.asteroid(plan, seed)` is an asteroid rolled from a seed, on the first site's plan but for what the claim gives.

## A mineral's color isn't its vein

One site can have two veins of a color with different yields, as the first one does in tritanium. So a cell keeps the index of the vein that colored it, and crystals go by that. When only some of the patterns kept it, only a site's first vein ever gave pure mineral.

- crystals grow in the vein whose yield calls for them, and not in another of the same color
  - _Companion.cells(_Companion.asteroid({ ground: { base: "orange", veins: [{ color: "white", density: 9, size: 2, yield: 0, pattern: "organic" }, { color: "white", density: 9, size: 2, yield: 3, pattern: "organic" }] } })).filter(cell => cell.ground?.type === "white") captures white then white.filter(({ items }) => items.some(({ name }) => name === "mineral_white")).map(({ ground }) => ground.veinIndex) captures grown -> white.some(({ ground }) => ground.veinIndex === 0) && grown.length > 0 && grown.every(index => index === 1)
- every pattern a vein can have marks its cells with that vein's index
  - _Companion.marking("organic", "fractal", "layered", "radial", "scattered", "concentric", "grid", "spiral", "lightning", "cellular", "flow", "percolation", "maze", "noise_bands") captures marking -> marking.length === 14

## Where things are

- items lie in any roofed pocket, a cave or a tunnel, so a site without tunnels still has some // only tunnels once counted, and two sites had none
  - _Companion.withItem(_Companion.asteroid({ tunnelSystems: { count: [0, 0] }, caves: { medium: [3, 3] }, items: { budget: [6, 6], types: { oil: 100 } } }), "oil") captures inCaves then _Companion.withItem(_Companion.asteroid({ craters: {}, caves: {}, items: { budget: [6, 6], types: { oil: 100 } } }), "oil") captures inTunnels -> inCaves.length === 6 && inCaves.every(({ ground }) => !ground?.type) && inTunnels.length === 6 && inTunnels.every(({ ground }) => !ground?.type)
- lava sinks and gas floats: in one open shaft gas can lie over lava and never under it
  - Array.of(1, 2, 3, 4, 5, 6).flatMap(seed => _Companion.shafts(_Companion.asteroid({ caves: { medium: [3, 3] }, lava_pools: { count: [4, 4] }, gas_pockets: { count: [4, 4] } }, seed))) captures shafts -> shafts.some(shaft => /%.*~/.test(shaft)) && !shafts.some(shaft => /~.*%/.test(shaft))
- aliens keep to the caves: a site of tunnels alone has none, whatever its budget
  - _Companion.cells(_Companion.asteroid({ tunnelSystems: { count: [0, 0] }, caves: { medium: [3, 3] }, aliens: { budget: [4, 4], types: ["rock_mite"] } })).filter(({ hazards }) => hazards.length) captures inCaves then _Companion.cells(_Companion.asteroid({ craters: {}, caves: {}, aliens: { budget: [4, 4], types: ["rock_mite"] } })).filter(({ hazards }) => hazards.length) captures inTunnels -> inCaves.length === 4 && inCaves.every(({ hazards }) => hazards[0].name === "rock_mite") && inTunnels.length === 0
- the top four rows are always open sky, whatever shape the rock is
  - Array.of("wide", "deep", "square", "balanced").map(shape => _Companion.asteroid({ shape })) captures sites then sites.flatMap(site => _Companion.cells(site)).filter(({ y, ground }) => y <= 3 && ground?.type) captures rock -> sites.length === 4 && rock.length === 0

## Budgets

- a budget is a range with both ends in it, and one that starts at 0 can roll none, but isn't switched off // a floor of 0 once read as off, so one site never had aliens and seven never had items
  - Array.of(1, 2, 4).map(seed => _Companion.withItem(_Companion.asteroid({ items: { budget: [0, 2], types: { oil: 100 } } }, seed), "oil").length) captures items then Array.of(3, 1, 9).map(seed => _Companion.cells(_Companion.asteroid({ caves: { medium: [3, 3] }, aliens: { budget: [0, 2], types: ["rock_mite"] } }, seed)).filter(({ hazards }) => hazards.length).length) captures aliens -> items.join() === "1,2,0" && aliens.join() === "0,1,2"
- item weights that don't add up to 100 are ignored, and every item is oil
  - _Companion.cells(_Companion.asteroid({ items: { budget: [5, 5], types: { battery: 60 } } })).flatMap(({ items }) => items.map(({ name }) => name)).filter(name => !name.startsWith("mineral")) captures names -> names.join() === "oil,oil,oil,oil,oil"

## The plan stays a plan

- a contract rolls its stock into an outpost of its own, and the site's plan still holds the range // the first roll once became every later contract's stock
  - Object.assign({}, { shop: { oil: [2, 9] }, drills: ["T2"] }) captures plan then _Companion.asteroid({ spaceco: plan }) captures site then site.spaceco.drills.push("T9") -> site.spaceco.shop.oil >= 2 && site.spaceco.shop.oil <= 9 && plan.shop.oil.join() === "2,9" && plan.drills.join() === "T2"
