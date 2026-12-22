# Era artwork

Blender scenes for the game screen (`client/src/lib/eraArt.ts` lists the eras that have one).
The finished pictures are in `client/src/assets/eras`.

The passengers and main props are Meshy models. They are not in git (about 34 MB):
put the `.glb` files in `meshy/`, or make new ones with `python meshy/batch.py`
(needs a Meshy API key, about 30 credits per model).

    python3.13 -m venv v && v/bin/pip install bpy==5.3.1 pillow numpy
    mkdir -p o2
    v/bin/python scenes.py dinosaur hi   # also: egypt, cyberpunk, capsule; "lo" for a quick preview
    v/bin/python post.py web             # adds sky and glow, writes the .webp files

`place.py` sets where each model stands.
