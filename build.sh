#!/bin/bash
# Tests the engine, then packs src/ into one file: MB2C-Capital.html,
# with an identical index.html for GitHub Pages.
# Uses only tools that ship with macOS.
set -e
cd "$(dirname "$0")"
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
"$JSC" src/engine.js src/markets.js tests/engine.test.js
"$JSC" src/engine.js src/markets.js tests/store.test.js
"$JSC" src/engine.js src/markets.js src/learn.js tests/learn.test.js
T=$(mktemp)
trap 'rm -f "$T"' EXIT
cat src/engine.js src/markets.js src/store.js src/learn.js src/app.js > "$T"
if grep -qi '</script' "$T"; then echo 'A script contains a closing script tag'; exit 1; fi
SUM=$(openssl dgst -sha256 -binary "$T" | openssl base64 -A)
export SCRIPT="$T" HASH="sha256-$SUM"
perl -0777 -pe '
  sub slurp { open my $f, "<", shift or die; local $/; my $x = <$f>; $x }
  s/\{\{HASH\}\}/$ENV{HASH}/;
  s/\{\{STYLE\}\}/slurp("src\/styles.css")/e;
  s/\{\{SCRIPT\}\}/slurp($ENV{SCRIPT})/e' src/index.html > MB2C-Capital.html
cp MB2C-Capital.html index.html
echo "Built MB2C-Capital.html and its web copy, index.html"
