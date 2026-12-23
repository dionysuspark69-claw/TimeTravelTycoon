# Living eras

How the files in `client/src/assets/living` were made. `eras.ts` says what each era uses. All tools are free.

| Files | Made with |
| --- | --- |
| `egypt/` `far, mid, boat, plants, station, tent .webp` | `art/blender/living_egypt.py hi <layer>` (uses the helpers beside it), then `pack_layers.py` |
| `moves.bin`, `moves.json` | CMU recordings (BVH) through `convert_bvh.py`, then `trim_moves.py`, which also turns the walks into loops |
| `dinosaur/*.webp`, `rome/*.webp` | `art/blender/living_eras.py <era> hi <layer>`, then `pack_layers.py <era>` |
| the other six eras' `*.webp` | `art/blender/living_more.py <era> hi <layer ...>`, which re-lights and re-frames the painted scenes in `scenes*.py`, then `pack_layers.py <era>` |
| people, `machine.glb`, animals | the game's Meshy models, reduced with `gltf-transform optimize`, then `slim_models.mjs` |

The scripts expect their inputs in the working folder; they are kept as a record of the settings used.

Movement data: CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu (free to use, including commercially),
BVH conversion from github.com/una-dinosauria/cmu-mocap.
