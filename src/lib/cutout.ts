import sharp from 'sharp'

// Makes a product picture stand free: a plain white (or near-white) studio
// background is removed, so the product can stand on the shop's dark stage.
// Pictures that are already transparent, or have a real photo background, are
// only scaled down. Used by /api/cutout.
const MAX = 900

export async function cutout(input: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(input).rotate().resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const w = info.width, h = info.height, px = data
  const at = (x: number, y: number) => (y * w + x) * 4

  // The four corners tell what kind of picture it is.
  const corners = [at(1, 1), at(w - 2, 1), at(1, h - 2), at(w - 2, h - 2)]
  const transparent = corners.some(i => px[i + 3] < 250)
  const white = corners.every(i => Math.min(px[i], px[i + 1], px[i + 2]) >= 236)
  if (!transparent && white) {
    // Background = bright, almost colourless pixels reachable from the edge.
    // "Bright" is relative to the neighbour we came from, so a soft shadow
    // fades out with the background while a product edge stops the fill.
    const isBg = (i: number) => {
      const r = px[i], g = px[i + 1], b = px[i + 2]
      const lo = Math.min(r, g, b), hi = Math.max(r, g, b)
      return lo >= 238 && hi - lo <= 10
    }
    const mask = new Uint8Array(w * h)
    const stack: number[] = []
    const push = (x: number, y: number) => { const k = y * w + x; if (!mask[k] && isBg(k * 4)) { mask[k] = 1; stack.push(k) } }
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1) }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y) }
    while (stack.length) {
      const k = stack.pop() as number, x = k % w, y = (k - x) / w
      if (x > 0) push(x - 1, y)
      if (x < w - 1) push(x + 1, y)
      if (y > 0) push(x, y - 1)
      if (y < h - 1) push(x, y + 1)
    }
    // Alpha: background out; the rim next to it is thinned by how white it is,
    // which removes the white halo.
    for (let k = 0; k < w * h; k++) {
      const i = k * 4
      if (mask[k]) { px[i + 3] = 0; continue }
      const x = k % w, y = (k - x) / w
      let near = false
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && mask[ny * w + nx]) { near = true; break }
      }
      if (near) {
        const lo = Math.min(px[i], px[i + 1], px[i + 2])
        px[i + 3] = Math.max(0, Math.min(255, Math.round((255 - lo) * 255 / 60)))
      }
    }
  }
  return sharp(px, { raw: { width: w, height: h, channels: 4 } }).trim({ threshold: 1 }).webp({ quality: 84, alphaQuality: 92, effort: 4 }).toBuffer()
    .catch(() => sharp(px, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 84 }).toBuffer())
}
