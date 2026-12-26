# Hushback

A party board game for 4 to 8 players on one shared screen. It runs in a web browser, so the TV is the board.

**[Play Hushback](https://aumpatel16.github.io/hushback/)**

> Long ago, the sea swallowed the land. Only one town was left, because it was built on a turtle. His name is Hushback, and he has been asleep for three hundred years. Tonight the town of Lull holds its Night Market on his back. Whoever holds the most moon pearls at sunrise becomes the new Lantern Keeper. Just don't wake him.

## Play it on a TV

1. Open the game on a laptop in Chrome, Edge, Safari or Firefox.
2. Put the laptop on the TV with HDMI, AirPlay or Cast.
3. Press **Watch how to play** for the 90-second video. It also plays before your first game, unless you untick it.
4. Press **Play**, pick your merchants, then press **F** for full screen. Pass the mouse or trackpad around, or let one person click.

Empty seats can be played by the computer. The game saves itself after every move, so you can close it and continue later on the same computer.

## Host your own copy with GitHub Pages

There is nothing to build or install.

1. Create a new public repository on GitHub.
2. Choose **Add file, then Upload files**, and drag in everything in this folder: `index.html`, `README.md`, and the `css`, `js`, `media`, `tests` and `tools` folders.
3. Commit the files.
4. Open **Settings, then Pages**. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
5. After a minute or two your game is at `https://YOUR-NAME.github.io/YOUR-REPOSITORY/`.

The page loads its 3D library (three.js) and two fonts from public servers, so players need an internet connection.

To try it on your own computer first, run this in the folder and open http://localhost:8000:

```bash
python3 -m http.server 8000
```

## The rules in one minute

**Goal:** have the most moon pearls at sunrise.

**On your turn,** roll two dice and choose:

- **Tiptoe:** move one die. The other die rings the market bell, and every stall with that number pays its owner, whoever's turn it is.
- **Stomp:** move both dice. You go further, but no bell rings and you make noise.

**Stalls** cost glim to buy and upgrade. They pay you on their bell, and visitors pay you a toll. Own all three of a color and tolls double, plus 2 pearls at sunrise.

**The Pale Moth** sells moon pearls. Reach her with the money, buy one, and she flies off somewhere new.

**Noise** is shared. When the bar fills, Hushback wakes: the loudest player pays the quietest, one district floods, and one rule changes for everyone. The fourth time, he dives and the game ends early.

**Every hour** the whole table plays a quick game at once with real fingers: bet on a snail, bid in silence, dive, share or grab, point at the guilty, or toast a friend.

Nobody is ever knocked out. The full rules are under **Rules** in the game.

## Where the ideas come from

Hushback is an original game. It borrows ideas from games people love, not their names, boards, art or text.

| Game | What makes it fun | What it became here |
| --- | --- | --- |
| Monopoly | Owning places, rent, haggling | Stalls, tolls, full colors, deals |
| Catan | You earn on other people's turns | The market bell |
| Snakes and Ladders | Sudden leaps | Blowholes that launch you |
| Risk | Attacking a rival face to face | Scuffles and the Crooked Deed |
| King of Tokyo | One spot everyone wants | The Keeper's Hat |
| Camel Up | Shouting at a race you bet on | The Snail Derby |
| Incan Gold | One more step, or run? | The Hollow and the Long Dive |
| Jenga | Shared dread, one person to blame | The noise bar |
| Cosmic Encounter | Everyone breaks a rule their own way | Eight merchants with talents |
| Betrayal at House on the Hill | The rules shift mid-game | Omens when Hushback wakes |

What Hushback fixes: Monopoly runs long and knocks people out, so this has a fixed number of hours and no elimination. Catan can leave you waiting, so the bell and the hourly games keep everyone busy.

## How it was tested

The rules live in one file, `js/engine.js`, which the game, the computer players and the tests all share.

| Test | What it does | Result |
| --- | --- | --- |
| `sh tests/par.sh fuzz 6000` | 30,000 games of random moves, checking the rules after each one | No dead ends, no broken rules, longest game 323 inputs |
| `sh tests/par.sh sim 6000` | 30,000 games between computer players | Every seat wins within about 2 points of an even share. Every merchant wins 0.88 to 1.12 times a fair share |
| `sh tests/par.sh strategies 1500` | One stubborn strategy against normal players | None wins clearly more than its share. Random clicking wins about a tenth of it |
| `tests/monkey.js` | Clicks random buttons on the real screens | No errors and no stuck screens in the final runs |

The player at the front 60% of the way through goes on to win about 31 to 43% of the time, so a lead helps but doesn't settle it.

These numbers come from computer players. Playing times shown in the game are estimates. To change the balance, edit `HB.RULES` near the top of `js/engine.js` and run the tests again. They use the JavaScript engine built into macOS, or Node.js elsewhere.

## Files

- `index.html`, `css/style.css`: the page
- `js/board.js`: the map, merchants, curios, omens and events
- `js/engine.js`: the rules. `js/bots.js`: the computer players
- `js/scene.js`, `js/models.js`: the 3D world
- `js/hud.js`, `js/minigames.js`, `js/icons.js`: panels, hourly games, icons
- `js/audio.js`: music and sound, made live in the browser
- `js/video.js`: plays the video. `js/main.js`: ties it together
- `media/how-to-play.mp4`: the how-to-play video
- `tools/`: makes the video (macOS with Chrome). Edit `tools/script.js`, run `tools/voice.py` to record it, then `tools/film.py` to film it

The narrator is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), an open AI voice under the Apache 2.0 license, which allows public and commercial use. The voice is `af_heart` at speed 0.95.
