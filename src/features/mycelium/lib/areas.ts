// The areas a project can open into on the map, by county (FIPS codes), at the
// US map's own scale. (Shared with scripts/area-photos.mjs.)
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { merge } from 'topojson-client';

/** The atlas is already projected with this projection; cities use it too. */
export const albers = geoAlbersUsa().scale(1300).translate([487.5, 305]);

export const areas = {
  /** Cook, DuPage, Kane, Kendall, Lake, McHenry and Will */
  Chicagoland: ['17031', '17043', '17089', '17093', '17097', '17111', '17197'],
};

type Point = [number, number];

/** Its shape, and the box round it that its pictures cover. `counties`: us-atlas's counties-albers-10m.
 * The US map leans away from its middle, so this is turned until north is straight up:
 * `at` says where a [latitude, longitude] is on it, `back` where a point on it is on the US map. */
export function areaMap(name: string, counties: any) {
  const ids: string[] = areas[name as keyof typeof areas];
  const shape = merge(counties, counties.objects.counties.geometries.filter((g: any) => ids.includes(g.id)));
  const [[x0, y0], [x1, y1]] = geoPath().bounds(shape);
  const mid: Point = [(x0 + x1) / 2, (y0 + y1) / 2];
  const [lon, lat] = albers.invert!(mid)!;
  const [n, s] = [albers([lon, lat + 0.5])!, albers([lon, lat - 0.5])!];
  const lean = Math.atan2(n[0] - s[0], s[1] - n[1]); // (clockwise from straight up)
  const turn = ([x, y]: Point, by: number): Point => {
    const [c, d, dx, dy] = [Math.cos(by), Math.sin(by), x - mid[0], y - mid[1]];
    return [mid[0] + dx * c - dy * d, mid[1] + dx * d + dy * c];
  };
  shape.coordinates = shape.coordinates.map((p) => p.map((ring) => ring.map((q) => turn(q as Point, -lean))));
  const [[l, t], [r, b]] = geoPath().bounds(shape);
  const [x, y] = [Math.floor(l) - 1, Math.floor(t) - 1];
  return {
    land: geoPath().digits(3)(shape)!,
    box: { x, y, w: Math.ceil(r) + 1 - x, h: Math.ceil(b) + 1 - y },
    lean,
    at: ([lat, lon]: Point) => turn(albers([lon, lat])!, -lean),
    back: (p: Point) => turn(p, lean),
  };
}
