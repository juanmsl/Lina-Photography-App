# Revelado

Desktop app (macOS) to manage the photos of Lina María Nieto Gómez's portfolio, https://linanieto.com: organize
them by category and project, edit what the site shows about them, and, in the next iterations, upload them to
Cloudinary with their versions and publish the site.

- Design: Figma file `vgZil4fQiwJg4EKcjhsOje` ("Revelado — gestor de fotos de Lina"), page "Pantallas".
- The site: github.com/juanmsl/lina-photography-portfolio (local folder `lina-nieto`). Its content lives in Sanity
  (README → Content in Sanity there); this app is the editor of that content.

**Language convention:** code, file names, comments and docs are in English; everything the user sees in the app is
in Spanish (Colombia).

## Commands

Requires Node 24 (`.nvmrc`) and pnpm 11.10.0 (`packageManager`; `corepack enable` activates it), enforced by
`engines` and `engineStrict`.

```sh
pnpm install   # also downloads Electron (allowed in pnpm-workspace.yaml)
pnpm dev       # the app with hot reload
pnpm build     # type check + build to out/
pnpm start     # run the built app
pnpm lint      # ESLint (polpo-eslint-config)
```

## Stack

Electron + [electron-vite](https://electron-vite.org), React 19, TypeScript, [Polpo](https://ui.juanmsl.com) and
Tailwind CSS v4, with the palette and typefaces of the site's "Cuarto oscuro" direction.

```
src/
  main/       Node side: window, settings and Keychain, Cloudinary and Sanity
    index.ts      window (hidden-inset title bar) and IPC handlers
    settings.ts   settings.json + secrets.json (encrypted with safeStorage)
    cloudinary.ts names shared with the site (lina/photos, lina/watermark, lina_*), checks, signed URLs
    sanity.ts     GROQ queries and mutations over HTTP, checks
    library.ts    categories, projects and photos + Cloudinary status and thumbnails; edits
  preload/    window.revelado: the only bridge (contextIsolation and sandbox on)
  shared/     api.ts: types and IPC channels shared by both sides
  renderer/   the interface (index.html with a strict CSP)
    src/pages      LibraryPage ("01 · Organizar") and SettingsPage ("04 · Configuración")
    src/components TitleBar, Sidebar, PhotoCard, StatusBadge, Inspector
```

## Settings and secrets

Configuración asks for:

- **CLOUDINARY_URL** (`cloudinary://<api_key>:<api_secret>@<cloud_name>`). Better a key made only for this app in
  Cloudinary → Settings → API Keys, so it can be revoked without touching the sites.
- **Sanity**: project ID and dataset (the same `SANITY_PROJECT_ID` as the site) and a token with *Editor* rights
  (sanity.io/manage → API → Tokens). Without the token the app can only read.

Secrets are encrypted with Electron's `safeStorage`, whose key macOS keeps in the Keychain ("lina-revelado-app Safe
Storage"), and saved in `~/Library/Application Support/lina-revelado-app/secrets.json`; the rest goes to
`settings.json` next to it. Secrets never reach the window: it only learns whether they are saved, plus the cloud
name and the last digits of the API key.

## What it does today

- **Library:** every photo, the ones in no project, and the category → project tree, with the number of photos of
  each. A project shows its photos in the order of its page (cover, gallery, preview).
- **Status:** a photo is "En Cloudinary" when its original exists in `lina/photos`; thumbnails are signed URLs of
  the same named transformations the site uses (`lina_small`/`lina_thumb`, or `lina_page` for photos without
  watermark). Search by title, file or place, and filter by status.
- **Editing in Sanity:** photo (title, description/alt text, place, altitude, watermark, provisional), project
  (title, subtitle, category, summary) and category (label, title, second voice, intro). Changes go straight to
  the published documents; the site shows them on its next build.
- **Checks:** "Probar conexión" for Cloudinary (Admin API, named transformations, watermark, uploaded photos, plan
  usage) and Sanity (read, content counts, and a dry-run write to prove the token).

## Next

1. Import photos, assign them to a project and upload them to Cloudinary with their versions ("03 · Sin organizar").
2. Versions of a photo ("02 · Versiones").
3. Watermark settings and publishing: sign the URLs in the app, store them with the content and call the Vercel
   Deploy Hook ("04 · Configuración → Publicación").
4. Package the app (.app/.dmg).
