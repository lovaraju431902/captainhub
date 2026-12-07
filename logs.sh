#!/usr/bin/env bash
set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/scripts/compose-saas.sh"

if [[ $# -eq 0 ]]; then
  set -- migrate api captions render
fi
compose logs --follow --tail=80 "$@"
