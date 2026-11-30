# stageshow kit

Vendored copy of the stageshow kit (MIT, © 2026 Benji Taylor, see `LICENSE`):
the stage, window chrome, cursor and motion parts used by faux-product demos such as the home hero
(`app/[locale]/(landing)/downloads/components/HeroDemo`).

- `kit/` is upstream code, kept as-is: it is excluded from Biome and the strict-flag failures are silenced
  with `// @ts-nocheck` in the eight files that need it. Do not restyle parts here; restyle from the demo's CSS.
- The third-party brand logos (`kit/brands`, `BrandMark`) were removed: this repo's SVG loader inlines SVGs
  as objects, and the demos only use Sealos' own assets.
- Import from the specific module (`@/libs/stageshow/kit/stage`), not `kit/index`, so unused parts stay out
  of the bundle.
