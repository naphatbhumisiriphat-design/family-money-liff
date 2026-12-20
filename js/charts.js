/* Family Money — charts.js: one small SVG line chart, written to app-screens §6.
   - straight 2px segments, no markers, no fill, no smoothing
   - 3-5 faint horizontal gridlines, round ticks whose top sits above the maximum, no y-axis line
   - x labels on one step (caller passes xAt), never rotated, first/last pulled inside
   - series: the current period in --chart-3 (the one hue), the comparison in --chart-2 (grey)
   - a value of null is not drawn (days still to come stay empty: no forecast is drawn)
   - annotations: [{ at, label }] sit in a row above the plot with a 1px leader to the point
   - legend: returned for two series or more, built from the same colours as the lines
   Charts.line(el, { labels, series: [{ name, values, color }], xAt, format, tickFormat, height, annotations, tipLabels }) */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  const css = (el, name, fb) => getComputedStyle(el).getPropertyValue(name).trim() || fb;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function ticks(max, count) {
    if (max <= 0) max = 1;
    const raw = max / count, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    let hi = Math.ceil(max / step) * step; if (hi <= max) hi += step;
    const out = []; for (let v = 0; v <= hi + step / 2; v += step) out.push(+v.toFixed(6));
    return out;
  }
  function measure(svg, str, size) {
    const t = mk('text', { x: -999, y: -999, 'font-size': size, visibility: 'hidden' }, svg); t.textContent = str;
    let w = 0; try { w = t.getComputedTextLength(); } catch (e) { w = 0; } t.remove();
    return w > 0 ? w : String(str).length * size * 0.58;
  }

  function line(el, o) {
    const draw = () => {
      el.innerHTML = '';
      el.style.position = 'relative';
      const w = Math.max(260, el.clientWidth || 600), h = o.height || 180;
      const svg = mk('svg', { viewBox: `0 0 ${w} ${h}`, width: '100%', height: h, role: 'img', 'aria-label': o.aria || '', style: 'display:block;overflow:visible' }, el);
      const grid = css(el, '--grid', '#e6e6e6'), ink = css(el, '--muted', '#6b6b6b'), surface = css(el, '--surface', '#fff');
      const fmt = o.format || ((v) => v.toLocaleString('en-US'));
      const tfmt = o.tickFormat || fmt;
      const all = o.series.flatMap((s) => s.values.filter((v) => v != null));
      const yt = ticks(Math.max(0, o.yMax || 0, ...all), 4);
      const top = yt[yt.length - 1];
      const padL = Math.ceil(Math.max(...yt.map((v) => measure(svg, tfmt(v), 12)))) + 10;
      const ann = (o.annotations || []).filter((a) => a.at >= 0 && a.at < o.labels.length);
      const padT = ann.length ? 26 : 6, padB = 26, padR = 4;
      const n = o.labels.length;
      const x = (i) => padL + (n === 1 ? 0 : (i * (w - padL - padR)) / (n - 1));
      const y = (v) => padT + (1 - v / top) * (h - padT - padB);
      // grid + y ticks
      yt.forEach((v) => {
        mk('line', { x1: padL, x2: w, y1: y(v), y2: y(v), stroke: grid, 'stroke-width': v === 0 ? 1.5 : 1, 'shape-rendering': 'crispEdges' }, svg);
        const t = mk('text', { x: padL - 8, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: ink }, svg); t.textContent = tfmt(v);
      });
      // x labels
      (o.xAt || [0, n - 1]).forEach((i) => {
        const lab = String(o.labels[i]); const tw = measure(svg, lab, 12);
        let left = i === 0 ? x(i) : i === n - 1 ? x(i) - tw : x(i) - tw / 2;
        left = Math.max(padL, Math.min(w - tw, left));
        const t = mk('text', { x: left, y: h - 6, 'font-size': 12, fill: ink }, svg); t.textContent = lab;
      });
      // annotations: leader from the label row down to the point
      ann.forEach((a) => {
        const s0 = o.series[o.series.length - 1]; const v = s0.values[a.at];
        if (v == null) return;
        const ax = x(a.at);
        mk('line', { x1: ax, x2: ax, y1: 16, y2: y(v) - 4, stroke: ink, 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, svg);
        const tw = measure(svg, a.label, 12);
        const lx = ax + 4 + tw <= w ? ax + 4 : ax - 4 - tw;
        const t = mk('text', { x: lx, y: 12, 'font-size': 12, fill: css(el, '--text', '#0a0a0a') }, svg); t.textContent = a.label;
      });
      // lines (comparison first, current on top)
      o.series.forEach((s) => {
        let d = '', pen = false;
        s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
        mk('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
      });
      // hover: a dot per series and a bare tooltip
      const tip = document.createElement('div'); tip.className = 'chart-tip'; el.appendChild(tip);
      const dots = o.series.map((s) => mk('circle', { r: 4, fill: s.color, stroke: surface, 'stroke-width': 2, visibility: 'hidden' }, svg));
      const hit = mk('rect', { x: padL, y: 0, width: w - padL, height: h - padB, fill: 'transparent' }, svg);
      const move = (ev) => {
        const r = svg.getBoundingClientRect(); const px = ((ev.clientX - r.left) / r.width) * w;
        const i = Math.max(0, Math.min(n - 1, Math.round(((px - padL) / (w - padL - padR)) * (n - 1))));
        const parts = [];
        o.series.forEach((s, k) => {
          const v = s.values[i];
          if (v == null) { dots[k].setAttribute('visibility', 'hidden'); return; }
          dots[k].setAttribute('cx', x(i)); dots[k].setAttribute('cy', y(v)); dots[k].setAttribute('visibility', 'visible');
          parts.push(`${esc(s.name)} ${esc(fmt(v))}`);
        });
        if (!parts.length) { tip.style.opacity = 0; return; }
        tip.innerHTML = `${esc((o.tipLabels || o.labels)[i])}<br>${parts.join('<br>')}`;
        const tx = (x(i) / w) * r.width; tip.style.left = Math.min(r.width - tip.offsetWidth, Math.max(0, tx + 10)) + 'px'; tip.style.top = '0px'; tip.style.opacity = 1;
      };
      hit.addEventListener('mousemove', move);
      hit.addEventListener('mouseleave', () => { tip.style.opacity = 0; dots.forEach((d) => d.setAttribute('visibility', 'hidden')); });
    };
    draw();
    if (el._fmRo) el._fmRo.disconnect();
    let tm; const ro = el._fmRo = new ResizeObserver(() => { clearTimeout(tm); tm = setTimeout(draw, 80); });
    ro.observe(el);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    const legend = o.series.length > 1 ? o.series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('') : '';
    return { legend };
  }

  window.Charts = { line, ticks };
})();
