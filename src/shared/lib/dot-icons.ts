// Little pictures for the banner, in the same dots as its letters
// (dotmatrix.ts): seven rows each. A letter is a dot in that colour (`inks`), a
// # one in the banner's own. The stocks' are named for them.
export const inks = { r: 'red', o: 'orange', y: 'yellow', g: 'green', b: 'blue', l: 'lavender', p: 'pink', n: 'brown' };
export const icons = {
  book: `
    lllllll
    l.....l
    l.yyy.l
    l.yyy.l
    l.....l
    l.yyy.l
    lllllll`,
  silo: `
    ..rrr..
    .r...r.
    ooooooo
    o.....o
    ooooooo
    o.....o
    ooooooo`,
  mic: `
    ..yyy..
    ..yyy..
    o.yyy.o
    o.yyy.o
    .o...o.
    ..ooo..
    ...o...`,
  willow: `
    ..ggggg..
    .ggggggg.
    ggggggggg
    g.g.n.g.g
    g.g.n.g.g
    g...n...g
    ....n....`,
  house: `
    ....r....
    ...rrr...
    ..rrrrr..
    .rrrrrrr.
    ..yy.yy..
    ..yy.yy..
    ..yy.yy..`,
  sprout: `
    gg...gg
    ggg.ggg
    .ggggg.
    ...g...
    ...g...
    ...g...
    .nnnnn.`,
  record: `
    ..lll..
    .lllll.
    lllplll
    llp.pll
    lllplll
    .lllll.
    ..lll..`,
  moon: `
    ..yyy..
    .yyy...
    yyy....
    yyy....
    yyy...y
    .yyyyy.
    ..yyy..`,
  sun: `
    o..o..o
    .o...o.
    ..yyy..
    o.yyy.o
    ..yyy..
    .o...o.
    o..o..o`,
  thermometer: `
    ..#..
    .#.#.
    .#r#.
    .#r#.
    #rrr#
    #rrr#
    .###.`,
  train: `
    .bbbbb.
    b.....b
    b.....b
    bbbbbbb
    byb#byb
    bbbbbbb
    .#...#.`,
  TSLA: `
    ...rrrr....
    ..r..r.r...
    .r...r..r..
    rrrrrrrrrr.
    rrrrrrrrrrr
    r##rrrrr##r
    .##.....##.`,
  CAKE: `
    ....o....
    .........
    ....r....
    .ppppppp.
    .p.p.p.p.
    .yyyyyyy.
    yyyyyyyyy`,
  HOG: `
    pp.....pp
    p.ppppp.p
    p.......p
    p.#...#.p
    p..rrr..p
    p..r.r..p
    .ppppppp.`,
  WOOF: `
    ..b.b..
    ..b.b..
    b.....b
    b.bbb.b
    .bbbbb.
    .bbbbb.
    ..b.b..`,
  BOOT: `
    .nnnn...
    .nnnn...
    .nnnn...
    .nnnnn..
    .nnnnnnn
    oooooooo
    ooo..ooo`,
  PLAY: `
    ..rrr..
    ..rrr..
    ..rrr..
    ...#...
    ...#...
    .yyyyy.
    yyyyyyy`,
  SPOT: `
    ..ggggg..
    .g.....g.
    g.......g
    gg.....gg
    ggg...ggg
    ggg...ggg
    .g.....g.`,
  football: `
    ..nnnnn..
    .nnnnnnn.
    nn.#.#.nn
    n#######n
    nn.#.#.nn
    .nnnnnnn.
    ..nnnnn..`,
  basketball: `
    ..ooo..
    .o.o.o.
    o..o..o
    ooooooo
    o..o..o
    .o.o.o.
    ..ooo..`,
  baseball: `
    ..###..
    .#...#.
    #r...r#
    #.r.r.#
    #r...r#
    .#...#.
    ..###..`,
  hockey: `
    n.......n
    .n.....n.
    ..n...n..
    ...n.n...
    ....n....
    ...n.n...
    bbb...bbb`,
  soccer: `
    ..###..
    .#.g.#.
    #.ggg.#
    #.ggg.#
    ##.g.##
    .#...#.
    ..###..`,
};
export type Icon = keyof typeof icons;
