# Character models

- `artem.glb`: Quaternius, Ultimate Modular Men Pack, model Casual_Hoodie; CC0 1.0. https://quaternius.com/packs/ultimatemodularcharacters.html
- `masha.glb`: Quaternius, Ultimate Modular Women Pack, model Casual; CC0 1.0. https://quaternius.com/packs/ultimatemodularwomen.html
- Both copied without geometry edits from https://github.com/LuanDucate/Ducz.CharacterCreator/tree/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08/public/models
- License evidence from another mirror describing the same model packs: https://github.com/KujoStar/HitAtF8FQ/tree/ff720f5e425b79d5f4ddfd4a0834bf5282bfeafa/docs/licenses/Quaternius-CC0.txt ; `LICENSE-CC0.txt` is a local copy. The models are stock assets, not bespoke likenesses.

## Reference-inspired study (runtime, not a new likeness model)

The stock `masha.glb` file remains unchanged. `src/main.js` clones and darkens clothing and hair materials on Masha's instance and attaches three simple procedural hair shapes to the existing animated head bone. This is an early stylized interpretation of dark clothing and long dark hair visible in the user-provided mirror photo; the photo is not embedded into the game and no claim is made that the stock face, proportions, outfit details or reverse view match the person. The hair is rigidly attached to the head, not individually skinned or simulated, and can intersect the torso when animated. The existing animations are Quaternius stock clips. A bespoke likeness, natural hair, detailed clothing and professional-quality animation remain future work.

A static procedural mouth line was added to the head bone in response to the missing mouth. It is not integrated facial topology, facial rigging or lip sync; its placement is approximate and it can float or clip during animation and at side angles. The stock mesh still wears a T-shirt and trousers: a swimsuit and the requested custom body proportions have not been modeled.
