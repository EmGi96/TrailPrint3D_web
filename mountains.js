// What is special about mountains.html; the list itself is places.js.
// Data: mountains.json, one mountain per line, the best known first:
// id (also the name of its pictures), name, also (other names), height (metres),
// range, country (list), group (list), top (countries whose highest mountain it
// is), lat, lon, box (north, south, east, west of the area for the app and in the
// picture), size (its side in km), low (lowest ground in it), view (compass
// direction from which the picture looks at it), cover (1: colors from satellite land
// cover, because the map data has no rock or snow there), dry (1: without water, the
// satellite data takes shadows for lakes), snow (1: all snow, no map data).
(function () {
    var el = Places.el, rank = 0;
    var SIDES = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

    function m(v) { return v.toLocaleString('en') + ' m'; }
    function feet(v) { return Math.round(v / 0.3048).toLocaleString('en') + ' ft'; }
    function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    function line(box, name, value) { box.append(el('p', '', name + ': ' + value)); }

    Places.start({
        hash: 'mountain', one: 'mountain', many: 'mountains',
        prepare: function (r) { r.rank = rank++; },
        text: function (r) { return [r.name, r.name.replace(/^(Mount|Mont|Monte) /, 'Mt '), r.range].concat(r.also || [], r.country, r.group || []); },
        place: function (r) { return [r.range, r.country.join(' / ')].filter(Boolean).join(', '); },
        facts: function (r) { return m(r.height) + ' · ' + feet(r.height); },
        weight: function (r) { return -r.rank; },
        dot: function () { return 8.5; },
        sorts: {
            known: function (a, b) { return a.rank - b.rank; },
            high: function (a, b) { return b.height - a.height; },
            name: function (a, b) { return a.name.localeCompare(b.name); }
        },
        alt: function (r) { return '3D map of ' + r.name + ', seen from the ' + SIDES[Math.round(r.view / 45) % 8]; },
        details: function (r, left, right) {
            left.append(el('h3', '', 'Mountain'));
            line(left, 'Height', m(r.height) + ' (' + feet(r.height) + ')');
            if (r.also) line(left, 'Also called', r.also.join(', '));
            if (r.range) line(left, 'Region', r.range);
            line(left, r.country.length > 1 ? 'Countries' : 'Country', list(r.country));
            if (r.top) left.append(el('p', '', 'Highest mountain of ' + list(r.top)));
            var groups = (r.group || []).filter(function (g) { return g !== 'Highest of a country'; });
            if (groups.length) line(left, 'Belongs to', groups.join(', '));

            right.append(el('h3', '', 'Picture and 3D map'));
            line(right, 'Area', r.size + ' × ' + r.size + ' km, from ' + m(r.low) + ' up');
            line(right, 'Seen from', 'the ' + SIDES[Math.round(r.view / 45) % 8]);
            line(right, 'Colors', r.snow ? 'plain white, there is no map data here' : r.cover ? 'satellite land cover (ESA WorldCover)' : 'map data (OpenStreetMap, Overture)');
            line(right, 'Coordinates', r.lat.toFixed(5) + ', ' + r.lon.toFixed(5));
            var links = el('p');
            links.append(Places.osm(r));
            right.append(links);
        },
        app: function (r) {
            return {
                prefetch: !r.cover,   // the app can't load WorldCover ahead and would say "No elements are enabled"
                shape: 'square',
                settings: { elementSource: r.cover ? 'WORLDCOVER' : 'OVERTURE', scaleElevation: 1 },
                // Set here, because the app otherwise keeps what the visitor used last.
                advanced: r.low < 2 ? { colOsmSmoothing: 0, elOActive: true } : { colOsmSmoothing: 0 },
                elements: {
                    forest: true, scree: true, water: !r.dry, glacier: true, extras: false,
                    roads: false, buildings: false, city: false, greenspace: false, farmland: false,
                    mountain: !!r.cover   // rock, only with WorldCover
                },
                colors: r.snow ? { BASE: '#EEF4EE' } : {}
            };
        }
    });
})();
