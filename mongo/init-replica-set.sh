#!/usr/bin/env bash
set -euo pipefail

MONGO_HOST="${MONGO_HOST:-mongo}"
REPLICA_SET="${MONGO_REPLICA_SET:-rs0}"

printf 'Waiting for MongoDB at %s...\n' "$MONGO_HOST"
for attempt in {1..60}; do
  if mongosh --host "$MONGO_HOST" --quiet --eval "db.adminCommand({ ping: 1 }).ok" >/dev/null 2>&1; then
    break
  fi
  if [ "$attempt" -eq 60 ]; then
    printf 'MongoDB did not become reachable.\n' >&2
    exit 1
  fi
  sleep 2
done

if mongosh --host "$MONGO_HOST" --quiet --eval "rs.status().ok" >/dev/null 2>&1; then
  printf 'Replica set %s is already initialized.\n' "$REPLICA_SET"
else
  printf 'Initializing replica set %s...\n' "$REPLICA_SET"
  mongosh --host "$MONGO_HOST" --quiet --eval "rs.initiate({ _id: '${REPLICA_SET}', members: [{ _id: 0, host: '${MONGO_HOST}:27017' }] })"
fi

for attempt in {1..60}; do
  state=$(mongosh --host "$MONGO_HOST" --quiet --eval "rs.status().myState" 2>/dev/null || true)
  if [ "$state" = "1" ]; then
    printf 'Replica set %s has a primary and is ready.\n' "$REPLICA_SET"
    exit 0
  fi
  if [ "$attempt" -eq 60 ]; then
    printf 'Replica set did not elect a primary.\n' >&2
    exit 1
  fi
  sleep 2
done
