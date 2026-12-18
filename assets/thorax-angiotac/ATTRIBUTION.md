# Attribution & Registration — `thorax-angiotac.bin.gz`

## Source
Extracted and simplified from the user's own teaching repository [`frverao-max/atlas-svm`](https://github.com/frverao-max/atlas-svm) (SVM · Material Docente):
- **`sternum`**: `116 · Esternón` (AngioTAC thoracic reconstruction)
- **`costal_cartilage`**: `117 · Cartílagos costales` (AngioTAC costal cartilages)
- **`ribs`**: `092–112 · Costillas 01–09` left & right (AngioTAC ribcage)
- **`liver`**: `Hígado · EcoCorazón` (anatomical liver reference)

## Registration to NIH HuBMAP HRA v1.3 Cardiac Atlas
- Target coordinate frame: **centimeters (`cm`)**, `+X` patient left, `+Y` superior (head), `+Z` anterior (chest).
- Reference landmark: AngioTAC `051 · Corazón · contorno` registered to NIH HuBMAP HRA v1.3 chambers (`lv`, `rv`, `la`, `ra`) with uniform scale `0.90` and translation `(-0.35, +4.45, -1.65) cm`, preserving ~1.65 cm anatomical retrosternal pericardial clearance and open left 3rd–5th intercostal acoustic windows.
- Simplified via spatial voxel clustering + volume-preserving Taubin smoothing (`309 KB` gzipped) with verified outward-facing triangle winding (`signed_volume > 0`).
