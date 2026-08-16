# 🚗 LONG DRIVE RADIO

A clean, light, animated digital radio for long drives — a coastal road scene
behind a white-glass music player. Pure HTML5 / CSS3 / vanilla JavaScript.
No frameworks, no backend, no database.

> **"For drives that shouldn't end."**

Music streams through **YouTube's official IFrame Player API** — nothing is
downloaded, scraped or extracted, and YouTube's ads & restrictions are never
bypassed. One song ends, the next begins; after the last song it loops back
to the first, like a continuous radio station.

The white convertible in the artwork is cut out with an SVG mask
(`assets/car-mask.svg`) and animated independently: a gentle suspension bob,
a slow forward drift along the curve, and its own pointer-parallax factor —
all riding on top of the Ken Burns zoom.

## Project structure

```
long-drive-radio/
├── index.html           ← page (scene, nav, hero, player, panels, footer)
├── style.css            ← light theme, animated scene, responsive
├── app.js               ← YouTube player engine, controls, visualizer…
├── youtube-playlist.js  ← ⭐ EDIT THIS: the song queue (YouTube links)
├── manifest.json        ← PWA manifest
├── service-worker.js    ← offline caching (UI shell only — no audio)
└── assets/
    ├── background.jpg   ← the coastal-drive illustration (animated Ken Burns)
    ├── car-mask.svg     ← masks that cut the convertible out of the artwork
    │                       (it bobs/drifts/parallaxes on its own layer)
    ├── logo.svg         ← car logo
    ├── qrcode.min.js    ← vendored qrcode-generator (MIT) for the phone QR
    └── icon-192/512.png ← PWA icons
```

## 1 · Run it locally

No build step — serve the folder over HTTP (the service worker and YouTube
player need it):

```bash
python3 -m http.server 8000
# or: npx serve .
```

## 2 · Add a song (the only file you usually touch)

Open **`youtube-playlist.js`** and paste any YouTube link into the
`YOUTUBE_PLAYLIST` array:

```js
const YOUTUBE_PLAYLIST = [
  "https://youtu.be/4adZ7AguVcw?si=...",
  "https://youtu.be/cH7u10arGg0?si=...",
  // paste your link here:
  "https://youtu.be/VIDEO_ID",
];
```

Supported formats (the video ID is extracted automatically):
`youtu.be/ID`, `youtube.com/watch?v=ID`, `youtube.com/embed/ID`,
`youtube.com/shorts/ID`.

**Titles and artists are fetched automatically** from YouTube (oEmbed) — you
never type them. The song appears in the player, the playlist panel, and the
queue instantly after a refresh.

Notes:
- A video whose uploader **disabled embedding** will show as *unavailable*
  and is skipped automatically — that's YouTube's rule, and we don't bypass it.
- Duplicate links play twice; use each link once.
- This is a queue of YouTube links — it doesn't download or host any audio.

## 3 · Test on your phone

There's a **Test on your phone** button in the footer (and in the menu). It
opens a QR code that points at your computer's LAN address (not `localhost`),
so you can scan it with your phone's camera and open the site on your phone
instantly.

- Both devices must be on the **same Wi-Fi**.
- The bundled dev server (`scripts/dev-server.pl`) binds `0.0.0.0` and serves
  a `/lan-ip.json` endpoint so the QR always uses your real LAN IP. On static
  hosts (GitHub Pages / Netlify) the QR just points at the live URL.
- If the phone can't connect, allow the app through the Windows firewall.
- The QR library is vendored locally (`assets/qrcode.min.js`, MIT — see the
  header in the file), so there's no CDN dependency.

## 4 · Customize the station (name, tagline, Instagram)

The whole site is driven by one `SITE` object at the top of
**`youtube-playlist.js`** — change any value there and every page element
updates automatically (hero, brand marks, footer, social meta, the About
modal and every Instagram link):

```js
const SITE = {
  name: "LONG DRIVE RADIO",                    // hero + brand + footer + title
  tagline: "For drives that shouldn't end.",
  caption: "🎧 Put your phone down. Let the road choose the song.",
  instagramHandle: "_.p_.a_.p_.u_",           // shown as @… everywhere
  instagramUrl: "https://www.instagram.com/_.p_.a_.p_.u_/",
  year: 2026                                    // footer copyright
};
```

The hero splits the name across two lines automatically (first words on top,
last word below — so `LONG DRIVE RADIO` renders as **LONG DRIVE / RADIO**).
No HTML edits needed.

## 5 · Offline & PWA

- **Installable**: Android Chrome → menu → *Add to Home Screen*. iOS Safari →
  Share → *Add to Home Screen*.
- **Offline UI**: the app shell is cached by the service worker; the radio
  needs a connection to stream YouTube (by design — no audio is ever cached).

## 6 · Deploy (static hosting)

**GitHub Pages**: push the folder to a repo → Settings → Pages → deploy from
`main` / root.

**Netlify**: drag the folder into https://app.netlify.com/drop (zero config),
or push the repo with Publish directory: `.`

## 7 · Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Nothing plays after START DRIVE | The YouTube API is still loading (first visit); tap START DRIVE again. Check the browser console (F12). |
| "Can't play this track right now" | That video can't be embedded or was removed — it's skipped automatically; try a different link. |
| Player shows "Video unavailable" | The uploader disabled embedding — YouTube's rule, not bypassable. |
| No song titles in the playlist panel | oEmbed fetch failed (offline / blocked) — titles show as "Track N" and fill in once online. |
| Everything works but audio is silent | Check the tab isn't muted and volume isn't 0 — both are remembered from last time. |

## Legal

This site hosts **no music files**. Every song plays through YouTube's
official embeddable player, where playback rights, ads and restrictions are
handled by YouTube and the uploader — the site itself never downloads or
redistributes audio.
