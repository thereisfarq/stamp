# Stamp by FARQ Studio

The public entry point is `/stamp/brand-documents.html`. The document builder is encrypted
during the GitHub Pages build. A shared username and randomly generated passphrase
unlock it in the browser. There is no backend, shared storage, account management,
or server-side rate limiting. The encrypted payload is publicly downloadable, so use
a randomly generated passphrase with at least 24 characters. Public repository
readers can see the builder source. The deployment serves that builder encrypted.

## Deployment

1. Add `STAMP_USERNAME` and `STAMP_PASSPHRASE` under the repository’s **Settings →
   Secrets and variables → Actions**. Store the passphrase in your password manager.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the
   source. Leave this repository’s custom domain empty. The project inherits FARQ’s user-site domain and serves the /stamp/ path. The workflow publishes an allowlisted set of public assets, omitting the plaintext builder source.
3. Run **Deploy GitHub Pages** from `main`. Verify the existing Stamp tools and sign in from a fresh tab. Without both secrets, the workflow publishes Stamp and the builder stays locked.

To rotate access, update the Actions secrets and rerun the workflow. This changes
the credentials for the new deployment. Previously downloaded encrypted bundles
can still be decrypted with their original credentials.

## Export

The PDF contains nine A4 landscape pages, rendered in RGB at approximately
288 dpi. Page artwork, including the text, is flattened. Upload transparent
artwork for generated one-colour PNGs. Font files enter the ZIP only when the
operator enables font redistribution. The ZIP also includes the original logo,
approved supporting assets, the palette and a WCAG 2.2 contrast CSV.
