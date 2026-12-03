import {readFile, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {roomUrl} from '../../../cad-room-ar.mjs';

const require = createRequire(import.meta.url);
const core = require('../../../cad-core.js');
const {readHandoff, sceneParts, usdz} = require('../../../mark-designer/web/room-ar.js');
const assets = new URL('../assets/', import.meta.url);
const url = roomUrl(core.template('entryConsole', key => key, {
  width: 1400, depth: 360, height: 900,
}), core, 'https://markrobot.wowfurniture.com.tr/');
const spec = readHandoff(new URL(url).hash);
const orbit = await readFile(new URL('../../../mark-designer/web/orbit.js', import.meta.url), 'utf8');
const mesh = runInNewContext(orbit + '\norbitMesh(spec, spec.cadBases);', {spec});
const parts = sceneParts(mesh);
const chunks = [];
const views = [];
const accessors = [];
const materials = [];
let offset = 0;

function vectorAccessor(values, includeBounds = false) {
  const data = Buffer.from(Float32Array.from(values).buffer);
  const view = views.length;
  chunks.push(data);
  views.push({buffer: 0, byteOffset: offset, byteLength: data.length, target: 34962});
  offset += data.length;
  const accessor = {bufferView: view, componentType: 5126, count: values.length / 3, type: 'VEC3'};
  if (includeBounds) {
    accessor.min = [Infinity, Infinity, Infinity];
    accessor.max = [-Infinity, -Infinity, -Infinity];
    for (let index = 0; index < values.length; index++) {
      const axis = index % 3;
      accessor.min[axis] = Math.min(accessor.min[axis], values[index]);
      accessor.max[axis] = Math.max(accessor.max[axis], values[index]);
    }
  }
  return accessors.push(accessor) - 1;
}

const meshes = parts.map(({vertices, color}, material) => {
  const positions = [];
  const normals = [];
  for (let i = 0; i < vertices.length; i += 18) {
    const a = vertices.subarray(i, i + 3);
    const b = vertices.subarray(i + 6, i + 9);
    const c = vertices.subarray(i + 12, i + 15);
    const u = b.map((v, k) => v - a[k]);
    const v = c.map((n, k) => n - a[k]);
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const flipped = cross.reduce((sum, n, k) => sum + n * vertices[i + k + 3], 0) < 0;
    for (const start of (flipped ? [i, i + 12, i + 6] : [i, i + 6, i + 12])) {
      positions.push(...vertices.subarray(start, start + 3));
      normals.push(...vertices.subarray(start + 3, start + 6));
    }
  }
  materials.push({name: 'Mark · walnut', pbrMetallicRoughness: {
    baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: 0.58,
  }});
  return {primitives: [{
    attributes: {POSITION: vectorAccessor(positions, true), NORMAL: vectorAccessor(normals)},
    material,
  }]};
});
const descriptor = JSON.stringify({
  asset: {version: '2.0', generator: 'Mark CAD furniture geometry'},
  scene: 0, scenes: [{nodes: meshes.map((_, index) => index)}],
  nodes: meshes.map((_, index) => ({mesh: index})), meshes, materials,
  buffers: [{byteLength: offset}], bufferViews: views, accessors,
});
const descriptorBytes = Buffer.from(descriptor);
const json = Buffer.concat([descriptorBytes, Buffer.alloc((4 - descriptorBytes.length % 4) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const header = Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + json.length + bin.length, 8);
header.writeUInt32LE(json.length, 12);
header.write('JSON', 16);
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(bin.length);
binHeader.writeUInt32LE(0x004e4942, 4);
await Promise.all([
  writeFile(new URL('console.glb', assets), Buffer.concat([header, json, binHeader, bin])),
  writeFile(new URL('console.usdz', assets), Buffer.from(await usdz(parts).arrayBuffer())),
  writeFile(new URL('room_link.txt', assets), url + '\n'),
]);
