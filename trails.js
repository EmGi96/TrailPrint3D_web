// What is special about trails.html; the list itself is places.js.
// Data: trails.json, one trail per line, best known first:
// id, name, countries, continent, km, days (usual walking time), up (metres
// climbed, short ups and downs left out), low and high (metres), loop (1 = ends
// where it starts), ice (1 = glaciers
// cover over 0.3% of the area), note, lat, lon (start), box (north, south, east,
// west of the area for the app), osm (route on
// OpenStreetMap), lines (the route, simplified, as encoded polylines).
(function () {
    var el = Places.el, rank = 0;
    var SIZES = [[100, 'Up to 100 km'], [300, '100 to 300 km'], [1000, '300 to 1,000 km'], [Infinity, 'Over 1,000 km']];

    function number(n) { return n.toLocaleString('en'); }

    Places.start({
        hash: 'trail', one: 'trail', many: 'trails',
        prepare: function (r) {
            r.rank = rank++;
            r.size = SIZES.find(function (s) { return r.km <= s[0]; })[1];
        },
        text: function (r) { return [r.name, r.continent].concat(r.countries); },
        place: function (r) { return r.countries.join(', '); },
        facts: function (r) { return number(r.km) + ' km · ' + r.days + ' days · up to ' + number(r.high) + ' m'; },
        weight: function (r) { return -r.rank; },
        dot: function () { return 9; },
        sorts: {
            known: function (a, b) { return a.rank - b.rank; },
            long: function (a, b) { return b.km - a.km; },
            short: function (a, b) { return a.km - b.km; },
            climb: function (a, b) { return b.up - a.up; },
            high: function (a, b) { return b.high - a.high; },
            name: function (a, b) { return a.name.localeCompare(b.name); }
        },
        alt: function (r) { return 'Map of the ' + r.name + ' with the route in red'; },
        details: function (r, left, right) {
            left.append(el('h3', '', 'Trail'));
            left.append(el('p', '', 'Length: about ' + number(r.km) + ' km'));
            left.append(el('p', '', 'Usual time: ' + r.days + ' days'));
            left.append(el('p', '', r.loop ? 'Round trip: ends where it starts' : 'One way: from the green to the black dot'));
            if (r.note) left.append(el('p', '', r.note));
            right.append(el('h3', '', 'Height'));
            right.append(el('p', '', 'From ' + number(r.low) + ' to ' + number(r.high) + ' m'));
            right.append(el('p', '', 'Climb: at least ' + number(r.up) + ' m in total'));
            var links = el('p');
            links.append(Places.link('Route on OpenStreetMap', 'https://www.openstreetmap.org/relation/' + r.osm));
            right.append(links);
        },
        // The app leaves elements out of maps that are too big for them (forest from
        // 100 km, water from 150 km), so larger areas take the land cover from ESA
        // WorldCover instead. The app can't load that ahead: with `prefetch` it would
        // say "No elements are enabled". It also warns when an area has no glacier.
        app: function (r) {
            var b = r.box, high = (b[0] - b[1]) * 111.2;
            var wide = (b[2] - b[3]) * 111.3 * Math.cos((b[0] + b[1]) * Math.PI / 360);
            var big = Math.max(high, wide) > 100;
            return {
                prefetch: !big,
                trail: { name: r.name, lines: r.lines },
                settings: { elementSource: big ? 'WORLDCOVER' : 'OVERTURE' },
                advanced: {},
                elements: {
                    water: true, glacier: !!r.ice, forest: true, scree: false, extras: false,
                    roads: false, buildings: false, city: false, greenspace: false, farmland: false, mountain: false
                }
            };
        }
    });
})();
