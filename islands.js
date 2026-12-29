// What is special about islands.html; the list itself is places.js.
// Data: islands.json, one island per line, the best known first:
// id, name, local (name in the island's language), country and region (lists),
// group (archipelago), lat, lon, area (km²), high (metres), peak (its name),
// near (1: height read from the terrain, so rounded), size (longer side of the
// map in km), scale (elevation scale for the app), box (north, south, east, west
// of the area for the app; east can be past 180).
(function () {
    var el = Places.el, prepared = 0;

    function area(km2) { return (km2 < 10 ? km2.toFixed(1) : Math.round(km2).toLocaleString('en')) + ' km²'; }
    // The terrain data includes trees and houses: too rough for a number on low islands.
    function height(r) { return r.near && r.high < 100 ? 'under 100 m' : (r.near ? 'about ' : '') + r.high.toLocaleString('en') + ' m'; }

    Places.start({
        hash: 'island', one: 'island', many: 'islands', other: 'region',
        prepare: function (r) { r.rank = prepared++; },
        text: function (r) { return [r.name, r.local, r.group, r.peak].concat(r.country, r.region); },
        place: function (r) {
            return [r.group].concat(r.country.length > 2 ? r.country.slice(0, 2).join(', ') + ' and ' + r.country[2] : r.country.join(' and '))
                .filter(function (p, i, a) { return p && p !== r.name && a.indexOf(p) === i; }).join(', ') || r.region[0];
        },
        facts: function (r) { return area(r.area) + (r.near && r.high < 100 ? ' · ' : ' · up to ') + height(r); },
        weight: function (r) { return -r.rank; },
        dot: function (r) { return Math.min(12, 6 + 1.3 * Math.log(1 + r.area) / Math.LN10); },
        sorts: {
            known: function (a, b) { return a.rank - b.rank; },
            size: function (a, b) { return b.area - a.area; },
            high: function (a, b) { return b.high - a.high; },
            name: function (a, b) { return a.name.localeCompare(b.name); }
        },
        alt: function (r) { return '3D relief of ' + r.name + ' in the sea'; },
        details: function (r, left, right) {
            // App versions up to 1.07.04 paint ESA's wetland as water, and these two
            // lose land to it: take this out once a later version is live.
            var wet = r.id === 'vanua-levu' || r.id === 'wrangel-island';
            document.getElementById('pl-app').style.display = wet ? 'none' : '';
            if (wet) left.append(el('p', '', 'The web app draws parts of this map as sea at the moment. An update will fix that.'));
            left.append(el('h3', '', 'Island'), el('p', '', 'Area: ' + area(r.area)),
                el('p', '', 'Highest point: ' + (r.peak ? r.peak + ', ' : '') + height(r)));
            if (r.local) left.append(el('p', '', 'Local name: ' + r.local));
            right.append(el('h3', '', 'Location'));
            if (r.group) right.append(el('p', '', 'Group: ' + r.group));
            right.append(el('p', '', 'Coordinates: ' + r.lat.toFixed(4) + ', ' + r.lon.toFixed(4)));
            var zoom = Math.max(3, Math.min(15, Math.round(Math.log2(30000 * Math.cos(r.lat * Math.PI / 180) / r.size)) + 1));
            var p = el('p');
            p.append(Places.link('Open on OpenStreetMap', 'https://www.openstreetmap.org/#map=' + zoom + '/' + r.lat + '/' + r.lon));
            right.append(p);
        },
        // The app leaves elements out of maps that are too big for them (forest from
        // 100 km), so larger islands take the land cover from ESA WorldCover instead.
        app: function (r) {
            var big = r.size > 100;
            return {
                prefetch: !big,   // the app can't load WorldCover ahead and would say "No elements are enabled"
                shape: 'square',
                settings: { elementSource: big ? 'WORLDCOVER' : 'OVERTURE', scaleElevation: r.scale },
                // Every extra is named: what a link leaves out stays as the visitor had it in the app.
                advanced: {
                    elOActive: true, colOsmSmoothing: 0, elXBeachActive: true,
                    elXSkiActive: false, elXSkiAreaActive: false, elXPlazaActive: false, elXGolfActive: false,
                    elXRunwayActive: false, elXSportsActive: false, elXCityWallActive: false
                },
                elements: {
                    forest: true, scree: true, water: true, glacier: true, extras: true, mountain: big,
                    roads: false, buildings: false, city: false, greenspace: false, farmland: false
                }
            };
        }
    });
})();
