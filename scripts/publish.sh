#!/usr/bin/env bash
# Publish this repository to GitHub.
#
#   GITHUB_TOKEN=ghp_xxx ./scripts/publish.sh
#
# The token needs the `repo` scope (classic) or `Administration: read & write`
# plus `Contents: read & write` (fine-grained) so the repository can be created.
# Without a token the script only pushes, which works once the empty repository
# exists on GitHub.
set -euo pipefail

OWNER="${OWNER:-kms413}"
REPO="${REPO:-musicly}"
BRANCH="${BRANCH:-main}"
API="https://api.github.com"

cd "$(dirname "$0")/.."

if ! git rev-parse --git-dir >/dev/null 2>&1; then
  echo "not a git repository: $(pwd)" >&2
  exit 1
fi

# This machine's /etc/ssh/ssh_config.d has unreadable includes; bypass them and
# fall back to the GitHub SSH endpoint that is known to work here.
if [ -z "${GIT_SSH_COMMAND:-}" ]; then
  export GIT_SSH_COMMAND="ssh -F /dev/null \
    -o StrictHostKeyChecking=accept-new \
    -o UserKnownHostsFile=${HOME}/.ssh/known_hosts \
    -o Hostname=ssh.github.com -o Port=443"
fi

git remote get-url origin >/dev/null 2>&1 ||
  git remote add origin "git@github.com:${OWNER}/${REPO}.git"

if [ -n "${GITHUB_TOKEN:-}" ]; then
  status=$(curl -s -o /dev/null -w '%{http_code}' \
    -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H 'Accept: application/vnd.github+json' \
    "${API}/repos/${OWNER}/${REPO}")

  if [ "$status" = "404" ]; then
    echo "creating ${OWNER}/${REPO} …"
    curl -fsS -X POST \
      -H "Authorization: Bearer ${GITHUB_TOKEN}" \
      -H 'Accept: application/vnd.github+json' \
      "${API}/user/repos" \
      -d "{\"name\":\"${REPO}\",\"description\":\"Turn Bilibili into your music player — Fluent Design desktop client\",\"homepage\":\"https://github.com/${OWNER}/${REPO}\",\"private\":false}" \
      >/dev/null
  elif [ "$status" != "200" ]; then
    echo "GitHub API returned ${status} for ${OWNER}/${REPO}" >&2
    exit 1
  else
    echo "${OWNER}/${REPO} already exists"
  fi
else
  echo "GITHUB_TOKEN not set — pushing to an existing repository only"
  echo "create it first: https://github.com/new?name=${REPO}&owner=${OWNER}"
fi

git push -u origin "${BRANCH}"
echo "published: https://github.com/${OWNER}/${REPO}"
