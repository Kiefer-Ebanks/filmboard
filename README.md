# FilmBoard

Plan a film or short story from the first idea to the finished script.
FilmBoard runs in the browser on desktop and installs to your phone's home screen as an app (a PWA).

## Run it locally

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).

## Scripts

| Command           | What it does                                   |
| ----------------- | ---------------------------------------------- |
| `npm run dev`     | Starts the dev server with live reload         |
| `npm run build`   | Type-checks and builds the app into `dist/`    |
| `npm run preview` | Serves the built `dist/` folder to try it out  |
| `npm run lint`    | Checks the code for common mistakes            |

## Deploying (Vercel)

`vercel.json` holds the hosting settings:

- **rewrites**: any URL without a file extension (like `/ideas/abc/timeline`) serves `index.html`, so React Router can show the right screen when you open a link directly.
- **headers**: `sw.js` (the service worker) is never cached by the browser, so new versions are picked up straight away; the manifest is sent with its proper content type.
