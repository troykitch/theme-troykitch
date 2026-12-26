# theme-troykitch

Personal changes for troykitch.com on top of the Blowfish for Micro.blog theme. It holds only the files we change. Everything else comes from Blowfish.

## Setup

All folders are in `~/Sites/troykitch`:

- `theme-troykitch`: this theme
- `blowfish-microblog`: the Blowfish theme. Don't edit it.
- `theme-frederick`: stands in for Micro.blog's Blank design in the local preview
- `preview`: exported posts and config. Never copy anything from it into this folder.

Use Hugo 0.158.0. Run the preview from `~/Sites/troykitch`:

```sh
hugo server --source preview --themesDir .. --theme theme-troykitch,blowfish-microblog,theme-frederick --config config.json,config.blowfish.json --port 1314
```

It serves <http://localhost:1314>. Run only one preview at a time, because each one writes to `preview/public`.

## Rules

- The woodworking page uses `partials/woodworking.html`. Photos come from the page itself, so change them in Micro.blog.
- The mural map uses `partials/murals.html` and `js/murals.js`. Photos come from the page itself, and each location comes from the file name. `scripts/prepare-murals.py` makes those files. Never put the photos in this folder.
- Change as little as possible. To change a Blowfish template, copy it here to the same path and edit the copy.
- When Blowfish updates, compare its new version of each file copied here. The copies are based on commit `9a417ba`.
- Use Blowfish's existing CSS classes. Put any new rules in plain CSS, with no build step.
- Use as little JavaScript as possible.
- Keep the feeds, the microformats (h-entry, h-feed, h-card), and the IndieAuth, Micropub, and Webmention links.
- Don't commit or push. Leave changes uncommitted and provide a draft commit message.
- Never put secrets or private notes in any file here.
- Explain commands in plain language and use US spelling.
