#!/usr/bin/env bash
# A failed create/upload leaves no newly published, asset-less HACS release.
set -euo pipefail

[[ "$GITHUB_REPOSITORY" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]*/[A-Za-z0-9][A-Za-z0-9_.-]*$ ]]
[[ "$RELEASE_TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+[A-Za-z0-9.+_-]*$ ]]
[[ "$RELEASE_PRERELEASE" == true || "$RELEASE_PRERELEASE" == false ]]
[[ "$RELEASE_SHA" =~ ^[0-9a-f]{40}$ ]]
[[ -s "$1" ]]

verify_release_tag() {
  local object kind sha depth=0
  object=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/$RELEASE_TAG" \
    --jq '.object | [.type, .sha] | @tsv')
  IFS=$'\t' read -r kind sha <<< "$object"
  while [[ "$kind" == tag ]]; do
    [[ "$sha" =~ ^[0-9a-f]{40}$ && "$depth" -lt 10 ]]
    depth=$((depth + 1))
    object=$(gh api "repos/$GITHUB_REPOSITORY/git/tags/$sha" \
      --jq '.object | [.type, .sha] | @tsv')
    IFS=$'\t' read -r kind sha <<< "$object"
  done
  if [[ "$kind" != commit || "$sha" != "$RELEASE_SHA" ]]; then
    echo "Release tag no longer points to the verified commit." >&2
    return 1
  fi
}

verify_release_tag

# No --clobber and no update path: existing draft/published releases are preserved.
gh release create "$RELEASE_TAG" --repo "$GITHUB_REPOSITORY" \
  --verify-tag --draft --generate-notes --prerelease="$RELEASE_PRERELEASE"
gh release upload "$RELEASE_TAG" "$1" --repo "$GITHUB_REPOSITORY"
# Check again after upload, immediately before making the draft public.
verify_release_tag
if [[ "$RELEASE_PRERELEASE" == true ]]; then
  gh release edit "$RELEASE_TAG" --repo "$GITHUB_REPOSITORY" \
    --draft=false --prerelease --latest=false
else
  gh release edit "$RELEASE_TAG" --repo "$GITHUB_REPOSITORY" \
    --draft=false --prerelease=false --latest
fi
