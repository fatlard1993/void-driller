# Void Driller

**Mine the void. Mind the lava. Retire, probably.**

<p><img src="img/dig.webp" alt="A rig digging down through purple rock beside a lava pool: a path is drawn in green, the rig drills along it, and the view follows it down" width="100%"></p>

You fly a second-hand drilling rig for SpaceCo, a company that has thought hard about how much you're worth. Under your outpost is an asteroid full of ore, lava, gas and things that were there first. Draw a path, drill it, fill the hold, and get back up before the fuel runs out. Sell the lot, buy a better drill, and go somewhere worse.

<p align="center"><a href="https://fatlard1993.github.io/void-driller/"><img src="img/read-the-docs.svg" alt="Read the docs at fatlard1993.github.io/void-driller" width="360"></a></p>

> "Welcome to the Deep Belt Initiative, contractor. You've signed the waivers, passed the basic medical screening, and somehow convinced our insurance department you're worth the premium. Congratulations - you're now officially expendable in the name of progress and profit."

[Hear SpaceCo's welcome](https://fatlard1993.github.io/void-driller/audio/briefing.mp3)

## Sixteen asteroids, each worse than the last

<p align="center">
<a href="docs/worlds.md"><img src="img/worlds/L1.webp" alt="Training Shallows: pale grey rock with orange veins under a small outpost" width="49%"></a>
<a href="docs/worlds.md"><img src="img/worlds/L4.webp" alt="Verdant Volatiles: green and gold rock, a cavern holding a cloud of gas" width="49%"></a>
<a href="docs/worlds.md"><img src="img/worlds/L7.webp" alt="Prismatic Confluence: purple rock, lava pools and wide black caverns" width="49%"></a>
<a href="docs/worlds.md"><img src="img/worlds/L10.webp" alt="Obsidian Throne: deep red rock with white veins, a lake of lava and pockets of gas" width="49%"></a>
</p>

Every asteroid is generated as you arrive, so no two contracts dig the same rock. SpaceCo's own notes on them: "Barely dangerous." "Sensor glitches are normal." "Exceptional octanium yield. Ignore the screaming."

[See all sixteen](docs/worlds.md).

## Fourteen rigs, and you start with the Rookie

![All fourteen rigs in two rows, from the little tracked SCRY-01 "Rookie" to the grey armored TRANSCEND-99 "Voidmaster"](img/rigs.webp)

A rig is a vehicle, a drill, an engine and one part. A harder drill opens harder rock, and needs an engine that can turn it. [Rigs and gear](docs/rigs.md) has every one, with what it costs.

## Some problems are solved with explosives

<p><img src="img/charge.webp" alt="A timed charge goes off beside a lava pool: the screen flashes, the rock is gone, and the lava pours out into the hole" width="100%"></p>

Lava and gas flow. Tunnels fall in under you. Fuel cans and other charges go off when a blast reaches them. All of this is useful, if you're standing somewhere else.

## The company store

![SpaceCo's Shop tab: oil, a teleporter and repair nanites for sale, each with its stock and price, and a button to resupply](img/spaceco-shop.webp)

SpaceCo buys your ore, sells your fuel, fixes your hull and rents you the ride out. It also writes to you, at length, about tacos. [SpaceCo speaks](docs/spaceco.md) has a sample.

## Bring a crew

![Two rigs nose to tail in a tunnel through green and gold rock, with a Trade button over them](img/crew.webp)

Friends join from their own computers and phones, on the same asteroid. Trade ore and fuel, haul each other out of holes, or put the whole rock on the TV and watch. More in [Playing together](docs/crew.md).

## Play it

The game runs on your own computer, and you play it in a browser. It needs [Bun](https://bun.sh/docs/installation).

```sh
git clone --depth 1 https://github.com/fatlard1993/void-driller.git
cd void-driller
bun install
bun start
```

Open [http://localhost:1040](http://localhost:1040), press **New Contract**, and pick a callsign.

The download is several hundred MB, nearly all of it music and voices; `--depth 1` leaves out the history, which is as big again. This site can't run the game itself: a server runs the rules, and a web page like this one has none. [Running it](docs/running.md) covers the options, saves, and keeping it on.

## Learn more

Every page, also as a site at [fatlard1993.github.io/void-driller](https://fatlard1993.github.io/void-driller/):

- [How to play](docs/playing.md): your first run, drilling, fuel, getting out alive, and getting paid.
- [The asteroids](docs/worlds.md): all sixteen, what's in them, and what it takes to get there.
- [Rigs and gear](docs/rigs.md): vehicles, drills, engines, parts, and everything the shop sells.
- [SpaceCo speaks](docs/spaceco.md): briefings, bulletins and a few seconds of each to hear.
- [Playing together](docs/crew.md): joining, trading, rescues, and a TV to watch on.
- [Running it](docs/running.md): options, saves, keeping it running, and who can reach it.
- [The contractor's handbook](docs/help.md): the help from the game's own console, lore and all.
- [Working on Void Driller](docs/code.md): the code, the tests, and how these pages are made.

## License

The code is [GPL v3](LICENSE). The art and sound, here and in the game, are by fatlard1993 under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): share and remix them, with credit, for anything that isn't commercial. [CREDITS.md](CREDITS.md) has the rest.
