#!/usr/bin/env python3
"""Port shader.gallery shaders to shaderbg (Shadertoy API) for the lock screen.

Usage:
    port-shader.py [--speed 1.25] [--out DIR] <url-or-slug>...

Examples:
    port-shader.py https://shader.gallery/lode/ stele
    port-shader.py --speed 1.5 https://shader.gallery/gallery/ascii/

Each page embeds its shader in <script id="shader-data">. The script maps the
web-runtime uniforms to shaderbg's: u_time -> iTime * SPEED, u_resolution ->
iResolution.xy, mouse ignored, params and palette become constants.
Gallery post-FX (bloom, grain, vignette) are not ported.
"""
import argparse
import json
import os
import re
import urllib.request

DEFAULT_OUT = os.path.expanduser("~/.config/lock/shaders")


def slug_of(arg: str) -> str:
    parts = [p for p in arg.rstrip("/").split("/") if p]
    return parts[-1]


def fetch(slug: str) -> dict:
    req = urllib.request.Request(
        f"https://shader.gallery/{slug}/", headers={"User-Agent": "curl/8"}
    )
    html = urllib.request.urlopen(req, timeout=20).read().decode()
    m = re.search(
        r'<script type="application/json" id="shader-data">(.*?)</script>', html, re.S
    )
    if not m:
        raise SystemExit(f"{slug}: no shader-data block found")
    return json.loads(m.group(1))


def port(slug: str, d: dict, speed: float) -> str:
    f = d["frag"]
    pal = d["palettes"][d["defaultPalette"]]
    f = re.sub(r"^\s*precision\s+\w+\s+float\s*;[^\n]*\n", "", f, flags=re.M)
    f = re.sub(r"^\s*uniform\s+[^\n]*\n", "", f, flags=re.M)
    for i in range(4):
        f = f.replace(f"u_palette[{i}]", f"P{i}")
    if "u_palette" in re.sub(r"//[^\n]*", "", f):
        raise SystemExit(f"{slug}: dynamic u_palette indexing, port by hand")
    f = re.sub(r"\bvoid\s+main\s*\(\s*\)", "void sgMain()", f)

    head = [
        f"// Ported to shaderbg from https://shader.gallery/{slug}/ (Shadertoy API: iTime, iResolution, mainImage).",
        "// Web-runtime uniforms are constants below; mouse is ignored; gallery post-FX (bloom, grain) not ported.",
        "",
        f"const float SPEED = {speed};  // time multiplier (1.0 = gallery speed)",
        "#define u_time       (iTime * SPEED)",
        "#define u_resolution (iResolution.xy)",
        "#define u_mouse      vec2(0.0)",
        "#define u_pixelRatio 1.0",
        "",
        "// ---- tweakable params (gallery defaults) ----",
    ]
    head += [f"const float {k} = {float(v)};" for k, v in d["uniforms"].items()]
    head += ["", f"// ---- palette ({d['defaultPalette']}) ----"]
    head += [
        f"const vec3 P{i} = vec3({', '.join(str(float(x)) for x in c)});"
        for i, c in enumerate(pal)
    ]
    tail = (
        "\nvoid mainImage(out vec4 fragColor, in vec2 fragCoord) {\n"
        "  sgMain();\n  fragColor = gl_FragColor;\n}\n"
    )
    lines = f.split("\n")
    k = 0
    while k < len(lines) and lines[k].startswith("//"):  # keep licence header first
        k += 1
    return "\n".join(lines[:k] + head + lines[k:]) + tail


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("shaders", nargs="+", help="shader.gallery URL or slug")
    ap.add_argument("--speed", type=float, default=1.25, help="time multiplier (default 1.25)")
    ap.add_argument("--out", default=DEFAULT_OUT, help=f"output dir (default {DEFAULT_OUT})")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    for arg in a.shaders:
        slug = slug_of(arg)
        path = os.path.join(a.out, f"{slug}.frag")
        with open(path, "w") as fh:
            fh.write(port(slug, fetch(slug), a.speed))
        print(f"wrote {path}")
    print("test with: timeout 3 ~/.local/bin/shaderbg '*' <file>  (no 'Failed to compile' = OK)")


if __name__ == "__main__":
    main()
