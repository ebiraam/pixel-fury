# Pixel Fury

A one-on-one fighting game for the browser, in pixel art like the arcade classics of the 1990s. Pick a fighter, learn the combos and beat the computer or a friend beside you.

![Kaito lands the Rolling Tide combo on Zara at the carnival](images/fight.jpg)

## Features

- **Four fighters:** Kaito is balanced, Zara is fast, Bruno is a heavy grappler and Volt fights with electricity.
- **24 combos:** six for each fighter, made from punches and kicks in the right order.
- **Specials and supers:** three special moves and one super each. Your power bar fills as you fight.
- **Real defence:** a block button, high and low blocking, perfect blocks and throws.
- **Four stages:** a harbor at sunset, a street carnival, a wrestling arena and a power station in the rain.
- **Three ways to play:** arcade against the computer (easy, normal or hard), two players on one PC, or training with the combo list on screen.
- **Keyboard, controller or touch.**
- **Everything made by code:** the fighters, stages, effects, sounds and music use no image or audio files.

![Kaito starts his super move, Great Tsunami](images/super.jpg)

## Play

**[Play in your browser](https://ebiraam.github.io/pixel-fury/)**

To keep your own copy, click **Code > Download ZIP** on this page, unzip it and open `index.html` in a modern browser. There is nothing to install.

## Controls

| Action | Player 1 | Player 2 | Controller (Xbox names) |
|---|---|---|---|
| Move, jump, crouch | W A S D | Arrow keys | Stick or D-pad |
| Punch | F | J | X |
| Kick | G | K | Y |
| Block (hold) | T | I | LB |
| Special | H | L | B |
| Super (full power bar) | R | U | RB |

- **Specials:** press Special alone, with forward, or with down for three different moves.
- **Combos:** press the next button as each hit lands. An easy first one with Kaito is punch, punch, kick.
- **Throw:** hold Block and press Punch up close. It beats someone who keeps blocking.
- **Perfect block:** block just before a hit to take no damage.
- **Other keys:** P or Esc to pause, M for sound.

## For developers

Plain JavaScript with no build step and no libraries. The fight runs at a fixed 60 steps per second, separate from the drawing.

| File | What it does |
|---|---|
| `js/data.js` | Poses, moves, damage and speed of each fighter |
| `js/sim.js` | Fight rules and the computer opponent |
| `js/sprite.js` | Models the fighters in 3D and draws them as pixel art |
| `js/stage.js` | The four stages |
| `js/fx.js` | Hits, energy, lightning and dust |
| `js/audio.js` | Sounds and music |
| `js/main.js` | Menus, controls, screen and game loop |

Run the checks with [Node.js](https://nodejs.org/):

```
node tools/test.js
node tools/balance.js
```

The two text fonts, Anton and Barlow Condensed, load from Google Fonts. Offline, the game uses your system fonts instead.

## Credits

Made by [ebiraam](https://github.com/ebiraam) with help from [Claude](https://claude.com/claude-code), an AI assistant by Anthropic.
