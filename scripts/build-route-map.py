"""
Builds the static route map for a location (lib/maps/<slug>.json).

- Downloads the lake outline from OpenStreetMap (Nominatim, polygon_geojson).
- Rasterizes the water and finds a path through it between consecutive points
  (BFS on a grid, then line-of-sight simplification), so the route never crosses land.
- Projects everything to SVG coordinates (equirectangular, scaled by cos(lat)).

Usage: python3 scripts/build-route-map.py argentino
Re-run it only when the points or the map area change; the output is committed.
"""
import json, math, sys, urllib.parse, urllib.request
from collections import deque

MAPS = {
    "argentino": {
        "query": "Lago Argentino",
        "lake_label": "Lago Argentino",
        "bbox": (-73.40, -72.02, -50.42, -49.93),  # lon0, lon1, lat0, lat1 (shown area)
        "route_bbox": (-73.36, -72.70, -50.36, -49.95),  # area searched for the route
        "town": ("El Calafate", -50.3375, -72.2647),
        "label_at": (0.66, 0.52),  # lake name position, fraction of width/height
        # In sailing order. place = label offset (dx, dy, anchor).
        "points": [
            ("Punta Bandera", -50.2942624, -72.8098706, (16, 6, "start")),
            ("Boca del Diablo", -50.2387488, -72.8786163, (-16, -14, "end")),
            ("Canal de la Olla", -50.1381055, -73.0869388, (16, 22, "start")),
            ("Canal Upsala", -50.0066877, -73.2673851, (16, 4, "start")),
            ("Canal Spegazzini", -50.1594126, -73.2411205, (14, 34, "start")),
        ],
    },
}

def lake_polygon(query):
    q = urllib.parse.urlencode({"q": query, "countrycodes": "ar", "format": "jsonv2", "polygon_geojson": 1, "polygon_threshold": 0.001, "limit": 5})
    req = urllib.request.Request(f"https://nominatim.openstreetmap.org/search?{q}", headers={"User-Agent": "weather-report-route-map/1.0"})
    for r in json.load(urllib.request.urlopen(req, timeout=60)):
        if r.get("type") in ("lake", "water", "reservoir") and r["geojson"]["type"] == "Polygon":
            return r["geojson"]["coordinates"]
    raise SystemExit(f"no lake polygon for {query}")

def in_ring(x, y, ring):
    inside, j = False, len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]; xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-15) + xi:
            inside = not inside
        j = i
    return inside

def route(rings, pts, box, step=0.004):
    lo0, lo1, la0, la1 = box
    W, H = int((lo1 - lo0) / step) + 1, int((la1 - la0) / step) + 1
    water = lambda lo, la: in_ring(lo, la, rings[0]) and not any(in_ring(lo, la, h) for h in rings[1:])
    grid = [[water(lo0 + i * step, la0 + j * step) for i in range(W)] for j in range(H)]

    def cell(la, lo):
        i, j = round((lo - lo0) / step), round((la - la0) / step)
        cands = [(di * di + dj * dj, (i + di, j + dj)) for di in range(-15, 16) for dj in range(-15, 16)
                 if 0 <= i + di < W and 0 <= j + dj < H and grid[j + dj][i + di]]
        return min(cands)[1]

    def bfs(s, t):
        prev, q = {s: None}, deque([s])
        while q:
            c = q.popleft()
            if c == t: break
            for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                n = (c[0] + di, c[1] + dj)
                if 0 <= n[0] < W and 0 <= n[1] < H and grid[n[1]][n[0]] and n not in prev:
                    prev[n] = c; q.append(n)
        path = [t]
        while prev[path[-1]] is not None: path.append(prev[path[-1]])
        return path[::-1]

    def los(a, b):
        n = max(abs(b[0] - a[0]), abs(b[1] - a[1])) * 2 + 1
        return all(grid[round(a[1] + (b[1] - a[1]) * k / n)][round(a[0] + (b[0] - a[0]) * k / n)] for k in range(n + 1))

    legs = []
    for (_, la_a, lo_a, _), (_, la_b, lo_b, _) in zip(pts, pts[1:]):
        p = bfs(cell(la_a, lo_a), cell(la_b, lo_b))
        simp, i = [p[0]], 0
        while i < len(p) - 1:
            j = len(p) - 1
            while j > i + 1 and not los(p[i], p[j]): j -= 1
            simp.append(p[j]); i = j
        legs.append([(la0 + c[1] * step, lo0 + c[0] * step) for c in simp])
    return legs

def main(slug):
    cfg = MAPS[slug]
    rings = lake_polygon(cfg["query"])
    lo0, lo1, la0, la1 = cfg["bbox"]
    k = math.cos(math.radians((la0 + la1) / 2))
    w = 1000; sx = w / ((lo1 - lo0) * k); h = round((la1 - la0) * sx)
    pr = lambda lo, la: (round((lo - lo0) * k * sx, 1), round((la1 - la) * sx, 1))
    path = lambda pts: "M" + "L".join(f"{x},{y}" for x, y in pts)
    lake = " ".join(path([pr(lo, la) for lo, la in r]) + "Z" for r in rings if len(r) >= 4)
    legs = [path([pr(lo, la) for la, lo in leg]) for leg in route(rings, cfg["points"], cfg["route_bbox"])]
    tn, tla, tlo = cfg["town"]
    out = {
        "w": w, "h": h, "lake": lake, "legs": legs,
        "lakeLabel": {"text": cfg["lake_label"], "x": round(w * cfg["label_at"][0]), "y": round(h * cfg["label_at"][1])},
        "town": {"name": tn, "x": pr(tlo, tla)[0], "y": pr(tlo, tla)[1]},
        "points": [{"label": n, "x": pr(lo, la)[0], "y": pr(lo, la)[1], "dx": p[0], "dy": p[1], "anchor": p[2]} for n, la, lo, p in cfg["points"]],
        "attribution": "Contorno del lago © OpenStreetMap",
    }
    with open(f"lib/maps/{slug}.json", "w") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"lib/maps/{slug}.json: {len(legs)} legs, {len(lake) // 1000} KB outline")

if __name__ == "__main__":
    main(sys.argv[1])
