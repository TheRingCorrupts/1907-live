"""Create static Roboto and Roboto Condensed instances with app-local names.

Input files are the upstream Google Fonts variable TTFs and their OFL notices.
App-local names avoid conflicts with any reserved upstream font names.
"""
import pathlib
import sys
import shutil
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

source = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent / "Live1907" / "Fonts"
out.mkdir(parents=True, exist_ok=True)
for old in out.glob("Inter-*.ttf"):
    old.unlink()
for family, upstream in (("Live1907Sans", "Roboto"), ("Live1907Score", "RobotoCondensed")):
    license_file = source / f"{upstream}-OFL.txt"
    if "SIL OPEN FONT LICENSE" not in license_file.read_text(encoding="utf-8"):
        raise SystemExit(f"Missing OFL notice: {upstream}")
    shutil.copyfile(license_file, out / f"LICENSE-{upstream}.txt")
    for weight, style in ((400,"Regular"), (500,"Medium"), (600,"SemiBold"), (700,"Bold")):
        font = TTFont(source / f"{upstream}.ttf")
        axes = {a.axisTag: a.defaultValue for a in font["fvar"].axes}
        axes["wght"] = weight
        font = instantiateVariableFont(font, axes, inplace=True)
        names = font["name"]
        post = f"{family}-{style}"
        full = f"{family} {style}"
        replacements = {1:family, 2:style, 3:post, 4:full, 6:post, 16:family, 17:style, 18:full, 21:family, 22:style}
        for entry in list(names.names):
            if entry.nameID in replacements:
                names.setName(replacements[entry.nameID], entry.nameID, entry.platformID, entry.platEncID, entry.langID)
        for nid, value in replacements.items():
            names.setName(value, nid, 3, 1, 0x409)
        names.removeNames(nameID=25)
        font.save(out / (post + ".ttf"))
        font.close()
print("Prepared eight static Roboto-family faces and both OFL notices.")
