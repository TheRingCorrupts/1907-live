"""Verify the exact release assets before publishing; never execute IPA contents."""
import argparse
import hashlib
import pathlib
import plistlib
import re
import zipfile

ASSETS = ("1907-Live.ipa", "AppIcon.png")
MANIFEST = "SHA256SUMS"
PLIST = "Payload/Live1907.app/Info.plist"
BUNDLE = "com.theringcorrupts.live1907"


def digest(path):
    if not path.is_file() or path.is_symlink() or path.stat().st_size <= 0:
        raise ValueError("Missing or invalid release asset")
    with path.open("rb") as stream:
        value = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
        return value.hexdigest()


def manifest_text(directory):
    return "".join(f"{digest(directory / name)}  {name}\n" for name in ASSETS)


def identity(directory, expected_version, expected_build):
    with zipfile.ZipFile(directory / ASSETS[0]) as archive:
        entries = [item for item in archive.infolist() if item.filename == PLIST]
        if len(entries) != 1 or entries[0].file_size > 1_000_000:
            raise ValueError("Invalid IPA metadata")
        info = plistlib.loads(archive.read(entries[0]))
    version = info.get("CFBundleShortVersionString")
    build = info.get("CFBundleVersion")
    if (info.get("CFBundleIdentifier") != BUNDLE
            or not isinstance(version, str)
            or not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+(?:\.[0-9]+)?", version)
            or version != expected_version
            or not isinstance(build, str)
            or not re.fullmatch(r"[1-9][0-9]*", build)
            or build != expected_build):
        raise ValueError("Unexpected IPA identity, version or build")


def check(directory, version, build, create=False):
    directory = pathlib.Path(directory)
    identity(directory, version, build)
    expected = manifest_text(directory)
    manifest = directory / MANIFEST
    if create:
        # A new bundle is generated in a clean runner directory.
        with manifest.open("x", encoding="ascii", newline="\n") as output:
            output.write(expected)
    elif (not manifest.is_file() or manifest.is_symlink()
          or manifest.stat().st_size != len(expected)
          or manifest.read_bytes() != expected.encode("ascii")):
        raise ValueError("Release asset checksums do not match")
    return version


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=("create", "verify"))
    parser.add_argument("directory", type=pathlib.Path)
    parser.add_argument("version")
    parser.add_argument("build")
    args = parser.parse_args()
    print(check(args.directory, args.version, args.build, args.operation == "create"))
