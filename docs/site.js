// Hover and keyboard readouts for the charts. Every value shown here is also in hours.csv or in the chart's table.
(function () {
  "use strict";
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var WEEKDAYS = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var tip = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function num(n) { return Math.round(n).toLocaleString("en-US"); }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function dayOf(start, i) {
    var p = start.split("-");
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + i));
  }
  function dateText(d) { return DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
  function pct(x, digits) { return (100 * x).toFixed(digits) + "%"; }

  function showTip(lines, x, y) {
    if (!tip) { tip = el("div", "tip"); tip.setAttribute("role", "status"); document.body.appendChild(tip); }
    tip.replaceChildren();
    lines.forEach(function (l, k) {
      var row = el(k === 0 ? "b" : "div", k === 0 ? "" : "tip-row");
      if (l.key) { var key = el("i", "tip-key"); key.style.background = l.key; row.appendChild(key); }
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

  function gridChart(chart, plot, data) {
    var rows = data.kind === "week" ? 7 : 24;
    var cols = data.kind === "week" ? 24 : data.days;
    var box = el("div", "cell-focus");
    plot.appendChild(box);
    var cur = null;

    function valid(c, r) {
      if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
      return data.kind === "week" ? data.means[r][c] !== null : data.s[c * 24 + r] !== "x";
    }
    function lines(c, r) {
      if (data.kind === "week") {
        return [{ text: num(data.means[r][c]) + " events on average" }, { text: WEEKDAYS[r] + ", " + two(c) + ":00 to " + two((c + 1) % 24) + ":00 UTC" }];
      }
      var i = c * 24 + r, e = data.e[i], s = data.s[i], m = data.m[i];
      var when = dateText(dayOf(data.start, c)) + ", " + two(r) + ":00 UTC";
      if (s === "2") return [{ text: num(e) + " events" }, { text: when }, { text: "Hour without complete data" }];
      var share = e + m > 0 ? m / (e + m) : 0;
      if (data.kind === "losses") {
        return [{ text: m > 0 ? "About " + num(m) + " events missed" : "No events missed" }, { text: when },
                { text: num(e) + " events recorded" + (m > 0 ? ", " + pct(share, share < 0.001 ? 3 : 2) + " of those shown missed" : "") }];
      }
      return [{ text: num(e) + " events" }, { text: when }, { text: s === "1" ? "About " + num(m) + " events missed" : "No events missed" }];
    }
    function place(c, r, x, y) {
      cur = [c, r];
      box.style.display = "block";
      box.style.left = (100 * c / cols) + "%";
      box.style.top = (100 * r / rows) + "%";
      box.style.width = (100 / cols) + "%";
      box.style.height = (100 / rows) + "%";
      if (x === undefined) { var b = box.getBoundingClientRect(); x = b.right; y = b.bottom; }
      showTip(lines(c, r), x, y);
    }
    function clear() { box.style.display = "none"; hideTip(); }
    plot.addEventListener("pointermove", function (ev) {
      var b = plot.getBoundingClientRect();
      var c = Math.floor((ev.clientX - b.left) / b.width * cols), r = Math.floor((ev.clientY - b.top) / b.height * rows);
      if (valid(c, r)) place(c, r, ev.clientX, ev.clientY); else clear();
    });
    plot.addEventListener("pointerleave", clear);
    plot.addEventListener("blur", clear);
    plot.addEventListener("focus", function () {
      if (cur) { place(cur[0], cur[1]); return; }
      for (var c = cols - 1; c >= 0; c--) for (var r = rows - 1; r >= 0; r--) if (valid(c, r)) { place(c, r); return; }
    });
    plot.addEventListener("keydown", function (ev) {
      if (!cur) return;
      var moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (ev.key === "Escape") { clear(); return; }
      var d = moves[ev.key];
      if (!d) return;
      ev.preventDefault();
      var c = cur[0] + d[0], r = cur[1] + d[1];
      while (c >= 0 && c < cols && r >= 0 && r < rows && !valid(c, r)) { c += d[0]; r += d[1]; }
      if (valid(c, r)) place(c, r);
    });
  }

  function lineChart(chart, plot, data) {
    var n = data.days.length, cross = el("div", "crosshair"), cur = null;
    var colors = getComputedStyle(chart);
    plot.appendChild(cross);
    function place(i, x, y) {
      cur = i;
      cross.style.display = "block";
      cross.style.left = (n > 1 ? 100 * i / (n - 1) : 0) + "%";
      if (x === undefined) { var b = cross.getBoundingClientRect(); x = b.left; y = b.top + b.height / 3; }
      var g = data.git[i], o = data.other[i], d = data.days[i];
      var out = [{ text: dateText(dayOf(d, 0)) }];
      out.push({ text: (g === null ? "no estimate" : pct(g, 1)) + " of Push, Create and Delete events", key: colors.getPropertyValue("--line-git") });
      out.push({ text: (o === null ? "no estimate" : pct(o, 2)) + " of all other types", key: colors.getPropertyValue("--line-other") });
      showTip(out, x, y);
    }
    function clear() { cross.style.display = "none"; hideTip(); }
    plot.addEventListener("pointermove", function (ev) {
      var b = plot.getBoundingClientRect();
      place(Math.max(0, Math.min(n - 1, Math.round((ev.clientX - b.left) / b.width * (n - 1)))), ev.clientX, ev.clientY);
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

  document.querySelectorAll(".chart[data-chart]").forEach(function (chart) {
    var plot = chart.querySelector(".plot"), src = chart.querySelector(".chart-data");
    if (!plot || !src) return;
    var data = JSON.parse(src.textContent);
    if (data.kind === "lines") lineChart(chart, plot, data); else gridChart(chart, plot, data);
  });
})();
