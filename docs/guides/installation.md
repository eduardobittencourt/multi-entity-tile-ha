# Installation

[Documentation index](../README.md)

## Requirements

- **Home Assistant 2026.11.3 or newer.**
- A Lovelace dashboard with resource loading enabled.

## HACS (recommended)

1. Open **HACS** in Home Assistant.
2. Open the overflow menu (**⋮**) → **Custom repositories**.
3. Add `https://github.com/eduardobittencourt/multi-entity-tile-ha` with
   category **Dashboard**.
4. Find **Multi-Entity Tile** in HACS and click **Download**.
5. Reload your browser when HACS prompts you to refresh cached resources.

HACS registers `/hacsfiles/multi-entity-tile-ha/multi-entity-tile.js`
automatically and updates it when you download newer releases.

## Manual installation

1. Download `multi-entity-tile.js` from the latest
   [GitHub release](https://github.com/eduardobittencourt/multi-entity-tile-ha/releases).
2. Copy `multi-entity-tile.js` into `/config/www/` on your Home Assistant host.
3. Open **Settings → Dashboards → ⋮ → Resources**.
4. Add `/local/multi-entity-tile.js` as a **JavaScript Module**.
5. Reload your browser.

When upgrading a manual installation, replace `/config/www/multi-entity-tile.js`
and update a query parameter (for example `?v=0.1.1`) or clear browser cache to
force browsers and Companion Apps to load the new file.

## Adding the card

Open any dashboard in edit mode, click **Add card**, search for **Multi-Entity
Tile**, or enter `type: custom:multi-entity-tile` in the YAML editor.
