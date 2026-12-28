// The areas a project can open into on the map, by county (FIPS codes), at the
// US map's own scale. (Shared with scripts/area-photos.mjs.)
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature, merge } from 'topojson-client';

/** The atlas is already projected with this projection; cities use it too. */
export const albers = geoAlbersUsa().scale(1300).translate([487.5, 305]);

export const areas = {
  /** Cook, DuPage, Kane, Kendall, Lake, McHenry and Will */
  Chicagoland: ['17031', '17043', '17089', '17093', '17097', '17111', '17197'],
};

/** How far the land runs on past the area, fading out as it goes (map units). */
const PAST = { left: 9, right: 6, top: 5, bottom: 5 };

type Point = [number, number];

/** The box round it, and the land in the wider box (`view`) that its pictures
 * cover: every county that reaches into it, so the only edge is the lakeshore. `counties`: us-atlas's counties-albers-10m.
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
  const upright = (s: typeof shape) => ((s.coordinates = s.coordinates.map((p) => p.map((ring) => ring.map((q) => turn(q as Point, -lean))))), s);
  const [[l, t], [r, b]] = geoPath().bounds(upright(shape));
  const [x, y] = [Math.floor(l) - 1, Math.floor(t) - 1];
  const box = { x, y, w: Math.ceil(r) + 1 - x, h: Math.ceil(b) + 1 - y };
  const view = { x: x - PAST.left, y: y - PAST.top, w: box.w + PAST.left + PAST.right, h: box.h + PAST.top + PAST.bottom };
  // (a little over, as the box is turned against the counties)
  const near = counties.objects.counties.geometries.filter((g: any) => {
    const [[x0, y0], [x1, y1]] = geoPath().bounds(feature(counties, g));
    return x1 > view.x - 4 && x0 < view.x + view.w + 4 && y1 > view.y - 4 && y0 < view.y + view.h + 4;
  });
  return {
    land: geoPath().digits(2)(upright(merge(counties, near)))!,
    box,
    view,
    lean,
    at: ([lat, lon]: Point) => turn(albers([lon, lat])!, -lean),
    back: (p: Point) => turn(p, lean),
  };
}
