# Real Chill Marketing site (scroll demo)

A first working demo of the Real Chill site, founded by Amani Mansura. It follows the storyboard:

1. **Desk.** A warm home office with a monitor that is already playing the intro.
2. **Push in.** Scrolling zooms into the monitor until the screen fills the window, and a tunnel of client screens rushes past.
3. **Unravel.** The screen settles into a dark curved layout of client tiles, then the bottom row lets go tile by tile and falls into one long line. Each tile squares up into a record sleeve as it lands, and the room fades to white.
4. **The record line.** Every client is an album sleeve with its vinyl peeking out, standing on one diagonal line. Filters, a Crate or Index toggle, and hover lifts the record.
5. **Pulling out a record.** Clicking a record opens it: the sleeve comes forward, the vinyl slides out and spins, and the case study reads like an album tracklist.
6. **Studio and contact.** Amani's bio, services, the client list and the contact button.

Clients are placeholders. Edit `src/clients.js` to add real ones (name, year, colors, tags, one line, and an optional square `cover` image).

## Run it

```bash
npm install
npm run dev          # local dev server
npm run build        # static site in dist/
npm run build:single # one self contained HTML file in dist-single/
```

## How it works

- Plain HTML, CSS and JavaScript built with Vite. Animation is GSAP with ScrollTrigger (one pinned, scroll scrubbed timeline).
- The screen is a real page sized to the window and scaled down into the monitor, so zooming in lands it at exactly full size with crisp text.
- Every record is a real button, so it works with a keyboard and screen readers. The Index view is a plain list of clients.
- With reduced motion turned on, the page skips the scroll animation and opens on the record line.

## Still placeholder

- The desk is drawn in CSS until a real photo or render is chosen.
- Client names, covers, descriptions, results and quotes.
- Amani's portrait, bio, services and contact link.
