"""Numeric ordering for the SideStore publication guard."""
import re

def release_key(version, build):
    if not isinstance(version, str) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+){1,3}", version):
        raise ValueError("Invalid marketing version")
    parts = tuple(map(int, version.split(".")))
    build = str(build)
    if not re.fullmatch(r"[0-9]+", build):
        raise ValueError("Invalid build number")
    return parts + (0,) * (4 - len(parts)), int(build)
