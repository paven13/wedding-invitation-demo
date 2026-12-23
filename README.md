# Wedding invitation demo

**Live demo:** https://3d-wedding-demo.vercel.app

A one-page invitation that walks through a lamp-lit South Indian temple in 3D (Three.js, GSAP, Lenis).
The names, families, venue and times are placeholders, and the reply form sends nothing.

## Run

Open `index.html`, or serve the folder: `python -m http.server 8080`.

## Build

After editing `src/`, rebuild `assets/js/world.js` with `sh build.sh` (needs `three` and `esbuild`).

## Credits

- Nataraja and Ganesha 3D scans: Cleveland Museum of Art (CC0)
- Carved elephant: Poly Haven (CC0)
- Fonts: Yeseva One, Noto Serif Tamil, EB Garamond (licences in `assets/fonts`)
- Three.js (licence in `assets/js`), GSAP, ScrollTrigger, Lenis
