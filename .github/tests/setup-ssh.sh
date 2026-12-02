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
cat > "$HOME/.ssh/config" <<'EOF'
Host legacy.example
    KexAlgorithms diffie-hellman-group14-sha256
# BEGIN dotfiles SSH key exchange
Host *
    KexAlgorithms ^curve25519-sha256
# END dotfiles SSH key exchange
EOF

bash "$root/install.sh" --ssh-only
[[ "$(ssh-keygen -lf "$key.pub" | cut -d " " -f 2)" == "$original_fp" ]]
grep -Fxq "    KexAlgorithms diffie-hellman-group14-sha256" "$HOME/.ssh/config"

kex() { ssh -T -G -F "$HOME/.ssh/config" "$1" | awk '$1 == "kexalgorithms" {print $2}'; }
[[ "$(kex github.com)" == mlkem768x25519-sha256 ]]
[[ "$(kex legacy.example)" == mlkem768x25519-sha256 ]]
cp "$HOME/.ssh/config" "$test_home/config.snapshot"
bash "$root/install.sh" --ssh-only
cmp "$HOME/.ssh/config" "$test_home/config.snapshot"
[[ $(wc -l < "$HOME/.ssh/allowed_signers") -eq 1 ]]

# An older or platform-restricted client must not install an unusable list.
cat > "$test_home/bin/ssh" <<'EOF'
#!/bin/sh
exit 1
EOF
chmod +x "$test_home/bin/ssh"
export PATH="$test_home/bin:$PATH"
export HOME="$test_home/legacy-home"
mkdir "$HOME"
if bash "$root/install.sh" --ssh-only; then
    echo "Hybrid-only must fail when no hybrid algorithm is available." >&2
    exit 1
fi
[[ ! -e "$HOME/.ssh/config" && ! -e "$HOME/.ssh/id_ed25519" ]]
echo "SSH setup checks passed."
