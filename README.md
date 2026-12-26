# OrthoCAD

Front, top and left hand side views in first angle, from numbers you type.

A static site: no backend, no database, no build step. `index.html` is the landing page, `app.html` is the workbench. Both are served as they are.

## What each file does

- `model.js` turns the typed numbers into a solid, then into the three views. Every line carries its two points in the solid, so a length can be read true even where the drawing only shows a projection of it.
- `sheet.js` draws the A3 sheet: the frame, the three views in first angle, the scale, and any dimension pinned to it.
- `app.js` runs the workbench: the numbers panel, the 3D view, the measure tool, the print and the SVG download.
- `landing.js` runs the landing page and its drop zone.
- `vendor-three.min.js` is three.js. `vendor-hairline.js` is Hairline, which draws the line figure on the landing page. Both are copied in so the site makes no external requests.

## What it does today

- You type the numbers: a base plate, an upright standing on it, a hole through the upright, and a notch in the front edge of the base.
- It builds the solid and draws the front, top and left hand side views in first angle on an A3 sheet. Hidden edges are dashed, the hole carries chain centre lines, and the sheet says what it shows and at what scale.
- Hover a line for its true length. Hover the hole for its diameter. Click two points to measure between them, snapping to corners, to lines and to the hole centre, then pin the dimension so it stays on the sheet. When two picked points sit at different depths, the panel says so and gives the length in the solid as well as the figure on the drawing.
- Drawing scale from 1:1 to 3:1. A scale the sheet cannot hold is refused, and the sheet prints the scale it was actually drawn at.
- Print or save the sheet as a PDF, or download it as an SVG.
- The solid itself is there to orbit, solid or lines.

## Not built yet

- Reading a drawing from a PDF or an image. The drop zone on the landing page says so.
- The reverse direction: views in, an isometric out.
- Planes mode for laminae.
- A phone layout. This is laid out for a laptop on purpose.

## Prior art

- [AdityaJoglekar/Ortho2CAD](https://github.com/AdityaJoglekar/Ortho2CAD)
- [Swapnil-Mahajan-MS/OrthoCAD-322K](https://github.com/Swapnil-Mahajan-MS/OrthoCAD-322K)

## Licence

MIT.
