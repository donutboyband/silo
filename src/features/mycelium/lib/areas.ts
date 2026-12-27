// The areas a project can open into on the map, by county (FIPS codes), at the
// US map's own scale. (Shared with scripts/area-photos.mjs.)
import { geoPath } from 'd3-geo';
import { merge } from 'topojson-client';

export const areas = {
  /** Cook, DuPage, Kane, Kendall, Lake, McHenry and Will */
  Chicagoland: ['17031', '17043', '17089', '17093', '17097', '17111', '17197'],
};

/** Its shape, and the box round it that its pictures cover. `counties`: us-atlas's counties-albers-10m. */
export function areaMap(name: string, counties: any) {
  const ids: string[] = areas[name as keyof typeof areas];
  const shape = merge(counties, counties.objects.counties.geometries.filter((g: any) => ids.includes(g.id)));
  const [[l, t], [r, b]] = geoPath().bounds(shape);
  const [x, y] = [Math.floor(l) - 1, Math.floor(t) - 1];
  return { land: geoPath().digits(3)(shape)!, x, y, w: Math.ceil(r) + 1 - x, h: Math.ceil(b) + 1 - y };
}
