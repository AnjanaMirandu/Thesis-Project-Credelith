# Supplied Credelith logo preparation

The user supplied the layered turquoise/teal/slate-blue Credelith logo with a white keyhole and the slogan "Your qualifications. Your control." This replaces the earlier shield-and-check branding. Its palette also replaces the earlier ivory/gold visual treatment.

## Files

- `frontend/public/brand/credelith-supplied-logo.png`: transparent horizontal logo, including wordmark and English slogan (1875 x 839).
- `frontend/public/brand/credelith-layered-mark.png`: transparent symbol extracted for responsive header/footer use and the browser icon (1254 x 1254).
- `frontend/src/components/CredelithLogo.tsx`: the symbol with live brand text and a translated EN/LT slogan, allowing readable responsive text rather than embedding English copy in every header.
- `frontend/public/brand/credelith-logo.svg`, `credelith-mark.svg` and `frontend/public/favicon.svg`: self-contained compatibility wrappers around the prepared PNGs for previously published asset URLs. They are raster-backed SVG files, not vector tracings.

The built-in **image_gen** tool was used in edit mode with transparency enabled. These are prepared derivatives of the supplied image, not a claim of a pixel-identical original file or a new logo design. No external institutional logo was used. Both prepared PNGs have an alpha channel, and the white keyhole remains opaque. Source images were left in place; final assets were copied into the project. Previous website assets and colour styles were preserved privately under `.thesis-review/before-supplied-logo/`.

## Prompt 1: horizontal logo

> Use case: background-extraction. Edit target: the user's MOST RECENT attached Credelith logo, showing three layered angular C/document shapes (front bright turquoise with a WHITE KEYHOLE, middle teal, rear dark slate-blue), the exact word 'Credelith', and the exact slogan 'Your qualifications. Your control.'. Prepare this existing logo for a website header. Remove ONLY the white background and surrounding blank margins, yielding genuine transparency and a tightly framed horizontal logo. Preserve the existing symbol geometry, white keyhole, overlapping layers, colour placement, dark slate-blue wordmark, letter shapes, exact spelling, and slogan wording and relative layout. Keep white elements inside the symbol opaque. Do not redesign the logo, introduce a shield, checkmark, gold, extra icons, or any new elements. No mockup, no border, no new text. Output the supplied horizontal logo by itself on transparent background, with a small safe transparent margin on every side.

## Prompt 2: responsive symbol

> Use case: background-extraction. Edit target: the provided existing Credelith logo image. Extract ONLY the three-layer symbol on the LEFT: bright turquoise front angular C/document shape with the WHITE KEYHOLE, teal middle layer and dark slate-blue rear layer. Remove the wordmark and slogan completely. Preserve the supplied symbol geometry, overlapping layers, turquoise/teal/navy colour placement, orientation and WHITE KEYHOLE exactly; do not add anything or redesign it. Output a single, clean, tightly framed application icon on genuine transparent background, with a small even safe margin (approximately 4%) around the entire symbol. Keep the white keyhole opaque. No text, no lettering, no gold, no shield, no checkmarks, no extra shadows or stray pixels. This is an extraction from the existing logo for responsive dashboard headers and browser icons.
