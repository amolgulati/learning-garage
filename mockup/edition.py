"""Raise this whenever the packaged game changes.

Use a whole number: saves record it, so an older copy never writes over a newer
one. Older copies can still race on a browser without locks, so an edition whose
save an older one can't fully read must also move to a new saveKey in mission.js
and read the old key once. Older copies never touch a key they don't know.

It names the ZIP, the local address and the Home Screen app, so a new package
never shares an identity with a copy that is already installed.
"""

EDITION = "11"
