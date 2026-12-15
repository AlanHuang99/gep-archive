// Exploration section of the GEP site. Reads data/hours.json and data/paths.json (written daily by `gep site`, src/gep/explore.py) and
// draws every view as inline SVG with HTML axes, a hover and keyboard readout, and a table or CSV download.
(function () {
  "use strict";
  var SVGNS = "http://www.w3.org/2000/svg";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var STATUS = ["ok", "degraded", "partial", "not published"];
  var HOUR = 3600e3;
  var tip = null;

  // ---------- small helpers ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function svg(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function num(n) { return n === null || n === undefined ? "–" : Math.round(n).toLocaleString("en-US"); }
  function pct(x, d) { return x === null || x === undefined ? "–" : (100 * x).toFixed(d) + "%"; }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function compact(n) {
    if (n === null || n === undefined) return "–";
    var a = Math.abs(n);
    if (a >= 999500) { var s = (n / 1e6).toFixed(1); return (s.slice(-2) === ".0" ? s.slice(0, -2) : s) + "M"; }
    if (a >= 1000) return Math.round(n / 1e3) + "K";
    return String(Math.round(n));
  }
  function dur(s) {
    if (s === null || s === undefined) return "–";
    if (s < 90) return Math.round(s) + " s";
    if (s < 5400) return (s / 60).toFixed(s < 600 ? 1 : 0) + " min";
    if (s < 172800) return (s / 3600).toFixed(s < 36000 ? 1 : 0) + " h";
    return (s / 86400).toFixed(s < 864000 ? 1 : 0) + " days";
  }
  function dateText(d) { return DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
  function hourText(d) { return dateText(d) + ", " + two(d.getUTCHours()) + ":00 UTC"; }
  function iso(d) { return d.toISOString().slice(0, 13) + ":00:00Z"; }
  function median(v) {
    var a = v.filter(function (x) { return x !== null && x !== undefined; }).sort(function (x, y) { return x - y; });
    if (!a.length) return null;
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function sum(v) { var s = 0; v.forEach(function (x) { if (x) s += x; }); return s; }

  function showTip(lines, x, y) {
    if (!tip) { tip = el("div", "tip"); tip.setAttribute("role", "status"); document.body.appendChild(tip); }
    tip.replaceChildren();
    lines.forEach(function (l, k) {
      var row = el(k === 0 ? "b" : "div", k === 0 ? "" : "tip-row");
      if (l.key) { var key = el("i", "tip-key " + l.key); row.appendChild(key); }
      row.appendChild(document.createTextNode(l.text));
      tip.appendChild(row);
    });
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var left = Math.min(x + 14, window.innerWidth - w - 8), top = y + 16;
    if (top + h > window.innerHeight - 8) top = y - h - 12;
    tip.style.left = Math.max(8, left) + "px";
    tip.style.top = Math.max(8, top) + "px";
  }
  function hideTip() { if (tip) tip.hidden = true; }

  function download(name, rows) {
    var text = rows.map(function (r) {
      return r.map(function (v) {
        if (v === null || v === undefined) return "";
        var s = String(v);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(",");
    }).join("\n") + "\n";
    var a = el("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  function monthTicks(days, asPoints) {
    // label the first day of each month (and the start, if the first month boundary is 12 or more days away)
    var out = [], n = days.length, span = asPoints ? Math.max(1, n - 1) : n;
    days.forEach(function (d, i) {
      var dt = new Date(d + "T00:00:00Z");
      var first = i === 0 && (new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1)) - dt) >= 12 * 864e5;
      if (dt.getUTCDate() === 1 || first) {
        var label = MONTHS[dt.getUTCMonth()] + (out.length === 0 || dt.getUTCMonth() === 0 ? " " + dt.getUTCFullYear() : "");
        out.push([100 * i / span, label]);
      }
    });
    return out;
  }
  function xAxis(ticks) {
    var ax = el("div", "axis-x");
    ax.setAttribute("aria-hidden", "true");
    ticks.forEach(function (t) { var s = el("span", null, t[1]); s.style.left = t[0].toFixed(3) + "%"; ax.appendChild(s); });
    return ax;
  }

  // ---------- data shaping ----------
  function prepare(H) {
    var t0 = Date.parse(H.first_hour), h0 = new Date(t0).getUTCHours();
    var n = H.n, ndays = Math.floor((h0 + n - 1) / 24) + 1;
    var dayStart = t0 - h0 * HOUR;
    var days = [], byDay = [];
    for (var d = 0; d < ndays; d++) { days.push(new Date(dayStart + d * 24 * HOUR).toISOString().slice(0, 10)); byDay.push([]); }
    for (var i = 0; i < n; i++) byDay[Math.floor((h0 + i) / 24)].push(i);
    H.t0 = t0; H.h0 = h0; H.ndays = ndays; H.days = days; H.byDay = byDay;
    H.time = function (i) { return new Date(t0 + i * HOUR); };
    H.good = function (i) { return H.status[i] < 2; };  // ok or degraded; partial (2) and not published (3) are not complete
    // daily mean per hour over hours with complete data
    H.dailyMean = function (col) {
      return byDay.map(function (ix) {
        var g = ix.filter(H.good);
        return g.length ? sum(g.map(function (i) { return col[i]; })) / g.length : null;
      });
    };
    H.dailyMedian = function (col) {
      return byDay.map(function (ix) { var g = ix.filter(H.good); return g.length ? median(g.map(function (i) { return col[i]; })) : null; });
    };
    // complete days: all 24 hours present and none partial
    H.completeDay = byDay.map(function (ix) { return ix.length === 24 && ix.every(H.good); });
    return H;
  }

  // ---------- generic line chart ----------
  // spec: {title, days, series: [{name, key, cls, values, fmt}], y: {min, max, ticks: [[v, label]], log}, ref: {value, label},
  //        note, unit, csv}
  function lineChart(fig, spec) {
    fig.replaceChildren();
    var n = spec.days.length, W = 1000, Hh = 230;
    var y = spec.y;
    function yPos(v) {
      if (y.log) { var lv = Math.log10(Math.max(v, y.min)); return Hh - (lv - Math.log10(y.min)) / (Math.log10(y.max) - Math.log10(y.min)) * Hh; }
      return Hh - (v - y.min) / (y.max - y.min) * Hh;
    }
    function xPos(i) { return n > 1 ? i / (n - 1) * W : W / 2; }
    fig.appendChild(el("p", "chart-title", spec.title));
    var legend = el("div", "legend");
    spec.series.forEach(function (s) {
      var it = el("span", "legend-item"); it.appendChild(el("i", "key " + s.key)); it.appendChild(document.createTextNode(s.name)); legend.appendChild(it);
    });
    if (spec.ref) { var it = el("span", "legend-item"); it.appendChild(el("i", "key key-ref")); it.appendChild(document.createTextNode(spec.ref.legend || spec.ref.label)); legend.appendChild(it); }
    if (spec.series.length > 1 || spec.ref) fig.appendChild(legend);
    var body = el("div", "chart-body");
    var ay = el("div", "axis-y axis-y-pct"); ay.setAttribute("aria-hidden", "true");
    y.ticks.forEach(function (t) { var s = el("span", null, t[1]); s.style.top = (100 * yPos(t[0]) / Hh).toFixed(2) + "%"; ay.appendChild(s); });
    var plot = el("div", "plot"); plot.tabIndex = 0; plot.setAttribute("role", "img"); plot.setAttribute("aria-label", spec.title);
    var sv = svg("svg", { viewBox: "0 0 " + W + " " + Hh, preserveAspectRatio: "none" });
    y.ticks.forEach(function (t) { var yy = yPos(t[0]); sv.appendChild(svg("line", { x1: 0, x2: W, y1: yy, y2: yy, "class": "gridline" })); });
    if (spec.ref) { var ry = yPos(spec.ref.value); sv.appendChild(svg("line", { x1: 0, x2: W, y1: ry, y2: ry, "class": "ref-line" })); }
    spec.series.forEach(function (s) {
      var d = "", pen = false;
      s.values.forEach(function (v, i) {
        if (v === null || v === undefined || (y.log && v <= 0)) { pen = false; return; }
        d += (pen ? "L" : "M") + xPos(i).toFixed(2) + " " + yPos(v).toFixed(2);
        pen = true;
      });
      sv.appendChild(svg("path", { d: d, "class": "line " + s.cls }));
    });
    plot.appendChild(sv);
    if (spec.ref) { var rl = el("span", "ref-label", spec.ref.label); rl.style.top = (100 * yPos(spec.ref.value) / Hh) + "%"; plot.appendChild(rl); }
    // end labels with the last value of each series, nudged apart
    var ends = el("div", "end-labels"), placed = [];
    spec.series.forEach(function (s) {
      var k = s.values.length - 1; while (k >= 0 && (s.values[k] === null || s.values[k] === undefined)) k--;
      if (k < 0) return;
      var top = 100 * yPos(s.values[k]) / Hh;
      placed.forEach(function (p) { if (Math.abs(p - top) < 9) top = p + (top >= p ? 9 : -9); });
      placed.push(top);
      var lab = el("span", "end-label", s.fmt(s.values[k])); lab.style.top = top + "%"; ends.appendChild(lab);
    });
    plot.appendChild(ends);
    var cross = el("div", "crosshair"); plot.appendChild(cross);
    body.appendChild(ay); body.appendChild(plot); fig.appendChild(body);
    var axWrap = el("div", "axis-x-wrap"); axWrap.appendChild(xAxis(monthTicks(spec.days, true))); fig.appendChild(axWrap);
    if (spec.note) fig.appendChild(el("p", "chart-note", spec.note));
    // values table
    var det = el("details", "chart-table"); det.appendChild(el("summary", null, "Show the values"));
    var tw = el("div", "table"), tb = el("table", "dense"), head = el("tr");
    head.appendChild(el("th", null, "Day"));
    spec.series.forEach(function (s) { head.appendChild(el("th", "num", s.name)); });
    var thead = el("thead"); thead.appendChild(head); tb.appendChild(thead);
    var tbody = el("tbody");
    spec.days.forEach(function (d, i) {
      var tr = el("tr"); tr.appendChild(el("td", null, d));
      spec.series.forEach(function (s) { tr.appendChild(el("td", "num", s.values[i] === null ? "–" : s.fmt(s.values[i]))); });
      tbody.appendChild(tr);
    });
    tb.appendChild(tbody); tw.appendChild(tb); det.appendChild(tw);
    var b = el("button", "dl", "Download (CSV)"); b.type = "button";
    b.addEventListener("click", function () {
      var rows = [["day"].concat(spec.series.map(function (s) { return s.csv || s.name; }))];
      spec.days.forEach(function (d, i) { rows.push([d].concat(spec.series.map(function (s) { return s.values[i]; }))); });
      download(spec.csv, rows);
    });
    det.appendChild(b);
    fig.appendChild(det);
    // hover and keys
    var cur = null;
    function place(i, x, yy) {
      cur = i;
      cross.style.display = "block";
      cross.style.left = (n > 1 ? 100 * i / (n - 1) : 50) + "%";
      if (x === undefined) { var r = cross.getBoundingClientRect(); x = r.left; yy = r.top + r.height / 3; }
      var lines = [{ text: dateText(new Date(spec.days[i] + "T00:00:00Z")) }];
      spec.series.forEach(function (s) { lines.push({ text: (s.values[i] === null || s.values[i] === undefined ? "no value" : s.fmt(s.values[i])) + " " + (s.tipName || s.name), key: s.key }); });
      if (spec.tipExtra) spec.tipExtra(i).forEach(function (t) { lines.push({ text: t }); });
      showTip(lines, x, yy);
    }
    function clear() { cross.style.display = "none"; hideTip(); }
    plot.addEventListener("pointermove", function (ev) {
      var r = plot.getBoundingClientRect();
      place(Math.max(0, Math.min(n - 1, Math.round((ev.clientX - r.left) / r.width * (n - 1)))), ev.clientX, ev.clientY);
    });
    plot.addEventListener("pointerleave", clear);
    plot.addEventListener("blur", clear);
    plot.addEventListener("focus", function () { place(cur === null ? n - 1 : cur); });
    plot.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { clear(); return; }
      var d = ev.key === "ArrowLeft" ? -1 : ev.key === "ArrowRight" ? 1 : 0;
      if (!d || cur === null) return;
      ev.preventDefault();
      place(Math.max(0, Math.min(n - 1, cur + d)));
    });
  }

  function niceMax(v) {
    var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    var step = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10;
    return step * p;
  }
  function linTicks(max, fmt, count) {
    // five steps when max/5 is 1, 2 or 5 times a power of ten (0, 5K, 10K, ... 25K), else four
    var step5 = max / 5, mant = step5 / Math.pow(10, Math.floor(Math.log10(step5)));
    var out = [], k = count || ([1, 2, 5].some(function (m) { return Math.abs(mant - m) < 1e-9; }) ? 5 : 4);
    for (var i = 0; i <= k; i++) out.push([max * i / k, fmt(max * i / k)]);
    return out;
  }

  // ---------- 1. hour explorer ----------
  var MEASURES = {
    events: { label: "events recorded", get: function (H, i) { return H.events[i]; }, fmt: num, kind: "q" },
    git: { label: "Push, Create and Delete events", get: function (H, i) { return H.git[i]; }, fmt: num, kind: "q" },
    other: { label: "events of all other types", get: function (H, i) { return H.other[i]; }, fmt: num, kind: "q" },
    type: { label: "events of the chosen type", get: function (H, i, k) { return H.by_type[k][i]; }, fmt: num, kind: "q" },
    exp_git: { label: "of Push, Create and Delete events shown by the feed (estimate)", get: function (H, i) { return H.exp_git[i]; }, fmt: function (v) { return pct(v, 1); }, kind: "q" },
    missed: { label: "of shown events missed (estimate)", get: function (H, i) { var m = (H.missed_git[i] || 0) + (H.missed_other[i] || 0), e = H.events[i]; return e + m > 0 ? m / (e + m) : 0; }, fmt: function (v) { return v === 0 ? "none" : pct(v, v < 0.001 ? 3 : 2); }, kind: "loss" },
    lag_p50: { label: "median arrival lag", get: function (H, i) { return H.lag_p50[i]; }, fmt: dur, kind: "q" },
    both: { label: "of events seen by both collectors", get: function (H, i) { var t = (H.a_only[i] || 0) + (H.b_only[i] || 0) + (H.both[i] || 0); return t ? H.both[i] / t : null; }, fmt: function (v) { return pct(v, 2); }, kind: "q" }
  };
  var LOSS_EDGES = [0.0001, 0.001, 0.01];

  function hourExplorer(H) {
    var plot = document.getElementById("grid-plot"), sel = document.getElementById("measure"), tsel = document.getElementById("type");
    var tpick = document.getElementById("type-pick");
    H.types.forEach(function (t, k) { var o = el("option", null, t); o.value = k; tsel.appendChild(o); });
    var ay = document.getElementById("grid-y");
    [[0, "00:00"], [6, "06:00"], [12, "12:00"], [18, "18:00"], [24, "24:00"]].forEach(function (t) {
      var s = el("span", null, t[1]); s.style.top = (100 * t[0] / 24) + "%"; ay.appendChild(s);
    });
    var gx = document.getElementById("grid-x");
    gx.replaceWith(xAxis(monthTicks(H.days, false)));
    var cols = H.ndays, rows = 24, cellOf = [];  // grid cell -> hour index
    for (var i = 0; i < H.n; i++) cellOf[H.h0 + i] = i;
    var box = el("div", "cell-focus"), pick = el("div", "cell-picked");
    var cur = null, picked = null, values = [], m = null, typeK = 0;

    function shade(v, edges, kind) {
      if (kind === "loss") { if (!v) return "l0"; for (var k = 0; k < LOSS_EDGES.length; k++) if (v < LOSS_EDGES[k]) return "l" + (k + 1); return "l4"; }
      var k2 = 0; while (k2 < edges.length && v > edges[k2]) k2++;
      return "s" + (k2 + 1);
    }
    function draw() {
      var key = sel.value; m = MEASURES[key]; typeK = +tsel.value; tpick.hidden = key !== "type";
      values = [];
      for (var i = 0; i < H.n; i++) values.push(H.good(i) ? m.get(H, i, typeK) : null);
      var good = values.filter(function (v) { return v !== null && v !== undefined; }).sort(function (a, b) { return a - b; });
      var edges = [];
      if (m.kind === "q") for (var q = 1; q < 8; q++) edges.push(good[Math.min(good.length - 1, Math.floor(q * good.length / 8))]);
      var paths = {};
      for (var c = 0; c < H.n; c++) {
        var g = H.h0 + c, x = Math.floor(g / 24), y = g % 24, v = values[c];
        var cls = !H.good(c) ? "na" : (v === null || v === undefined ? "na" : shade(v, edges, m.kind));
        (paths[cls] = paths[cls] || []).push("M" + x + " " + y + "h1v1h-1z");
      }
      var sv = svg("svg", { viewBox: "0 0 " + cols + " " + rows, preserveAspectRatio: "none" });
      var defs = svg("defs", {}), pat = svg("pattern", { id: "hatch-x", patternUnits: "userSpaceOnUse", width: 0.5, height: 0.5, patternTransform: "rotate(45)" });
      pat.appendChild(svg("rect", { width: 0.5, height: 0.5, "class": "hatch-bg" })); pat.appendChild(svg("line", { x1: 0, y1: 0, x2: 0, y2: 0.5, "class": "hatch-line" }));
      defs.appendChild(pat); sv.appendChild(defs);
      Object.keys(paths).sort().forEach(function (cls) {
        var p = svg("path", { "class": cls, d: paths[cls].join("") });
        if (cls === "na") p.setAttribute("fill", "url(#hatch-x)");
        sv.appendChild(p);
      });
      plot.replaceChildren(sv, box, pick);
      // legend
      var lg = document.getElementById("grid-legend"); lg.replaceChildren();
      var sc = el("span", "legend-scale");
      if (m.kind === "loss") {
        sc.appendChild(el("span", "legend-title", "Estimated missed share"));
        [["l0", "none"], ["l1", "under 0.01%"], ["l2", "under 0.1%"], ["l3", "under 1%"], ["l4", "1% or more"]].forEach(function (s) {
          var it = el("span", "legend-item"); it.appendChild(el("i", "sw " + s[0])); it.appendChild(document.createTextNode(s[1])); sc.appendChild(it);
        });
      } else {
        sc.appendChild(el("span", "legend-title", "Eighths of the hours, low to high:"));
        sc.appendChild(el("span", null, m.fmt(good[0])));
        for (var s = 1; s <= 8; s++) sc.appendChild(el("i", "sw s" + s));
        sc.appendChild(el("span", null, m.fmt(good[good.length - 1])));
      }
      lg.appendChild(sc);
      var na = el("span", "legend-item"); na.appendChild(el("i", "sw na")); na.appendChild(document.createTextNode("hour without complete data")); lg.appendChild(na);
      var what = key === "type" ? "events of type " + H.types[typeK] : m.label;
      document.getElementById("grid-caption").textContent = "Each cell is one hour, shaded by " + what + (m.kind === "q" ? ", in eight steps that each hold an eighth of the hours with complete data" : "") + ". Hatched cells are hours without complete data (partial hours).";
      if (picked !== null) markPick(picked);
    }
    function lines(i) {
      var t = H.time(i), v = values[i], st = STATUS[H.status[i]];
      var out = [{ text: hourText(t) }];
      if (H.status[i] === 3) { out.push({ text: "not published" }); return out; }
      if (!H.good(i)) { out.push({ text: num(H.events[i]) + " events; hour without complete data" }); return out; }
      var lab = sel.value === "type" ? H.types[typeK] + " events" : m.label;
      out.push({ text: m.fmt(v) + " " + lab });
      out.push({ text: num(H.events[i]) + " events, status " + st });
      return out;
    }
    function placeBox(target, c) {
      var g = H.h0 + c;
      target.style.display = "block";
      target.style.left = (100 * Math.floor(g / 24) / cols) + "%";
      target.style.top = (100 * (g % 24) / rows) + "%";
      target.style.width = (100 / cols) + "%";
      target.style.height = (100 / rows) + "%";
    }
    function place(i, x, y) {
      cur = i; placeBox(box, i);
      if (x === undefined) { var r = box.getBoundingClientRect(); x = r.right; y = r.bottom; }
      showTip(lines(i), x, y);
    }
    function clear() { box.style.display = "none"; hideTip(); }
    function markPick(i) { picked = i; placeBox(pick, i); detail(H, i); }
    function at(ev) {
      var r = plot.getBoundingClientRect();
      var cx = Math.floor((ev.clientX - r.left) / r.width * cols), cy = Math.floor((ev.clientY - r.top) / r.height * rows);
      if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return null;
      var i = cellOf[cx * 24 + cy];
      return i === undefined ? null : i;
    }
    plot.addEventListener("pointermove", function (ev) { var i = at(ev); if (i === null) clear(); else place(i, ev.clientX, ev.clientY); });
    plot.addEventListener("pointerleave", clear);
    plot.addEventListener("click", function (ev) { var i = at(ev); if (i !== null) markPick(i); });
    plot.addEventListener("blur", clear);
    plot.addEventListener("focus", function () { place(cur === null ? H.n - 1 : cur); });
    plot.addEventListener("keydown", function (ev) {
      if (cur === null) return;
      if (ev.key === "Escape") { clear(); return; }
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); markPick(cur); return; }
      var moves = { ArrowLeft: -24, ArrowRight: 24, ArrowUp: -1, ArrowDown: 1 };
      var d = moves[ev.key];
      if (!d) return;
      ev.preventDefault();
      var j = cur + d;
      if (j >= 0 && j < H.n) place(j);
    });
    sel.addEventListener("change", draw);
    tsel.addEventListener("change", draw);
    draw();
    markPick(H.n - 1);
  }

  function detail(H, i) {
    var box = document.getElementById("detail"); box.replaceChildren();
    var t = H.time(i), st = STATUS[H.status[i]];
    if (H.status[i] === 3) {
      box.appendChild(el("h3", null, hourText(t)));
      box.appendChild(el("p", "note", "This hour has no published version yet."));
      return;
    }
    var hd = el("h3"); hd.appendChild(document.createTextNode(hourText(t) + " ")); var sp = el("span", "status status-" + st, st); hd.appendChild(sp);
    box.appendChild(hd);
    var cols = el("div", "cols");
    function dl(pairs) {
      var d = el("dl");
      pairs.forEach(function (p) { d.appendChild(el("dt", null, p[0])); var dd = el("dd"); if (p[1] instanceof Node) dd.appendChild(p[1]); else dd.textContent = p[1]; d.appendChild(dd); });
      return d;
    }
    var reasons = H.reasons[i] || [];
    var obj = el("code", null, "gs://gep-archive/manifests/" + iso(t).slice(0, 10).replace(/-/g, "/") + "/" + H.object[i]);
    var c1 = el("div");
    c1.appendChild(dl([
      ["Version", "v" + H.version[i] + ", sealed by GEP " + H.gep_versions[H.gep_version[i]] + (H.sealed_after_s[i] !== null ? ", " + dur(H.sealed_after_s[i]) + " after the hour ended" : "")],
      ["Reasons", reasons.length ? reasons.join("; ") : "none"],
      ["Events", num(H.events[i]) + " (Push, Create, Delete " + num(H.git[i]) + "; other types " + num(H.other[i]) + ")"],
      ["Shown by the feed (est.)", pct(H.exp_git[i], 1) + " of Push, Create, Delete; " + pct(H.exp_other[i], 2) + " of other types"],
      ["Never shown (est.)", num(H.unexp_git[i]) + " Push, Create, Delete; " + num(H.unexp_other[i]) + " other"],
      ["Missed by GEP (est.)", num(H.missed_git[i]) + " Push, Create, Delete; " + num(H.missed_other[i]) + " other"],
      ["Capture rate (est.)", pct(H.capture[i], 3)],
      ["Arrival lag", "p50 " + dur(H.lag_p50[i]) + ", p90 " + dur(H.lag_p90[i]) + ", p99 " + dur(H.lag_p99[i])],
      ["Manifest", obj]
    ]));
    cols.appendChild(c1);
    var c2 = el("div");
    var tot = (H.a_only[i] || 0) + (H.b_only[i] || 0) + (H.both[i] || 0);
    c2.appendChild(dl([
      ["Seen by both collectors", num(H.both[i]) + (tot ? " (" + pct(H.both[i] / tot, 2) + ")" : "")],
      ["Only collector a", num(H.a_only[i])],
      ["Only collector b", num(H.b_only[i])],
      ["Requests a, b", num(H.req_a[i]) + ", " + num(H.req_b[i])],
      ["Failed requests a, b", num(H.err_a[i]) + ", " + num(H.err_b[i])],
      ["Lines written a, b", num(H.lines_a[i]) + ", " + num(H.lines_b[i])],
      ["Page 2 snapshots read", num(H.p2_seen[i]) + " of " + num(H.p2_exp[i])],
      ["Page 3 snapshots read", num(H.p3_seen[i]) + " of " + num(H.p3_exp[i])],
      ["Collectors missing", (H.pollers_missing[i] || []).join(", ") || "none"]
    ]));
    var tw = el("div", "table"), tb = el("table", "dense"), hr = el("tr");
    hr.appendChild(el("th", null, "Type")); hr.appendChild(el("th", "num", "Events")); hr.appendChild(el("th", "num", "Share"));
    var th = el("thead"); th.appendChild(hr); tb.appendChild(th);
    var body = el("tbody");
    H.types.map(function (ty, k) { return [ty, H.by_type[k][i]]; }).sort(function (a, b) { return b[1] - a[1]; }).forEach(function (r) {
      var tr = el("tr"); tr.appendChild(el("td", "path", r[0])); tr.appendChild(el("td", "num", num(r[1]))); tr.appendChild(el("td", "num", H.events[i] ? pct(r[1] / H.events[i], 1) : "–")); body.appendChild(tr);
    });
    tb.appendChild(body); tw.appendChild(tb); c2.appendChild(tw);
    cols.appendChild(c2);
    box.appendChild(cols);
  }

  // ---------- 2. sequences ----------
  function sequences(H) {
    var git = H.dailyMean(H.git), other = H.dailyMean(H.other);
    var CEIL = 360000;
    var max = niceMax(Math.max(CEIL * 1.08, Math.max.apply(null, other.filter(Number.isFinite))));
    lineChart(document.getElementById("seq-chart"), {
      title: "Mean events recorded per hour, by id sequence, per day",
      days: H.days,
      series: [
        { name: "Push, Create and Delete", tipName: "Push, Create, Delete per hour", key: "key-git", cls: "line-git", values: git, fmt: compact, csv: "git_per_hour" },
        { name: "All other types", tipName: "other types per hour", key: "key-other", cls: "line-other", values: other, fmt: compact, csv: "other_per_hour" }
      ],
      y: { min: 0, max: max, ticks: linTicks(max, compact, 4) },
      ref: { value: CEIL, label: "360K: 100 events × 3,600 snapshots", legend: "Page 1 at one snapshot a second, 100 events each" },
      note: "The dashed line is 100 events per page-1 snapshot times 3,600 one-second snapshots an hour. The manifests' expected page-1 snapshot counts are not used for it: since 29 September 2026 about half of page-1 answers carry labels from a second clock (method page), which inflates those counts. Hours without complete data are left out of the means.",
      csv: "gep_sequences_per_day.csv"
    });
  }

  // ---------- 3. small multiples ----------
  function multiples(H) {
    var box = document.getElementById("multiples"); box.replaceChildren();
    var complete = H.days.map(function (d, k) { return H.completeDay[k] ? k : -1; }).filter(function (k) { return k >= 0; });
    var firstWeek = complete.slice(0, 7), lastWeek = complete.slice(-7);
    H.typeDaily = [];
    H.types.forEach(function (ty, k) {
      var v = H.dailyMean(H.by_type[k]);
      H.typeDaily.push(v);
      var a = sum(firstWeek.map(function (d) { return v[d]; })) / firstWeek.length, b = sum(lastWeek.map(function (d) { return v[d]; })) / lastWeek.length;
      var ch = a > 0 ? b / a - 1 : null;
      var fig = el("figure", "mini chart");
      var head = el("div", "mini-head");
      head.appendChild(el("span", "mini-name", ty));
      head.appendChild(el("span", "mini-change", ch === null ? "" : (ch >= 0 ? "+" : "−") + Math.abs(100 * ch).toFixed(0) + "%"));
      fig.appendChild(head);
      var plot = el("div", "plot"); plot.tabIndex = 0; plot.setAttribute("role", "img");
      var max = Math.max.apply(null, v.filter(Number.isFinite)) * 1.05 || 1, n = v.length, W = 300, Hh = 70;
      plot.setAttribute("aria-label", ty + ": mean events per hour by day, up to " + compact(max));
      var sv = svg("svg", { viewBox: "0 0 " + W + " " + Hh, preserveAspectRatio: "none" });
      var d = "", area = "", pen = false, startX = null, lastX = 0;
      v.forEach(function (x, i) {
        var px = (i / (n - 1) * W).toFixed(2);
        if (x === null) { if (pen) { area += "L" + lastX + " " + Hh + "Z"; } pen = false; return; }
        var py = (Hh - x / max * Hh).toFixed(2);
        if (!pen) { area += "M" + px + " " + Hh + "L" + px + " " + py; startX = px; } else area += "L" + px + " " + py;
        d += (pen ? "L" : "M") + px + " " + py; pen = true; lastX = px;
      });
      if (pen) area += "L" + lastX + " " + Hh + "Z";
      sv.appendChild(svg("path", { d: area, "class": "area" }));
      sv.appendChild(svg("path", { d: d, "class": "line" }));
      plot.appendChild(sv);
      var cross = el("div", "crosshair"); plot.appendChild(cross);
      fig.appendChild(plot);
      var foot = el("div", "mini-foot");
      foot.appendChild(el("span", null, num(H.type_totals[k]) + " events"));
      foot.appendChild(el("span", null, "top " + compact(max / 1.05) + "/h"));
      fig.appendChild(foot);
      var cur = null;
      function place(i, x, y) {
        cur = i; cross.style.display = "block"; cross.style.left = (100 * i / (n - 1)) + "%";
        if (x === undefined) { var r = cross.getBoundingClientRect(); x = r.left; y = r.top; }
        showTip([{ text: ty }, { text: dateText(new Date(H.days[i] + "T00:00:00Z")) }, { text: (v[i] === null ? "no hours with complete data" : num(v[i]) + " events per hour") }], x, y);
      }
      function clear() { cross.style.display = "none"; hideTip(); }
      plot.addEventListener("pointermove", function (ev) { var r = plot.getBoundingClientRect(); place(Math.max(0, Math.min(n - 1, Math.round((ev.clientX - r.left) / r.width * (n - 1)))), ev.clientX, ev.clientY); });
      plot.addEventListener("pointerleave", clear);
      plot.addEventListener("blur", clear);
      plot.addEventListener("focus", function () { place(cur === null ? n - 1 : cur); });
      plot.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") { clear(); return; }
        var dd = ev.key === "ArrowLeft" ? -1 : ev.key === "ArrowRight" ? 1 : 0;
        if (!dd || cur === null) return; ev.preventDefault(); place(Math.max(0, Math.min(n - 1, cur + dd)));
      });
      box.appendChild(fig);
    });
  }

  // ---------- 4. arrival lag ----------
  function lag(H) {
    var q50 = H.dailyMedian(H.lag_p50), q90 = H.dailyMedian(H.lag_p90), q99 = H.dailyMedian(H.lag_p99);
    var T = [[6, "6 s"], [60, "1 min"], [600, "10 min"], [3600, "1 h"], [36000, "10 h"], [360000, "100 h"], [3600000, "1,000 h"]];
    var all = q50.concat(q90, q99).filter(Number.isFinite), dmin = Math.min.apply(null, all), dmax = Math.max.apply(null, all);
    var lo = T[0][0], hi = T[T.length - 1][0];
    T.forEach(function (t) { if (t[0] <= dmin) lo = t[0]; });
    for (var k = T.length - 1; k >= 0; k--) if (T[k][0] >= dmax) hi = T[k][0];
    var ticks = T.filter(function (t) { return t[0] >= lo && t[0] <= hi; });
    lineChart(document.getElementById("lag-chart"), {
      title: "Arrival lag of the events recorded, percentiles per hour, median per day (log scale)",
      days: H.days,
      series: [
        { name: "99th percentile", key: "key-q99", cls: "line-q99", values: q99, fmt: dur, csv: "lag_p99_s" },
        { name: "90th percentile", key: "key-q90", cls: "line-q90", values: q90, fmt: dur, csv: "lag_p90_s" },
        { name: "50th percentile", key: "key-q50", cls: "line-q50", values: q50, fmt: dur, csv: "lag_p50_s" }
      ],
      y: { min: lo, max: hi, log: true, ticks: ticks },
      note: "Lag is the time from an event's created_at to the response in which GEP first received it. The lags of an hour's events fall in two groups: events served about five minutes after they happen, and Push, Create and Delete events published in late batches (in the two hours checked by sequence, a median of 18 to 21 hours after they were created). The 50th percentile lands in whichever group holds more than half of the hour's events, so it moves between minutes and hours from day to day. The CSV gives the values in seconds.",
      csv: "gep_arrival_lag_per_day.csv"
    });
  }

  // ---------- 5. payload fields ----------
  function payloadPaths(H, P) {
    var tsel = document.getElementById("paths-type");
    P.types.forEach(function (t) { var o = el("option", null, t); o.value = t; if (t === "IssuesEvent") o.selected = true; tsel.appendChild(o); });
    function drawCount() {
      var t = tsel.value, v = P.paths_per_day[t], max = niceMax(Math.max.apply(null, v.filter(Number.isFinite)) * 1.1);
      lineChart(document.getElementById("paths-chart"), {
        title: "Distinct payload paths seen per day, " + t,
        days: P.days,
        series: [{ name: "payload paths", key: "key-git", cls: "line-one", values: v, fmt: num, csv: "paths" }],
        y: { min: 0, max: max, ticks: linTicks(max, num, 4) },
        note: "A path is a dotted field name under payload, with [] for array elements, up to eight levels deep. Days with fewer hours (the first day, 15 November) can show fewer paths.",
        csv: "gep_payload_paths_" + t + ".csv"
      });
    }
    var ssel = document.getElementById("shift-path");
    var shifts = P.shifts.map(function (s) {
      var v = s.share.filter(Number.isFinite);
      return { s: s, spread: Math.max.apply(null, v) - Math.min.apply(null, v) };
    }).sort(function (a, b) { return b.spread - a.spread; });
    shifts.forEach(function (x, k) { var o = el("option", null, x.s.type + "  " + x.s.path + "  (moved " + Math.round(100 * x.spread) + " points)"); o.value = k; ssel.appendChild(o); });
    var pref = shifts.findIndex(function (x) { return x.s.type === "IssuesEvent" && x.s.path === "payload.issue.issue_field_values"; });
    if (pref >= 0) ssel.value = pref;
    function drawShift() {
      var x = shifts[+ssel.value]; if (!x) return;
      lineChart(document.getElementById("shift-chart"), {
        title: "Share of " + x.s.type + " events that carry " + x.s.path + ", per complete day",
        days: P.days,
        series: [{ name: "share of events", key: "key-git", cls: "line-one", values: x.s.share, fmt: function (v) { return pct(v, 1); }, csv: "share" }],
        y: { min: 0, max: 1, ticks: linTicks(1, function (v) { return Math.round(100 * v) + "%"; }, 4) },
        note: "Complete days only (all 24 hours sealed with data) and days with at least 1,000 events of the type.",
        csv: "gep_path_share.csv"
      });
    }
    function table(id, rows, note, noteText, hide) {
      var tb = document.getElementById(id); tb.replaceChildren();
      var th = el("thead"), hr = el("tr");
      ["Type", "Path", "First seen", "Last seen", "Hours seen", "Share, last 7 days"].forEach(function (h, k) { hr.appendChild(el("th", k >= 4 ? "num" : null, h)); });
      th.appendChild(hr); tb.appendChild(th);
      var body = el("tbody"), shown = 0;
      rows.forEach(function (r) {
        if (hide && /performed_via_github_app\.permissions\./.test(r[1])) return;
        shown++;
        var tr = el("tr");
        tr.appendChild(el("td", "mono", r[0])); tr.appendChild(el("td", "path", r[1]));
        tr.appendChild(el("td", "nowrap", r[2].slice(0, 13).replace("T", " ") + ":00")); tr.appendChild(el("td", "nowrap", r[3].slice(0, 13).replace("T", " ") + ":00"));
        tr.appendChild(el("td", "num", num(r[4]))); tr.appendChild(el("td", "num", r[5] === null ? "–" : pct(r[5], r[5] < 0.01 ? 2 : 1)));
        body.appendChild(tr);
      });
      tb.appendChild(body);
      document.getElementById(note).textContent = noteText(shown, rows.length);
    }
    var hide = document.getElementById("hide-perms");
    function drawTables() {
      var perms = P.new.filter(function (r) { return /performed_via_github_app\.permissions\./.test(r[1]); }).length;
      table("paths-new-table", P.new, "paths-new-note", function (shown, all) {
        return all + " payload paths were first seen after " + P.new_from.slice(0, 10) + " (the first week); " + perms + " of them are permission names of GitHub Apps. Showing " + shown + ".";
      }, hide.checked);
      table("paths-gone-table", P.gone, "paths-gone-note", function (shown, all) {
        return all + " payload paths seen earlier were not seen after " + P.gone_before.slice(0, 13).replace("T", " ") + ":00 UTC; many are rare paths seen in a few hours. Showing " + shown + (hide.checked ? ", without permission names of GitHub Apps." : ".");
      }, hide.checked);
    }
    tsel.addEventListener("change", drawCount); ssel.addEventListener("change", drawShift); hide.addEventListener("change", drawTables);
    drawCount(); drawShift(); drawTables();
  }

  // ---------- 6. collection ----------
  function collection(H) {
    var aOnly = H.byDay.map(function (ix) {
      var g = ix.filter(H.good), t = sum(g.map(function (i) { return (H.a_only[i] || 0) + (H.b_only[i] || 0) + (H.both[i] || 0); }));
      return t ? sum(g.map(function (i) { return H.a_only[i]; })) / t : null;
    });
    var bOnly = H.byDay.map(function (ix) {
      var g = ix.filter(H.good), t = sum(g.map(function (i) { return (H.a_only[i] || 0) + (H.b_only[i] || 0) + (H.both[i] || 0); }));
      return t ? sum(g.map(function (i) { return H.b_only[i]; })) / t : null;
    });
    var maxS = niceMax(Math.max.apply(null, aOnly.concat(bOnly).filter(Number.isFinite)) * 1.1);
    lineChart(document.getElementById("overlap-chart"), {
      title: "Share of recorded events received by only one collector, per day",
      days: H.days,
      series: [
        { name: "Only collector a (workstation)", tipName: "only a", key: "key-a", cls: "line-a", values: aOnly, fmt: function (v) { return pct(v, 2); }, csv: "only_a_share" },
        { name: "Only collector b (rented server)", tipName: "only b", key: "key-b", cls: "line-b", values: bOnly, fmt: function (v) { return pct(v, 2); }, csv: "only_b_share" }
      ],
      y: { min: 0, max: maxS, ticks: linTicks(maxS, function (v) { return (100 * v).toFixed(maxS < 0.1 ? 1 : 0) + "%"; }, 4) },
      note: "The rest of each day's events were received by both. Hours without complete data are left out.",
      csv: "gep_collector_overlap_per_day.csv"
    });
    var ra = H.dailyMean(H.req_a), rb = H.dailyMean(H.req_b);
    var maxR = niceMax(Math.max.apply(null, ra.concat(rb).filter(Number.isFinite)) * 1.1);
    lineChart(document.getElementById("requests-chart"), {
      title: "Requests sent per hour by each collector, daily mean",
      days: H.days,
      series: [
        { name: "Collector a", tipName: "requests per hour, a", key: "key-a", cls: "line-a", values: ra, fmt: num, csv: "requests_per_hour_a" },
        { name: "Collector b", tipName: "requests per hour, b", key: "key-b", cls: "line-b", values: rb, fmt: num, csv: "requests_per_hour_b" }
      ],
      y: { min: 0, max: maxR, ticks: linTicks(maxR, compact, 4) },
      note: "Requests as counted in each hour's manifest (all pages and the hourly page-4 probe).",
      csv: "gep_requests_per_day.csv"
    });
  }

  // ---------- downloads ----------
  function downloads(H) {
    document.querySelectorAll("button.dl[data-dl]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.dataset.dl === "hours") {
          var rows = [["hour", "status", "version", "events", "events_git", "events_other", "est_exposure_rate_git", "est_exposure_rate_other",
                       "est_missed_git", "est_missed_other", "est_unexposed_git", "est_unexposed_other", "est_capture_rate",
                       "lag_p50_s", "lag_p90_s", "lag_p99_s", "a_only", "b_only", "both", "requests_a", "requests_b", "errors_a", "errors_b"].concat(H.types)];
          for (var i = 0; i < H.n; i++) {
            rows.push([iso(H.time(i)), STATUS[H.status[i]], H.version[i], H.events[i], H.git[i], H.other[i], H.exp_git[i], H.exp_other[i],
                       H.missed_git[i], H.missed_other[i], H.unexp_git[i], H.unexp_other[i], H.capture[i], H.lag_p50[i], H.lag_p90[i], H.lag_p99[i],
                       H.a_only[i], H.b_only[i], H.both[i], H.req_a[i], H.req_b[i], H.err_a[i], H.err_b[i]].concat(H.types.map(function (t, k) { return H.by_type[k][i]; })));
          }
          download("gep_hours.csv", rows);
        } else if (b.dataset.dl === "types") {
          var r2 = [["day", "hours_with_complete_data"].concat(H.types.map(function (t) { return t + "_per_hour"; }))];
          H.days.forEach(function (d, k) {
            r2.push([d, H.byDay[k].filter(H.good).length].concat(H.typeDaily.map(function (v) { return v[k] === null ? null : Math.round(v[k]); })));
          });
          download("gep_types_per_day.csv", r2);
        }
      });
    });
  }

  // ---------- start ----------
  Promise.all([fetch("data/hours.json").then(function (r) { return r.json(); }), fetch("data/paths.json").then(function (r) { return r.json(); })])
    .then(function (res) {
      var H = prepare(res[0]), P = res[1];
      var last = H.time(H.n - 1);
      document.getElementById("load-note").textContent = "The " + num(H.n) + " hours from " + hourText(H.time(0)) + " to " + hourText(last) + ".";
      hourExplorer(H);
      sequences(H);
      multiples(H);
      lag(H);
      payloadPaths(H, P);
      collection(H);
      downloads(H);
    })
    .catch(function (e) {
      document.getElementById("load-note").textContent = "The data files could not be read (" + e + ").";
    });
})();
