# Kevin Ngo Portfolio

A personal portfolio built with plain HTML, CSS, and JavaScript. It uses a dark
theme with green accents and adapts to mobile and desktop screens.

## Features

- Onyx and Forest Green layout with sticky navigation, a professional intro, the MEDITECH workflow, selected projects, skills, education, and contact
- Curated project descriptions that identify learning and in-progress work
- Responsive layout and keyboard-accessible mobile navigation
- Contact form that prepares an email in the visitor's email client

## Run locally

Open `index.html` in a browser. The portfolio does not require a build step or
third-party JavaScript dependencies.

## Project structure

- `index.html` — page content and metadata
- `style.css` and `script.js` — homepage styling, navigation, and contact form behavior
- `assets/` — homepage portrait, favicon, and self-hosted fonts
- `tests/` — Playwright browser checks and GitHub activity tests

Project descriptions and their order are maintained in `index.html`.

## Browser tests

From `tests/`, run `npm ci`, then `npx playwright install chromium firefox webkit`.
Run `npm test` for Chromium or set `BROWSERS=chromium,firefox,webkit` in your
environment before running it to exercise all three engines. Set
`PORTFOLIO_URL` to an accessible preview URL to run the same checks against it.

## App review page (`/rescue/`)

`rescue/` holds a standalone landing page for app reviews. It reuses the tokens in
`style.css`, has no third-party scripts, and its intake form opens a pre-filled email
(nothing is stored). It carries `noindex` and isn't linked from the homepage until launch.
Run `npm run test:rescue` from `tests/` for its accessibility, layout and form checks.

## Deploy

The Vercel project `kevin-website` serves `kevinqngo.com` from
`kevinnngoo/kevin-ngo-website` on `main`. Review changes on a branch using a
Vercel Preview deployment before merging.

## License

MIT License.
