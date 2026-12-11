# Asphalt

Poly Haven, **asphalt_04**, CC0 1.0: https://polyhaven.com/a/asphalt_04

Source mirror (including original license/readme): https://github.com/jmkekala/metrum_rise/tree/162ac952bff2cf87553c02905e34a626bc709a25/godot/assets/textures/road/asphalt_04

The diffuse, OpenGL normal, roughness and ambient occlusion maps were resized from 2048×2048 to 512×512; the 16-bit roughness was converted to 8-bit. No metallic map is used: asphalt is nonmetallic (metalness 0). All four maps use the same UVs, repeating every 4 world units. Color is sRGB; other maps are linear. The original surface is a photographic texture and can contrast with the low-poly surroundings.

Now used by `src/world/asphalt.js` on the original road geometry. License/source readme: `LICENSE-asphalt.txt`. Maps are loaded atomically with procedural fallback and embedded in offline HTML. World-space UV repeat is 4 units; visible repetitions and stylistic contrast remain.
