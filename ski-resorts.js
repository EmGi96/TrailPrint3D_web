// What is special about ski-resorts.html; the list itself is places.js.
// Data: ski-resorts.json, one resort per line:
// id, name, en (English name), country, region, town, lat, lon, type, web,
// unsure (name comes from a nearby business), lifts, km (slope length per
// difficulty), low and high (metres), colors (which region's color system),
// box (north, south, east, west of the area for the app).
(function () {
    var COLORS = {
        EU: { novice: '#1f9d4d', easy: '#1769d2', intermediate: '#e02424', advanced: '#17171c' },
        NA: { novice: '#1f9d4d', easy: '#1f9d4d', intermediate: '#1769d2', advanced: '#17171c' },
        JP: { novice: '#1f9d4d', easy: '#1f9d4d', intermediate: '#e02424', advanced: '#17171c' }
    };
    var KINDS = [['novice', 'Beginner'], ['easy', 'Easy'], ['intermediate', 'Medium'], ['advanced', 'Difficult'],
        ['freeride', 'Ungroomed'], ['nordic', 'Cross-country'], ['unrated', 'Not rated']];
    var el = Places.el;

    function color(r, kind) {
        return COLORS[r.colors][kind] || { freeride: '#f28c1c', nordic: '#0e9aa7', unrated: '#7b8494' }[kind];
    }
    function length(km) { return (km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en')) + ' km'; }

    Places.start({
        hash: 'resort', one: 'resort', many: 'resorts', other: 'country',
        prepare: function (r) { r.total = Object.keys(r.km).reduce(function (n, k) { return n + r.km[k]; }, 0); },
        text: function (r) { return [r.name, r.en, r.town, r.region, r.country]; },
        place: function (r) { return [r.town, r.region, r.country].filter(function (p, i, a) { return p && a.indexOf(p) === i; }).join(', '); },
        facts: function (r) {
            var f = [];
            if (r.total >= 0.05) f.push(length(r.total) + (r.km.nordic === r.total ? ' of trails' : ' of slopes'));
            if (r.lifts) f.push(r.lifts + (r.lifts === 1 ? ' lift' : ' lifts'));
            if (r.high != null) f.push('up to ' + r.high.toLocaleString('en') + ' m');
            return f.join(' · ') || 'No slopes mapped yet';
        },
        weight: function (r) { return r.total; },
        dot: function (r) { return 6 + 2.2 * Math.log(1 + r.total) / Math.LN10; },
        sorts: {
            size: function (a, b) { return b.total - a.total || b.lifts - a.lifts; },
            name: function (a, b) { return a.name.localeCompare(b.name); },
            high: function (a, b) { return (b.high == null ? -1e4 : b.high) - (a.high == null ? -1e4 : a.high); },
            lifts: function (a, b) { return b.lifts - a.lifts || b.total - a.total; }
        },
        alt: function (r, big) {
            return big ? 'Top view of ' + r.name + ' with slopes in difficulty colors and lifts' : 'Slope map of ' + r.name;
        },
        bar: function (r) {
            return !r.total ? [] : KINDS.filter(function (k) { return r.km[k[0]]; }).map(function (k) { return [r.km[k[0]] / r.total, color(r, k[0])]; });
        },
        details: function (r, slopes, about) {
            slopes.append(el('h3', '', 'Slopes'));
            var rows = KINDS.filter(function (k) { return r.km[k[0]] >= 0.05; });
            var max = Math.max.apply(null, rows.map(function (k) { return r.km[k[0]]; }));
            rows.forEach(function (k) {
                var row = el('div', 'pl-row'), bar = el('b');
                bar.style.width = 100 * r.km[k[0]] / max + '%';
                bar.style.background = color(r, k[0]);
                row.append(el('span', '', k[1]), bar, el('span', '', length(r.km[k[0]])));
                slopes.append(row);
            });
            if (!rows.length) slopes.append(el('p', '', r.lifts ? 'The length of the slopes is not known.' : 'No slopes are mapped here yet.'));

            about.append(el('h3', '', 'Resort'));
            if (r.lifts) about.append(el('p', '', 'Lifts: ' + r.lifts));
            if (r.high != null) about.append(el('p', '', 'Height: ' + r.low.toLocaleString('en') + ' to ' + r.high.toLocaleString('en') + ' m'));
            about.append(el('p', '', 'Coordinates: ' + r.lat.toFixed(5) + ', ' + r.lon.toFixed(5)));
            var links = el('p');
            if (/^https?:\/\//.test(r.web || '')) links.append(Places.link('Website', r.web), ' · ');
            links.append(Places.osm(r));
            about.append(links);
            if (r.unsure) about.append(el('p', '', 'The name comes from a business nearby and may be wrong.'));
        },
        // `choice` is the "Printing" dropdown: in one go, each slope as its own part, or all
        // slopes as one part apart from the map.
        app: function (r, choice) {
            return {
                // The print modes are always named, so nothing carries over from an earlier map.
                settings: { elementSource: 'OVERTURE', scaleElevation: 1, elementMode: 'PAINT' },
                // Every extra is named: what a link leaves out stays as the visitor had it in the app.
                advanced: {
                    elXSkiActive: true, elXSkiAreaActive: false, elXBeachActive: false, elXPlazaActive: false,
                    elXGolfActive: false, elXRunwayActive: false, elXSportsActive: false, elXCityWallActive: false,
                    ownSkiMode: choice === 'apart' || choice === 'joined' ? 'SINGLECOLORMODE_REMESH' : 'RAISED',
                    elXSkiUnion: choice === 'joined',
                    ownWaterMode: 'SHARED', ownForestMode: 'SHARED', ownScreeMode: 'SHARED', ownGlacierMode: 'SHARED'
                },
                elements: {
                    forest: true, scree: true, water: true, glacier: true, extras: true,
                    roads: false, buildings: false, city: false, greenspace: false, farmland: false, mountain: false
                }
            };
        }
    });
})();
