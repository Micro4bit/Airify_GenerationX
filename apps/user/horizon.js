import { mapLatLng, selectionMarker } from '/basemap.js'
const $ = (id) => document.getElementById(id)
const enabled = (id) => $(id).getAttribute('aria-pressed') === 'true'
// Approximate viewport centres only when no snapshot is available.
const centres = {
  10: [13.7563, 100.5018],
  11: [13.6, 100.6],
  12: [13.86, 100.51],
  13: [14.02, 100.53],
  73: [13.82, 100.06],
  74: [13.55, 100.27],
}
export function horizon(container, choose) {
  const L = window.L
  const map = L.map(container, {
    zoomControl: false,
    minZoom: 8,
    maxZoom: 16,
    maxBounds: [
      [12.6, 99],
      [15, 102],
    ],
    zoomAnimation: false,
  })
  map.attributionControl.setPrefix(false)
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
    updateWhenIdle: true,
  })
  let failed = false
  tiles.on('loading', () => {
    failed = false
  })
  tiles.on('tileerror', () => {
    failed = true
  })
  tiles.on('load', () => {
    $('tile-status').textContent = failed ? 'แผนที่พื้นหลังโหลดไม่ครบ' : ''
  })
  let code, coverage, overlay, extent, selected
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('preserveAspectRatio', 'none')
  function fit() {
    if (extent) map.fitBounds(extent, { padding: [10, 10], animate: false })
    else map.setView(centres[code], 11, { animate: false })
  }
  function scale() {
    if (!overlay || !svg.clientWidth) return
    const factor = svg.viewBox.baseVal.width / svg.clientWidth
    for (const el of svg.querySelectorAll('[data-marker-x]'))
      el.setAttribute(
        'transform',
        'translate(' +
          el.dataset.markerX +
          ' ' +
          el.dataset.markerY +
          ') scale(' +
          factor +
          ')',
      )
  }
  map.on('zoomend resize', scale)
  map.on('click', (e) => {
    if (!coverage || !enabled('cells')) return
    const row = coverage.pick(svg, e.originalEvent)
    if (row) choose(row.id)
  })
  document.querySelector('[data-map-in]').onclick = () => map.zoomIn()
  document.querySelector('[data-map-out]').onclick = () => map.zoomOut()
  document.querySelector('[data-map-reset]').onclick = fit
  new ResizeObserver(() => {
    if (container.clientWidth) {
      map.invalidateSize()
      scale()
    }
  }).observe(container)
  return {
    draw(next, layer, bounds, row, stations) {
      if (
        !next ||
        !['/', '/health'].includes(location.pathname) ||
        $('assessment').hidden ||
        !container.clientWidth
      ) {
        if (overlay) overlay.remove()
        overlay = coverage = code = null
        svg.replaceChildren()
        return
      }
      map.invalidateSize()
      const reset = code !== next || Boolean(layer) !== Boolean(coverage)
      code = next
      coverage = layer
      if (overlay) overlay.remove()
      overlay = extent = null
      svg.replaceChildren()
      if (layer) {
        const [x, y, w, h] = bounds
        extent = L.latLngBounds(mapLatLng(x, y), mapLatLng(x + w, y + h))
        svg.setAttribute('viewBox', bounds.join(' '))
        if (enabled('cells')) svg.append(layer.group)
        if (row) svg.append(selectionMarker(row))
        if (enabled('stations')) svg.append(stations)
      }
      if (reset) fit()
      if (!map.hasLayer(tiles)) tiles.addTo(map)
      if (layer) {
        overlay = L.svgOverlay(svg, extent).addTo(map)
        if (
          row &&
          row.id !== selected &&
          !map.getBounds().contains([row.lat, row.lon])
        )
          map.panTo([row.lat, row.lon], { animate: false })
        scale()
      }
      selected = row?.id
    },
  }
}
