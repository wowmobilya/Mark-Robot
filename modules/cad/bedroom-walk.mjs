const radians = Math.PI / 180;
const lookAhead = 0.15;
const clearance = 0.18;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function navigationBounds(room) {
  const cabinet = room?.cabinet;
  if (!cabinet || ![room.left, room.right, room.front, room.back, room.height,
    cabinet.minX, cabinet.maxX, cabinet.minZ, cabinet.maxZ].every(Number.isFinite)) return null;
  if (room.right - room.left <= 2 * clearance || room.back - room.front <= 2 * clearance ||
      room.height < 1 || cabinet.minX > cabinet.maxX || cabinet.minZ > cabinet.maxZ) return null;
  const obstacles = (room.obstacles?.length ? room.obstacles : [cabinet]).map(box => ({
    minX:box.minX - clearance, maxX:box.maxX + clearance,
    minZ:box.minZ - clearance, maxZ:box.maxZ + clearance
  }));
  return {
    obstacles, left: room.left + clearance, right: room.right - clearance,
    front: room.front + clearance, back: room.back - clearance, eye: Math.min(1.55, room.height - clearance),
    minX: cabinet.minX - clearance, maxX: cabinet.maxX + clearance,
    minZ: cabinet.minZ - clearance, maxZ: cabinet.maxZ + clearance
  };
}

function constrainPosition(pose, bounds) {
  pose.x = clamp(pose.x, bounds.left, bounds.right);
  pose.z = clamp(pose.z, bounds.front, bounds.back);
  const inside = (x, z) => bounds.obstacles.some(box => x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ);
  if (!inside(pose.x, pose.z)) return;
  // Find the nearest reachable boundary even if an edited L-shaped cabinet's
  // padded volumes overlap in the corner.
  const xs = [pose.x, ...bounds.obstacles.flatMap(box => [box.minX, box.maxX])];
  const zs = [pose.z, ...bounds.obstacles.flatMap(box => [box.minZ, box.maxZ])];
  let nearest = Infinity, candidate;
  for (const x of xs) for (const z of zs) {
    if (x < bounds.left || x > bounds.right || z < bounds.front || z > bounds.back || inside(x,z)) continue;
    const distance = Math.hypot(x - pose.x, z - pose.z);
    if (distance < nearest) { nearest = distance; candidate = [x,z]; }
  }
  if (candidate) [pose.x, pose.z] = candidate;
}

function advance(pose, bounds, distance) {
  // Small swept steps let oblique movement slide along a face without jumping through a corner.
  const steps = Math.ceil(Math.abs(distance) / (clearance / 2));
  if (!steps) return;
  const dx = -Math.sin(pose.yaw) * distance / steps, dz = Math.cos(pose.yaw) * distance / steps;
  for (let i = 0; i < steps; i++) {
    let x = clamp(pose.x + dx, bounds.left, bounds.right);
    for (const box of bounds.obstacles) if (pose.z > box.minZ && pose.z < box.maxZ) {
      if (pose.x <= box.minX) x = Math.min(x, box.minX);
      if (pose.x >= box.maxX) x = Math.max(x, box.maxX);
    }
    let z = clamp(pose.z + dz, bounds.front, bounds.back);
    for (const box of bounds.obstacles) if (x > box.minX && x < box.maxX) {
      if (pose.z <= box.minZ) z = Math.min(z, box.minZ);
      if (pose.z >= box.maxZ) z = Math.max(z, box.maxZ);
    }
    pose.x = x;
    pose.z = z;
  }
}

export function createWardrobeWalk(surface, {getController}) {
  let controller, viewer, bounds, pose, listeners, saved, disposed = false;
  const points = new Map();

  function render() {
    // model-viewer widens the requested vertical FOV on a narrow viewport.
    const aspect = viewer.clientWidth / viewer.clientHeight;
    const scale = aspect > 0 ? Math.max(1, viewer.getIdealAspect() / aspect) : 1;
    viewer.fieldOfView = (2 * Math.atan(Math.tan(31 * radians) / scale) / radians) + 'deg';
    const horizontal = lookAhead * Math.cos(pose.pitch);
    viewer.cameraTarget = [
      pose.x - Math.sin(pose.yaw) * horizontal,
      bounds.eye + Math.sin(pose.pitch) * lookAhead,
      pose.z + Math.cos(pose.yaw) * horizontal
    ].map(value => value + 'm').join(' ');
    viewer.cameraOrbit = (Math.PI - pose.yaw) + 'rad ' + (Math.PI / 2 + pose.pitch) + 'rad ' + lookAhead + 'm';
    viewer.jumpCameraToGoal();
  }
  function rotate(yaw, pitch = 0) {
    pose.yaw = (pose.yaw + yaw) % (2 * Math.PI);
    pose.pitch = clamp(pose.pitch + pitch, -75 * radians, 75 * radians);
    render();
  }
  function turn(degrees) {
    if (viewer && Number.isFinite(degrees)) rotate((degrees % 360) * radians);
  }
  function step(distance) {
    if (!viewer || !Number.isFinite(distance)) return;
    const span = Math.hypot(bounds.right - bounds.left, bounds.back - bounds.front);
    advance(pose, bounds, clamp(distance, -span, span));
    render();
  }
  function span() {
    const [a, b] = points.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function pointerDown(event) {
    if (event.button !== 0 || points.size >= 2) return;
    points.set(event.pointerId, {x:event.clientX, y:event.clientY});
    viewer.setPointerCapture(event.pointerId);
    viewer.focus({preventScroll:true});
  }
  function pointerMove(event) {
    const previous = points.get(event.pointerId);
    if (!previous) return;
    const previousSpan = points.size === 2 ? span() : 0;
    const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
    points.set(event.pointerId, {x:event.clientX, y:event.clientY});
    if (points.size === 2) {
      if (previousSpan > 4) step(clamp(Math.log(Math.max(span(), 4) / previousSpan) * 1.8, -0.4, 0.4));
    } else if (dx || dy) {
      const sensitivity = Math.PI / Math.max(240, viewer.clientWidth);
      rotate(dx * sensitivity, -dy * sensitivity);
    }
  }
  function removePoint(event) { points.delete(event.pointerId); }
  function keyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key.toLowerCase()) {
      case 'w': case 'arrowup': step(0.22); break;
      case 's': case 'arrowdown': step(-0.22); break;
      case 'a': case 'arrowleft': turn(-8); break;
      case 'd': case 'arrowright': turn(8); break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  }
  function detach() {
    listeners?.abort();
    if (viewer) {
      for (const id of points.keys()) if (viewer.hasPointerCapture(id)) viewer.releasePointerCapture(id);
      viewer.style.touchAction = saved.touchAction;
    }
    points.clear();
    viewer = null;
  }
  function bind(next) {
    viewer = next;
    listeners = new AbortController();
    saved = {touchAction:viewer.style.touchAction};
    viewer.style.touchAction = 'none';
    const options = {signal:listeners.signal};
    for (const [name, callback] of Object.entries({
      pointerdown:pointerDown, pointermove:pointerMove, pointerup:removePoint,
      pointercancel:removePoint, lostpointercapture:removePoint, keydown:keyDown
    })) viewer.addEventListener(name, callback, options);
  }

  function sync() {
    if (!controller || disposed) return false;
    if (getController() !== controller) { exit(); return false; }
    const next = surface.querySelector('model-viewer[data-state="ready"]');
    const nextBounds = navigationBounds(controller.getRoomBounds());
    if (!next || !nextBounds) return false;
    bounds = nextBounds;
    if (!pose) {
      const cabinetWidth = bounds.maxX - bounds.minX;
      pose = {x:(bounds.minX + bounds.maxX) / 2, z:bounds.minZ - Math.max(2.1, cabinetWidth * 0.95),
        yaw:0, pitch:-5 * radians};
    }
    constrainPosition(pose, bounds);
    if (viewer !== next) {
      detach();
      bind(next);
    }
    render();
    return true;
  }
  function enter() {
    if (disposed) return false;
    if (controller && getController() === controller) return sync();
    exit();
    const next = getController();
    if (!next?.setWalkMode || !navigationBounds(next.getRoomBounds?.()) ||
        !surface.querySelector('model-viewer[data-state="ready"]')) return false;
    controller = next;
    if (controller.setWalkMode(true) === false) { controller = null; return false; }
    if (sync()) return true;
    exit();
    return false;
  }
  function exit() {
    detach();
    controller?.setWalkMode(false);
    controller = bounds = pose = null;
  }
  return {enter, exit, sync, step, turn, destroy() { exit(); disposed = true; }};
}
