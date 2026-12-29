# Working on Void Driller

It's JavaScript, on [Bun](https://bun.sh), with [Phaser](https://phaser.io) for the asteroid, [@vanilla-bean/components](https://github.com/fatlard1993/vanilla-bean-components) for everything around it, and @vanilla-bean/web-game-framework for rooms, seats and sockets.

## Running it while you change it

```sh
bun install
bun dev --database /tmp/drill.json    # a save of its own, so yours is safe
bun run test
bun run lint
bun run format
```

`bun dev` rebuilds the page as you edit and restarts when a server file changes. A new contract can then start on any asteroid, and Mission Control has a link to a dev console. The terminal takes commands too: `help` lists them.

`bun run dev:clean` deletes `~/.void-driller.json` first. That's your real save.

`bun run test` runs the tests, then the documents in `lld/`. `bun install` sets up a pre-push hook that runs lint and both.

## Where things are

| Path                              | What's there                                                           |
| --------------------------------- | ---------------------------------------------------------------------- |
| `constants/`                      | The numbers: asteroids, minerals, rigs, items, aliens, achievements    |
| `server/Game.js`                  | A contract, and what a driller can do in it                            |
| `server/actions.js`               | What a page may ask for, checked before the game does it               |
| `server/generateAsteroid.js`      | A new asteroid                                                         |
| `server/effects.js`               | Explosions, spills and falls                                           |
| `utils/`                          | What the server and the page both work out: movement, prices, the grid |
| `client/Play/`                    | The game in the page, and its dialogs                                  |
| `client/Watch/`                   | The TV's view                                                          |
| `lld/`                            | What was decided about the rules and why, checked as tests             |
| `docs/help.md`, `docs/briefings/` | Read by the game as well as by people                                  |

The server decides everything. The page shows what a path would cost, but the server works it out again.

## The rules, written down

`lld/` has a document for each part of the game whose rules lean on each other: [digging](../lld/digging.lld.md), [lava, gas and explosives](../lld/hazards.lld.md), [what SpaceCo pays and charges](../lld/market.lld.md) and [a new asteroid](../lld/asteroid.lld.md). Their claims run as tests, with [lldtdd](https://fatlard1993.github.io/lldtdd/), on small asteroids drawn in the claim. A change to one is a change to the game's design, and its commit says why.

`bun run lld` runs them alone, and `bun run lld lld/digging.lld.md` only that one.

## These pages

`README.md` and `docs/*.md` are also the site at [fatlard1993.github.io/void-driller](https://fatlard1993.github.io/void-driller/). `bun run build:site` writes it to `site/build`, and fails on a dead link or a missing picture. A push to `main` that touches them deploys it.

- Link between pages by their `.md` paths. A new page goes in the README's "Learn more", which sets the order.
- The tables in [Rigs and gear](rigs.md) and [The asteroids](worlds.md) are checked against `constants/` by the tests.
- `docs/help.md` is the game's own help, so it has no heading, and its callouts are written for the console.

## The pictures

`bun run screenshots` retakes them all, and `bun run screenshots dig rigs` only those. It needs Chrome, and ffmpeg for the moving ones.

It starts a server of its own on a spare port, with made-up contracts from `scripts/screenshotScene.js` in a temporary folder. Your save is never opened, and a picture that would show this computer's name, user or address fails.

## The sound

`bun run clips` cuts the site's few clips from the game's wavs into `site/audio/`. A page links to one by its address on the site, and the site turns the link into a player. Keep them short, and keep the credit on any page that shows the art or plays the sound.
