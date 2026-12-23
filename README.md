# nextbot-game

Nextbot-style browser game inspired by Garry's Mod (player chased through a map by Nextbot-like enemies).

This is a **separate** project from [tornado-disasters](https://github.com/Masaya-Heywood/tornado-disasters). Do not mix the two.

Live site (after `main` is updated): https://masaya-heywood.github.io/nextbot-game/

## Workspace layout

```
.
├── index.html      # Page entry (GitHub Pages serves this at the site root)
├── css/
│   └── style.css   # Minimal page styles
├── js/
│   └── main.js     # Starter entry; imports Three.js (CDN via import map)
└── README.md
```

There is **no gameplay** in this starter — no enemies, maps, menus, or chase logic. It only sets up a static page that loads [Three.js](https://threejs.org/) so you can start building.

Asset URLs use **relative paths** (`./css/...`, `./js/...`) so the site works when served under the `/nextbot-game/` path on GitHub Pages.

## Local preview

From the repo root:

```bash
# any static server; examples:
npx --yes serve .
# or: python3 -m http.server 8080
```

Then open the URL the server prints (for example `http://localhost:3000`).

## Publishing to GitHub Pages

GitHub Pages is already enabled for this repository. It serves the **root of the `main` branch** at:

https://masaya-heywood.github.io/nextbot-game/

To publish a new build:

1. Merge (or push) your changes onto `main`.
2. Wait for Pages to deploy (usually a minute or two).
3. Hard-refresh the live URL if you still see an old version.

Until changes land on `main`, they stay on a branch / pull request and are **not** live on Pages.

## Next steps (for game work)

Suggested places to grow the project without rearranging the Pages root:

- `js/` — game loop, player, Nextbots, map loading
- `assets/` — models, textures, audio (keep paths relative)
- Optional later: a bundler or build step if the game outgrows plain modules
