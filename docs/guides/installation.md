# Installation

[Documentation index](../README.md)

## Requirements

- **Home Assistant 2026.11.3 or newer.**
- A Lovelace dashboard with resource loading enabled.

## Home Assistant Marketplace (recommended)

1. Open **Settings → Marketplace → Add from link**.
2. Connect GitHub if prompted, then enter
   `https://github.com/eduardobittencourt/multi-entity-tile-ha` and select
   **Dashboard** if asked for a category.
3. Open **Multi-Entity Tile**, select **Install**, and reload your browser.

The Marketplace registers the versioned JavaScript module automatically
when dashboard resources are managed in the UI. If you manage resources in
YAML, use the module URL shown in the install dialog.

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
