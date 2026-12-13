# ШАПЕЛЬ: ОПЕРАЦИЯ ГРЯЗНУЛЬКА — 2D-прототип

Это исправленная версия загруженного Canvas 2D MVP, **не готовая 3D-игра** и не игра уровня GTA IV. В архиве пользователя Android APK не было; изображение Маши — референс, не 3D-модель. Детали аудита и ограничений: `AUDIT_RU.md`. Отдельная 3D-версия находится в `shapel-3d/` исходного репозитория; автоматической миграции между ними нет.

## Запуск

Node.js 22:

```sh
npm ci
npm run dev
# production
npm run build
npm run preview
```

WASD/стрелки — движение; Shift — бег; E — разговор; M — карта; P — телефон; Esc — пауза. На сенсорном экране — джойстик и кнопки. Новая игра перезаписывает сохранение этой версии.

## Android debug APK

Нужны Node 22, **JDK 21**, Android SDK Platform 35 и Build Tools 35.0.0. После `npm ci`:

```sh
npm run build
npx cap add android   # только при первом запуске
npx cap sync android
cd android && ./gradlew assembleDebug
```

На Windows: `gradlew.bat assembleDebug`. Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`. Debug-подпись — для тестирования; подписанного release нет. Папка `android/` генерируется и не хранится в Git. В корне основного репозитория `.github/workflows/shapel-android-debug.yml` создан workflow для сборки через Actions; наличие workflow не означает, что он успешно выполнился.

## Тесты

`tests/browser-walk.cjs` — автоматическое прохождение четырёх целей клавиатурой без телепортации; `tests/browser-mobile.cjs` — эмуляция касаний. Для них нужны Playwright Core и Chromium; они не заменяют проверку APK на реальном устройстве. Результаты — `AUDIT_RU.md`.
