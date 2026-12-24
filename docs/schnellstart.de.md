# ClaudeFlow – Schnellstart

ClaudeFlow verteilt Aufgaben in Claude Code auf drei Modelle: **Sonnet** koordiniert und programmiert, **Haiku** erledigt Routinearbeit, **Opus** übernimmt die schwierigen Teile.

## 1. Voraussetzungen

- Claude Code
- Node.js 18 oder neuer (`node --version` muss funktionieren)

## 2. Installieren

In Claude Code eingeben:

```
/plugin marketplace add einfxchwolf/claudeflow
/plugin install claudeflow@claudeflow
```

Aus einem lokalen Ordner: `/plugin marketplace add C:\pfad\zu\claudeflow`.

## 3. Sonnet wählen

Ein Plugin kann das Hauptmodell nicht festlegen. Deshalb einmal eingeben:

```
/model sonnet
```

## 4. Loslegen

```
/claudeflow:init
/claudeflow:orchestrate Baue eine Webseite mit Kontaktformular
```

| Befehl | Wirkung |
|---|---|
| `/claudeflow:init` | Legt `.claudeflow/` im Projekt an (optional) |
| `/claudeflow:orchestrate <Aufgabe>` | Bearbeitet eine größere Aufgabe |
| `/claudeflow:status` | Einstellungen, Gedächtnis, offene Aufgaben |
| `/claudeflow:usage` | Aufgezeichneter Token-Verbrauch |

## 5. Einstellungen

In `.claudeflow/config.json`, zum Beispiel:

```json
{
  "maxParallel": 2,
  "quality": "strict",
  "agents": { "reviewer": { "enabled": false } }
}
```

Alle Optionen stehen in der [README](../README.md#configuration).

## Tipps zum Token-Sparen

- Kleine Fragen einfach direkt stellen, ohne `orchestrate`.
- Opus nur dort, wo es sich lohnt.
- `quality: "light"` für unkritische Projekte.
- Mit `/claudeflow:usage` den Verbrauch prüfen.
