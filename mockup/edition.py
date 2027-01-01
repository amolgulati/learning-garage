"""Raise this whenever the packaged game changes.

Use a whole number: saves record it, so an older copy never writes over a newer
one. It names the ZIP, the local address and the Home Screen app, so a new package
never shares an identity with a copy that is already installed.
"""

EDITION = "11"
