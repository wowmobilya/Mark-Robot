function simplify(points, tolerance) {
  const keep = new Uint8Array(points.length);
  const pending = [[0, points.length - 1]];
  keep[0] = keep[points.length - 1] = 1;
  while (pending.length) {
    const [start, end] = pending.pop();
    const [x, y] = points[start];
    const dx = points[end][0] - x, dy = points[end][1] - y;
    const length = dx * dx + dy * dy;
    let farthest = tolerance * tolerance, split = -1;
    for (let i = start + 1; i < end; i++) {
      const px = points[i][0] - x, py = points[i][1] - y;
      const t = length ? Math.max(0, Math.min(1, (px * dx + py * dy) / length)) : 0;
      const distance = (px - t * dx) ** 2 + (py - t * dy) ** 2;
      if (distance > farthest) {
        farthest = distance;
        split = i;
      }
    }
    if (split >= 0) {
      keep[split] = 1;
      pending.push([start, split], [split, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

export function outlineFromMask(mask, width, height, seedX, seedY) {
  const x = Math.floor(seedX), y = Math.floor(seedY);
  const seed = y * width + x;
  if (mask.length !== width * height || x < 0 || y < 0 || x >= width || y >= height || !mask[seed]) return [];
  const selected = new Uint8Array(mask.length);
  const queue = new Int32Array(mask.length);
  selected[seed] = 1;
  queue[0] = seed;
  let count = 1;
  function visit(index) {
    if (mask[index] && !selected[index]) {
      selected[index] = 1;
      queue[count++] = index;
    }
  }
  for (let i = 0; i < count; i++) {
    const index = queue[i], column = index % width;
    if (column > 0) visit(index - 1);
    if (column < width - 1) visit(index + 1);
    if (index >= width) visit(index - width);
    if (index < mask.length - width) visit(index + width);
  }
  if (count < 16) return [];
  const stride = width + 1;
  const edges = new Map();
  function edge(from, to) {
    // Ambiguous corner contacts cannot safely describe a single simple polygon.
    if (edges.has(from)) edges.set(from, -1);
    else edges.set(from, to);
  }
  let first = Infinity;
  for (let i = 0; i < count; i++) {
    const index = queue[i], column = index % width, row = Math.floor(index / width);
    const corner = row * stride + column;
    if (row === 0 || !selected[index - width]) {
      edge(corner, corner + 1);
      first = Math.min(first, corner);
    }
    if (column === width - 1 || !selected[index + 1]) edge(corner + 1, corner + stride + 1);
    if (row === height - 1 || !selected[index + width]) edge(corner + stride + 1, corner + stride);
    if (column === 0 || !selected[index - 1]) edge(corner + stride, corner);
  }
  const path = [];
  let current = first;
  do {
    path.push([current % stride, Math.floor(current / stride)]);
    current = edges.get(current);
    if (current == null || current < 0 || path.length > edges.size) return [];
  } while (current !== first);
  // Flood-fill the unselected area from the image border. Diagonal escape
  // counts as connected background, so touching corners do not invent a hole.
  const exterior = new Uint8Array(mask.length);
  const backgroundQueue = new Int32Array(mask.length);
  let backgroundCount = 0;
  function visitBackground(index) {
    if (!selected[index] && !exterior[index]) {
      exterior[index] = 1;
      backgroundQueue[backgroundCount++] = index;
    }
  }
  for (let x = 0; x < width; x++) {
    visitBackground(x);
    visitBackground((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    visitBackground(y * width);
    visitBackground(y * width + width - 1);
  }
  for (let i = 0; i < backgroundCount; i++) {
    const index = backgroundQueue[i], x = index % width, y = Math.floor(index / width);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) visitBackground(ny * width + nx);
    }
  }
  const hasInteriorRings = selected.some((value, i) => !value && !exterior[i]);
  path.push(path[0]);
  for (let tolerance = 1; tolerance <= 8; tolerance *= 2) {
    const points = simplify(path, tolerance).slice(0, -1);
    if (points.length >= 3 && points.length <= 128) {
      points.hasInteriorRings = hasInteriorRings;
      return points;
    }
  }
  return [];
}
