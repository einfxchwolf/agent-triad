# Agent Triad – Schnellstart

Agent Triad verteilt Aufgaben in Claude Code auf drei Modelle: **Sonnet** koordiniert und programmiert, **Haiku** erledigt Routinearbeit, **Opus** übernimmt die schwierigen Teile.

## 1. Voraussetzungen

- Claude Code

## 2. Installieren

In Claude Code eingeben:

```
/plugin marketplace add einfxchwolf/agent-triad
/plugin install agent-triad@agent-triad
```

Aus einem lokalen Ordner: `/plugin marketplace add C:\pfad\zu\agent-triad`.

## 3. Sonnet wählen

Ein Plugin kann das Hauptmodell nicht festlegen. Deshalb einmal eingeben:

```
/model sonnet
```

## 4. Loslegen

```
/agent-triad:init
/agent-triad:orchestrate Baue eine Webseite mit Kontaktformular
```

| Befehl | Wirkung |
|---|---|
| `/agent-triad:init` | Legt `.agent-triad/` im Projekt an (optional) |
| `/agent-triad:orchestrate <Aufgabe>` | Bearbeitet eine größere Aufgabe |
| `/agent-triad:status` | Einstellungen, Gedächtnis, offene Aufgaben |

## 5. Einstellungen

In `.agent-triad/config.json`, zum Beispiel:

```json
{
  "maxParallel": 2,
  "quality": "strict",
  "agents": { "reviewer": { "enabled": false } }
}
```

Die Einstellungen sind Anweisungen an Claude und werden nicht technisch erzwungen. Alle Optionen stehen in der [README](../README.md#configuration).

## Tipps zum Token-Sparen

- Kleine Fragen einfach direkt stellen, ohne `orchestrate`.
- Opus nur dort, wo es sich lohnt.
- `quality: "light"` für unkritische Projekte.
- Mit `/usage` den Verbrauch prüfen.
