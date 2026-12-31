# Pixel Fury

A one-on-one fighting game for the browser, drawn like a comic with thick ink lines and hard shadows. Pick a fighter, learn the strings and climb a tower to face its ruler, or fight a friend beside you.

![Bruno catches Sora in the middle of a combo on Lantern Street](images/fight.jpg)

## Features

- **Eleven fighters and a final boss:**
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
  - Morvane rules the towers. Finish one to play as Morvane.
- **Towers:** three of them, with five, seven or nine fights before the boss. Every fighter has an ending.
- **Four attack buttons:** light punch, heavy punch, light kick and heavy kick.
- **More than 120 strings:** at least ten for each fighter. They mix high, mid, low and overhead hits, so blocking one way is not enough.
- **Sixty special moves:** five for each fighter that nobody else has, done with two directions and an attack button. Every one can be amplified.
- **Attack animations of their own** for every fighter.
- **Launchers, air combos, combo throws and combo breakers.**
- **Real defence:** a block button, flawless blocks, throw breaks, and special moves you can punish after blocking them.
- **Stage objects:** throw one, or leap off one to get out of the corner.
- **Eight stages:** a harbor, a carnival, an arena, a power station, a street of shops, rooftops at night, a subway platform and the top of the tower.
- **Ways to play:** towers, one fight against the computer (four levels), two players on one device, or training that goes through every string and special.
- **Settings:** change every key and controller button, the volume, the lighting and more.
- **Keyboard, controller or touch.** On a phone, turn it sideways and add the page to your home screen to play in full screen.
- **Everything made by code:** the fighters, stages, effects, sounds and music use no image or audio files.

![Sora starts the super move Thousand Steps](images/super.jpg)

## Play

**[Play in your browser](https://ebiraam.github.io/pixel-fury/)**

To keep your own copy, click **Code > Download ZIP** on this page, unzip it and open `index.html` in a modern browser. There is nothing to install.

## Controls

You can change all of these in Settings.

| Action | Player 1 | Player 2 | PlayStation | Xbox |
|---|---|---|---|---|
| Move, jump, crouch | W A S D | Arrow keys | Stick or D-pad | Stick or D-pad |
| Light punch | U | Numpad 4 | Square | X |
| Heavy punch | I | Numpad 5 | Triangle | Y |
| Light kick | J | Numpad 1 | Cross | A |
| Heavy kick | K | Numpad 2 | Circle | B |
| Block (hold) | Space | Numpad 0 | L2 | LT |
| Grab | L | Numpad 3 | L1 | LB |
| Amplify | O | Numpad 6 | R2 | RT |
| Use a stage object | H | Numpad 7 | R1 | RB |
| Easy special | E | Numpad 8 | L3 | LS |
| Super | Q | Numpad 9 | R3 | RS |
| Pause | P or Esc | Numpad + | Options | Menu |

- **Strings:** press the next button as each hit lands. The move list shows them all, and how each hit must be blocked.
- **Specials:** tap two directions and an attack button quickly, such as back, forward, light punch. The easy special button does them without the directions.
- **Amplify:** press it during a special. It costs 1 of your 4 power.
- **Super:** block and amplify together with all 4 power.
- **Combo breaker:** block and amplify together while you are being hit. It costs 3 power. Supers cannot be broken.
- **Launchers:** some strings throw your opponent into the air. Hold jump to follow. A punch while jumping straight up also launches.
- **Combo throw:** press grab in the middle of a combo to stand your opponent up and keep going. It costs 1 power and works once in each combo.
- **Grab:** use it up close to beat blocking. Hold back to throw behind you. Press grab as soon as you are caught to break free.
- **Blocking:** low hits must be blocked crouching and overhead hits standing. High hits miss a crouching fighter.
- **Dash:** tap forward or back twice.
- **Flawless block:** press block just before a hit. You take no damage and the attacker is open.
- **Stage objects:** stand next to one and press the button. It costs 1 power.

## For developers

Plain JavaScript with no build step and no libraries. The fight runs at a fixed 60 steps per second, separate from the drawing.

| File | What it does |
|---|---|
| `js/moves.js` | Poses and the building blocks for attacks |
| `js/data.js` | Strings, specials, damage and speed of each fighter |
| `js/sim.js` | Fight rules and the computer opponent |
| `js/sprite.js` | Models the fighters in 3D and draws them in ink |
| `js/stage.js` | The eight stages and their objects |
| `js/fx.js` | Hits, energy, lightning and dust |
| `js/gfx.js` | Lighting, reflections and glow with WebGL 2 |
| `js/audio.js` | Sounds and music |
| `js/input.js` | Buttons, their names and the saved settings |
| `js/main.js` | Screens, towers, and what happens on every hit |
| `js/view.js` | Draws a fight |
| `js/menus.js` | Health bars and menus |
| `js/controls.js` | Keyboard, controller, touch and the game loop |

When you change a script, raise the `?v=` number in `index.html` so browsers load the new files together.

Run the checks with [Node.js](https://nodejs.org/):

```
node tools/test.js
node tools/balance.js
```

The two text fonts, Anton and Barlow Condensed, load from Google Fonts. Offline, the game uses your system fonts instead.

## Credits

Made by [ebiraam](https://github.com/ebiraam) with help from [Claude](https://claude.com/claude-code), an AI assistant by Anthropic.
