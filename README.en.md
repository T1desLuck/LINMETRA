<div align="center">

[Русский](README.md) · **English**

<img src="assets/og-image-en.png" alt="Linmetra: dimensions on photos, online" width="820">

# Linmetra

**Mark up. Label it. Save it.**

A free web tool that draws dimension lines and labels right on your photos.<br>
No sign-up, no server, and your pictures never leave your device.

## [Open Linmetra](https://t1desluck.github.io/LINMETRA/?lang=en)

[How to use](https://t1desluck.github.io/LINMETRA/en/) · [Report a bug](https://github.com/T1desLuck/LINMETRA/issues) · [Contact the author](mailto:tidesluck@icloud.com)

![MIT license](https://img.shields.io/badge/license-MIT-FFC400)
![No server](https://img.shields.io/badge/server-none-16213A)
![Works offline](https://img.shields.io/badge/PWA-offline-2563EB)
![Interface languages](https://img.shields.io/badge/UI-RU%20%7C%20EN-E6197F)

</div>

---

## Why

You measured a doorway, a window or a niche with a tape. Now those numbers have to reach a client, a workshop or your future self. Instead of Photoshop: load the photo, place two points, type the size, download the picture.

Useful for window and door fitters, furniture makers, renovation work, online sellers and anyone who needs to say “right here, this long”.

> Linmetra does not measure anything from the photo. You type the number and it presents it neatly on the picture.

## Screenshots

<img src="assets/screen-desktop-en.png" alt="The editor on a computer">

<div align="center">
  <img src="assets/screen-phone-en.png" alt="The editor on a phone" width="640">
</div>

## Features

| | |
|---|---|
| **Markup** | dimension lines at any angle, arrows, boxes, circles, free text |
| **Line** | colour and HEX code, width, opacity, dashes, arrow, tick or dot ends |
| **Label** | number with a unit (mm, cm, m, in, ft) or any text, 5 fonts, background, outline, position and direction |
| **Editing** | move the line, its ends or the label, duplicate, undo and redo, copy styles |
| **Photo** | zoom and pan, rotate, camera orientation is respected |
| **Saving** | JPG at the original resolution, project files, autosave in the browser |
| **Comfort** | Russian and English, phone, tablet and desktop, works offline |

By default line width and text size follow the photo's resolution, so markup reads the same on a 1280 px and a 4032 px picture.

## Quick start

1. Open the [site](https://t1desluck.github.io/LINMETRA/?lang=en) and press **Choose a photo**. You can also drop or paste a file.
2. Press **Dimension**.
3. Place two points. On a phone, slide your finger to aim with the magnifier.
4. Type the size and press **Done**.
5. Press **Download JPG**.

## Formats

| | |
|---|---|
| **Opens** | JPG, JPEG, PNG, WebP, HEIC, HEIF, TIFF, AVIF, GIF (first frame), BMP |
| **Saves** | JPG: `photo_LINMETRA_markup_1.jpg` |

iPhone HEIC and TIFF open even in browsers that cannot read them on their own. AVIF support depends on the browser.

## Keyboard shortcuts

| Action | Keys (use Cmd instead of Ctrl on a Mac) |
|---|---|
| Undo / redo | `Ctrl+Z` / `Ctrl+Shift+Z` or `Ctrl+Y` |
| Duplicate the selected markup | `Ctrl+D` |
| Delete it | `Delete` |
| Nudge it | arrow keys, 10 px with `Shift` |
| Done / cancel | `Enter` / `Esc` |
| Snap a line to 45° | hold `Shift` |
| Pan / zoom | `Space` + mouse / wheel |
| Paste a photo | `Ctrl+V` |
| Download JPG | `Ctrl+S` |

## Install as an app

- **iPhone, iPad:** open the site in Safari → Share → Add to Home Screen.
- **Android:** browser menu → Install app.
- **Desktop (Chrome, Edge):** the install icon in the address bar.

After the first visit Linmetra also works offline.

## Privacy

- Photos are processed only in your browser.
- No server, accounts, analytics or ads.
- The page's Content Security Policy lets it talk to its own site only.
- Unfinished work is kept locally in your browser so it can be restored.

## Development

Plain HTML, CSS and JavaScript: no framework and no build step.

```bash
git clone https://github.com/T1desLuck/LINMETRA.git
cd LINMETRA
python -m http.server 8000
# open http://localhost:8000
```

If you add or rename files, update the `FILES` list and the `CACHE` version in `sw.js`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Thanks to

- [heic-to](https://github.com/hoppergee/heic-to) and [libheif](https://github.com/strukturag/libheif) for HEIC (LGPL-3.0)
- [UTIF.js](https://github.com/photopea/UTIF.js) for TIFF (MIT)
- [pako](https://github.com/nodeca/pako) (MIT and Zlib)
- The Onest, Roboto Condensed, Lora, JetBrains Mono and Caveat fonts (SIL OFL 1.1)

## Support

Star the repository, share the site with people who need it, open an [issue](https://github.com/T1desLuck/LINMETRA/issues), or write to **[tidesluck@icloud.com](mailto:tidesluck@icloud.com)**. Any support is welcome.

## Author and license

**TIDESLUCK** · [T1desLuck](https://github.com/T1desLuck)

[MIT](LICENSE) © 2026 TIDESLUCK. Third-party libraries and fonts keep their own licenses (see `vendor/` and `fonts/`).
