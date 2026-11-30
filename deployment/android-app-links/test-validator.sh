#!/bin/sh
set -eu

task_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
task_java=${PLATFORM_LINKS_JAVA_BIN:-java}
task_classes=$(mktemp -d "${TMPDIR:-/tmp}/markrobot-app-links.XXXXXX")
trap 'rm -rf "$task_classes"' EXIT HUP INT TERM

"$task_java" -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -Xlint:all,-options -Werror \
  -d "$task_classes" "$task_dir/PlatformAppLinks.java" "$task_dir/PlatformAppLinksTest.java"
"$task_java" -cp "$task_classes" tr.com.wowfurniture.markrobot.PlatformAppLinksTest
