#!/bin/sh
# Runs a test with macOS's built-in JavaScript engine, or Node if you have it.
# usage: sh tests/run.sh sim|strategies|fuzz [games] [players]
cd "$(dirname "$0")/.." || exit 1
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
CODE="var ARGS=['${2:-}','${3:-}'].filter(Boolean);"
if [ -x "$JSC" ]; then exec "$JSC" -e "$CODE" js/board.js js/engine.js js/bots.js "tests/$1.js"; fi
exec node -e "globalThis.print=console.log;globalThis.ARGS=['${2:-}','${3:-}'].filter(Boolean);for(const f of ['js/board.js','js/engine.js','js/bots.js','tests/$1.js'])(0,eval)(require('fs').readFileSync(f,'utf8'))"
