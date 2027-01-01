# Build the extension

Notes for reviewers: how to get the exact files of the published extension from this source code.

- **Needs:** Node.js 24 (built with 24.14.0). No npm package, no network access, no other tool.
- **System:** built on Windows 10. The scripts only use Node's own modules and set every line ending to LF.

```
node outils/construire.js
node outils/construire-extension.js
```

The first command writes the page to `site/`. The second one writes the extension to `extension/chrome/` and
`extension/firefox/`, with one `.zip` file for each browser.

What the scripts do: they join the JavaScript files of `src/` as they are, strip comments and line breaks from the CSS,
and turn the list of links (`src/liens.txt`) into HTML. The JavaScript is neither minified nor obfuscated.

Where to look first:

- `src/app.js`: the page. `src/commun.js`: default settings. `src/extraire.js`: finds links in pasted text.
- `src/extension/pont.js`: what the extension adds, and the only place that asks for a permission.
- `src/widgets.js` and `src/bac.html`: widgets run in a sandboxed frame, with no network access.
- `outils/tester-reseau.js`: opens the extension in Chrome and lists every network request.

The fonts in `src/polices/` are ready to use: `outils/polices.py` is not part of the build.
