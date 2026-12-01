#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

run_id=${1:-}
event_id=${2:-}
users=${3:-}
if [[ ! "$run_id" =~ ^eventhub-stress-[a-f0-9]{32}$ || ! "$event_id" =~ ^[1-9][0-9]*$ \
    || ! "$users" =~ ^([1-9]|[1-9][0-9]|1[0-9][0-9]|200)$ ]]; then
    echo 'Usage: bash tests/run-isolated-volttest.sh <ready run ID> <event ID> <1-200 users>' >&2
    exit 2
fi

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
state="${TMPDIR:-/var/tmp}/$run_id"
if [[ ! -f "$state/environment" ]]; then
    echo 'The isolated deployment is not running or its state file is missing.' >&2
    exit 2
fi

status=$(curl --fail --silent --show-error --max-time 10 http://127.0.0.1:18080/_stress/status)
if [[ "$status" != *'"protocol":"eventhub-stress-v1"'* \
    || "$status" != *"\"event_id\":$event_id"* \
    || "$status" != *"\"run_id\":\"$run_id\""* ]]; then
    echo 'The loopback target does not match this isolated run and event. No load test was started.' >&2
    exit 2
fi

set -a
# The state file is created by stress-vps.sh with fresh random values and mode 0600.
source "$state/environment"
set +a

image="eventhub-volttest:$run_id"
trap 'docker image rm "$image" >/dev/null 2>&1 || true' EXIT
docker build --target volttest-runner --tag "$image" .

if ! output=$(docker run --rm --network host --memory 1024m \
    -e APP_ENV=testing -e APP_KEY="$STRESS_APP_KEY" \
    -e DB_CONNECTION=sqlite -e DB_DATABASE=:memory: \
    -e CACHE_STORE=array -e SESSION_DRIVER=array -e QUEUE_CONNECTION=sync \
    -e VOLTTEST_BASE_URL=http://127.0.0.1:18080 -e VOLTTEST_EVENT_ID="$event_id" \
    -e VOLTTEST_SAVE_REPORTS=false "$image" \
    php artisan volttest:run --users="$users" --duration=300s --no-interaction 2>&1); then
    printf '%s\n' "$output"
    exit 1
fi

printf '%s\n' "$output"
if [[ "$output" != *'Test completed successfully.'* ]]; then
    echo 'VoltTest did not report a successful run.' >&2
    exit 1
fi
