# Stamp by FARQ Studio

The public entry point is `/stamp/`, with the brand document builder at
`/stamp/brand-documents.html`. Its catchphrase is a front-end prompt. The builder
runs in the browser and keeps client files in the current tab.

## Deployment

In **Settings → Pages → Build and deployment**, select **GitHub Actions** and
leave the repository custom domain empty. Stamp inherits the parent Pages
site’s custom domain. Push to `main` or run **Deploy Stamp to GitHub Pages**.
The deployment bundles the document builder and serves its fonts from Pages.

## Export

The PDF contains nine A4 landscape pages, rendered in RGB at approximately
288 dpi. Page artwork, including the text, is flattened. Upload transparent
artwork for generated one-colour PNGs. Font files enter the ZIP only when the
operator enables font redistribution. The ZIP also includes the original logo,
approved supporting assets, the palette and a WCAG 2.2 contrast CSV.
