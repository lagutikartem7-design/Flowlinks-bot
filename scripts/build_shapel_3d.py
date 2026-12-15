"""Build the standalone game and a source ZIP using only Python's standard library."""
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
game = ROOT / 'shapel-3d'
html = (game / 'index.html').read_text(encoding='utf-8')
css = (game / 'style.css').read_text(encoding='utf-8')
photo = b64encode((game / 'assets/menu-photo.jpg').read_bytes()).decode('ascii')
assert 'assets/menu-photo.jpg' in css
css = css.replace('assets/menu-photo.jpg', 'data:image/jpeg;base64,' + photo)
engine = (game / 'vendor/engine.js').read_text(encoding='utf-8')
world_js = (game / 'world-assets.js').read_text(encoding='utf-8')
audio_js = (game / 'audio.js').read_text(encoding='utf-8')
sound = b64encode((game / 'assets/audio/ui-select.ogg').read_bytes()).decode('ascii')
import json
environment = {p.stem: 'data:model/gltf-binary;base64,' + b64encode(p.read_bytes()).decode('ascii') for p in sorted((game / 'assets/environment').glob('*.glb'))}
# This project uses named ES-module exports/imports. The standalone legacy bundle
# is assembled in dependency order; no runtime module fetches are needed offline.
import re
module_paths = ['src/vehicle/traffic.js', 'src/vehicle/physics.js', 'src/vehicle/collision.js', 'src/vehicle/suspension.js', 'src/world/city-map.js', 'src/world/props.js', 'src/world/apartment-layout.js', 'src/world/apartment.js', 'src/world/courtyard-layout.js', 'src/world/courtyard.js', 'src/world/day-cycle.js', 'src/world/district-expansion.js', 'src/world/road.js', 'src/world/asphalt.js', 'src/world/streets.js', 'src/world/neighbourhood.js', 'src/npc/behavior.js', 'src/player/camera.js', 'src/player/collision.js', 'src/player/movement-input.js', 'src/player/locomotion.js', 'src/player/hero-clips.js', 'src/systems/frame-monitor.js', 'src/save/state.js', 'src/save/portable.js', 'src/missions/story-data.js', 'src/missions/interaction-points.js', 'src/missions/delivery-timer.js', 'src/missions/prologue-text.js', 'src/main.js']
parts = []
for name in module_paths:
    text = (game / name).read_text(encoding='utf-8')
    text = re.sub(r'^import .*?;\s*$', '', text, flags=re.MULTILINE)
    text = re.sub(r'^export (?=(?:const|function|async function)\b)', '', text, flags=re.MULTILINE)
    if re.search(r'^(?:import|export)\b', text, flags=re.MULTILINE):
        raise ValueError('Unsupported module syntax in ' + name)
    parts.append(text)
splats = {p.stem: 'data:application/octet-stream;base64,' + b64encode(p.read_bytes()).decode('ascii') for p in sorted((game / 'assets/splats').glob('*.vsplat'))}
characters = {p.stem: 'data:model/gltf-binary;base64,' + b64encode(p.read_bytes()).decode('ascii') for p in sorted((game / 'assets/characters').glob('*.glb'))}
js = '\n'.join(parts)
(game / 'game.js').write_text(js, encoding='utf-8')  # generated compatibility/test bundle

license_text = '\n\n'.join((game / 'vendor' / name).read_text(encoding='utf-8') for name in ('THREE-LICENSE.txt','VIGGLE-SPLAT-ENGINE-LICENSE.txt','ZSTDDEC-LICENSE.txt'))
model = b64encode((game / 'assets/shapel_character_optimized_normals.glb').read_bytes()).decode('ascii')
car = b64encode((game / 'assets/kenney/sedan.glb').read_bytes()).decode('ascii')
assert '</script' not in engine.lower() and '</script' not in js.lower() and '</script' not in world_js.lower() and '</script' not in audio_js.lower()
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
html = html.replace('<script src="vendor/engine.js"></script>', '<!-- Bundled engine licenses:\n' + license_text + '\n--><script>' + engine + '</script>')
html = html.replace('<script src="world-assets.js"></script>', '<script>window.SHAPEL_ENV_GLB=' + json.dumps(environment) + ';</script><script>' + world_js + '</script>')
html = html.replace('<script src="audio.js"></script>', '<script>window.SHAPEL_SOUND={"ui-select":"data:audio/ogg;base64,' + sound + '"};</script><script>' + audio_js + '</script>')
pbr = {name: 'data:image/' + ('jpeg' if ext == 'jpg' else 'png') + ';base64,' + b64encode((game / ('assets/pbr/asphalt-' + name + '.' + ext)).read_bytes()).decode('ascii') for name, ext in [('color','jpg'),('normal','png'),('roughness','png'),('ao','jpg')]}
html = html.replace('<script type="module" src="src/main.js"></script>', '<script>window.SHAPEL_PBR=' + json.dumps(pbr) + ';</script><script type="module" src="src/main.js"></script>')
html = html.replace('<script type="module" src="src/main.js"></script>', '<script>window.SHAPEL_SPLATS=' + json.dumps(splats) + ';window.SHAPEL_CHARACTERS=' + json.dumps(characters) + ';window.SHAPEL_GLB="data:model/gltf-binary;base64,' + model + '";window.SHAPEL_CAR_GLB="data:model/gltf-binary;base64,' + car + '";</script><script>' + js + '</script>')
assert 'src="vendor/' not in html and 'src="game.js"' not in html
standalone = ROOT / 'shapel-3d-standalone.html'
standalone.write_text(html, encoding='utf-8')
with ZipFile(ROOT / 'shapel-3d-html.zip', 'w', ZIP_DEFLATED, compresslevel=9) as z:
    z.write(standalone, 'shapel-3d.html')
with ZipFile(ROOT / 'shapel-3d-source.zip', 'w', ZIP_DEFLATED, compresslevel=9) as z:
    for path in sorted(game.rglob('*')):
        if path.is_file() and path.suffix.lower() != '.webm':
            z.write(path, path.relative_to(ROOT))
    for name in ('AGENTS.md','PROJECT_STATUS.md','TECHNICAL_AUDIT.md','CHANGELOG.md','TEST_REPORT.md','NEXT_SESSION.md'):
        z.write(ROOT / name, name)
    z.write(ROOT / 'scripts/build_shapel_3d.py', 'scripts/build_shapel_3d.py')
    z.write(ROOT / 'scripts/audit_shapel_assets.py', 'scripts/audit_shapel_assets.py')
    z.write(ROOT / 'scripts/audit_character_assets.py', 'scripts/audit_character_assets.py')
    z.write(ROOT / 'tests/test_shapel_inventory.py', 'tests/test_shapel_inventory.py')
    for name in ('shapel-operation-gryaznulka-MVP.zip', 'shapel-operation-gryaznulka.zip'):
        z.write(ROOT / name, name)
    z.write(ROOT / 'scripts/rig_shapel_experimental.py', 'scripts/rig_shapel_experimental.py')
    z.write(ROOT / 'scripts/optimize_shapel.py', 'scripts/optimize_shapel.py')
    z.write(ROOT / 'scripts/build_splat_renderer.py', 'scripts/build_splat_renderer.py')
    for name in ('engine.js','package.json','package-lock.json'):
        z.write(ROOT / 'tools/splat-renderer' / name, 'tools/splat-renderer/' + name)
    for name in ('browser_user_splats.cjs', 'browser_splats_offline.cjs', 'test_movement_input.mjs', 'browser_analog_movement.cjs', 'browser_new_opening_walk.cjs', 'browser_new_game_backup.cjs', 'browser_camera_wall.cjs', 'test_pedestrian_recovery.mjs', 'browser_pedestrian_recovery.cjs', 'browser_pointer_interrupt.cjs', 'browser_visibility_pause.cjs', 'test_traffic_pedestrians.mjs', 'browser_traffic_pedestrians.cjs', 'browser_delivery_route.cjs', 'test_delivery_timer.mjs', 'browser_delivery_timer.cjs', 'browser_vehicle_route.cjs', 'test_interaction_points.mjs', 'browser_interaction_points.cjs', 'test_portable_save.mjs', 'browser_portable_save.cjs', 'test_locomotion.mjs', 'test_hero_clips.mjs', 'browser_locomotion.cjs', 'test_shapel_legend.cjs', 'test_shapel_glb.cjs', 'browser_smoke.cjs', 'browser_story.cjs', 'browser_walkthrough.cjs', 'browser_comparison.cjs', 'browser_visual_compare.cjs', 'browser_visual_metrics.cjs', 'browser_new_story.cjs', 'test_npc_behavior.mjs', 'test_camera.mjs', 'test_skinned_hero.cjs', 'test_optimized_hero.cjs', 'browser_character_evidence.cjs', 'browser_hero_clip.cjs', 'browser_quality_clip.cjs', 'browser_masha.cjs', 'browser_masha_reference.cjs', 'test_masha_dodge.mjs', 'test_masha_dodge_integration.mjs', 'test_masha_dodge_edges.mjs', 'browser_masha_dodge_proxy.cjs', 'browser_cast.cjs', 'browser_cast_fallback.cjs', 'browser_story_choices.cjs', 'browser_fragment_gameplay.cjs', 'browser_asphalt_compare.cjs', 'browser_asphalt.cjs', 'browser_asphalt_gameplay.cjs', 'test_asphalt.cjs', 'test_day_cycle.mjs', 'browser_day_cycle.cjs', 'test_city_map.mjs', 'test_frame_monitor.mjs', 'browser_frame_monitor.cjs', 'browser_intro_phone.cjs', 'test_district_shop.mjs', 'browser_district_shop.cjs', 'browser_recovered_district.cjs', 'test_district_layout.mjs', 'test_traffic_ai.mjs', 'test_traffic_junction.mjs', 'test_vehicle_physics.mjs', 'test_vehicle_collision.mjs', 'test_vehicle_suspension.mjs', 'test_vehicle_asset.cjs', 'test_character_normals.cjs', 'test_nightshift_normals_unchanged.cjs', 'browser_nightshift_normals.cjs', 'browser_vehicle_nightshift.cjs', 'browser_vehicle_save_recovery.cjs'):
        z.write(ROOT / 'tests' / name, 'tests/' + name)
for filename in ('shapel-3d-html.zip', 'shapel-3d-source.zip'):
    with ZipFile(ROOT / filename) as z:
        assert z.testzip() is None
    print(filename, (ROOT / filename).stat().st_size, 'bytes')
