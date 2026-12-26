// What is special about national-parks.html; the list itself is places.js.
// Data: national-parks.json, one park per line:
// id, name, en (another name, optional), country, continent, land (landscape),
// top (place among the best known ones, optional), lat, lon, km2 (area from the map data), core (1 = only the core zone is meant),
// spots: the areas worth printing, best first: { name, pic (picture's file name),
// box (north, south, east, west), km (side length), low and high (metres),
// scale (elevation scale for the app) }. box is the first spot's, for places.js.
(function () {
    var el = Places.el, images = document.getElementById('pl').dataset.images;

    function number(n) { return n.toLocaleString('en'); }
    function area(r) { return number(r.km2 < 10 ? r.km2 : Math.round(r.km2)) + ' km²'; }
    function show(spot) {
        return {
            shape: 'square',
            settings: { elementSource: 'OVERTURE', scaleElevation: spot.scale },
            // Set here in case a visitor's browser remembers other values: ocean on, and no
            // "Smooth outlines", which pulls the sea away from the map's edge.
            advanced: { elOActive: true, colOsmSmoothing: 0 },
            elements: {
                forest: true, scree: true, water: true, glacier: true, extras: false,
                roads: false, buildings: false, city: false, greenspace: false, farmland: false, mountain: false
            }
        };
    }
    function byName(a, b) { return a.name.localeCompare(b.name); }

    Places.start({
        hash: 'park', one: 'park', many: 'parks',
        text: function (r) { return [r.name, r.en, r.country, r.continent].concat(r.spots.map(function (s) { return s.name; })); },
        place: function (r) { return r.country; },
        facts: function (r) {
            return area(r) + ' · ' + (r.spots.length === 1 ? '1 print spot' : r.spots.length + ' print spots');
        },
        weight: function (r) { return Math.log(1 + r.km2) + 2 * r.spots.length; },
        dot: function (r) { return 7 + r.spots.length; },
        sorts: {
            top: function (a, b) { return (a.top || 99) - (b.top || 99) || byName(a, b); },
            name: byName,
            size: function (a, b) { return b.km2 - a.km2; },
            high: function (a, b) { return highest(b) - highest(a) || byName(a, b); }
        },
        alt: function (r, big) {
            return (big ? '3D map made with TrailPrint3D: ' : '3D map of ') + r.spots[0].name + ' in ' + r.name + ' National Park';
        },
        details: function (r, spots, about) {
            spots.append(el('h3', '', r.spots.length === 1 ? 'Print spot' : 'Print spots'));
            r.spots.forEach(function (s, i) {
                var row = el('div', 'np-spot'), img = el('img'), text = el('div'), name = el('p');
                img.src = images + '/thumb/' + s.pic + '.webp';
                img.width = 120; img.height = 90; img.alt = ''; img.loading = 'lazy';
                name.append(el('strong', '', (r.spots.length > 1 ? i + 1 + '. ' : '') + s.name));
                var link = el('p');
                link.append(Places.link('Open in the app', Places.appLink({ box: s.box, lat: (s.box[0] + s.box[1]) / 2, lon: (s.box[2] + s.box[3]) / 2 }, show(s))));
                text.append(name, el('p', '', s.km + ' × ' + s.km + ' km, ' + number(s.low) + ' to ' + number(s.high) + ' m'), link);
                row.append(img, text);
                spots.append(row);
            });

            about.append(el('h3', '', 'Park'));
            about.append(el('p', '', 'Landscape: ' + r.land));
            about.append(el('p', '', 'Size: ' + area(r) + (r.core ? ' (core zone)' : '')));
            var map = el('img', 'np-map');
            map.src = images + '/map/' + r.id + '.webp';
            map.width = 800; map.height = 600; map.loading = 'lazy';
            map.alt = 'Map of the park with its border' + (r.spots.length > 1 ? ' and the numbered print spots' : '');
            about.append(map);
            var links = el('p');
            links.append(Places.osm(r));
            about.append(links);
        },
        app: function (r) { return show(r.spots[0]); }
    });

    function highest(r) { return Math.max.apply(null, r.spots.map(function (s) { return s.high; })); }
})();
