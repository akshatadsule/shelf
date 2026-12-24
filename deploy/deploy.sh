#!/usr/bin/env bash
# Deploys the newest commit on main once its GitHub checks pass. Run by
# shelf-deploy.timer from a clone used only for deploys; see README.md.
#
#   deploy.sh           deploy if main has moved and its checks passed
#   deploy.sh --force   also redeploy the current commit, or retry a failed one
set -euo pipefail

readonly REQUIRED_CHECK=verify # the job in .github/workflows/ci.yml
readonly KEEP_BACKUPS=10

export COMPOSE_PROJECT_NAME=shelf # keeps using the existing database volume

state_dir="${XDG_STATE_HOME:-$HOME/.local/state}/shelf-deploy"
backup_dir="$state_dir/backups"

# Podman's container processes outlive this script. Close the lock for them, or
# they would hold it and block every later deploy.
docker() {
	command docker "$@" 9>&-
}

# Prints passed, failed or pending.
check_status() {
	gh api "repos/{owner}/{repo}/commits/$1/check-runs?per_page=100" --jq "
		.check_runs
		| if any(.[]; .status == \"completed\" and
			(.conclusion | IN(\"success\", \"skipped\", \"neutral\") | not))
		then \"failed\"
		elif all(.[]; .status == \"completed\") and
			any(.[]; .name == \"$REQUIRED_CHECK\" and .conclusion == \"success\")
		then \"passed\"
		else \"pending\" end"
}

db_ready() {
	docker compose exec -T db pg_isready -q -U shelf -d shelf
}

wait_for() {
	local _
	for _ in {1..30}; do
		"$@" >/dev/null 2>&1 && return
		sleep 2
	done
	return 1
}

web_responds() {
	curl --silent --fail --max-time 5 --output /dev/null "http://127.0.0.1:$web_port/"
}

shelf_images() {
	docker image inspect --format '{{.Id}}' shelf_web shelf_migrate 2>/dev/null || true
}

backup_database() {
	local file
	file="$backup_dir/$(date +%Y%m%d-%H%M%S).dump"
	if ! docker compose exec -T db pg_dump -U shelf -Fc shelf >"$file" || [[ ! -s $file ]]; then
		rm -f "$file"
		echo "Database backup failed."
		return 1
	fi
	find "$backup_dir" -name '*.dump' | sort -r | tail -n "+$((KEEP_BACKUPS + 1))" | xargs -r rm --
}

# A failed commit is not retried until main moves or someone passes --force, so
# a broken one can't restart the app every few minutes.
finish() {
	local status=$?
	if ((status != 0)); then
		echo "$target" >"$state_dir/failed"
		echo "Deploy of ${target:0:7} failed. Fix it on main, or retry with --force."
	fi
	exit "$status"
}

# Everything runs from main() so bash has read the whole file before the
# checkout below replaces it.
main() {
	local force=false status old_images
	[[ ${1:-} == --force ]] && force=true

	cd "$(dirname "${BASH_SOURCE[0]}")/.."
	mkdir -p "$backup_dir"
	chmod 700 "$state_dir"
	exec 9>"$state_dir/lock"
	flock -n 9 || { echo "Another deploy is running."; exit 0; }

	# The checkout below discards local changes, so never run in a working copy.
	if [[ ! -e .deploy-clone ]]; then
		echo "Not a deploy clone (.deploy-clone is missing); see README.md."
		exit 1
	fi

	git fetch --quiet origin main
	target=$(git rev-parse origin/main)
	if ! $force; then
		[[ $target == "$(cat "$state_dir/deployed" 2>/dev/null)" ]] && exit 0
		[[ $target == "$(cat "$state_dir/failed" 2>/dev/null)" ]] && exit 0
	fi

	status=$(check_status "$target")
	if [[ $status != passed ]]; then
		echo "Not deploying ${target:0:7}: checks $status."
		exit 0
	fi

	trap finish EXIT
	echo "Deploying ${target:0:7}"
	git checkout --quiet --force --detach "$target"
	web_port=$(sed -n 's/^WEB_PORT=//p' .env | tr -d "\"'")
	web_port=${web_port##*:}
	web_port=${web_port:-3000}

	# The running version stays up until the new one is built and migrated.
	old_images=$(shelf_images)
	docker compose build
	db_ready || docker compose up -d db
	wait_for db_ready || { echo "The database did not start."; exit 1; }
	backup_database
	docker compose run --rm --no-deps -T migrate

	# podman-compose doesn't recreate containers when only their image changed.
	docker compose down
	docker compose up -d
	wait_for web_responds || { echo "The app is not responding on port $web_port."; exit 1; }

	echo "$target" >"$state_dir/deployed"
	rm -f "$state_dir/failed"
	echo "Deployed ${target:0:7}"

	comm -23 <(sort -u <<<"$old_images") <(shelf_images | sort -u) |
		xargs -r docker image rm >/dev/null || echo "Could not remove the old images."
}

main "$@"
exit
