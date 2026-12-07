# Use the same .env and Compose files on Windows and Linux.
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

if [[ ! -f .env ]]; then
  printf '%s\n' 'Create .env from .env.example and fill your credentials first.' >&2
  exit 1
fi

compose() {
  docker compose --env-file .env -f compose.yaml -f compose.supabase.yaml "$@"
}
