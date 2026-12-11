# Lock screen

`~/.local/bin/lock` locks the screen with `swaylock-plugin`.
Behind the lock UI, `shaderbg` plays an animated shader.

## Shaders

- Shaders live in `shaders/*.frag`.
- At each lock, the script picks one at random.
- If the folder is empty, the script falls back to plain `swaylock` with the blurred image.
- Shaders use the Shadertoy API: `mainImage(out vec4, in vec2)`, `iTime`, `iResolution`.
- Each file has tweakable constants at the top (`SPEED`, params, palette).

## Add a shader from shader.gallery

```sh
~/.config/lock/port-shader.py https://shader.gallery/lode/ stele
~/.config/lock/port-shader.py --speed 1.5 ascii   # faster animation
```

- Accepts a URL or a bare slug.
- Default speed is `1.25` (25 % faster than the gallery).
- Gallery post-effects (bloom, grain, vignette) are not ported.
- Mouse is ignored.

Test a shader before you rely on it:

```sh
timeout 3 ~/.local/bin/shaderbg '*' ~/.config/lock/shaders/lode.frag
```

No `Failed to compile fragment shader` line means it is OK.

## Files

| Path | Role |
|------|------|
| `~/.local/bin/lock` | lock script |
| `~/.local/bin/shaderbg` | renders a shader as a Wayland background |
| `shaders/` | shader library |
| `port-shader.py` | shader.gallery → shaderbg converter |
