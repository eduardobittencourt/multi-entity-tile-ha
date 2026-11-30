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
3. Open **Multi-Entity Tile** and select **Install**.
4. If you manage dashboard resources in YAML, add the module URL shown in
   the install dialog to your YAML resources with `type: module`. The
   Marketplace registers the resource automatically when dashboard resources
   are managed in the UI.
5. If the `www` folder did not exist when Home Assistant started, complete
   the repair under **Settings → System → Repairs** to restart Home Assistant.
   Otherwise, if you edited YAML resources, select **Reload resources** from
   the dashboard menu or run [`lovelace.reload_resources`](https://www.home-assistant.io/actions/lovelace.reload_resources/).
6. Reload your browser to load the card.

## Manual installation

1. Download `multi-entity-tile.js` from the latest
   [GitHub release](https://github.com/eduardobittencourt/multi-entity-tile-ha/releases).
2. Copy `multi-entity-tile.js` into `/config/www/` on your Home Assistant host.
3. Open **Settings → Dashboards → ⋮ → Resources** and add
   `/local/multi-entity-tile.js` as a **JavaScript Module**. If you manage
   resources in YAML, add this URL with `type: module`.
4. If the `www` folder did not exist when Home Assistant last started, restart
   Home Assistant so it can serve the file. Otherwise, if you edited YAML
   resources, select **Reload resources** from the dashboard menu.
5. Reload your browser to load the card.

When upgrading a manual installation, replace `/config/www/multi-entity-tile.js`
and update a query parameter (for example `?v=0.1.1`) or clear browser cache to
force browsers and Companion Apps to load the new file.

## Adding the card

Open any dashboard in edit mode, click **Add card**, search for **Multi-Entity
Tile**, or enter `type: custom:multi-entity-tile` in the YAML editor.
