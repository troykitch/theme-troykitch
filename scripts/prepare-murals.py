#!/usr/bin/env python3
"""Get mural photos ready for the /murals/ page.

Usage (on a Mac):
    python3 scripts/prepare-murals.py ~/Downloads/murals

For each iPhone photo (HEIC or JPEG), this makes a smaller JPEG in the
murals-ready folder, next to the theme folder. The location goes into the
file name, which is how the page knows where to put it on the map:

    mural-39.41576n-77.41870w-1a2b3c.jpg

Hidden details such as the time and camera are removed. Your original photos
aren't changed, and photos that are already done are skipped.
"""
import hashlib
import struct
import subprocess
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "murals-ready"
SRGB = "/System/Library/ColorSync/Profiles/sRGB Profile.icc"
SIZE = "1600"  # longest side, in pixels


def exif(data):
    """Return (orientation, latitude, longitude). Missing values are None."""
    at = data.find(b"Exif\0\0")
    while at >= 0 and data[at + 6:at + 8] not in (b"MM", b"II"):
        at = data.find(b"Exif\0\0", at + 1)
    if at < 0:
        return None, None, None
    tiff = data[at + 6:]
    order = ">" if tiff[:2] == b"MM" else "<"

    def read(kind, offset):
        return struct.unpack_from(order + kind, tiff, offset)

    def directory(offset):
        count = read("H", offset)[0]
        return {read("H", offset + 2 + n * 12)[0]: offset + 2 + n * 12 + 8 for n in range(count)}

    def degrees(entry):
        n = read("6I", read("I", entry)[0])
        return n[0] / n[1] + n[2] / n[3] / 60 + n[4] / n[5] / 3600

    main = directory(read("I", 4)[0])
    orientation = read("H", main[0x0112])[0] if 0x0112 in main else None
    if 0x8825 not in main:
        return orientation, None, None
    gps = directory(read("I", main[0x8825])[0])
    if not all(tag in gps for tag in (1, 2, 3, 4)):
        return orientation, None, None
    latitude, longitude = degrees(gps[2]), degrees(gps[4])
    if tiff[gps[1]:gps[1] + 1] == b"S":
        latitude = -latitude
    if tiff[gps[3]:gps[3] + 1] == b"W":
        longitude = -longitude
    return orientation, latitude, longitude


def strip(data):
    """Remove everything hidden in a JPEG except its color profile."""
    out, at = data[:2], 2
    while data[at] == 0xFF and data[at + 1] != 0xDA:
        marker, size = data[at + 1], struct.unpack_from(">H", data, at + 2)[0]
        segment = data[at:at + 2 + size]
        extra = 0xE1 <= marker <= 0xEF or marker == 0xFE
        if not extra or segment[4:15] == b"ICC_PROFILE":
            out += segment
        at += 2 + size
    return out + data[at:]


def sips(*args):
    subprocess.run(["sips", *args], check=True, stdout=subprocess.DEVNULL)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = Path(sys.argv[1]).expanduser()
    photos = sorted(p for p in folder.iterdir() if p.suffix.lower() in (".heic", ".jpg", ".jpeg"))
    OUT.mkdir(exist_ok=True)
    new = 0
    for photo in photos:
        data = photo.read_bytes()
        _, latitude, longitude = exif(data)
        if latitude is None or (latitude == 0 and longitude == 0):
            print(f"SKIPPED {photo.name}: it has no location")
            continue
        name = "mural-{:.5f}{}-{:.5f}{}-{}.jpg".format(
            abs(latitude), "n" if latitude >= 0 else "s",
            abs(longitude), "e" if longitude >= 0 else "w",
            hashlib.sha256(data).hexdigest()[:6])
        target = OUT / name
        if target.exists():
            continue
        draft = OUT / "in-progress.jpg"
        sips("-s", "format", "jpeg", "-s", "formatOptions", "85", "-Z", SIZE,
             "--matchTo", SRGB, str(photo), "--out", str(draft))
        # Turn sideways photos upright before the orientation note is removed.
        turn = {3: "180", 6: "90", 8: "270"}.get(exif(draft.read_bytes())[0])
        if turn:
            sips("-r", turn, str(draft))
        draft.write_bytes(strip(draft.read_bytes()))
        draft.rename(target)
        new += 1
        print(f"{photo.name} -> {name}")
    print(f"{new} new, {len(photos)} photos checked. They're in {OUT}")


if __name__ == "__main__":
    main()
