// The list, search and details of a place page (ski-resorts.html and others; see
// "Place pages" in AGENTS.md). The page's own script calls Places.start({...}):
//   hash      a place's address is #<hash>-<id>
//   one, many "resort", "resorts" for the texts
//   other     what to change if nothing is found, "country" (optional)
//   prepare(r) runs first on every place, e.g. to add up numbers (optional)
//   text(r)   what the search looks through, as a list
//   place(r)  the line below the name; facts(r) the short facts on the card
//   weight(r) how important a place is: its name shows first, its dot lies on top
//   dot(r)    size of the dot in pixels (optional)
//   sorts     { key: compare(a, b) } for the keys under `sorts` in the front matter
//   alt(r, big)            description of the picture
//   bar(r)                 colored bar on the card, [[share 0-1, color], ...] (optional)
//   details(r, left, right) fills the two columns below the large picture
//   app(r)    what the app should show: { settings, advanced, elements }, optionally
//             shape ('square' for a square box; else 'rectangle'), colors
//             ({ BASE: '#rrggbb' }; stays in the visitor's app), and for a route
//             also trail: { name, lines: [encoded polyline, ...] }. Keep the whole
//             link under 8,000 characters, or the app calls it damaged.
// Every place in the JSON list needs id (letters, digits, -), name, lat, lon and
// box ([north, south, east, west] of the area for the app). en (English name) and
// anything else is up to the page. With `lines` (encoded polylines, 5 decimals) the
// globe also draws the place's route. A filter's field may hold a list of values.
window.Places = (function () {
    var PAGE = 48;
    var $ = function (id) { return document.getElementById(id); };

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    function link(text, url) {
        var a = el('a', '', text);
        a.href = url; a.target = '_blank'; a.rel = 'noopener';
        return a;
    }
    // Upper and lower case, accents and ß don't matter in a search.
    function plain(s) {
        return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l');
    }
    function osm(r) {
        return link('Open on OpenStreetMap', 'https://www.openstreetmap.org/?mlat=' + r.lat + '&mlon=' + r.lon + '#map=13/' + r.lat + '/' + r.lon);
    }
    // A link to a map as the app writes and reads it (shareLink.ts there): "#map="
    // + base64url(deflate(JSON)). Uncompressed deflate, so no library is needed.
    function appLink(r, show) {
        var b = r.box, small = innerWidth < 900;
        // Zoom that shows the whole area in the app's map, which gets about this much of the window.
        var w = small ? innerWidth : innerWidth - 400, h = small ? innerHeight * 0.5 : innerHeight - 180;
        var fit = Math.min(w / (b[2] - b[3]), h * Math.cos(r.lat * Math.PI / 180) / (b[0] - b[1])) * 0.9 * 360 / 256;
        // Elements not named here keep the visitor's own setting, so the others are switched off by name.
        // `prefetch` makes the app load the elements at once (app 1.07.00 and later; older ones ignore it).
        // A page can switch that off with `prefetch: false`.
        var json = new TextEncoder().encode(JSON.stringify({
            v: 1, shape: show.shape || 'rectangle', box: b, rotation: 0, prefetch: show.prefetch !== false,
            view: [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, Math.max(3, Math.min(16, Math.floor(Math.log2(fit))))],
            settings: show.settings, advanced: show.advanced, elements: show.elements,
            colors: show.colors || {}, trail: show.trail
        }));
        var n = json.length, bin = String.fromCharCode(1, n & 255, n >> 8, ~n & 255, ~n >> 8 & 255);
        json.forEach(function (c) { bin += String.fromCharCode(c); });
        return 'https://app.trailprint3d.com/#map=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function start(page) {
        var root = $('pl'), images = root.dataset.images, grid = $('pl-grid'), box = $('pl-box');
        var selects = [].slice.call(document.querySelectorAll('#pl-filters select[data-field]'));
        var all = [], shown = [], count = 0, byId = {}, asked = null, opened = null;
        // An optional dropdown beside the app button (`choice` in the page's front matter).
        var choice = $('pl-choice');
        function setLink() { $('pl-app').href = appLink(opened, page.app(opened, choice && choice.value)); }
        if (choice) choice.addEventListener('change', setLink);

        function picture(r, big) { return images + (big ? '/img/' : '/thumb/') + r.id + '.webp'; }
        function values(r, field) { return r[field] == null ? [] : [].concat(r[field]); }

        function card(r) {
            var b = el('button', 'pl-card');
            b.type = 'button';
            var img = el('img', 'pl-pic');
            img.loading = 'lazy'; img.decoding = 'async'; img.width = 480; img.height = 360;
            img.alt = page.alt(r, false);
            img.src = picture(r);
            var info = el('span', 'pl-info');
            info.append(el('span', 'pl-name', r.name), el('span', 'pl-place', page.place(r)), el('span', 'pl-facts', r.facts));
            if (page.bar) {
                var bar = el('span', 'pl-bar');
                page.bar(r).forEach(function (part) {
                    var i = el('i');
                    i.style.width = 100 * part[0] + '%';
                    i.style.background = part[1];
                    bar.append(i);
                });
                info.append(bar);
            }
            b.append(img, info);
            b.addEventListener('click', function () { location.hash = r.hash; });
            return b;
        }

        function more() {
            shown.slice(count, count + PAGE).forEach(function (r) { grid.append(card(r)); });
            count = Math.min(shown.length, count + PAGE);
            $('pl-more').hidden = count >= shown.length;
        }
        function update() {
            var words = plain($('pl-search').value).split(/\s+/).filter(Boolean);
            shown = all.filter(function (r) {
                return selects.every(function (s) { return !s.value || values(r, s.dataset.field).indexOf(s.value) >= 0; }) &&
                    words.every(function (w) { return r.text.indexOf(w) >= 0; });
            });
            shown.sort(page.sorts[$('pl-sort').value]);
            $('pl-count').textContent = !shown.length ? 'No ' + page.one + ' found. Try a shorter word or another ' + (page.other || 'filter') + '.'
                : shown.length.toLocaleString('en') + ' ' + (shown.length === 1 ? page.one : page.many);
            grid.textContent = '';
            count = 0;
            more();
            // For the globe (places-globe.js): sorting alone doesn't change what it shows.
            var now = [words.join(' ')].concat(selects.map(function (s) { return s.value; }));
            var filtered = now.some(Boolean);
            now = now.join('|');
            if (now !== asked) {
                asked = now;
                document.dispatchEvent(new CustomEvent('places-shown', { detail: { shown: shown.slice(), filtered: filtered } }));
            }
        }

        function open(r) {
            $('pl-title').textContent = r.name;
            $('pl-place').textContent = (r.en ? r.en + ' · ' : '') + page.place(r);
            var big = $('pl-big');
            big.alt = page.alt(r, true);
            big.src = picture(r, true);
            opened = r;
            setLink();
            var left = $('pl-left'), right = $('pl-right');
            left.textContent = ''; right.textContent = '';
            page.details(r, left, right);
            if (!box.open) box.showModal();
            box.scrollTop = 0;
        }
        function route() {
            var m = /^#([a-z]+)-([\w-]+)$/.exec(location.hash), r = m && m[1] === page.hash && byId[m[2]];
            if (r) open(r);
            else if (box.open) box.close();
        }
        function close() {
            // Keeps the place in the list: an empty hash would jump to the top.
            history.replaceState(null, '', location.pathname + location.search);
            if (box.open) box.close();
        }

        function options(select) {
            var n = {};
            all.forEach(function (r) { values(r, select.dataset.field).forEach(function (v) { n[v] = (n[v] || 0) + 1; }); });
            Object.keys(n).sort().forEach(function (v) {
                var o = el('option', '', v + ' (' + n[v].toLocaleString('en') + ')');
                o.value = v;
                select.append(o);
            });
        }

        fetch(root.dataset.list).then(function (res) {
            if (!res.ok) throw Error(res.status);
            return res.json();
        }).then(function (list) {
            all = list;
            all.forEach(function (r) {
                if (page.prepare) page.prepare(r);
                r.hash = page.hash + '-' + r.id;
                r.text = plain(page.text(r).join(' '));
                r.facts = page.facts(r);
                r.weight = page.weight(r);
                if (page.dot) r.dot = page.dot(r);
                byId[r.id] = r;
            });
            selects.forEach(options);
            update();
            var wait;
            $('pl-search').addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(update, 150); });
            selects.concat($('pl-sort')).forEach(function (s) { s.addEventListener('change', update); });
            $('pl-filters').addEventListener('submit', function (e) { e.preventDefault(); update(); });
            $('pl-more').addEventListener('click', more);
            $('pl-close').addEventListener('click', close);
            box.addEventListener('click', function (e) { if (e.target === box) close(); });
            box.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
            addEventListener('hashchange', route);
            route();
        }).catch(function () {
            $('pl-count').textContent = 'The list could not be loaded. Please reload the page.';
        });
    }

    return { start: start, el: el, link: link, osm: osm, appLink: appLink };
})();
