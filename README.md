# OrthoCAD

Front, top and left hand side views in first angle, from numbers you type.

A static site: no backend, no database, no build step. `index.html` is the landing page, `app.html` is the workbench. Both are served as they are.

## What each file does

- `model.js` turns the typed numbers into a solid, then into the three views. Every line carries its two points in the solid, so a length can be read true even where the drawing only shows a projection of it.
- `sheet.js` draws the A3 sheet: the frame, the three views in first angle, the header block, and any dimension pinned to it.
- `app.js` runs the workbench: the numbers panel, the 3D preview, the measure tool, the print and the SVG download.
- `landing.js` runs the landing page and its drop zone.
- `vendor-three.min.js` is three.js. `vendor-hairline.js` is Hairline, which draws the line figure on the landing page. Both are copied in so the site makes no external requests.

## The first slice

Exercise 2 of the EGD lab manual, typed in by hand: a base plate 60 long and 15 thick, an upright 55 above it, a diameter 20 hole with its centre 20 down from the top, and a notch in the front edge of the base. Base width, upright thickness and the notch size are inputs too, because the sheet is only as good as the numbers on it.

- Hover a line to read its true length. Hover the hole to read its diameter.
- Click two points to measure between them. It snaps to corners, to lines and to the centre of the hole. When the two points sit at different depths, the panel says so and gives the length in the solid as well as the figure on the drawing.
- Pin a dimension to keep it on the sheet. Pinned dimensions print and go with the SVG download.
- The drawing scale is set from the panel. If the scale asked for will not fit an A3 sheet at these numbers, the sheet says which scale it was drawn at instead.
- Print or save as PDF gives the sheet alone, A3 landscape.

The sheet is for checking an answer against the manual. It is not for handing in as your own.

## Not built yet

- Reading a drawing from a PDF or an image. The drop zone on the landing page says so.
- The reverse direction: two views in, an isometric out.
- Planes mode for laminae.
- A phone layout. This is laid out for a laptop on purpose.

## Prior art

- [AdityaJoglekar/Ortho2CAD](https://github.com/AdityaJoglekar/Ortho2CAD)
- [Swapnil-Mahajan-MS/OrthoCAD-322K](https://github.com/Swapnil-Mahajan-MS/OrthoCAD-322K)

## Licence

MIT.
