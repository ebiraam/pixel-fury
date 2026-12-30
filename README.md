# Pixel Fury

A one-on-one fighting game for the browser, in pixel art like the arcade classics of the 1990s. Pick a fighter, learn the combos and beat the computer or a friend beside you.

![Kaito lands the Rolling Tide combo on Zara at the carnival](images/fight.jpg)

## Features

- **Eleven fighters:**
  - Kaito is balanced, with waves and a rising strike.
  - Zara is fast and fights with her legs.
  - Bruno is a heavy grappler.
  - Volt fights with electricity.
  - Nyx throws kunai and steps through shadows to appear behind you.
  - Ember keeps you away with fireballs and pillars of fire.
  - Rivet is a repair robot with a hook that pulls you in.
  - Master Goh waits, then turns your attack around.
  - Ren fights with a katana and moves things by thought.
  - Sora has quick footwork and kicks faster than anyone.
  - Kaen burns the ground and steps through fire to appear behind you.
- **66 combos:** six for each fighter, all different. They mix high, mid, low and overhead hits, so blocking one way is not enough.
- **Specials and supers:** three special moves and one super each. Your power bar fills as you fight.
- **Amplify:** spend power during a special to change how it ends. One for each fighter launches. The others hit harder, stun, switch sides or drain power.
- **Launchers and air combos:** every fighter has their own launcher and overhead inside their combos. Knock your opponent up, then jump after them or hit them as they fall. Each hit lifts them less, so every combo ends.
- **Combo breaker:** spend power to escape while you are being hit.
- **Real defence:** a block button, flawless blocks that stop an attack, and special moves you can punish after blocking them.
- **Throws:** forward or backward, and you can break out of one if you are quick. Spend power to throw in the middle of a combo and stand your opponent back up.
- **Dashes:** forward to attack, back to get away.
- **Stage objects:** spend power to throw a barrel, drum, chair or gas tank, or leap out of the corner.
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
- **Amplify:** press Special again during a special. It costs 1 of your 4 power. The move list in the pause menu says what each one does.
- **Combo breaker:** press Super while you are being hit. It costs 3 power. Supers cannot be broken.
- **Launcher:** every fighter has at least one combo that ends in a launcher, such as Kaito's punch, kick, punch. Hold up to jump after your opponent. A punch while jumping straight up also launches.
- **Overhead:** found inside combos, and every jump attack is one. It must be blocked standing.
- **Combo throw:** press Throw in the middle of a combo to stand your opponent up and keep going. It costs 1 power and works once in each combo.
- **Low:** down and Kick. It must be blocked crouching.
- **High and mid:** standing punches are high and miss a crouching fighter. Kicks and most specials are mid and do not.
- **Throw:** use it up close to beat blocking. Hold back to throw behind you. Press Throw as soon as you are grabbed to break free.
- **Dash:** tap forward or back twice.
- **Flawless block:** press block just before a hit. You take no damage and the attacker is open. Tapping block over and over does not work.
- **Punish:** special moves leave the attacker open when you block them, so hit back.
- **Stage objects:** stand next to one and press the button. It costs 1 power.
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
