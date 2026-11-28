#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

# Build on a native glibc Linux runner, not under Windows, macOS or Alpine.
[[ $(uname -s) == Linux ]] || { echo 'Linux build host required.' >&2; exit 1; }
getconf GNU_LIBC_VERSION >/dev/null
case $(uname -m) in
  x86_64) arch=x64; checksum=55aa7153f9d88f28d765fcdad5ae6945b5c0f98a36881703817e4c450fa76742 ;;
  aarch64) arch=arm64; checksum=58c9520501f6ae2b52d5b210444e24b9d0c029a58c5011b797bc1fe7105886f6 ;;
  *) echo 'Unsupported Linux CPU architecture.' >&2; exit 1 ;;
esac
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 ]] || { echo 'Node.js 24 required for build.' >&2; exit 1; }
node_version=v24.18.0
runtime="node-${node_version}-linux-${arch}.tar.xz"
name="the-living-library-linux-${arch}"
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
stage="dist-temp/${name}-${timestamp}"
archive="$stage.tar.gz"
mkdir -p dist-temp
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT

# Don't rely on a globally installed runtime at deployment time.
if [[ -n ${NODE_RUNTIME_ARCHIVE:-} ]]; then
  cp -- "$NODE_RUNTIME_ARCHIVE" "$scratch/$runtime"
else
  curl --proto '=https' --fail --silent --show-error --location --retry 3 \
    "https://nodejs.org/dist/${node_version}/${runtime}" -o "$scratch/$runtime"
fi
printf '%s  %s\n' "$checksum" "$scratch/$runtime" | sha256sum -c -
tar -xJf "$scratch/$runtime" -C "$scratch" --strip-components=1 \
  "node-${node_version}-linux-${arch}/bin/node" "node-${node_version}-linux-${arch}/LICENSE"

# Fail before compiling Next if the SQLite module needs a newer glibc.
if ! "$scratch/bin/node" -e 'new (require("better-sqlite3"))(":memory:").close()'; then
  echo 'Build a compatible SQLite addon on this Linux target before packaging; see deploy/BINARY-DEPLOY.md.' >&2
  exit 1
fi

# Build must not use any auth credential or data from the packaging workstation.
LIBRARY_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1 BETTER_AUTH_SECRET= \
  DATABASE_PATH="$scratch/no-build-db.sqlite" STORAGE_PATH="$scratch/no-build-uploads" npm run build
[[ ! -e "$scratch/no-build-db.sqlite" && ! -e "$scratch/no-build-uploads" ]]
node scripts/stage-release.mjs "$stage"
install -D -m 0755 "$scratch/bin/node" "$stage/bin/node"
install -m 0644 "$scratch/LICENSE" "$stage/NODE-LICENSE"
chmod 0755 "$stage/start.sh"
mv -- "$stage" "$scratch/staged"
STANDALONE_DIR="$scratch/staged" npm run test:smoke

# Pack only the staged runtime, after actually starting it and exercising SQLite/uploads.
tar -czf "$archive" -C "$scratch/staged" .
(cd dist-temp && sha256sum "${archive##*/}" > "${archive##*/}.sha256")
printf '\nRelease: %s\n' "$archive"
