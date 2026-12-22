# Pure evaluation: no store, no daemon; any state goes to $OUT.
NIX_STATE_DIR="$OUT/state" NIX_LOG_DIR="$OUT/log" NIX_CONF_DIR="$OUT" \
  nix-instantiate --eval --raw --readonly-mode paper.nix
