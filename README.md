# WKA Quiz

Lern-App (PWA) für die Klausur „Wärmekraft- und Arbeitsmaschinen“: kurze Verständnisfragen zu Strömungs- und Kolbenmaschinen, mit Erklärung bei falscher Antwort. Tagsüber kommen Fragen als Push-Mitteilung aufs iPhone.

## Einrichtung (einmalig)

1. **GitHub Pages einschalten:** Settings → Pages → Source „Deploy from a branch“, Branch `main`, Ordner `/ (root)`.
   Falls GitHub dort ein Upgrade verlangt: Repo unter Settings → General → Danger Zone auf „Public“ stellen (enthält nur Fragen, das Push-Secret bleibt geheim).
2. **App installieren:** `https://deringe00.github.io/wka-quiz/` in Safari öffnen → Teilen → „Zum Home-Bildschirm“. App vom Home-Bildschirm öffnen.
3. **Mitteilungen:** In der App Tab „Mitteilungen“ → „Mitteilungen erlauben“ → Code kopieren.
4. **Secret anlegen:** Settings → Secrets and variables → Actions → New repository secret, Name `PUSH_CONFIG`, Wert = kopierter Code.
5. **Test:** Actions → „Lernfrage senden“ → Run workflow.

## Anpassen

- Uhrzeiten: `config.json` → `von`, `bis`, `intervall_minuten` (Ortszeit Berlin; der Workflow läuft alle 30 Minuten zwischen ca. 7 und 21:30 Uhr).
- Fragen: `src/questions.src.cjs` bearbeiten, dann `npm run build` (erzeugt `questions.json`).
