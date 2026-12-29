# Landing page illustrations

Source for the 3D artwork in `public/images/landing/`. The scenes are modelled
in Python and rendered with Blender Cycles. The website does not need any of
this to build or run.

The scenes are conceptual. They do not show verified Universiti Malaya geography.

```bash
pip install bpy pillow            # Blender 5.3, needs Python 3.13
python phone.py 100 72            # size in percent, then samples
python pins.py
python clouds.py
python scenes.py lot 100 64       # also: diorama, director, skyline
python export.py                  # writes the WebP files
```

`phone.py` also writes `out/phone.json`, which holds the projected route and
marker positions. Copy them into
`src/app/components/landing/heroGeometry.ts` if you move the camera or streets.

To use artwork made elsewhere, replace the WebP files and keep their names and
proportions. `Manrope.ttf` is used for the "P" signs, under the SIL Open Font
License in `Manrope-OFL.txt`.
