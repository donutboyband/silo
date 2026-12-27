// The US map, drawn at build time from us-atlas: the outline, the state
// lines, and where a city lands on it. Everything is in the atlas's own
// 975x610 box (Albers USA), so a caller scales and moves it as a whole.
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { presimplify, simplify } from 'topojson-simplify';
import type { Topology, GeometryCollection } from 'topojson-specification';
import usRaw from 'us-atlas/states-albers-10m.json';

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

/** One state, at the same scale, and the box round it that its pictures cover
 * (scripts/state-photos.mjs cuts them to the same one). */
export function stateMap(name: string) {
  const us = usRaw as unknown as Topology<{ states: GeometryCollection<{ name: string }> }>;
  const shape = feature(us, us.objects.states).features.find((f) => f.properties.name === name)!;
  const [[l, t], [r, b]] = geoPath().bounds(shape);
  const [x, y] = [Math.floor(l) - 2, Math.floor(t) - 2];
  return { land: geoPath().digits(2)(shape)!, x, y, w: Math.ceil(r) + 2 - x, h: Math.ceil(b) + 2 - y };
}

/** Where [latitude, longitude] lands in the 975x610 box. */
export function placeOnMap([lat, lon]: [number, number]) {
  const [x, y] = albers([lon, lat]) ?? [0, 0];
  return { x, y };
}
