# Character models

- `artem.glb`: Quaternius, Ultimate Modular Men Pack, model Casual_Hoodie; CC0 1.0. https://quaternius.com/packs/ultimatemodularcharacters.html
- `masha.glb`: Quaternius, Ultimate Modular Women Pack, model Casual; CC0 1.0. https://quaternius.com/packs/ultimatemodularwomen.html
- Both copied without geometry edits from https://github.com/LuanDucate/Ducz.CharacterCreator/tree/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models
- License evidence from another mirror describing the same model packs: https://github.com/KujoStar/HitAtF8FQ/tree/ff720f5e425b79d5f4ddfd4a0834bf5282bfeafa/docs/licenses/Quaternius-CC0.txt ; `LICENSE-CC0.txt` is a local copy. The models are stock assets, not bespoke likenesses.

## Reference-inspired study (runtime, not a new likeness model)

The stock `masha.glb` file remains unchanged. `src/main.js` clones and darkens clothing and hair materials on Masha's instance and attaches three simple procedural hair shapes to the existing animated head bone. This is an early stylized interpretation of dark clothing and long dark hair visible in the user-provided mirror photo; the photo is not embedded into the game and no claim is made that the stock face, proportions, outfit details or reverse view match the person. The hair is rigidly attached to the head, not individually skinned or simulated, and can intersect the torso when animated. The existing animations are Quaternius stock clips. A bespoke likeness, natural hair, detailed clothing and professional-quality animation remain future work.

A static procedural mouth line was added to the head bone in response to the missing mouth. It is not integrated facial topology, facial rigging or lip sync; its placement is approximate and it can float or clip during animation and at side angles. The stock mesh still wears a T-shirt and trousers: a swimsuit and the requested custom body proportions have not been modeled.

## Temporary supporting cast (not bespoke realistic characters)

Five extra rigged, stylized stock models replace primitive fallback meshes for existing named gameplay roots. They are unmodified Quaternius CC0 models from the same source commit above, with their original 24 animation clips; they are not realistic character work or the final art direction. Roots, mission IDs, dialogues and saves remain unchanged. Each asset is loaded as its own skinned hierarchy (no skeleton cloning). In the event of a load failure the existing primitive fallback remains visible. The short waypoint routes are not pathfinding; shared stock walk/idle clips do not provide individualized acting, conversation, facial animation or evidence of a naturally grounded gait.

| File | Stock model source |
|---|---|
| `manager.glb` | [Male/Worker.glb](https://github.com/LuanDucate/Ducz.CharacterCreator/blob/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models/Male/Worker.glb) |
| `shop.glb` | [Female/Punk.glb](https://github.com/LuanDucate/Ducz.CharacterCreator/blob/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models/Female/Punk.glb) |
| `dj.glb` | [Male/Punk.glb](https://github.com/LuanDucate/Ducz.CharacterCreator/blob/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models/Male/Punk.glb) |
| `host.glb` | [Female/Formal.glb](https://github.com/LuanDucate/Ducz.CharacterCreator/blob/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models/Female/Formal.glb) |
| `collector.glb` | [Male/Casual_2.glb](https://github.com/LuanDucate/Ducz.CharacterCreator/blob/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models/Male/Casual_2.glb) |

License evidence: `LICENSE-CC0.txt` (Quaternius CC0), [source repository license](https://github.com/LuanDucate/Ducz.CharacterCreator/blob/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models/LICENSE-Quaternius.txt), original pack pages linked above. Individual file hashes can be checked with `sha256sum`. Masha's requested custom face, anatomy, swimsuit, and faithful resemblance to the photo are still not done; adding these other models does not address that requirement.
