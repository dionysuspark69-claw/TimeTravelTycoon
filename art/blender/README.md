# Era artwork

Blender scenes for the game screen (`client/src/lib/eraArt.ts` lists the eras that have one).
The finished pictures are in `client/src/assets/eras`.

The passengers and main props are Meshy models. They are not in git (about 34 MB):
put the `.glb` files in `meshy/`, or make new ones with `python meshy/batch.py`
(needs a Meshy API key, about 30 credits per model).

    python3.13 -m venv v && v/bin/pip install bpy==5.3.1 pillow numpy
    mkdir -p o2
    v/bin/python scenes.py dinosaur hi   # also: egypt, cyberpunk; "lo" for a quick preview
    v/bin/python post.py web             # adds sky and glow, writes the .webp files

`place.py` sets where each model stands.

The station pieces that appear as players upgrade:

    v/bin/python station.py day hi && v/bin/python station.py night hi
    v/bin/python pack_station.py ../../client/src/assets/station

`client/src/lib/station.ts` sets which upgrade adds which piece.

The people are rigged with Meshy (8 credits each), then posed and drawn in Blender:

    python rig_people.py dino0 dino1 ...      # needs m.py's call() helper and the task ids in state.json
    v/bin/python people_anim.py dinosaur      # also egypt, cyberpunk
    v/bin/python pack_people.py ../../client/src/assets/people

Rome, Medieval and Viking are in `scenes2.py` (`v/bin/python scenes2.py rome hi`), with their Meshy prompts in
`meshy/batch2.py` and `meshy/seer.py`. `post.py <folder> rome` adds the sky to one scene.

Renaissance, Industrial Revolution and Wild West are in `scenes3.py`, with their Meshy prompts in `meshy/batch3.py`.
They reuse the fountain, market cart, train and some people from other eras.

The time machine (model `tm2` in `meshy/batch4.py`) and each era's tent and ticket booth:

    v/bin/python machine.py day hi && v/bin/python machine.py night hi
    v/bin/python canopy.py hi             # or name some eras
    v/bin/python pack_era.py ../../client/src/assets/station

Draw anything that stands in a scene at the scene's own camera and size (1920x883). A picture with finer detail
looks sharper than everything around it.
