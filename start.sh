#!/usr/bin/env bash
set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/scripts/compose-saas.sh"

compose config --quiet
compose build api
compose up -d
compose ps -a
