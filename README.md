# Markdown Reader (Firefox extension)

Renders `.md` / `.markdown` files as clean, GitHub-styled HTML instead of raw
plain text — with syntax highlighting, an auto table of contents, and
light/dark/auto themes.

## What it does

- Detects a raw Markdown document (local `file://` or served over http/https)
  and replaces the plain-text view with rendered HTML.
- Parses with [marked](https://marked.js.org/) (GitHub-flavored Markdown).
- Sanitizes the output with [DOMPurify](https://github.com/cure53/DOMPurify) so
  nothing malicious in a `.md` file can run.
- Highlights code blocks with [highlight.js](https://highlightjs.org/).
- Builds a sticky table of contents from the headings.
- Theme toggle (auto → light → dark), remembered via `localStorage`.

It only activates on documents that are *actually* raw Markdown (plain-text
content type whose body is a single `<pre>`), so ordinary web pages whose URL
happens to end in `.md` are left untouched.

## Install (temporary, for development)

1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select the `manifest.json` file in this folder.
4. **Important for local files:** go to `about:addons`, open **Markdown
   Reader → Permissions**, and enable **Access your data for all websites** /
   allow access to `file://` URLs. (Firefox requires this for the extension to
   read local `.md` files.)
5. Open `sample.md` in Firefox (e.g. drag it into a tab) to test.

A temporary add-on is removed when Firefox restarts. To keep it, package and
sign it (see below).

## Install on Firefox for Android

The same extension runs on **Firefox for Android** (Fenix). The UI adapts to
small screens: a viewport is injected so text reflows, and the table of contents
becomes a slide-in drawer (tap **☰ Contents**).

**Option A — from addons.mozilla.org (recommended, needs signing):**
Once the add-on is listed/signed on AMO, open it in Firefox for Android and tap
**Add to Firefox**.

**Option B — test on a device without publishing (`web-ext` + USB):**

1. Enable **USB debugging** on the phone and install **Firefox Nightly** (its
   `about:config` lets you enable remote debugging; stable Firefox is more
   restricted).
2. On the phone: **Settings → About Firefox Nightly**, tap the logo 5× to turn
   on the debug menu, then enable **Remote debugging via USB**.
3. On the computer, with the phone connected over USB:

   ```bash
   npm install -g web-ext
   cd markdownReader
   web-ext run --target=firefox-android --android-device <DEVICE_ID>
   ```

   (`adb devices` lists the `<DEVICE_ID>`.) `web-ext` installs and launches the
   extension on the phone and reloads it as you edit.

**Option C — custom AMO collection (Nightly):** sign the add-on, add it to a
collection on AMO, then in Firefox Nightly: **Settings → Advanced → Custom
Add-on collection**, enter your collection owner ID and name, and install from
**Settings → Add-ons**.

> Note: local `file://` access is limited on Android, so the main mobile use is
> Markdown served over http/https; desktop handles local files best.

## Package

```bash
cd markdownReader
zip -r -FS ../markdown-reader.xpi . -x '*.git*' -x 'README.md'
```

Then submit the `.xpi` to [addons.mozilla.org](https://addons.mozilla.org/developers/)
for signing, or load it unsigned in Firefox Developer/Nightly editions
(`xpinstall.signatures.required = false` in `about:config`).

## Files

| File                  | Purpose                                      |
| --------------------- | -------------------------------------------- |
| `manifest.json`       | Extension manifest (Manifest V2, Gecko)      |
| `content.js`          | Detects and renders Markdown                 |
| `viewer.css`          | Page, toolbar, sidebar, and content styling  |
| `lib/marked.min.js`   | Markdown parser                              |
| `lib/purify.min.js`   | HTML sanitizer                               |
| `lib/highlight.min.js`| Code syntax highlighting                     |
| `lib/hljs-themed.css` | highlight.js themes, scoped light/dark       |
| `icons/icon.svg`      | Toolbar/add-on icon                          |
| `sample.md`           | Test document                                |

## Notes

- Bundled libraries are vendored locally (no network access at runtime), which
  is required for Mozilla add-on review.
- Manifest V2 is used because it has the most reliable `file://` content-script
  support in current Firefox.
