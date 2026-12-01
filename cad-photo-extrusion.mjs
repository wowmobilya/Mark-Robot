export function projectExtrusion(outline, thickness, quarterTurns = 0) {
  if (!Array.isArray(outline) || outline.length < 3 || !Number.isFinite(thickness) || thickness <= 0 ||
      !Number.isInteger(quarterTurns) || quarterTurns < 0 || quarterTurns > 3 ||
      outline.some(point => !Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite))) return null;

  const floor = outline.map(([x, y]) => {
    const rotated = [[x, y], [-y, x], [-x, -y], [y, -x]][quarterTurns];
    return [(rotated[0] - rotated[1]) * Math.sqrt(3) / 2, (rotated[0] + rotated[1]) / 2];
  });
  const top = floor.map(([x, y]) => [x, y - thickness]);
  const winding = floor.reduce((sum, [x, y], i) => {
    const [nx, ny] = floor[(i + 1) % floor.length];
    return sum + x * ny - y * nx;
  }, 0);
  const faces = floor.flatMap((point, i) => {
    const next = (i + 1) % floor.length;
    const neighbor = floor[next];
    if ((neighbor[0] - point[0]) * winding >= 0) return [];
    return [{ shape: [point, neighbor, top[next], top[i]], depth: (point[1] + neighbor[1]) / 2 }];
  }).sort((a, b) => a.depth - b.depth).map(face => face.shape);
  return { top, faces };
}
