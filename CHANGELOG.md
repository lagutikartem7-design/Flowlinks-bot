# Изменения

## После 4187675 — частичный этап PBR и именования
- `src/world/asphalt.js`, `src/world/road.js`, `src/main.js`: четыре существующих CC0 карты асфальта установлены атомарно на три исходных дорожных меша; 4 единицы на повтор UV, отказ любой карты сохраняет предыдущую процедурную поверхность. Карты цвета/данных используют разные color space. Плоскости поверх дороги не добавлены.
- `scripts/build_shapel_3d.py`: те же карты встраиваются в автономный HTML; добавлены соответствующие тесты в source ZIP.
- `assets/pbr/LICENSE-asphalt.txt`, `SOURCE.md`: источник и лицензия Poly Haven. `index.html`, `src/missions/`, `src/main.js`, актуальный дизайн и README: отображаемое имя Дербан; стабильные ID/файлы не переименованы.
- `tests/test_asphalt.cjs`, `browser_asphalt.cjs`, `browser_asphalt_compare.cjs`, `browser_asphalt_gameplay.cjs`: проверки UV/material/fallback, реальное браузерное связывание карт, сравнение, видео. Обновлены существующие тесты под изменения.
- `qa/asphalt-before.png`, `asphalt-after.png`, `asphalt-gameplay.webm` — реальные автоматические материалы. Текстура не решает стиль зданий и персонажей.
