# Daftary deployment package

This folder is reserved for the Daftary tablet PWA release.

Upload the release archive here as **daftary-web.zip**. The repository workflow
`.github/workflows/deploy-daftary.yml` will validate the archive, extract it,
and publish the app to GitHub Pages.

The archive must contain these files at its root:
- index.html
- styles.css
- app.js
- editor.js
- db.js
- sw.js
- manifest.webmanifest
- icons/

Do not upload private student documents or API keys here. This repository is public.
