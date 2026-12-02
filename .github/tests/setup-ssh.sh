#!/usr/bin/env bash
set -euo pipefail
umask 077
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
test_home=$(mktemp -d)
trap 'rm -rf "$test_home"' EXIT
export HOME="$test_home/home"
mkdir -p "$HOME/.ssh" "$test_home/bin"

# Use a disposable real key. No login, user agent, or developer files are used.
ssh-keygen -q -t ed25519 -N "" -f "$HOME/.ssh/id_ed25519"
key="$HOME/.ssh/id_ed25519"
original_fp=$(ssh-keygen -lf "$key.pub" | cut -d " " -f 2)
mv "$key.pub" "$test_home/original.pub"
printf "Host legacy.example\n    KexAlgorithms diffie-hellman-group14-sha256" > "$HOME/.ssh/config"

bash "$root/install.sh" --ssh-only
[[ "$(ssh-keygen -lf "$key.pub" | cut -d " " -f 2)" == "$original_fp" ]]
grep -Fxq "    KexAlgorithms diffie-hellman-group14-sha256" "$HOME/.ssh/config"

if ssh -Q kex | grep -E '^(mlkem768|sntrup761)' >/dev/null; then
    kex() { ssh -T -G -F "$HOME/.ssh/config" "$1" | awk '$1 == "kexalgorithms" {print $2}'; }
    [[ "$(kex github.com)" =~ ^(mlkem768|sntrup761) ]]
    [[ "$(kex github.com)" =~ ^((mlkem768|sntrup761)[^,]+,)*((mlkem768|sntrup761)[^,]+)$ ]]
    [[ "$(kex legacy.example)" == diffie-hellman-group14-sha256 ]]
    SSH_KEX_POLICY=prefer bash "$root/install.sh" --ssh-only
    [[ "$(kex github.com)" =~ ^(mlkem768|sntrup761) ]]
    [[ "$(kex github.com)" == *curve25519-sha256* ]]
    bash "$root/install.sh" --ssh-only
    [[ "$(kex github.com)" =~ ^((mlkem768|sntrup761)[^,]+,)*((mlkem768|sntrup761)[^,]+)$ ]]
    cp "$HOME/.ssh/config" "$test_home/config.snapshot"
    bash "$root/install.sh" --ssh-only
    cmp "$HOME/.ssh/config" "$test_home/config.snapshot"
fi
[[ $(wc -l < "$HOME/.ssh/allowed_signers") -eq 1 ]]

# An older or platform-restricted client must not install an unusable list.
cat > "$test_home/bin/ssh" <<'EOF'
#!/bin/sh
[ "$*" = "-Q kex" ] || exit 99
printf "%s\n" curve25519-sha256
EOF
chmod +x "$test_home/bin/ssh"
export PATH="$test_home/bin:$PATH"
export HOME="$test_home/legacy-home"
mkdir "$HOME"
SSH_KEX_POLICY=prefer bash "$root/install.sh" --ssh-only
[[ ! -e "$HOME/.ssh/config" && ! -e "$HOME/.ssh/id_ed25519" ]]
if bash "$root/install.sh" --ssh-only; then
    echo "Hybrid-only must fail when no hybrid algorithm is available." >&2
    exit 1
fi
echo "SSH setup checks passed."
