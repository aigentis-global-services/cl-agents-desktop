# UI screenshots

Captures the current UI for design work, with sample data only. It is not a
test suite and no CI lane runs it. Run the **UI screenshots** workflow
(`.github/workflows/ui-screenshots.yml`, manual dispatch) and download the
`ui-screenshots` artifact: PNGs by area, `manifest.json` (screen id, area,
route, theme, size, language, file, and the screens that could not be reached)
and `_failures/` with what was on screen when a step failed.
