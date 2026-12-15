# Результаты проверок этапа PBR

Среда: Linux sandbox, Node.js 22.22.3, Python 3, headless Chromium с SwiftShader; desktop 1280×720 и эмуляция mobile 390×844. Ни физический Infinix Note 30, ни его GPU/нагрев/FPS не проверены. Сеть в автономном HTML блокируется проверкой `browser_smoke` через контроль failed requests; игра загружала встроенные ресурсы.

- `python3 scripts/build_shapel_3d.py` — PASS: создание HTML/source ZIP и проверка их `testzip`.
- `node tests/test_asphalt.cjs` — PASS: мировые UV для верхних вершин, наличие UV для AO, sRGB/linear, анизотропия, атомарность сбоя и назначение карт. Не оценивает внешний вид или GPU.
- `node tests/test_shapel_glb.cjs`, `test_skinned_hero.cjs`, `test_optimized_hero.cjs`, `test_npc_behavior.mjs`, `test_camera.mjs`, `test_shapel_legend.cjs` — PASS. Тест сюжета работает на моках, тесты рига не удостоверяют художественное качество.
- `browser_asphalt.cjs` — PASS: Chromium с инструментированием ссылки на материал: все 4 карты назначены; при намеренном сетевом отказе normal сохраняется процедурный fallback и старт разблокирован. Вызванная намеренная ошибка загрузки — часть сценария, не скрытый PASS фактической загрузки.
- `browser_smoke.cjs` — PASS: автономный HTML, mobile эмуляция и desktop, модели, движение, пауза, настройки, сохранение/reload без ошибок. Повторно выполнен после освобождения старой CanvasTexture.
- `browser_story.cjs` — PASS один исход и старые побочные ветки, телепортация игрока и ускоренные вызовы update; это не реальное прохождение. `browser_new_story.cjs` — PASS вступление без инструментации.
- `browser_asphalt_compare.cjs` — PASS, реальные кадры `asphalt-before.png`, `asphalt-after.png`: 1280×720, high, одинаковый стартовый ракурс и дневной свет, разные времена симуляции дают разные позы NPC. До — коммит 4187675, после — текущий рабочий код. Видно изменение дороги, но не законченный город или согласованный стиль.
- `browser_asphalt_gameplay.cjs` — запись `asphalt-gameplay.webm` на немодифицированном HTTP-сервере с автоматическими клавишами, без телепортации и подмены кода; сам тест не доказывает прохождение сценария.
- `browser_visual_metrics.cjs`: текущий кадр 169 вызовов и 53 680 треугольников; 11 кадров за 5.4664 секунд в программном рендерере при одном запуске, 21 текстура, 240 геометрий. Не публиковать это как FPS реального GPU; тест инструментирует игровую сцену.

Запуск браузерных проверок в этой среде: `env LD_LIBRARY_PATH="$PWD/.cache/mozilla/dist/Linux6.1_x86_64_cc_glibc_PTH_64_OPT.OBJ/lib" PLAYWRIGHT_CORE_PATH="$PWD/.cache/browser/node_modules/playwright-core" CHROMIUM_PATH=/tmp/chromium SHAPEL_TEST_URL=http://127.0.0.1:8090/ node tests/browser_asphalt.cjs`. `.cache` и `/tmp/chromium` непереносимы; для повторения нужны локальные Chromium и Playwright Core. Не проводились: ручной плейтест, телефон, Godot-бенчмарк, все ветки и все разрешения.

## Итерация Маши: уклонение от автомобиля
- `node tests/test_npc_behavior.mjs` — PASS: прежние перемещения, реакция, препятствия и блокировка автомобилем.
- `node tests/test_masha_dodge.mjs` — PASS: Маша входит в состояние `dodging` при приближении автомобиля, смещается от него, cooldown не даёт триггеру срабатывать каждый кадр.
- `python3 scripts/build_shapel_3d.py` — PASS: автономный HTML и source ZIP созданы; ZIP CRC проверяется сборщиком.
- Во время визуального уклонения используется совместимый клип `Roll` уже имеющегося ригованного GLB Маши. Загруженный `Combat-Dodge-1.glb` остаётся исходным ресурсом и не ретаргетирован.
- Не проверено: реальный браузерный ручной плейтест, физический Android, художественная точность лица/анатомии/одежды по фото, непрерывная анимация самого Gaussian Splat.
