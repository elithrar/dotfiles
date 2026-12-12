"""Probe an extracted AsTheCrowFlies build with the pinned consumer's Lua 5.1 mock."""

import argparse
import subprocess
from pathlib import Path

from lupa.lua51 import LuaError, LuaRuntime

CONSUMER = "267e58690f1dc4eb26731d4e2d680e38977bf76a"
# Append to the fixture in the same chunk so its local frame and dispatch tables
# are visible. The files it loads come from the delivery, not the test checkout.
PROBE = """
local refused = false
function methods:IsEventRegistered(event)
    return not not self.events[event]
end

function methods:RegisterEvent(event)
    if event == rejected then
        refused = true
        if throws then error('registration refused') end
        return false
    end
    if self.events[event] then return false end
    self.events[event] = true
    return true
end

local ok, err = pcall(function()
    for _, name in ipairs(files) do
        assert(loadfile(ROOT..'/AsTheCrowFlies/'..name))('AsTheCrowFlies', N)
    end
end)

if rejected then
    assert(refused, 'injection missed the registration')
    assert(not ok or #callbackErrors > 0, 'no startup error reported')
    callbackErrors = {}
    dispatchEvent('ADDON_LOADED', 'AsTheCrowFlies')
    assert(not (N.Core and N.Core.ready), 'consumer activated after refusal')
    assert(not (N.App and N.App:IsReady()), 'application activated after refusal')
    assert(not next(SlashCmdList), 'leaked command')
    for _, event in ipairs(required) do
        assert(not registered(event), 'leaked registration for '..event)
    end
    return
end

assert(ok, err)
dispatchEvent('ADDON_LOADED', 'AsTheCrowFlies')
assert(N.Core.ready)
local a, b = N.App:Scope('probeA'), N.App:Scope('probeB')
local n, m = 0, 0
assert(a:Event('UI_SCALE_CHANGED', function() n = n + 1 end))
assert(b:Event('UI_SCALE_CHANGED', function() m = m + 1 end))
dispatchEvent('UI_SCALE_CHANGED')
assert(n == 1 and m == 1)
a:Cancel()
dispatchEvent('UI_SCALE_CHANGED')
assert(n == 1 and m == 2)
b:Cancel()
assert(registered('UI_SCALE_CHANGED'))

local frame, calls = N.App._frame, 0
assert(frame:RegisterEvent('BAG_UPDATE'))
local c = N.App:Scope('probeC')
assert(c:Event('BAG_UPDATE', function() calls = calls + 1 end))
dispatchEvent('BAG_UPDATE', 0)
c:Cancel()
dispatchEvent('BAG_UPDATE', 0)
assert(calls == 1 and frame:IsEventRegistered('BAG_UPDATE'), 'lost foreign owner')
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    parser.add_argument(
        "extracted", type=Path, help="Parent of the AsTheCrowFlies folder"
    )
    args = parser.parse_args()
    fixture = subprocess.check_output(
        ["git", "show", f"{CONSUMER}:tests/runtime_test.lua"],
        cwd=args.checkout,
        text=True,
    )
    prefix, marker, _ = fixture.partition(
        "for _,name in ipairs(files) do assert(loadfile"
    )
    if not marker:
        raise ValueError("Missing TOC loader in pinned test fixture")
    events = [
        "ADDON_LOADED",
        "PLAYER_LOGOUT",
        "TAXIMAP_OPENED",
        "UI_SCALE_CHANGED",
        "DISPLAY_SIZE_CHANGED",
        "GOSSIP_SHOW",
    ]
    trials = [(None, False)] + [(e, throws) for e in events for throws in (False, True)]
    failures = 0
    for rejected, throws in trials:
        lua = LuaRuntime(unpack_returned_tuples=True)
        lua.globals().ROOT = args.extracted.resolve().as_posix()
        lua.globals().required = lua.table_from(events)
        lua.globals().rejected = rejected
        lua.globals().throws = throws
        label = "duplicate registration and shared ownership"
        if rejected:
            label = f"{rejected} ({'exception' if throws else 'false'})"
        try:
            lua.execute(prefix + PROBE)
        except LuaError as error:
            failures += 1
            print("FAIL", label, str(error).splitlines()[0])
        else:
            print("PASS", label)
    if failures:
        raise SystemExit(f"{failures} of {len(trials)} probes failed")


if __name__ == "__main__":
    main()
