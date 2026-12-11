# CRO UI Review Fixes Design

## Intent

Apply the user's manual review corrections to the already-merged CRO work without reopening unrelated pages or deployment. The changes remove redundant conversion elements, restore the previously approved products hero, make download styling consistent, and reduce lead-form friction.

## Goals

- Use the canonical Sealos asset in the web intercept modal.
- Remove the navbar download CTA on desktop and mobile.
- Restore the products hero from pre-PR-B `041d498`, including the dual download actions and console action.
- Reuse the homepage `DownloadButtons` presentation on the downloads page for detected desktop visitors.
- Remove the two app-store request badges and the private-cloud hero download group.
- Simplify the solutions lead form to enterprise name, machine count, contact name, phone, and optional scenario description.

## Non-goals

- No production build or deployment.
- No changes to #130, locale routing, `/en/*` redirects, or unrelated page sections.
- No new fallback/default values.
- No change to the separate private-cloud bottom CTA section.

## Constraints

- Solid primary CTAs remain black `#171717` with black hover/active states.
- Exact reward copy remains `首次下载登录并完成实名，赠 ¥10 余额` wherever a download CTA remains.
- Homepage dual Mac/Windows download behavior from #132 must remain intact.
- The solutions form posts to the external `submit-contact-form` service. The user confirmed that the service accepts the new optional free-text `scenario` contract; blank values are omitted from the payload.

## Approaches

1. **Surgical restoration and shared-component reuse (chosen).** Restore only the products hero from `041d498`, reuse `DownloadButtons` for the downloads desktop branch, remove the exact requested nodes, and update the existing source/schema tests. This is the smallest change that satisfies the review and avoids a second design system.
2. **Rewrite the affected pages.** Rejected: it would change more UI than requested and duplicate existing components.
3. **CSS-only patches.** Rejected: the logo, navbar nodes, and form fields require component and payload changes.

## Decisions

- The earlier freeze on `WebConsoleInterceptModal.tsx` logo lines is explicitly overridden by the user's latest instruction. The modal will import `@/assets/sealos.svg`, the same asset used by the header, rather than the async translated `Logo` server component.
- Remove all three navbar download CTAs: desktop action, mobile header action, and mobile drawer promo card. Remove the now-unused props and constants.
- Restore the products hero and its route wiring from `041d498`; keep later unrelated products-page changes intact. The restored hero intentionally uses direct dual installer buttons; the bottom CTA retains `/downloads?from=/products`.
- On `/downloads`, detected Mac/Windows desktop visitors get the same Mac-first/Windows-second `DownloadButtons` as the homepage. Keep the version/date chip, all-installers jump, SSR neutral state, and mobile guide.
- Remove `自动生成部署模板` and `24 小时内上线` badges only; keep the request form.
- Remove the private-cloud hero download link and its reward paragraph; keep consultation and docs actions.
- Solutions form required fields: enterprise name, machine count, contact name, phone. Optional field: `场景描述（选填）` as a free-text multiline textarea placed last, with a taller input area. Remove the application-scene select and enum default. Use the exact cluster label `集群规模（机器数量）`; cap the optional description at 127 characters to match the existing text-field contract.
- The user confirmed the external service accepts optional free-text scenarios and omission when blank; no hidden enum fallback will be introduced.

## Verification

- Update affected source-contract tests first and confirm they fail for the old behavior.
- Run `pnpm typecheck`, `pnpm lint:check`, `pnpm format:check`, all five test suites, and `pnpm build`.
- Re-run desktop/mobile browser checks for `/`, `/products`, `/downloads`, `/products/app-store`, `/private-cloud`, and `/solutions`.
- Confirm black primary CTAs, exact reward copy, no navbar download CTA, canonical modal logo, and the simplified form fields.
