# Credelith visual identity

The current identity follows the user-supplied layered keyhole logo: turquoise highlights, teal controls, dark slate-blue headings and panels, and cool white/light-blue surfaces. It replaces the earlier shield symbol and ivory/gold treatment.

| Role | Colour |
| --- | --- |
| Turquoise brand accent | `#12bfae` |
| Primary action and links | `#087b87` |
| Primary hover | `#075d6c` |
| Headings | `#203746` |
| Dark panels / browser chrome | `#203b4d` |
| Muted text | `#58717e` |
| Page | `#f3f8fa` |
| Surface | `#ffffff` |
| Soft selected state | `#e7f5f7` |
| Accent surface | `#def8f3` |

The brighter turquoise is used for accents rather than white button labels. Actions use a darker teal gradient for legibility. Success, warning and error indicators retain green, amber and rose families and their text labels; warning amber is not part of the decorative branding.

Shared colours and finishing rules are in `frontend/src/theme.css`. The `--blue` token remains a compatibility alias for `--brand`. The `--brand-accent` family replaces the previous gold tokens. Tailwind's custom `blue` and `slate` scales in `frontend/tailwind.config.cjs` match the new controls and neutral surfaces, including administrator forms. Layout styles were also recoloured so secondary components share the palette.

The prepared supplied logo is used through `frontend/src/components/CredelithLogo.tsx` and `frontend/src/brand.css`. Live HTML wordmark/tagline text supports readable responsive branding and EN/LT translations. The browser icon uses the same extracted layered keyhole symbol. See [logo files and preparation prompts](logo-asset-preparation.md) for asset paths, tool use and preservation details. The logo is product branding, not an institutional accreditation seal.

The homepage uses `.home-sharing-preview`; the live credential-sharing editor uses `.sharing-preview`, keeping decorative landing-page styles separate from the functional recipient preview.

## Validation

All 30 existing frontend tests, the localization audit and the production build passed. Primary colour-pair checks measured body text at 9.73:1, muted text at 4.81:1, white action text at least 4.75:1 across the gradient endpoints, dark-panel headings at 11.70:1, dark-panel descriptions at 9.25:1 and pale turquoise on dark panels at 8.08:1. These are selected palette checks, not a complete accessibility audit.

Fourteen public, student and administrator views were checked in English on desktop and Lithuanian on mobile, including a 320-pixel sign-in view. Logo loading, page-wide overflow and workspace error checks accompany the captures. Screenshots and reports remain private under `.thesis-review/credelith-supplied-logo-visual/` and `.thesis-review/supplied-logo-contrast.json`. Existing sample accounts and read-only views were used; no academic records, requests or sharing links were created for the review.
