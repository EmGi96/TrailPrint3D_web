// The globe on the place pages (ski-resorts.html and others, see "Place pages" in
// AGENTS.md): a dot for every place. Plain WebGL, no library.
// places.js tells it which places are in the list (event "places-shown");
// a click on a dot opens the place there, through its address (#resort-12).
// Data in ski-globe/: land.json and land-fine.json (which of n evenly spread
// points are land), lines.json (coasts and borders), all from Natural Earth.
(function () {
    var box = document.getElementById('pl-globe'), canvas = document.getElementById('pl-globe-canvas');
    var gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return;
    box.hidden = false;

    var RAD = Math.PI / 180, TAN = Math.tan(20 * RAD);
    var FAR = 2.25, MIN = 0.0015, MAX = 3.5;   // height above the ground, in earth radii
    var tip = document.getElementById('pl-globe-tip'), hint = document.getElementById('pl-globe-hint'), names = document.getElementById('pl-globe-names');
    var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var lat = 40 * RAD, lon = 0, alt = FAR;
    var eye, right, up, fwd, aspect = 1, W = 1, H = 1, dpr = 1;
    var spin = !calm, target = null, glide = [0, 0], visible = false, running = false, last = 0;
    var places = [];

    function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
    function smooth(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function turn(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
    // y is up, longitude 0 is at +z.
    function point(la, lo) { var c = Math.cos(la); return [c * Math.sin(lo), Math.sin(la), c * Math.cos(lo)]; }

    // ── Camera: always above (lat, lon), looking straight down, north up ──
    function camera() {
        var p = point(lat, lon), r = 1 + alt;
        eye = [p[0] * r, p[1] * r, p[2] * r];
        fwd = [-p[0], -p[1], -p[2]];
        right = [Math.cos(lon), 0, -Math.sin(lon)];
        up = [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)];
    }
    /** Where a place is on the canvas, or null behind the horizon or outside. */
    function onScreen(p) {
        if (dot(p, eye) < 1) return null;
        var d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], w = dot(d, fwd);
        var x = dot(d, right) / (w * TAN * aspect), y = dot(d, up) / (w * TAN);
        return Math.abs(x) > 1 || Math.abs(y) > 1 ? null : [(x + 1) / 2 * W, (1 - y) / 2 * H];
    }
    /** The place at a canvas position as [lat, lon], or null beside the globe. */
    function ground(x, y) {
        var u = (x / W * 2 - 1) * TAN * aspect, v = (1 - y / H * 2) * TAN;
        var d = [0, 1, 2].map(function (i) { return fwd[i] + right[i] * u + up[i] * v; }), n = Math.sqrt(dot(d, d));
        d = d.map(function (c) { return c / n; });
        var b = dot(eye, d), q = b * b - (dot(eye, eye) - 1);
        if (q < 0) return null;
        var t = -b - Math.sqrt(q);
        return [Math.asin(clamp(eye[1] + d[1] * t, -1, 1)), Math.atan2(eye[0] + d[0] * t, eye[2] + d[2] * t)];
    }
    function moveTo(la, lo) { lat = clamp(la, -85 * RAD, 85 * RAD); lon = turn(lo); camera(); }
    /** New height; the place at (x, y) stays where it is. */
    function setAlt(a, x, y) {
        var before = ground(x, y);
        alt = clamp(a, MIN, MAX); camera();
        var after = before && ground(x, y), max = alt / 2;
        if (after) moveTo(lat + clamp(before[0] - after[0], -max, max), lon + clamp(turn(before[1] - after[1]), -max, max));
    }
    function zoom(factor, x, y) {
        var from = target && target.zoom ? target.alt : alt;
        target = { zoom: true, alt: clamp(from * factor, MIN, MAX), x: x == null ? W / 2 : x, y: y == null ? H / 2 : y };
        spin = false; wake();
    }
    function flyTo(la, lo, a) {
        spin = false; glide = [0, 0];
        target = { lat: la, lon: lo, alt: a };
        if (calm) { alt = a; moveTo(la, lo); target = null; }
        wake();
    }

    // ── Drawing ──
    function program(vs, fs) {
        var p = gl.createProgram();
        [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
            var o = gl.createShader(s[0]); gl.shaderSource(o, 'precision highp float;' + s[1]); gl.compileShader(o);
            if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
            gl.attachShader(p, o);
        });
        gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'k');
        gl.linkProgram(p);
        var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
        return { p: p, u: u };
    }
    var VIEW = 'uniform vec3 eye, right, up, fwd; uniform vec2 lens; uniform float alt, fade;';
    // front: 1 below the camera, 0 at the horizon, less behind it
    var PLACE = 'vec3 d = p - eye; float w = dot(d, fwd); float front = (dot(p, eye) - 1.0) / alt;' +
        'gl_Position = vec4(dot(d, right) / lens.x, dot(d, up) / lens.y, 0.0, w);';
    var body, earth, marks, lines;
    function shaders() {
        body = program('attribute vec3 p; varying vec2 at; void main() { at = p.xy; gl_Position = vec4(p.xy, 0.0, 1.0); }',
            VIEW + 'varying vec2 at; void main() {' +
            'vec3 d = normalize(fwd + right * at.x * lens.x + up * at.y * lens.y); float b = dot(eye, d), e = dot(eye, eye), q = b * b - e + 1.0;' +
            'if (q > 0.0) { vec3 n = eye + d * (-b - sqrt(q)); float rim = pow(1.0 - max(0.0, dot(n, -d)), 3.0);' +
            'gl_FragColor = vec4(mix(vec3(0.020, 0.068, 0.058), vec3(0.10, 0.52, 0.32), rim * 0.75), 1.0); }' +
            'else { float g = exp(-(sqrt(max(0.0, e - b * b)) - 1.0) * 16.0) * 0.42 * smoothstep(1.0, 0.88, max(abs(at.x), abs(at.y))); gl_FragColor = vec4(vec3(0.13, 0.77, 0.42) * g, g * 0.6); } }');
        earth = program('attribute vec3 p; attribute float k; uniform float size, most; varying vec4 c;' + VIEW + 'void main() {' + PLACE +
            'gl_PointSize = min(size * mix(0.75, 1.0, k) / w, most);' +
            'c = mix(vec4(0.13, 0.42, 0.36, 0.55), vec4(0.60, 0.88, 0.76, 0.85), k) * vec4(1.0, 1.0, 1.0, fade * mix(0.05, 1.0, smoothstep(0.0, 0.3, front))); }',
            'varying vec4 c; void main() { float a = c.a * smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(c.rgb * a, a); }');
        marks = program('attribute vec3 p; attribute float k; uniform float size; varying float a;' + VIEW + 'void main() {' + PLACE +
            'gl_PointSize = k * size; a = fade * smoothstep(0.0, 0.12, front); }',
            'varying float a; void main() { float r = length(gl_PointCoord - 0.5); float o = a * smoothstep(0.5, 0.40, r);' +
            'gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.20), vec3(0.20, 0.07, 0.0), smoothstep(0.34, 0.42, r) * 0.8) * o, o); }');
        lines = program('attribute vec3 p; varying float f;' + VIEW + 'void main() {' + PLACE + 'f = front; }',
            'uniform vec4 color; uniform float fade; varying float f; void main() { float a = color.a * fade * smoothstep(0.0, 0.1, f); gl_FragColor = vec4(color.rgb * a, a); }');
    }
    function use(s, fade) {
        gl.useProgram(s.p);
        gl.uniform3fv(s.u.eye, eye); gl.uniform3fv(s.u.right, right); gl.uniform3fv(s.u.up, up); gl.uniform3fv(s.u.fwd, fwd);
        gl.uniform2f(s.u.lens, TAN * aspect, TAN);
        if (s.u.alt) gl.uniform1f(s.u.alt, alt);
        if (s.u.fade) gl.uniform1f(s.u.fade, fade);
    }
    function buffer(data) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
    function attribute(i, size, type, norm, stride, offset) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, norm, stride, offset); }

    var quad, dots = {}, coast = null, borders = null, routes = null, spots = null;
    function drawDots(d, fade) {
        if (!d || fade <= 0.01) return;
        use(earth, fade);
        gl.uniform1f(earth.u.size, Math.sqrt(4 * Math.PI / d.n) * 0.62 * H * dpr / (2 * TAN));
        gl.uniform1f(earth.u.most, 9 * dpr);
        gl.bindBuffer(gl.ARRAY_BUFFER, d.b);
        attribute(0, 3, gl.SHORT, true, 8, 0); attribute(1, 1, gl.UNSIGNED_BYTE, true, 8, 6);
        gl.drawArrays(gl.POINTS, 0, d.count);
    }
    function drawLines(l, r, g, b, a, fade) {
        if (!l || fade <= 0.01) return;
        use(lines, fade);
        gl.uniform4f(lines.u.color, r, g, b, a);
        gl.bindBuffer(gl.ARRAY_BUFFER, l.b);
        gl.disableVertexAttribArray(1); attribute(0, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.LINES, 0, l.count);
    }
    function draw() {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        use(body, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.disableVertexAttribArray(1); attribute(0, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        var close = dots.fine ? smooth((1.0 - alt) / 0.55) : 0;
        // Close in, the dots lie far apart; coasts and borders take over.
        drawDots(dots.coarse, 1 - close); drawDots(dots.fine, close * (0.22 + 0.78 * smooth((alt - 0.1) / 0.5)));
        var near = smooth((1.5 - alt) / 1.0);
        drawLines(coast, 0.55, 0.95, 0.78, 0.8, near); drawLines(borders, 0.45, 0.72, 0.66, 0.6, near);
        drawLines(routes, 1.0, 0.62, 0.20, 0.95, 1);
        if (!spots) return;
        use(marks, 1);
        gl.uniform1f(marks.u.size, dpr * (0.8 + 1.0 * Math.pow(clamp(1 - alt / 2.1, 0, 1), 2)));
        gl.bindBuffer(gl.ARRAY_BUFFER, spots.b);
        attribute(0, 3, gl.FLOAT, false, 16, 0); attribute(1, 1, gl.FLOAT, false, 16, 12);
        gl.drawArrays(gl.POINTS, 0, spots.count);
    }

    // ── Names, close in ──
    var labels = {};
    function writeNames() {
        var keep = {}, taken = [];
        if (alt < 0.07) for (var i = places.length - 1; i >= 0 && taken.length < 40; i--) {   // largest first
            var r = places[i], s = onScreen(r.at);
            if (!s) continue;
            var w = r.name.length * 7 + 16;
            if (taken.some(function (t) { return s[0] < t[0] + t[2] && s[0] + w > t[0] && Math.abs(s[1] - t[1]) < 18; })) continue;
            taken.push([s[0], s[1], w]);
            var e = labels[r.id];
            if (!e) { e = labels[r.id] = document.createElement('span'); e.textContent = r.name; names.append(e); }
            e.style.transform = 'translate(' + (s[0] + 11).toFixed(1) + 'px,' + (s[1] - 9).toFixed(1) + 'px)';
            keep[r.id] = true;
        }
        Object.keys(labels).forEach(function (id) { if (!keep[id]) { labels[id].remove(); delete labels[id]; } });
    }

    // ── Loop: runs only while the globe is in view and something moves ──
    function wake() { if (!running && visible && !lost) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
    function frame(now) {
        running = false;
        if (!visible || lost) return;
        var dt = Math.min(0.1, Math.max(0, now - last) / 1000), moving = spin; last = now;
        if (spin) lon = turn(lon - dt * 0.035);
        if (target) {
            var k = 1 - Math.exp(-(target.zoom ? 14 : 4.5) * dt);
            var next = alt * Math.pow(target.alt / alt, k), done = Math.abs(Math.log(target.alt / alt)) < 0.003;
            if (target.zoom) { camera(); setAlt(done ? target.alt : next, target.x, target.y); }
            else {
                var a = target.lat - lat, o = turn(target.lon - lon);
                done = done && Math.abs(a) + Math.abs(o) < alt * 0.002;
                alt = next; lat += a * k; lon = turn(lon + o * k);
            }
            if (done) target = null; else moving = true;
        } else if (Math.abs(glide[0]) + Math.abs(glide[1]) > 1) {
            drag(glide[0] * dt, glide[1] * dt); moving = true;
            var f = Math.exp(-5 * dt); glide = [glide[0] * f, glide[1] * f];
        }
        camera();
        if (alt < 1.6) loadCloseUp();
        draw(); writeNames();
        if (moving) { running = true; requestAnimationFrame(frame); }
    }
    function drag(dx, dy) {
        var rate = Math.min(0.006, 2 * TAN * alt / H);
        moveTo(lat + dy * rate, lon - dx * rate / Math.max(0.2, Math.cos(lat)));
    }
    function resize() {
        W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; dpr = Math.min(devicePixelRatio || 1, 2); aspect = W / H;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        wake();
    }

    // ── Data ──
    function json(url) { return fetch(url).then(function (r) { if (!r.ok) throw Error(url + ' ' + r.status); return r.json(); }); }
    /** Evenly spread points (a golden spiral), built in slices so that the page stays usable. */
    function loadDots(name, url) {
        return json(url).then(function (d) {
            var bits = Uint8Array.from(atob(d.land), function (c) { return c.charCodeAt(0); }), n = d.n;
            var out = new ArrayBuffer(n * 8), xyz = new Int16Array(out), kind = new Uint8Array(out), count = 0, i = 0, golden = Math.PI * (3 - Math.sqrt(5));
            return new Promise(function (ready) {
                (function slice() {
                    for (var end = Math.min(n, i + 60000); i < end; i++) {
                        var land = bits[i >> 3] >> (i & 7) & 1;
                        if (!land && i % 3) continue;   // a thinner sea, so that the land stands out
                        var y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * golden % (2 * Math.PI), o = count * 4;
                        xyz[o] = r * Math.sin(a) * 32767; xyz[o + 1] = y * 32767; xyz[o + 2] = r * Math.cos(a) * 32767;
                        kind[count * 8 + 6] = land ? 255 : 0;
                        count++;
                    }
                    if (i < n) return setTimeout(slice, 0);
                    dots[name] = { n: n, count: count, data: new Uint8Array(out, 0, count * 8).slice() };
                    dots[name].b = buffer(dots[name].data);
                    ready(); wake();
                })();
            });
        });
    }
    function strokes(list) {
        var v = [];
        list.forEach(function (l) {
            var x = l[0], y = l[1], a = point(y / 100 * RAD, x / 100 * RAD);
            for (var i = 2; i < l.length; i += 2) {
                x += l[i]; y += l[i + 1];
                var b = point(y / 100 * RAD, x / 100 * RAD);
                v.push(a[0], a[1], a[2], b[0], b[1], b[2]); a = b;
            }
        });
        var data = new Float32Array(v);
        return { data: data, count: v.length / 3, b: buffer(data) };
    }
    var closeUp = false;
    function loadCloseUp() {
        if (closeUp) return;
        closeUp = true;
        json('/ski-globe/lines.json').then(function (d) { coast = strokes(d.coast); borders = strokes(d.borders); wake(); }).catch(function () { });
        loadDots('fine', '/ski-globe/land-fine.json').catch(function () { });
    }
    /** An encoded polyline (5 decimals) in the form that strokes() reads: [lon, lat, then the steps], in 1/100 degree. */
    function decode(text) {
        var out = [], i = 0;
        while (i < text.length) {
            var pair = [0, 0].map(function () {
                var v = 0, shift = 0, c;
                do { c = text.charCodeAt(i++) - 63; v += (c & 31) * Math.pow(2, shift); shift += 5; } while (c >= 32);
                return (v % 2 ? -(v + 1) / 2 : v / 2) / 1000;
            });
            out.push(pair[1], pair[0]);
        }
        return out;
    }
    function setRoutes() {
        if (routes) gl.deleteBuffer(routes.b);
        var list = [];
        places.forEach(function (r) { (r.lines || []).forEach(function (l) { list.push(decode(l)); }); });
        routes = list.length ? strokes(list) : null;
    }
    function setSpots() {
        var v = new Float32Array(places.length * 4);
        places.forEach(function (r, i) { v.set(r.at, i * 4); v[i * 4 + 3] = r.dot; });
        if (spots) gl.deleteBuffer(spots.b);
        spots = { count: places.length, b: buffer(v) };
    }

    // The places in the list, from places.js. A search or filter turns the globe there.
    var wasFiltered = false;
    document.addEventListener('places-shown', function (e) {
        places = e.detail.shown.map(function (r) {
            r.at = r.at || point(r.lat * RAD, r.lon * RAD);
            r.dot = r.dot || 9;
            return r;
        }).sort(function (a, b) { return a.weight - b.weight; });   // the largest on top
        setSpots(); setRoutes();
        if (e.detail.filtered && places.length) {
            var c = [0, 0, 0], far = 0;
            places.forEach(function (r) { c[0] += r.at[0]; c[1] += r.at[1]; c[2] += r.at[2]; });
            var n = Math.sqrt(dot(c, c)) || 1; c = [c[0] / n, c[1] / n, c[2] / n];
            places.forEach(function (r) { far = Math.max(far, Math.acos(clamp(dot(c, r.at), -1, 1))); });
            flyTo(Math.asin(c[1]), Math.atan2(c[0], c[2]), clamp(far * 3.3 / Math.min(1, aspect), 0.03, FAR));
        } else if (wasFiltered && !e.detail.filtered) flyTo(40 * RAD, lon, FAR);
        wasFiltered = e.detail.filtered;
        wake();
    });

    // ── Mouse, touch and keys ──
    var fingers = {}, pressed = null, pinch = null, lastMove = 0;
    function at(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function pick(p, reach) {
        var best = null, near = reach, crowd = 0;
        places.forEach(function (r) {
            var s = onScreen(r.at), d = s ? Math.hypot(s[0] - p[0], s[1] - p[1]) : 1e9;
            if (d < reach) crowd++;
            if (d <= near) { near = d; best = r; }
        });
        return best && { place: best, crowd: crowd };
    }
    function showTip(r, p) {
        tip.hidden = !r;
        canvas.classList.toggle('hit', !!r);
        if (!r) return;
        var s = document.createElement('small');
        s.textContent = r.facts;
        tip.replaceChildren(r.name, s);
        tip.style.transform = 'translate(' + clamp(p[0] + 14, 0, Math.max(0, W - tip.offsetWidth - 6)) + 'px,' + clamp(p[1] - tip.offsetHeight - 8, 6, H) + 'px)';
    }
    function hands() { return Object.keys(fingers).map(function (k) { return fingers[k]; }); }
    canvas.addEventListener('pointerdown', function (e) {
        var p = at(e);
        fingers[e.pointerId] = p; canvas.setPointerCapture(e.pointerId);
        spin = false; target = null; glide = [0, 0]; showTip(null);
        pressed = hands().length === 1 ? { p: p, moved: false } : null;
        pinch = null; lastMove = e.timeStamp;
    });
    canvas.addEventListener('pointermove', function (e) {
        var p = at(e), before = fingers[e.pointerId];
        if (!before) {
            if (e.pointerType === 'mouse') { var hit = pick(p, 12); showTip(hit && hit.place, p); }
            return;
        }
        fingers[e.pointerId] = p;
        var h = hands();
        if (h.length > 1) {
            var mid = [(h[0][0] + h[1][0]) / 2, (h[0][1] + h[1][1]) / 2], wide = Math.hypot(h[0][0] - h[1][0], h[0][1] - h[1][1]) || 1;
            if (pinch) { drag(mid[0] - pinch.mid[0], mid[1] - pinch.mid[1]); setAlt(alt * pinch.wide / wide, mid[0], mid[1]); }
            pinch = { mid: mid, wide: wide };
        } else {
            if (pressed && !pressed.moved && Math.hypot(p[0] - pressed.p[0], p[1] - pressed.p[1]) < 5) return;
            if (pressed) pressed.moved = true;
            canvas.classList.add('drag');
            var dx = p[0] - before[0], dy = p[1] - before[1], dt = Math.max(8, e.timeStamp - lastMove) / 1000;
            drag(dx, dy);
            glide = calm ? [0, 0] : [clamp(dx / dt, -1500, 1500), clamp(dy / dt, -1500, 1500)];
            lastMove = e.timeStamp;
        }
        wake();
    });
    function release(e) {
        delete fingers[e.pointerId]; pinch = null;
        canvas.classList.remove('drag');
        if (e.timeStamp - lastMove > 80) glide = [0, 0];
        wake();
    }
    canvas.addEventListener('pointerup', function (e) {
        var tap = pressed && !pressed.moved, touch = e.pointerType !== 'mouse';
        release(e); pressed = null;
        if (!tap) return;
        // Not every phone browser gives the canvas the focus on a tap.
        setTimeout(function () {
            if (!document.getElementById('pl-box').open && document.activeElement !== canvas) canvas.focus({ preventScroll: true, focusVisible: false });
        }, 60);
        var p = at(e), hit = pick(p, touch ? 20 : 12);
        if (!hit) return;
        // Many dots under one finger: go closer first.
        if (touch && hit.crowd > 4 && alt > 0.02) zoom(0.3, p[0], p[1]);
        else location.hash = hit.place.hash;
    });
    canvas.addEventListener('pointercancel', function (e) { pressed = null; release(e); glide = [0, 0]; });
    canvas.addEventListener('pointerleave', function (e) {
        showTip(null);
        // The wheel scrolls the page again once the mouse has left the globe.
        if (e.pointerType === 'mouse' && !fingers[e.pointerId]) canvas.blur();
    });
    // The wheel zooms after a click on the globe (or with Ctrl); before that it scrolls the page.
    var hintTimer;
    canvas.addEventListener('wheel', function (e) {
        if (document.activeElement !== canvas && !e.ctrlKey && !e.metaKey) {
            hint.classList.add('on'); clearTimeout(hintTimer);
            hintTimer = setTimeout(function () { hint.classList.remove('on'); }, 1400);
            return;
        }
        e.preventDefault();
        hint.classList.remove('on');
        var px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey && Math.abs(e.deltaY) < 50 ? 6 : 1), p = at(e);
        zoom(Math.exp(clamp(px, -300, 300) * 0.0022), p[0], p[1]);
        showTip(null);
    }, { passive: false });
    canvas.addEventListener('keydown', function (e) {
        var step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (step) { spin = false; target = null; drag(step[0], step[1]); wake(); }
        else if (e.key === '+' || e.key === '=') zoom(0.5);
        else if (e.key === '-') zoom(2);
        else return;
        e.preventDefault();
    });
    document.getElementById('pl-globe-in').addEventListener('click', function () { zoom(0.45); });
    document.getElementById('pl-globe-out').addEventListener('click', function () { zoom(2.2); });
    document.getElementById('pl-globe-all').addEventListener('click', function () { flyTo(40 * RAD, lon, FAR); });

    // ── Start, and again after the browser took the graphics away ──
    var lost = false;
    function start() {
        shaders();
        quad = buffer(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]));
        Object.keys(dots).forEach(function (k) { dots[k].b = buffer(dots[k].data); });
        [coast, borders, routes].forEach(function (l) { if (l) l.b = buffer(l.data); });
        spots = null; setSpots();
    }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', function () { lost = false; start(); wake(); });
    start(); camera(); resize();
    new ResizeObserver(resize).observe(canvas);
    var begun = false;
    new IntersectionObserver(function (e) {
        visible = e[e.length - 1].isIntersecting;
        if (!visible) return canvas.blur();
        if (!begun) { begun = true; loadDots('coarse', '/ski-globe/land.json').catch(function () { }); }
        wake();
    }).observe(canvas);
})();
