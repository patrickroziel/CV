#!/bin/bash
set +x
set -euo pipefail
[[ $# == 1 && -r "$1" ]] || { echo "Indiquer le chemin du fichier reactions.json chiffré." >&2; exit 1; }
unset EDITORIAL_CRYPTO_KEY
trap 'unset historical_key' EXIT
IFS= read -rs -p "Clé historique (saisie masquée) " historical_key </dev/tty
printf '\n' >&2
printf '%s' "$historical_key" | node "$(dirname "$0")/check-history-private.mjs" "$1"
