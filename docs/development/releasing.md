# Release preparation

[Documentation index](../README.md)

Multi-Entity Tile is distributed as a HACS Dashboard plugin (`category: plugin`).
Keep HACS validation enabled in `.github/workflows/validate.yml` without ignored
checks.

## Publishing a release

1. Run `npm ci`, `npm run build`, `npm run check`, and `npm test`. Commit
   the generated `multi-entity-tile.js` together with its TypeScript sources.
   Update `version` in `package.json`, `CHANGELOG.md`, and (if minimum HA
   support changed) `hacs.json` and `README.md`.
2. Merge the release preparation pull request to `main` after all required
   checks pass.
3. Push the matching annotated or lightweight tag (`vX.Y.Z` for `package.json`
   version `X.Y.Z`).
4. Run the **Publish card release** workflow (`.github/workflows/release.yml`)
   from `main` in GitHub Actions, entering the tag and whether it is a
   prerelease.

The workflow resolves the selected tag to an immutable commit in a read-only
job and requires it to be an ancestor of the main revision used to dispatch
the workflow. Another read-only job verifies that the pinned commit already
passed the required CI checks from their expected apps and main-push workflows,
including type/build validation, tests, SonarQube,
and CodeQL. Wait for the main-branch CI run to pass before dispatching a release.
Release jobs do not execute the selected tag's dependencies or build scripts;
those run in the regular pull-request and main-branch CI workflows.

Publication runs on a fresh runner with write permission. It checks out the
same pinned commit, verifies the version and JavaScript syntax without executing
its build tools, and stages the tracked `multi-entity-tile.js` directly from
that clean checkout. The publishing script comes from the main-branch commit
that started the workflow. No workspace or generated build artifact is passed
from validation to publication.

The publisher resolves lightweight and annotated tags again before draft
creation and after upload, immediately before publication. If the tag no longer
points to the verified commit, publication stops; a draft created before a tag
change remains unpublished and must be reconciled before retrying.

The publisher creates a draft GitHub release, attaches the staged module, and
publishes only after the upload succeeds. Existing published releases are never
overwritten.

## HACS release asset and download count

`hacs.json` declares `filename: "multi-entity-tile.js"`, `content_in_root: true`,
and `hide_default_branch: true`. HACS prefers the matching release asset when
present and derives the displayed download count from that GitHub release
asset's download counter.

Use prerelease tags (`vX.Y.ZbN` with `package.json` `X.Y.ZbN` and
`prerelease: true`) for beta testing without changing `latest`.

## Submitting to the HACS default catalog

1. Check that the README shows the card and that `HACS` validation passes on
   `main` without ignored checks.
2. Publish a full GitHub release after validation passes. Verify the release
   through the Marketplace as a custom Dashboard repository.
3. From a personal fork of [`hacs/default`](https://github.com/hacs/default),
   create a branch from `master` and add
   `eduardobittencourt/multi-entity-tile-ha` in alphabetical order to the
   `plugin` list.
4. Open an editable pull request and fill in the catalog's template with links
   to the release and the successful HACS run. Follow the
   [catalog submission guide](https://contributors.home-assistant.io/marketplace/guides/catalog/).
5. After acceptance, update the Marketplace badge and installation section in
   `README.md` from custom repository to default catalog.
