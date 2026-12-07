#!/bin/sh
# Called by TeamCity after `pnpm release`. Pushes over SSH only; npm publish runs in
# GitHub Actions (.github/workflows/publish.yml, trusted publishing, no npm/GitHub token).
#
# master:         push release commit + vX.Y.Z tag (from standard-version) -> publish as `latest`
# other branches: push branch + prerelease tag vX.Y.Z-<branch>.<count> -> publish under dist-tag <branch>
#                 (the tag message carries the dist-tag; package.json is not committed)
set -e

BRANCH="$(git branch --show-current)"
VERSION="$(node -p "require('./package.json').version")"
TAG="v$VERSION"

if [ "$BRANCH" = "master" ]; then
  git push --follow-tags origin master
else
  git tag -a "$TAG" -m "dist-tag: $BRANCH"
  git push origin HEAD "$TAG"
  git checkout -- package.json # drop the local prerelease bump from `pnpm release`
fi

echo "Pushed $TAG. Publish: https://github.com/rankingCoach/rc-webapp-vanguard/actions/workflows/publish.yml"
