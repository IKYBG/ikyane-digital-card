"""Join reference-trace seams before cubic fitting (Python + Shapely 2.1).
Input/output: JSON arrays of closed polygon point arrays on stdin/stdout.
Only used to generate checked-in vectors; never runs in the application.
"""
import json
import sys
from shapely import make_valid
from shapely.geometry import Polygon
from shapely.ops import unary_union

rings = json.load(sys.stdin)
# The tracer writes an even-odd silhouette, including its negative spaces.
shape = Polygon()
for ring in rings:
    if len(ring) >= 3:
        shape = shape.symmetric_difference(make_valid(Polygon(ring)))
# Repair subpixel slits at crossings. A round closing reconnects nearby edges
# without thickening the remaining filaments or introducing square join caps.
shape = shape.buffer(0.35, quad_segs=12).buffer(-0.35, quad_segs=12)
parts = list(shape.geoms) if shape.geom_type == 'MultiPolygon' else [shape]
clean = []
for part in parts:
    if part.geom_type != 'Polygon' or (part.area < 3 and part.length < 14):
        continue
    holes = [ring for ring in part.interiors if Polygon(ring).area >= 4]
    clean.append(Polygon(part.exterior, holes))
shape = unary_union(clean)
parts = list(shape.geoms) if shape.geom_type == 'MultiPolygon' else [shape]
result = []
for part in parts:
    result.append(list(part.exterior.coords)[:-1])
    result.extend(list(ring.coords)[:-1] for ring in part.interiors)
json.dump(result, sys.stdout)
