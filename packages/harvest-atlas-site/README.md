# Harvest Atlas site

The public site: the globe from `harvest-atlas-world` as the home page, plus a readable page for every place, every month in it and every crop. The pages are plain HTML made from the atlas data, so search engines and people without scripts can read them.

| Address                       | What it is                                   |
| ----------------------------- | -------------------------------------------- |
| `/`                           | The globe                                    |
| `/in-season/ireland/`         | A place's whole year                         |
| `/in-season/ireland/january/` | One month there                              |
| `/crops/asparagus/`           | One crop, compared from place to place       |
| `/data.json`, `/sitemap.xml`  | The dataset, and the list for search engines |

New places, months and crops in the data get pages on the next build. A month page with fewer than five crops from the place's own sources is marked `noindex` and left out of the sitemap.

```sh
pnpm build                                  # from the repository root
pnpm --filter harvest-atlas-site preview    # http://localhost:4173
```

`static/share.png` is the picture shown when someone shares a link.

## Publishing

Nothing publishes by itself. In the repository's Settings, under Pages, set Source to "GitHub Actions" once, then run the `site` workflow from the Actions tab whenever the site should be updated. The build asks GitHub Pages for the site's address, so after adding or changing a custom domain, run the workflow again.
