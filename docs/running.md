# Running it

Void Driller is a small server and a web page. The server runs the rules and keeps the saves, so the game needs it running, on your computer or on another one in the house.

## Get it

You need [Bun](https://bun.sh/docs/installation) and git.

```sh
git clone --depth 1 https://github.com/fatlard1993/void-driller.git
cd void-driller
bun install
bun start
```

Then open [http://localhost:1040](http://localhost:1040).

It's a big download, nearly 600 MB, because the music and the voices come with it uncompressed. `--depth 1` skips the history, which would double it.

## Options

Add them after `bun start`:

| Option              | What it sets                                                         | Without it             |
| ------------------- | -------------------------------------------------------------------- | ---------------------- |
| `--port`, `-p`      | The port it's served on                                              | `1040`                 |
| `--database`, `-d`  | The file the saves are in                                            | `~/.void-driller.json` |
| `--verbosity`, `-v` | How much it logs: `0` is only errors and warnings, `3` is everything | `1`                    |

```sh
bun start --port 8080 --database ~/games/drillers.json
```

## Saves

Every contract is in one file, `~/.void-driller.json`, and is saved as you play. Stop the server and start it again, and everyone is where they were. Copy the file to back it up.

`bun run db:clean` deletes that file, and every contract with it. It doesn't ask first.

## Keeping it running

On Linux or macOS, this starts it when you log in, and again if it stops:

```sh
bun run service:enable     # start it, on port 1040
bun run service:disable    # stop, and don't start again
```

## Getting a new version

```sh
git pull
bun install
```

`bun install` rebuilds the page too. Then start the game again, or run `bun run service:reload` if it's a service.

## Who can reach it

Anyone on your network can open the game and join a contract. There are no accounts or passwords, so keep it at home, and don't open it to the internet.

It answers only to this computer's own names and to private addresses. If another device gets refused, open the address that **Link** shows in Mission Control.
