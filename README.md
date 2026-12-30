# Pixel Fury

A one-on-one fighting game for the browser, in pixel art like the arcade classics of the 1990s. Pick a fighter, learn the combos and beat the computer or a friend beside you.

![Kaito lands the Rolling Tide combo on Zara at the carnival](images/fight.jpg)

## Features

- **Four fighters:** Kaito is balanced, Zara is fast, Bruno is a heavy grappler and Volt fights with electricity.
- **24 combos:** six for each fighter, made from punches and kicks in the right order.
- **Specials and supers:** three special moves and one super each. Your power bar fills as you fight.
- **Amplify:** spend power during a special to add a hit that launches your opponent and keeps the combo going.
- **Launchers and air combos:** knock your opponent up, then jump after them or hit them as they fall.
- **Combo breaker:** spend power to escape while you are being hit.
- **Real defence:** a block button, perfect blocks, and high, mid, low and overhead attacks that need different answers.
- **Throws:** forward or backward, and you can break out of one if you are quick.
- **Dashes:** forward to attack, back to get away.
- **Stage objects:** throw a barrel, drum, chair or gas tank, or leap out of the corner.
- **Four stages:** a harbor at sunset, a street carnival, a wrestling arena and a power station in the rain.
- **Modern lighting on pixel art:** wet floors that reflect the fight, light beams, real shadows, glowing hits, mist, flying grit and motion blur. The menu can switch back to the classic look.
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
| Throw | E | O | LT |
| Use a stage object | Q | ; | RT |

- **Specials:** press Special alone, with forward, or with down for three different moves.
- **Combos:** press the next button as each hit lands. An easy first one with Kaito is punch, punch, kick.
- **Amplify:** press Special again during a special. It costs 1 of your 4 power.
- **Combo breaker:** press Super while you are being hit. It costs 2 power. Supers cannot be broken.
- **Launcher:** back and Punch. Hold up to jump after your opponent.
- **Overhead:** back and Kick, or any jump attack. It must be blocked standing.
- **Low:** down and Kick. It must be blocked crouching.
- **High and mid:** standing punches are high and miss a crouching fighter. Kicks and most specials are mid and do not.
- **Throw:** use it up close to beat blocking. Hold back to throw behind you. Press Throw as soon as you are grabbed to break free.
- **Dash:** tap forward or back twice.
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
| `js/gfx.js` | Lighting, reflections, glow and film colour with WebGL 2 |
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
