"""Merge fontsource's unicode-range chunks of one CJK face into one TTF holding only the given
characters. Called by scripts/fonts.mjs (Python 3 with fontTools; WOFF 1 input needs no brotli).

    python scripts/merge_cjk.py <out.ttf> <chars-file> <chunk.woff>...
"""
import os
import sys
import tempfile

from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont


def main() -> None:
    out, chars_file, *chunks = sys.argv[1:]
    with open(chars_file, encoding="utf-8") as f:
        text = f.read()
    wanted = {ord(c) for c in text}
    parts = []
    with tempfile.TemporaryDirectory(dir=os.path.dirname(os.path.abspath(out))) as tmp:
        for i, path in enumerate(chunks):
            font = TTFont(path)
            have = set(font.getBestCmap()) & wanted
            if not have:
                continue
            options = subset.Options()
            options.layout_features = []
            options.name_IDs = ["*"]
            options.notdef_outline = True
            options.hinting = False
            sub = subset.Subsetter(options)
            sub.populate(unicodes=sorted(have))
            sub.subset(font)
            font.flavor = None
            part = os.path.join(tmp, f"part{i}.ttf")
            font.save(part)
            parts.append(part)
        if not parts:
            sys.exit("no chunk holds any of the characters")
        merged = Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
        merged.save(out)
    print(f"merged {len(parts)} chunk(s) into {out}")


if __name__ == "__main__":
    main()
