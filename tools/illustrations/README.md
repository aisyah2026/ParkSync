# Illustrations

Source for the 3D artwork in `public/images/landing/`, `public/images/app/` and `public/images/campus/`. The scenes are modelled
in Python and rendered with Blender Cycles. The website does not need any of
this to build or run.

**Superseded in part (C4.2a).** The website no longer shows the fictional campus of `scenes.py`, `campus_map.py`,
`campus_views.py` and the area and navigation scenes of `app_scenes.py`. Campus pictures now come from the 3D UM
campus, see `tools/campus/`. Still in use: pins, clouds, the phone frame, cars from above, the role and vehicle icons and
the state pictures, none of which shows a campus building.

Do not run `export.py`, `export_app.py` or `export_views.py` over `public/`: they would bring the old pictures back.

```bash
pip install bpy numpy pillow            # Blender 5.3, needs Python 3.13
python phone.py 100 72            # size in percent, then samples
python pins.py
python clouds.py
python scenes.py lot 100 64       # also: diorama, director, skyline
python export.py                  # writes the WebP files
```

`phone.py` also writes `out/phone.json`, which holds the projected route and
marker positions. Copy them into
`src/app/components/landing/heroGeometry.ts` if you move the camera or streets.

## Parking application

```bash
python campus_map.py 100 26       # conceptual map, plus marker and route positions
python app_scenes.py all 100 48   # navigation views, area previews, states, icons
python export_app.py              # writes the WebP files and src/data/demo/geometry/
```

Use a size of 0 to write positions without rendering. Traffic is modelled on the
right and mirrored on export, because Malaysia drives on the left.

## Interactive Campus and Director Mode

```bash
python campus_views.py all 100 14 # camera stills, or name views: overview,landmark,area-kk2
python export_views.py            # writes public/images/campus/ and src/campus/data/geometry/
```

Each still is saved with its camera matrix, which places markers, routes and
cars on the picture. Always export after rendering, so the two stay in step.

## Replacing artwork

To use artwork made elsewhere, replace the WebP files and keep their names and
proportions. `Manrope.ttf` is used for the "P" signs, under the SIL Open Font
License in `Manrope-OFL.txt`.
