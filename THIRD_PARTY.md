# Third-party libraries

The files under `lib/` are unmodified, upstream release builds, vendored so the
extension needs no network access at runtime. Sources for AMO reviewers:

| File                   | Library       | Version | Source (exact build)                                                                 | License      |
| ---------------------- | ------------- | ------- | ------------------------------------------------------------------------------------ | ------------ |
| `lib/marked.min.js`    | marked        | 12.0.2  | https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js                   | MIT          |
| `lib/purify.min.js`    | DOMPurify     | 3.0.11  | https://cdnjs.cloudflare.com/ajax/libs/dompurify/3.0.11/purify.min.js                | Apache-2.0 / MPL-2.0 |
| `lib/highlight.min.js` | highlight.js  | 11.9.0  | https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js          | BSD-3-Clause |

`lib/hljs-themed.css` is generated from highlight.js 11.9.0's `github.min.css`
and `github-dark.min.css`, with each selector prefixed by
`:root[data-md-resolved="light"]` / `:root[data-md-resolved="dark"]` so the two
themes don't collide. No style declarations were otherwise changed.

To reproduce the vendored files:

```bash
V_MARKED=12.0.2 V_PURIFY=3.0.11 V_HLJS=11.9.0
curl -sSL "https://cdnjs.cloudflare.com/ajax/libs/marked/$V_MARKED/marked.min.js"            -o lib/marked.min.js
curl -sSL "https://cdnjs.cloudflare.com/ajax/libs/dompurify/$V_PURIFY/purify.min.js"          -o lib/purify.min.js
curl -sSL "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/$V_HLJS/highlight.min.js"       -o lib/highlight.min.js
# hljs-themed.css is then produced by scoping the two github themes (see git history).
```
