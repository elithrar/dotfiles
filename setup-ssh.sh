#!/usr/bin/env bash
# Install an outbound SSH default without changing system or server policy.
set -euo pipefail
umask 077

email=${1:?SSH key email required}
dir="$HOME/.ssh"
config="$dir/config"
key="$dir/id_ed25519"
signers="$dir/allowed_signers"

kex=mlkem768x25519-sha256
if ! ssh -T -F /dev/null -G -o "KexAlgorithms=$kex" localhost >/dev/null; then
    echo "OpenSSH must support $kex; upgrade before running setup." >&2
    exit 1
fi
mkdir -p "$dir"
if [[ -L "$config" || ( -e "$config" && ! -f "$config" ) ]]; then
    echo "Not replacing $config. Set KexAlgorithms $kex in your managed config." >&2
    exit 1
fi
tmp=$(mktemp "$dir/.dotfiles-ssh.XXXXXXXX")
trap 'rm -f "$tmp"' EXIT

# OpenSSH takes the first value. Put the policy before all host settings.
input=/dev/null
if [[ -f "$config" ]]; then input="$config"; fi
printf '# BEGIN dotfiles SSH key exchange\nKexAlgorithms %s\n# END dotfiles SSH key exchange\n' "$kex" > "$tmp"
awk '
    /^# BEGIN dotfiles SSH key exchange$/ { if (inside || seen++) exit 1; inside=1; next }
    /^# END dotfiles SSH key exchange$/ { if (!inside) exit 1; inside=0; next }
    !inside { print }
    END { if (inside) exit 1 }
' "$input" >> "$tmp"
if ! cmp -s "$tmp" "$config"; then mv "$tmp" "$config"; fi
echo "SSH requires $kex."

# Keep existing identities, and only generate a key on interactive first use.
if [[ -f "$key" && ! -e "$key.pub" && ! -L "$key.pub" ]]; then
    args=()
    if [[ ! -t 0 || ! -t 1 ]]; then args=(-P ""); fi
    if ssh-keygen -y "${args[@]}" -f "$key" > "$tmp"; then
        ln "$tmp" "$key.pub"
    else
        echo "Could not recover $key.pub; rerun interactively to unlock the key." >&2
    fi
elif [[ -t 0 && -t 1 && ! -L "$key" && ! -L "$key.pub" ]]; then
    identities=("$dir"/id_*)
    if [[ ! -e "${identities[0]}" && ! -L "${identities[0]}" ]]; then
        ssh-keygen -t ed25519 -f "$key" -C "$email"
        if [[ $(uname -s) == Darwin ]]; then
            ssh-add --apple-use-keychain "$key" || echo "Key created; could not add it to the macOS agent." >&2
        fi
    fi
fi

# Keep Git commit-signature verification in sync with the default public key.
if [[ -f "$key" && -f "$key.pub" && ! -L "$signers" ]] && ssh-keygen -lf "$key.pub" >/dev/null; then
    read -r type blob _ < "$key.pub"
    if [[ "$type" == ssh-ed25519 ]] && ! awk -v email="$email" -v blob="$blob" '
        $1 == email && $2 == "ssh-ed25519" && $3 == blob { found=1 } END { exit !found }
    ' "$signers" 2>/dev/null; then
        printf '%s %s %s\n' "$email" "$type" "$blob" >> "$signers"
    fi
fi
