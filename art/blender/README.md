# Era artwork

Blender scenes for the redesigned game screen. Not used by the game yet.

    python3.13 -m venv v && v/bin/pip install bpy==5.3.1 pillow numpy
    mkdir -p o2
    v/bin/python scenes.py dinosaur hi   # also: egypt, cyberpunk, capsule; "lo" for a quick preview
    v/bin/python post.py web2            # adds sky and glow, writes the .webp files

Each era gives one background and one strip of four passengers.
