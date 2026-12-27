// The US map, drawn at build time from us-atlas: the outline, the state
// lines, and where a city lands on it. Everything is in the atlas's own
// 975x610 box (Albers USA), so a caller scales and moves it as a whole.
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { presimplify, simplify } from 'topojson-simplify';
import type { Topology, GeometryCollection } from 'topojson-specification';
import usRaw from 'us-atlas/states-albers-10m.json';
import countiesRaw from 'us-atlas/counties-albers-10m.json';
import { areaMap } from './areas';

// The atlas is already projected with this projection; cities use it too.
const albers = geoAlbersUsa().scale(1300).translate([487.5, 305]);

/** The map's land (a fill), its coastline and borders (an outline) and the
 * state lines, simplified by `detail` (bigger = coarser). One atlas unit is
 * about a pixel at the size the map is shown, so whole units are enough. */
export function usPaths(detail = 0.5) {
  const us = simplify(presimplify(usRaw as unknown as Topology), detail) as Topology<{
    states: GeometryCollection;
    nation: GeometryCollection;
  }>;
  const draw = geoPath().digits(0);
  return {
    land: draw(feature(us, us.objects.nation)) ?? '',
    outline: draw(mesh(us, us.objects.nation)) ?? '',
    borders: draw(mesh(us, us.objects.states, (a, b) => a !== b)) ?? '',
  };
}

/** A closer look at one area (lib/areas.ts). */
export const closeUp = (name: string) => areaMap(name, countiesRaw);

/** Where [latitude, longitude] lands in the 975x610 box. */
export function placeOnMap([lat, lon]: [number, number]) {
  const [x, y] = albers([lon, lat]) ?? [0, 0];
  return { x, y };
}
