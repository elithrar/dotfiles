#!/usr/bin/env bash
# Configure outbound SSH only. Do not edit system crypto policy or sshd.
set -euo pipefail
umask 077

email=${1:?SSH key email required}
policy=${SSH_KEX_POLICY:-hybrid-only}
case "$policy" in prefer|hybrid-only) ;; *) echo "Invalid SSH_KEX_POLICY: $policy" >&2; exit 2 ;; esac
ssh_dir="$HOME/.ssh"
config="$ssh_dir/config"
key="$ssh_dir/id_ed25519"
public="$key.pub"
signers="$ssh_dir/allowed_signers"
begin="# BEGIN dotfiles SSH key exchange"
end="# END dotfiles SSH key exchange"

if ! command -v ssh >/dev/null || ! command -v ssh-keygen >/dev/null; then
    echo "Install OpenSSH client tools before running SSH setup." >&2
    exit 1
fi
if [[ ! -d "$ssh_dir" ]]; then mkdir -m 700 "$ssh_dir"; fi

staged=""
trap 'if [[ -n "$staged" ]]; then rm -f "$staged"; fi' EXIT

configure_kex() {
    local supported hybrid="" algorithm kex config_input=/dev/null
    supported=$(ssh -Q kex)
    for algorithm in mlkem768x25519-sha256 mlkem768nistp256-sha256 \
        sntrup761x25519-sha512 sntrup761x25519-sha512@openssh.com; do
        if grep -Fxq "$algorithm" <<< "$supported"; then
            hybrid="${hybrid:+$hybrid,}$algorithm"
        fi
    done
    if [[ -z "$hybrid" ]]; then
        echo "This SSH client offers no supported hybrid KEX; upgrade OpenSSH." >&2
        if [[ "$policy" == hybrid-only ]]; then return 1; fi
        return 0
    fi
    kex="$hybrid"
    if [[ "$policy" == prefer ]]; then kex="^$kex"; fi
    # Verify syntax and support without reading user config or connecting.
    ssh -T -F /dev/null -G -o "KexAlgorithms=$kex" localhost >/dev/null
    if [[ -L "$config" || ( -e "$config" && ! -f "$config" ) ]]; then
        echo "Not editing SSH config at $config; set KexAlgorithms $kex in the file you manage." >&2
        if [[ "$policy" == hybrid-only ]]; then return 1; fi
        return 0
    fi
    if [[ -f "$config" ]]; then config_input="$config"; fi
    staged=$(mktemp "$ssh_dir/.dotfiles-ssh.XXXXXXXX")
    # Keep existing directives and their precedence; replace only our final block.
    awk -v begin="$begin" -v end="$end" -v kex="$kex" '
        $0 == begin { if (inside || seen) exit 2; inside=1; seen=1; next }
        $0 == end { if (!inside) exit 2; inside=0; next }
        !inside { print }
        END {
            if (inside) exit 2
            print begin
            print "Host *"
            print "    KexAlgorithms " kex
            print end
        }
    ' "$config_input" > "$staged"
    if [[ -f "$config" ]] && cmp -s "$staged" "$config"; then
        rm -f "$staged"
    else
        mv -f "$staged" "$config"
    fi
    staged=""
    printf "SSH key exchange: %s (earlier user overrides still take precedence).\n" "$policy"
}

configure_kex

if [[ -f "$key" && ! -e "$public" && ! -L "$public" ]]; then
    staged=$(mktemp "$ssh_dir/.dotfiles-ssh.XXXXXXXX")
    derived=false
    if [[ -t 0 && -t 1 ]]; then
        if ssh-keygen -y -f "$key" > "$staged"; then derived=true; fi
    elif ssh-keygen -y -P "" -f "$key" > "$staged" 2>/dev/null; then
        derived=true
    fi
    if [[ "$derived" == true ]]; then
        # Link into place without overwriting a public key created concurrently.
        ln "$staged" "$public"
        echo "Recovered the existing SSH public key."
    else
        echo "Could not recover the SSH public key; rerun interactively to unlock the existing key." >&2
    fi
    rm -f "$staged"
    staged=""
elif [[ ! -e "$key" && ! -L "$key" && ! -e "$public" && ! -L "$public" && -t 0 && -t 1 ]]; then
    other_identity=false
    for identity in "$ssh_dir"/id_*; do
        if [[ -f "$identity" ]]; then other_identity=true; break; fi
    done
    if [[ "$other_identity" == false ]]; then
        ssh-keygen -t ed25519 -f "$key" -C "$email"
        echo "New Ed25519 SSH key created. Register its .pub file only where needed."
        if [[ $(uname -s) == Darwin ]] && ! ssh-add --apple-use-keychain "$key"; then
            echo "Key generated; could not add it to the macOS SSH agent/Keychain." >&2
        fi
    else
        echo "Found existing SSH identities; not creating a second key automatically."
    fi
fi

# The repository Git config points to id_ed25519.pub for commit signing.
if [[ -f "$key" && -f "$public" && ! -L "$signers" ]]; then
    read -r type blob _ < "$public"
    if [[ "$type" == ssh-ed25519 ]] && ssh-keygen -lf "$public" >/dev/null &&
        ! { [[ -f "$signers" ]] && awk -v principal="$email" -v keytype="$type" -v keyblob="$blob" \
            '$1 == principal && $2 == keytype && $3 == keyblob { found=1 } END { exit !found }' "$signers"; }; then
        printf "%s %s %s\n" "$email" "$type" "$blob" >> "$signers"
    fi
fi
