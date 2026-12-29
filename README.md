# Halflight

An endless runner on a bridge that exists in two worlds at once. Swipe to change lane, jump and slide. Tap to cross between the sunlit world and the moonlit one.

Made with Godot 4.8 (Mobile renderer). The rules and plans are in [DESIGN.md](DESIGN.md).

## Run and test

```sh
godot --path godot                                                # play: arrows or WASD, space to cross
godot --path godot -- run bot seed=7 shots=/tmp/out count=8       # autopilot, saving screenshots
godot --headless --path godot --script tests/sim.gd -- 0 4        # rules test, part 0 of 4: run 0 to 3 side by side
godot --headless --path godot --export-debug Android ../build/halflight.apk
adb install -r build/halflight.apk
```

Needs the Godot 4.8 Android export templates, Android build-tools 36.1.0 and platform 36.

## Rebuild the assets (optional, the results are already in the repo)

```sh
npm install && python3 -m venv .venv && .venv/bin/pip install numpy pillow scipy soundfile
python3 tools/assets.py "$PWD"             # downloads the scans and cuts them down for phones
.venv/bin/python tools/alpha.py "$PWD"     # leaf transparency
.venv/bin/python tools/music.py "$PWD"     # music and sound effects
```

`tools/sky.py` needs the skies in `raw/sky` converted to `.npy` first.

## Credits

- Stone, wood, plants, statues, lanterns and skies: [Poly Haven](https://polyhaven.com), CC0
- Fonts: Marcellus, Figtree and Caprasimo, SIL Open Font License
- Music and sound effects: made for this game by `tools/music.py`
- Runner (`godot/models/runner/runner.glb`): **stand-in only**. The "Vanguard" character from Adobe Mixamo, taken from the three.js examples. Its raw file must not be published, so keep this repo private until it is replaced.
