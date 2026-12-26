# ARC Loot Helper

A helper for the game **ARC Raiders** that lists all the loot in the game, with a focus on **recycling**: what every item recycles into, what those materials are worth, and whether an item is better recycled, sold or kept.

The loot data comes from the [ARC Raiders Wiki loot table](https://arcraiders.wiki/wiki/Loot). This is an unofficial fan project, not affiliated with the game's developers or the wiki.

## Features

- **Loot table** of every item (545), with thumbnail, rarity, category, sell price, stack size, weight and a link to the item's wiki page. Coin amounts and weights show the wiki's coin and weight icons.
- **Crafted from**: each craftable item's ingredients, from the "Required Materials to Craft" section of its wiki page. Items that make several per craft show it (e.g. Light Ammo: 3 Metal Parts + 2 Chemicals makes 25), and alternative recipes are listed with "or" between them.
- **Recycling outputs** for each recyclable item, e.g. `4× Metal Parts, 6× Wires`.
- **Recycle value**: what the recycled materials would sell for.
- **Stack size and weight**: how many fit in one inventory slot, and what one item weighs, as listed on its wiki page (e.g. Adrenaline Shot: stack size 5, weight 0.2).
- **Needed for**: badges for items used in the Workshop, Quests or Projects, so you know what to keep. Hover a badge to see what exactly needs the item, and how many.
- **"Recycles into" search**: type any part of a material's name (e.g. "seeds" finds Assorted Seeds) to list every item that recycles into it. Clicking a material in the table does the same.
- **Filters and sorting**: search by item name (type to filter the table by any part of a name, or pick one item from the list, which only offers items matching the other filters), filter by category, rarity and recyclable-only, and sort by any column. Your filters and sort order are saved in your browser, so they're still there after a reload or when you come back.
- **Data source and freshness**: the page footer links to the wiki's loot table and shows the date the data was last pulled from it, with a link to the exact wiki revision.
- **Display settings**: Small or Large text (Large scales the whole layout up by 25%) and a Dark or Light theme. Both are saved in your browser.
- **Phone layout**: on narrow screens (under 760px) each item is a card showing all its values, with a "Sort by" control instead of column headers; the filters other than search fold behind a Filters button, and text size and theme become two small switches next to the title.
- **Install it as an app, works offline**: on Android, open the site in Chrome and choose *Install app* (or *Add to Home screen*); on iPhone, Safari's Share → *Add to Home Screen*. It then opens full-screen from its own icon and works with no connection, because the whole site, thumbnails included (about 2.5 MB), is stored on the device. New data reaches it the next time it's opened online: the page reloads onto the new version by itself.

---

## Running locally

### Requirements

- **Node.js 26.15.1** (the version is pinned in `.nvmrc`). With [nvm](https://github.com/nvm-sh/nvm):

  ```sh
  nvm install   # first time only
  nvm use
  ```

### Start the app

```sh
npm install
npm run dev
```

Then open http://localhost:5173.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server with hot reload |
| `npm run build` | Type-check and build the production app into `dist/` |
| `npm run preview` | Serve the production build from `dist/` locally |
| `npm run lint` | Lint the code with Oxlint |
| `npm run extract:loot` | Re-download the wiki's loot table and every item's crafting recipe into `data/loot.csv` (and the pull date into `data/loot.meta.json`) |
| `npm run download:thumbs` | Download any missing item thumbnails into `public/thumbs/` |
| `npm run check:data` | Check the loot data is complete and usable (add `-- --baseline old.csv` to compare with earlier data) |

### Updating the loot data

When the game or the wiki changes, refresh the data and rebuild:

```sh
npm run extract:loot      # fetch the wiki's Loot page and recipes, rewrite data/loot.csv
npm run download:thumbs   # fetch thumbnails for any new items
npm run check:data        # make sure nothing is missing or broken
npm run build
```

- `extract:loot` reads the loot table from the wiki's Loot page, then each item's recipe from the `{{Crafting}}` templates in the "Required Materials to Craft" section of its page, and its weight from the infobox at the top of the page. It gets the pages' source through the MediaWiki API, 50 pages per request, so all 545 items take 11 requests instead of 545 page downloads.
- `extract:loot` stops with an error if the wiki's table layout changes (different columns, unreadable quantities), so a layout change never produces a silently wrong CSV. To parse a saved copy of the Loot page instead, use `npm run extract:loot -- --html page.html`; recipes still come from the live wiki.
- `download:thumbs` only fetches thumbnails that aren't saved yet. Use `-- --force` to re-download all of them, or `-- --prune` to delete ones no item uses any more. It downloads one image at a time, because the wiki rate-limits bursts of requests.

### Deployment and automatic data updates

The app is hosted on GitHub Pages at https://svukadin-nb.github.io/arc-loot-helper/, using two GitHub Actions workflows:

- **Deploy to GitHub Pages** (`.github/workflows/deploy.yml`) checks the data, builds the app and publishes it on every push to `master`. You can also run it by hand from the Actions tab.
- **Update loot data** (`.github/workflows/update-loot-data.yml`) runs daily at 05:17 UTC, or by hand. It pulls the loot table, recipes and any new thumbnails from the wiki and runs `check:data` against the previous data. If the data changed, it commits it and redeploys the site. If nothing changed, it commits nothing.

If a pull fails, or the new data looks wrong (columns changed, entries unreadable, more than 10% of items, recyclable items or recipes missing), the update run fails, nothing is committed, and the site keeps the last good data. GitHub emails you about failed runs, and the Actions tab shows what went wrong.

Locally the app runs at the server root. The deploy workflow sets `BASE_PATH` so the build works under `/arc-loot-helper/`; to try that build locally:

```sh
BASE_PATH=/arc-loot-helper/ npm run build
BASE_PATH=/arc-loot-helper/ npm run preview   # http://localhost:4173/arc-loot-helper/
```

The offline service worker only exists in builds, not in `npm run dev`, so test install and offline behaviour with a build and `npm run preview`. After a visit, the preview keeps working with the server stopped, as the app does on a phone with no signal. To start over, clear the site's data in the browser's developer tools (Application → Storage).

### Project structure

| Path | Contents |
|---|---|
| `data/loot.csv` | The loot data, generated from the wiki. The app imports it at build time. |
| `data/loot.meta.json` | When the data was pulled and from which wiki page revision. The app shows this as its "last updated" date. |
| `public/thumbs/` | Item thumbnails, generated from the wiki. |
| `public/favicon.ico`, `public/apple-touch-icon.png`, `public/pwa-*.png`, `public/maskable-icon-512x512.png` | The site and app icons: the ARC Alloy image from the wiki (`ARC_Alloy.png`). The maskable icon has extra margin so Android can crop it to a circle. |
| `vite.config.ts` | Vite settings, including the app manifest and the offline service worker (vite-plugin-pwa). |
| `public/icons/` | The wiki's coin and weight icons (`Icon_Coins.png`, `Icon_Weight.png`, 44px), shown next to coin values and weights. |
| `scripts/` | The data extraction (`extract-loot.ts`; item pages are read by `wikitext.ts`, with recipes parsed in `crafting.ts` and weights in `infobox.ts`), thumbnail download and data check (`check-data.ts`) scripts. |
| `.github/workflows/` | The GitHub Pages deploy and daily data update workflows. |
| `src/data/loot.ts` | Loads the CSV and calculates recycle value. |
| `src/components/` | The loot table and its columns (`columns.ts`), the typeable dropdowns, filter fields and display settings. |
| `src/lib/` | CSV parser, thumbnail file naming, and saving display settings and filters in the browser. |

#### `data/loot.csv` columns

`name`, `wiki_url`, `image_url`, `rarity`, `rarity_rank` (1 = Common to 5 = Legendary), `category`, `sell_price`, `stack_size`, `weight` (as the wiki writes it, e.g. `0.2`), `recyclable`, `recycles_to`, `crafted_from`, `crafted_qty`, `uses_workshop`, `uses_quests`, `uses_projects`.

List columns hold `N× Name` entries separated by `; `, e.g. `4× Metal Parts; 6× Wires`. Empty cells mean the wiki gives no value.

`crafted_from` holds the ingredients for one craft, and `crafted_qty` how many items that craft makes. When an item has alternative recipes, both columns list them separated by ` | `, in the same order, e.g. `1× Durable Cloth; 1× Great Mullein | 14× Fabric; 1× Great Mullein` and `1 | 1`.

### Tech stack

React 19, TypeScript, Vite 8, Oxlint, [cheerio](https://cheerio.js.org/) for parsing the wiki page, [Lucide](https://lucide.dev/) icons (ISC licence), and [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) (Workbox) for the installable, offline app.

---

## Template notes

This project started from the Vite React + TypeScript template. Its original notes follow.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

### React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

### Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
