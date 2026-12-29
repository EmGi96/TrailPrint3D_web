// What is special about race-tracks.html; the list itself is places.js.
// Data: race-tracks.json, one track per line: id, name, also (other names, for
// the search), town, country, lat, lon, type, km (length of a lap), low and high
// (metres along the track, null if not known), box (north, south, east, west of
// the area for the app), lines (the lap as one encoded polyline, 5 decimals).
(function () {
    var el = Places.el;

    function length(km) { return km.toFixed(km < 10 ? 2 : 1) + ' km'; }
    function miles(km) { return (km / 1.609344).toFixed(2) + ' miles'; }
    function climb(r) { return r.high == null ? -1 : r.high - r.low; }
    /** The points of an encoded polyline as [lat, lon]. */
    function points(line) {
        var out = [], at = [0, 0], i = 0;
        while (i < line.length) {
            for (var k = 0; k < 2; k++) {
                var v = 0, shift = 0, b;
                do { b = line.charCodeAt(i++) - 63; v |= (b & 31) << shift; shift += 5; } while (b >= 32);
                at[k] += v & 1 ? ~(v >> 1) : v >> 1;
            }
            out.push([at[0] / 1e5, at[1] / 1e5]);
        }
        return out;
    }
    function saveGpx(r) {
        var safe = r.name.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        var gpx = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="TrailPrint3D" xmlns="http://www.topografix.com/GPX/1/1">\n' +
            '<metadata><name>' + safe + '</name><copyright author="OpenStreetMap contributors"><license>https://www.openstreetmap.org/copyright</license></copyright></metadata>\n' +
            '<trk><name>' + safe + '</name><trkseg>\n' +
            points(r.lines[0]).map(function (p) { return '<trkpt lat="' + p[0].toFixed(5) + '" lon="' + p[1].toFixed(5) + '"/>'; }).join('\n') +
            '\n</trkseg></trk>\n</gpx>\n';
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([gpx], { type: 'application/gpx+xml' }));
        a.download = r.id + '.gpx';
        document.body.append(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
    }

    Places.start({
        hash: 'track', one: 'track', many: 'tracks', other: 'country',
        text: function (r) { return [r.name, r.also || '', r.town, r.country]; },
        place: function (r) { return [r.town, r.country].filter(function (p, i, a) { return a.indexOf(p) === i; }).join(', '); },
        facts: function (r) { return [length(r.km), r.type].concat(r.high == null ? [] : climb(r) + ' m elevation change').join(' · '); },
        weight: function (r) { return r.km; },
        dot: function () { return 9; },
        sorts: {
            long: function (a, b) { return b.km - a.km; },
            short: function (a, b) { return a.km - b.km; },
            name: function (a, b) { return a.name.localeCompare(b.name); },
            climb: function (a, b) { return climb(b) - climb(a); }
        },
        alt: function (r, big) {
            return big ? 'Top view of ' + r.name + ' with the course of the track in red' : 'Map of ' + r.name;
        },
        details: function (r, track, about) {
            track.append(el('h3', '', 'Track'));
            track.append(el('p', '', 'Length of a lap: ' + length(r.km) + ' (' + miles(r.km) + ')'));
            if (r.high != null) track.append(el('p', '', 'Height: ' + r.low.toLocaleString('en') + ' to ' + r.high.toLocaleString('en') + ' m'));
            track.append(el('p', '', 'Type: ' + r.type));

            about.append(el('h3', '', 'Place'));
            about.append(el('p', '', 'Coordinates: ' + r.lat.toFixed(5) + ', ' + r.lon.toFixed(5)));
            var links = el('p');
            links.append(Places.osm(r));
            about.append(links);
            var gpx = Places.link('Download the track as a GPX file', '#');
            gpx.removeAttribute('target');
            gpx.addEventListener('click', function (e) { e.preventDefault(); saveGpx(r); });
            var file = el('p');
            file.append(gpx, ', for other apps or your own projects. The button above already brings the track along.');
            about.append(file);
        },
        app: function (r) {
            // The lap comes along as a trail. Overture has no race tracks, and where the app falls back
            // to OpenStreetMap, its raceways would lie under the trail a second time: so they are off.
            return {
                trail: { name: r.name, lines: r.lines },
                settings: { elementSource: 'OVERTURE', scaleElevation: 1 },
                advanced: { elSRacewayActive: false, elSMajorActive: true, elSMinorActive: true },
                elements: {
                    forest: true, water: true, roads: true, buildings: true, greenspace: true,
                    scree: false, glacier: false, extras: false, city: false, farmland: false, mountain: false
                }
            };
        }
    });
})();
