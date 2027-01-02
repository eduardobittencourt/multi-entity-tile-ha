# Installation

[Documentation index](../README.md)

## Requirements

- **Home Assistant 2026.11.3 or newer.**
- A Lovelace dashboard with resource loading enabled.

## Home Assistant Marketplace (recommended)

Multi-Entity Tile is available in the default **Home Assistant Marketplace**
(HACS) catalog.

1. Open **Settings → Marketplace**, search for **Multi-Entity Tile**, and
   select **Install**.
2. If you manage dashboard resources in YAML, add the module URL shown in
   the install dialog to your YAML resources with `type: module`. The
   Marketplace registers the resource automatically when dashboard resources
   are managed in the UI.
3. If the `www` folder did not exist when Home Assistant started, complete
   the repair under **Settings → System → Repairs** to restart Home Assistant.
   Otherwise, if you edited YAML resources, select **Reload resources** from
   the dashboard menu or run [`lovelace.reload_resources`](https://www.home-assistant.io/actions/lovelace.reload_resources/).
4. Reload your browser to load the card.

### Fallback: custom repository link

If the card does not appear in search yet, open it directly via
[My Home Assistant](https://my.home-assistant.io/redirect/marketplace_repository/?owner=eduardobittencourt&repository=multi-entity-tile-ha&category=plugin)
or add it manually through **Settings → Marketplace → Add from link** using
`https://github.com/eduardobittencourt/multi-entity-tile-ha` (category
**Dashboard**), then open **Multi-Entity Tile**, select **Install**, and
follow steps 2–4 above.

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
