#!/usr/bin/env bash
set -euo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/scripts/compose-saas.sh"

compose config --quiet
compose up -d --force-recreate
compose ps -a
