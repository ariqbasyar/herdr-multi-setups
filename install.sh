#!/bin/sh
# Link this repo's mods and layouts into Herdr's folder, so edits here apply live.
# Safe to re-run. Never replaces a real file or folder: it stops and says so.
set -eu

repo=$(cd "$(dirname "$0")" && pwd)
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}

link() { # link <source in repo> <target in herdr home>
  if [ -L "$2" ]; then
    [ "$(readlink "$2")" = "$1" ] && return 0
    rm "$2"
  elif [ -e "$2" ]; then
    echo "skip: $2 exists and is not a link; move it away and re-run" >&2
    return 0
  fi
  ln -s "$1" "$2" && echo "linked $2"
}

mkdir -p "$home/mods" "$home/layouts"
for dir in "$repo"/packages/*/mods/*/; do
  dir=${dir%/}
  link "$dir" "$home/mods/$(basename "$dir")"
done
for file in "$repo"/packages/*/layouts/*.json; do
  [ -e "$file" ] && link "$file" "$home/layouts/$(basename "$file")"
done
