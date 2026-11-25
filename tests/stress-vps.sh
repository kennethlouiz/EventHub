#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

action=${1:-}
run_id=${2:-}
audit_options=()
if [[ "${3:-}" == --require-workflows ]]; then
    audit_options+=(--require-workflows)
elif [[ -n "${3:-}" ]]; then
    echo 'The only optional argument is --require-workflows.' >&2
    exit 2
fi
if [[ ! "$action" =~ ^(run|cleanup)$ || ! "$run_id" =~ ^eventhub-stress-[a-f0-9]{32}$ ]]; then
    echo 'Usage: bash tests/stress-vps.sh run|cleanup eventhub-stress-<32 hex characters>' >&2
    exit 2
fi

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
state="${TMPDIR:-/var/tmp}/$run_id"
compose=(docker --host unix:///var/run/docker.sock compose --env-file "$state/environment" --project-name "$run_id" --file tests/Fixtures/compose.stress.yaml)

cleanup() {
    if [[ ! -d "$state" ]]; then
        return 0
    fi
    if [[ -f "$state/environment" ]]; then
        if ! "${compose[@]}" down --volumes --timeout 120; then
            echo "Cleanup failed. Retry with bash tests/stress-vps.sh cleanup $run_id" >&2
            return 1
        fi
        rm -- "$state/environment"
    fi
    rmdir -- "$state"
    echo "EVENTHUB_STRESS_CLEANED $run_id"
}

if [[ "$action" == cleanup ]]; then
    cleanup
    exit
fi

# Creating a new directory prevents a second process from taking over an existing run.
mkdir -- "$state"
finish() {
    result=$?
    trap - EXIT
    if ! cleanup; then
        result=1
    fi
    exit "$result"
}
trap finish EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

app_key=$(openssl rand -base64 32)
database_password=$(openssl rand -hex 32)
root_password=$(openssl rand -hex 32)
printf 'STRESS_RUN_ID=%s\nSTRESS_APP_KEY=base64:%s\nSTRESS_DB_PASSWORD=%s\nSTRESS_ROOT_PASSWORD=%s\n' \
    "$run_id" "$app_key" "$database_password" "$root_password" > "$state/environment"

"${compose[@]}" config --quiet
"${compose[@]}" up --detach --build --wait --wait-timeout 600
seed=$("${compose[@]}" exec -T app php artisan db:seed --class=StressTestSeeder --force --no-interaction --no-ansi < /dev/null)
printf '%s\n' "$seed"
event_id=$(printf '%s\n' "$seed" | sed -n 's/^EVENT_ID=\([1-9][0-9]*\)\r\?$/\1/p')
if [[ ! "$event_id" =~ ^[1-9][0-9]*$ ]]; then
    echo 'The seeder did not return a single event ID.' >&2
    exit 1
fi

echo "EVENTHUB_STRESS_READY $run_id $event_id"
# SSH disconnect, a stop request, or the one-hour idle limit triggers the EXIT cleanup.
if ! IFS= read -r -t 3600 request || [[ "$request" != finish ]]; then
    echo 'The test connection ended or expired. Removing temporary data.' >&2
    exit 1
fi
"${compose[@]}" exec -T app php artisan volttest:verify-integrity "$event_id" "${audit_options[@]}" --no-interaction --no-ansi < /dev/null
