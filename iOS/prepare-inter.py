"""Install the pinned official Inter 4.1 static faces before XcodeGen."""
import hashlib
import pathlib
import sys
import zipfile

archive=pathlib.Path(sys.argv[1])
expected="9883fdd4a49d4fb66bd8177ba6625ef9a64aa45899767dde3d36aa425756b11e"
if hashlib.sha256(archive.read_bytes()).hexdigest()!=expected:
    raise SystemExit("Inter release checksum mismatch")
out=pathlib.Path(__file__).resolve().parent/"Live1907"/"Fonts"
out.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(archive) as source:
    for face in ("Regular","Medium","SemiBold","Bold"):
        name=f"Inter-{face}.ttf"
        data=source.read("extras/ttf/"+name)
        if data[:4] not in (b"\x00\x01\x00\x00",b"OTTO"):
            raise SystemExit(f"Invalid font: {name}")
        (out/name).write_bytes(data)
    licenses=[name for name in source.namelist() if pathlib.PurePosixPath(name).name.lower() in ("license.txt","ofl.txt","license","ofl")]
    if not licenses:
        raise SystemExit("Inter license missing from release")
    (out/"LICENSE-Inter.txt").write_bytes(source.read(sorted(licenses,key=len)[0]))
print("Installed Inter 4.1 with OFL license")
