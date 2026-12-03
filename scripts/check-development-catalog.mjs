import { readFile } from 'node:fs/promises';
import validator from 'gltf-validator';
import { makeMaterialGlb } from '../cad-glb.mjs';

const panel = [[0, 0], [400, 0], [400, 300], [0, 300]];
const foamLayers = [
  { material: 'HR45', thickness: 45, shape: 'part' },
  { material: 'Soft', thickness: 12.5, shape: 'ellipse' },
];
const consolePath = 'flutter/smart_studio/assets/console.glb';
const models = [
  [consolePath, new Uint8Array(await readFile(new URL('../' + consolePath, import.meta.url)))],
  ['cad-walnut-panel.glb', makeMaterialGlb(panel, 18, 'walnut', null)],
  ['cad-sofa-seat.glb', makeMaterialGlb(panel, 18, 'oak', null, [], { top: '#bb2200' }, foamLayers)],
];

for (const [uri, bytes] of models) {
  try {
    const { issues } = await validator.validateBytes(bytes, { uri, maxIssues: 0 });
    console.log(`${uri}: ${issues.numErrors} errors, ${issues.numWarnings} warnings, ${issues.numInfos} infos`);
    if (issues.numErrors > 0) process.exitCode = 1;
    for (const issue of issues.messages) {
      if (issue.severity <= 1) {
        console.error(`  ${issue.code} ${issue.pointer ?? ''}: ${issue.message}`);
      }
    }
  } catch (error) {
    console.error(`${uri}: ${error.message}`);
    process.exitCode = 1;
  }
}
