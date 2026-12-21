# TlfWeb

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 12.1.2.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The app will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Featured horses

Use **Featured on home page** in the horse editor to save `featured: true` on a
`horse` document. The home page shows up to nine flagged horses alphabetically.
Missing or false flags are treated as unfeatured. No separate collection or
composite index is required.

Before deploying this change, migrate the existing selections. Install the
dependencies in `functions` (`npm --prefix functions install`), then authenticate
with Firebase Application Default Credentials (for example, set
`GOOGLE_APPLICATION_CREDENTIALS` to a service account file outside the repository).
Run the preview against the intended Firebase project:

```sh
node scripts/migrate-featuredhorses-to-horses.js --project=PROJECT_ID
```

After reviewing the preview, repeat with `--apply` to save the flags. The script
validates all horse references first, preserves existing flags, and retains the
legacy `featuredhorses` collection. It is safe to rerun. The app no longer reads
that collection; horses can subsequently be selected entirely through the editor.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.

## Horse families

In **Update Horse → Manage Horse Families**, choose an existing family or select
**New family**, enter a name, and use the searchable member picker. **Add this
horse** includes the horse being edited. **Save family** saves the shared family
separately from the horse form.

Each `family` document owns its `members` array. Every member's public horse page
finds its families automatically and shows the other members without repeating
itself or duplicating horses shared by multiple families. Existing `horse.family`
selections continue to work as additional families to display, under the optional
advanced selector. No data migration is required.

Run family behavior checks with `node scripts/test-horse-families.cjs`.

## Public-page prerendering

Use `npm run build` (or `npm run build -- --configuration production`) for a
hosting build. It compiles Angular, then runs the public pages in isolated,
anonymous headless browser contexts and writes complete HTML snapshots to
`dist/tlfWeb`. This includes the home page, farm and breeding pages, horse
collections, sales, contact, directory, show results and individual horse pages.
Horse URLs are discovered with public, read-only Firestore queries; obsolete
route aliases and deleted horses are not added to the snapshots.

The build needs network access to Google Fonts and public Firestore data, plus
Google Chrome on macOS. On CI, install the browser with
`npx playwright install --with-deps chromium`. An alternative installed browser
can be supplied with `PRERENDER_BROWSER_PATH`. No Firebase admin credentials are
used. The build waits for the first result of every public data subscription and
for the rendered DOM to settle; failed reads or JavaScript errors fail the build.

Angular still starts normally for visitors, refreshes live data and handles
filters, galleries and navigation. Crawlers and visitors without JavaScript
receive the build-time content. Rebuild and deploy after content changes when
the static snapshots also need to be refreshed. Newly added horse pages still
work immediately through the app shell, before the next build.

Firebase Hosting serves each generated route's `index.html`. Unrendered routes,
including login and dashboard, use `app-shell.html`; authenticated pages are never
prerendered. The hosting predeploy check verifies snapshot hashes and refuses an
incomplete build. No server, Cloud Function or runtime SSR is needed.

Development builds (`npm run build -- --configuration development`) skip
prerendering. `ng build` alone only compiles the browser app and is not a complete
hosting build. To rerun snapshots from an existing production bundle, use
`npm run prerender`.

Checks:

```sh
node scripts/test-prerender-readiness.cjs
node scripts/test-prerender.cjs
```

The browser checks verify content without JavaScript, canonical links, clean
fallbacks for admin and new routes, client bootstrap, live filters, horse
navigation, direct reloads and the dashboard authentication guard.


## Parent photos

In the horse editor, **Parent photos** accepts one sire photo and one dam photo.
Upload or replace a photo, then **Save** the horse to retain the change. Removing
a photo clears its reference when saved; it does not delete a potentially shared
Storage file. The optional `sireProfile` and `damProfile` URLs live on the existing
horse document. Existing horses require no migration.

The **Parents** card sits between the horse information and Pedigree. Names come
from `sire` / `dam` (falling back to the pedigree names). Each parent's sire and dam
come from the corresponding grandparent fields in the pedigree. Missing photos
show a placeholder until an image is added. Parent items appear side by side on
desktop and stack on mobile.

Run `node scripts/test-horse-parents.cjs` for parent mapping, editor persistence
and upload validation/error checks. The test uses storage and database doubles.
