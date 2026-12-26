# ARC Loot Helper

A helper for the game **ARC Raiders** that lists all the loot in the game, with a focus on **recycling**: what every item recycles into, what those materials are worth, and whether an item is better recycled, sold or kept.

The loot data comes from the [ARC Raiders Wiki loot table](https://arcraiders.wiki/wiki/Loot). This is an unofficial fan project, not affiliated with the game's developers or the wiki.

## Features

- **Loot table** of every item (545), with thumbnail, rarity, category, sell price, stack size and a link to the item's wiki page.
- **Recycling outputs** for each recyclable item, e.g. `4× Metal Parts, 6× Wires`.
- **Recycle value**: what the recycled materials would sell for.
- **Recycle %**: the recycle value as a share of the item's own sell price. For example, the Acoustic Guitar sells for 7,000, but its materials sell for 1,500, so its recycle % is 21%. Values above 100% (recycling earns more than selling) are shown in green.
- **Needed for**: badges for items used in the Workshop, Quests or Projects, so you know what to keep. Hover a badge to see what exactly needs the item, and how many.
- **"Recycles into" search**: type any part of a material's name (e.g. "seeds" finds Assorted Seeds) to list every item that recycles into it. Clicking a material in the table does the same.
- **Filters and sorting**: search by item name, filter by category, rarity and recyclable-only, and sort by any column.
- **Display settings**: Small or Large text (Large scales the whole layout up by 25%) and a Dark or Light theme. Both are saved in your browser.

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
| `npm run extract:loot` | Re-download the wiki's loot table into `data/loot.csv` |
| `npm run download:thumbs` | Download any missing item thumbnails into `public/thumbs/` |

### Updating the loot data

When the game or the wiki changes, refresh the data and rebuild:

```sh
npm run extract:loot      # fetch the wiki's Loot page and rewrite data/loot.csv
npm run download:thumbs   # fetch thumbnails for any new items
npm run build
```

- `extract:loot` stops with an error if the wiki's table layout changes (different columns, unreadable quantities), so a layout change never produces a silently wrong CSV. To parse a saved copy of the page instead, use `npm run extract:loot -- --html page.html`.
- `download:thumbs` only fetches thumbnails that aren't saved yet. Use `-- --force` to re-download all of them, or `-- --prune` to delete ones no item uses any more. It downloads one image at a time, because the wiki rate-limits bursts of requests.

### Project structure

| Path | Contents |
|---|---|
| `data/loot.csv` | The loot data, generated from the wiki. The app imports it at build time. |
| `public/thumbs/` | Item thumbnails, generated from the wiki. |
| `scripts/` | The data extraction and thumbnail download scripts. |
| `src/data/loot.ts` | Loads the CSV and calculates recycle value and recycle %. |
| `src/components/` | The loot table, the typeable material search, filter fields and display settings. |
| `src/lib/` | CSV parser, thumbnail file naming and display settings storage. |

#### `data/loot.csv` columns

`name`, `wiki_url`, `image_url`, `rarity`, `rarity_rank` (1 = Common to 5 = Legendary), `category`, `sell_price`, `stack_size`, `recyclable`, `recycles_to`, `uses_workshop`, `uses_quests`, `uses_projects`.

List columns hold `N× Name` entries separated by `; `, e.g. `4× Metal Parts; 6× Wires`. Empty cells mean the wiki gives no value.

### Tech stack

React 19, TypeScript, Vite 8, Oxlint, [cheerio](https://cheerio.js.org/) for parsing the wiki page, and [Lucide](https://lucide.dev/) icons (ISC licence).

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
