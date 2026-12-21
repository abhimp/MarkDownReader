# Build instructions (for AMO reviewers)

This add-on has **no bundler, transpiler, or template engine**. The only build
step regenerates the vendored `lib/` directory (unmodified upstream libraries
plus one generated stylesheet). Everything else is hand-written and shipped
as-is.

## Hand-written source (shipped unchanged, not generated)

- `manifest.json`
- `content.js`
- `viewer.css`
- `icons/icon.svg`

## Generated / vendored files (produced by `build.py`)

- `lib/marked.min.js`     — marked 12.0.2 (unmodified, from cdnjs)
- `lib/purify.min.js`     — DOMPurify 3.0.11 (unmodified, from cdnjs)
- `lib/highlight.min.js`  — highlight.js 11.9.0 (unmodified, from cdnjs)
- `lib/hljs-themed.css`   — highlight.js 11.9.0 `github.min.css` + `github-dark.min.css`,
  each selector prefixed with `:root[data-md-resolved="light"|"dark"]` so the
  two themes can coexist. No declarations are otherwise changed.

Exact source URLs and licenses are listed in `THIRD_PARTY.md`.

## Requirements

- Python 3.8+ (standard library only — no pip packages)
- Internet access (to download the upstream libraries)

## Reproduce the `lib/` files

```bash
python3 build.py
```

This downloads the three pinned library builds and regenerates
`lib/hljs-themed.css`. The output is deterministic and matches the files
shipped in the add-on byte-for-byte. The script prints the SHA-256 of each
downloaded file so it can be checked against the published cdnjs builds.

## Produce the installable package

No build is required for the extension itself — zip the extension files with
`manifest.json` at the archive root:

```
manifest.json
content.js
viewer.css
LICENSE
lib/
icons/
```

(Development/documentation files — `README.md`, `THIRD_PARTY.md`, `BUILD.md`,
`build.py`, `demo.html`, `sample.md` — are not part of the published package.)
