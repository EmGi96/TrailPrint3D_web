// The list on ski-resorts.html. Data: ski-resorts.json, one resort per line:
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
    var PAGE = 48;
    var $ = function (id) { return document.getElementById(id); };
    var root = $('ski'), images = root.dataset.images, grid = $('ski-grid'), box = $('ski-box');
    var all = [], shown = [], count = 0, byId = {}, asked = null;

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    // Upper and lower case, accents and ß don't matter in a search.
    function plain(s) {
        return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l');
    }
    function color(r, kind) {
        return COLORS[r.colors][kind] || { freeride: '#f28c1c', nordic: '#0e9aa7', unrated: '#7b8494' }[kind];
    }
    function length(km) { return (km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en')) + ' km'; }
    function picture(r, big) { return images + (big ? '/img/' : '/thumb/') + r.id + '.webp'; }
    function place(r) { return [r.town, r.region, r.country].filter(function (p, i, a) { return p && a.indexOf(p) === i; }).join(', '); }
    function facts(r) {
        var f = [];
        if (r.total >= 0.05) f.push(length(r.total) + (r.km.nordic === r.total ? ' of trails' : ' of slopes'));
        if (r.lifts) f.push(r.lifts + (r.lifts === 1 ? ' lift' : ' lifts'));
        if (r.high != null) f.push('up to ' + r.high.toLocaleString('en') + ' m');
        return f.join(' · ') || 'No slopes mapped yet';
    }

    function card(r) {
        var b = el('button', 'ski-card');
        b.type = 'button';
        var img = el('img', 'ski-pic');
        img.loading = 'lazy'; img.decoding = 'async'; img.width = 480; img.height = 360;
        img.alt = 'Slope map of ' + r.name;
        img.src = picture(r);
        var info = el('span', 'ski-info');
        info.append(el('span', 'ski-name', r.name), el('span', 'ski-place', place(r)), el('span', 'ski-facts', facts(r)));
        var bar = el('span', 'ski-bar');
        if (r.total) KINDS.forEach(function (k) {
            if (!r.km[k[0]]) return;
            var i = el('i');
            i.style.width = 100 * r.km[k[0]] / r.total + '%';
            i.style.background = color(r, k[0]);
            bar.append(i);
        });
        info.append(bar);
        b.append(img, info);
        b.addEventListener('click', function () { location.hash = 'resort-' + r.id; });
        return b;
    }

    function more() {
        shown.slice(count, count + PAGE).forEach(function (r) { grid.append(card(r)); });
        count = Math.min(shown.length, count + PAGE);
        $('ski-more').hidden = count >= shown.length;
    }
    function update() {
        var words = plain($('ski-search').value).split(/\s+/).filter(Boolean);
        var country = $('ski-country').value, type = $('ski-type').value, sort = $('ski-sort').value;
        shown = all.filter(function (r) {
            return (!country || r.country === country) && (!type || r.type === type) &&
                words.every(function (w) { return r.text.indexOf(w) >= 0; });
        });
        var by = {
            size: function (a, b) { return b.total - a.total || b.lifts - a.lifts; },
            name: function (a, b) { return a.name.localeCompare(b.name); },
            high: function (a, b) { return (b.high == null ? -1e4 : b.high) - (a.high == null ? -1e4 : a.high); },
            lifts: function (a, b) { return b.lifts - a.lifts || b.total - a.total; }
        }[sort];
        shown.sort(by);
        $('ski-count').textContent = !shown.length ? 'No resort found. Try a shorter word or another country.'
            : shown.length.toLocaleString('en') + (shown.length === 1 ? ' resort' : ' resorts');
        grid.textContent = '';
        count = 0;
        more();
        // For the globe (ski-globe.js): sorting alone doesn't change what it shows.
        var now = [words.join(' '), country, type].join('|');
        if (now !== asked) {
            asked = now;
            document.dispatchEvent(new CustomEvent('ski-shown', { detail: { shown: shown.slice(), filtered: now !== '||' } }));
        }
    }

    function link(text, url) {
        var a = el('a', '', text);
        a.href = url; a.target = '_blank'; a.rel = 'noopener';
        return a;
    }
    // A link to a map as the app writes and reads it (shareLink.ts there): "#map="
    // + base64url(deflate(JSON)). Uncompressed deflate, so no library is needed.
    function appLink(r) {
        var b = r.box, small = innerWidth < 900;
        // Zoom that shows the whole area in the app's map, which gets about this much of the window.
        var w = small ? innerWidth : innerWidth - 400, h = small ? innerHeight * 0.5 : innerHeight - 180;
        var fit = Math.min(w / (b[2] - b[3]), h * Math.cos(r.lat * Math.PI / 180) / (b[0] - b[1])) * 0.9 * 360 / 256;
        // Elements not named here keep the visitor's own setting, so the others are switched off by name.
        // `prefetch` makes the app load the elements at once (app 1.06.03 and later; older ones ignore it).
        var json = new TextEncoder().encode(JSON.stringify({
            v: 1, shape: 'rectangle', box: b, rotation: 0, prefetch: true,
            view: [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, Math.max(3, Math.min(16, Math.floor(Math.log2(fit))))],
            settings: { elementSource: 'OVERTURE', scaleElevation: 1 },
            advanced: { elXSkiActive: true, elXSkiAreaActive: true },
            elements: {
                forest: true, scree: true, water: true, glacier: true, extras: true,
                roads: false, buildings: false, city: false, greenspace: false, farmland: false, mountain: false
            },
            colors: {}
        }));
        var n = json.length, bin = String.fromCharCode(1, n & 255, n >> 8, ~n & 255, ~n >> 8 & 255);
        json.forEach(function (c) { bin += String.fromCharCode(c); });
        return 'https://app.trailprint3d.com/#map=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    function open(r) {
        $('ski-title').textContent = r.name;
        $('ski-place').textContent = (r.en ? r.en + ' · ' : '') + place(r);
        var big = $('ski-big');
        big.alt = 'Top view of ' + r.name + ' with slopes in difficulty colors and lifts';
        big.src = picture(r, true);

        $('ski-app').href = appLink(r);

        var slopes = $('ski-slopes');
        slopes.textContent = '';
        slopes.append(el('h3', '', 'Slopes'));
        var rows = KINDS.filter(function (k) { return r.km[k[0]] >= 0.05; });
        var max = Math.max.apply(null, rows.map(function (k) { return r.km[k[0]]; }));
        rows.forEach(function (k) {
            var row = el('div', 'ski-row'), bar = el('b');
            bar.style.width = 100 * r.km[k[0]] / max + '%';
            bar.style.background = color(r, k[0]);
            row.append(el('span', '', k[1]), bar, el('span', '', length(r.km[k[0]])));
            slopes.append(row);
        });
        if (!rows.length) slopes.append(el('p', '', r.lifts ? 'The length of the slopes is not known.' : 'No slopes are mapped here yet.'));

        var about = $('ski-about');
        about.textContent = '';
        about.append(el('h3', '', 'Resort'));
        if (r.lifts) about.append(el('p', '', 'Lifts: ' + r.lifts));
        if (r.high != null) about.append(el('p', '', 'Height: ' + r.low.toLocaleString('en') + ' to ' + r.high.toLocaleString('en') + ' m'));
        about.append(el('p', '', 'Coordinates: ' + r.lat.toFixed(5) + ', ' + r.lon.toFixed(5)));
        var links = el('p');
        if (/^https?:\/\//.test(r.web || '')) links.append(link('Website', r.web), ' · ');
        links.append(link('Open on OpenStreetMap', 'https://www.openstreetmap.org/?mlat=' + r.lat + '&mlon=' + r.lon + '#map=13/' + r.lat + '/' + r.lon));
        about.append(links);
        if (r.unsure) about.append(el('p', '', 'The name comes from a business nearby and may be wrong.'));
        if (!box.open) box.showModal();
        box.scrollTop = 0;
    }
    function route() {
        var m = /^#resort-(\d+)$/.exec(location.hash), r = m && byId[m[1]];
        if (r) open(r);
        else if (box.open) box.close();
    }
    function close() {
        // Keeps the place in the list: an empty hash would jump to the top.
        history.replaceState(null, '', location.pathname + location.search);
        if (box.open) box.close();
    }

    function options(select, key) {
        var n = {};
        all.forEach(function (r) { n[r[key]] = (n[r[key]] || 0) + 1; });
        Object.keys(n).sort().forEach(function (v) {
            var o = el('option', '', v + ' (' + n[v].toLocaleString('en') + ')');
            o.value = v;
            select.append(o);
        });
    }

    fetch(root.dataset.list || '/ski-resorts.json').then(function (res) {
        if (!res.ok) throw Error(res.status);
        return res.json();
    }).then(function (list) {
        all = list;
        all.forEach(function (r) {
            r.total = Object.keys(r.km).reduce(function (n, k) { return n + r.km[k]; }, 0);
            r.text = plain([r.name, r.en, r.town, r.region, r.country].join(' '));
            r.facts = facts(r);
            byId[r.id] = r;
        });
        options($('ski-country'), 'country');
        options($('ski-type'), 'type');
        update();
        var wait;
        $('ski-search').addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(update, 150); });
        ['ski-country', 'ski-type', 'ski-sort'].forEach(function (id) { $(id).addEventListener('change', update); });
        $('ski-filters').addEventListener('submit', function (e) { e.preventDefault(); update(); });
        $('ski-more').addEventListener('click', more);
        $('ski-close').addEventListener('click', close);
        box.addEventListener('click', function (e) { if (e.target === box) close(); });
        box.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
        addEventListener('hashchange', route);
        route();
    }).catch(function () {
        $('ski-count').textContent = 'The list could not be loaded. Please reload the page.';
    });
})();
