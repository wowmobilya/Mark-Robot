import {rigidTransform} from '../../cad-face-sketch.mjs?v=350';
import {isRightHinged} from './bedroom-hinge-side.mjs?v=538';
import {findSametRunner} from './bedroom-hardware.mjs?v=573';
import {zikon808} from './bedroom-joinery.mjs?v=570';

export function sametPreviewMembers(parts, plan, spec) {
  const result = new Map();
  const byId = new Map(parts.map(part => [part.id, part]));
  function add(part, face, start, center, profile, member) {
    if (!result.has(part.id)) result.set(part.id, []);
    result.get(part.id).push({face, start, center, length:profile.length, height:profile.height,
      clearance:profile.sideClearance, member, sku:profile.code});
  }
  for (const mount of plan.runnerMounts || []) {
    const run = mount.run === 'return' ? spec.returnWing : spec;
    const profile = findSametRunner(run?.bays[mount.bay - 1]?.hardware?.runner);
    const left = byId.get(mount.leftPanel), right = byId.get(mount.rightPanel);
    const drawer = mount.partId.replace(/bottom$/, '');
    const leftDrawer = byId.get(drawer + 'side-1'), rightDrawer = byId.get(drawer + 'side-2');
    if (!profile || !left || !right || !leftDrawer || !rightDrawer) continue;
    // In each run local X follows the rail. The manual centres the slide on the
    // drawer side and sets both members back 2 mm from their front datum.
    const origin = part => (part.wardrobeLocalPose || part.pose).origin;
    const front = Math.max(origin(left)[1], origin(right)[1], origin(leftDrawer)[1]);
    const center = origin(leftDrawer)[2] + leftDrawer.height / 2;
    add(left, 'top', front - origin(left)[1] + profile.frontSetback, center - origin(left)[2], profile, 'cabinet');
    add(right, 'bottom', front - origin(right)[1] + profile.frontSetback, center - origin(right)[2], profile, 'cabinet');
    add(leftDrawer, 'bottom', profile.frontSetback, leftDrawer.height / 2, profile, 'drawer');
    add(rightDrawer, 'top', profile.frontSetback, rightDrawer.height / 2, profile, 'drawer');
  }
  return result;
}

// Connect a door cup only to its own installed plate, using the actual drilling
// positions (including shelf-clearance shifts and either side of a divider).
export function mountedHingeLinks(parts,plan){
  const byPanel=new Map();
  if(plan.issues.length)return byPanel;
  const byId=new Map(parts.map(part=>[part.id,part]));
  const plates=new Map();
  for(const op of plan.operations){
    if(op.role==='hinge-plate')plates.set(op.partId+':'+op.face+':'+Math.round(op.y*100),op);
  }
  for(const cup of plan.operations){
    if(cup.role!=='hinge-cup')continue;
    const match=/^(wing-)?bay-(\d+)-door-\d+$/.exec(cup.partId);
    const door=byId.get(cup.partId);
    if(!match||!door)continue;
    const right=isRightHinged(door),face=right?'bottom':'top';
    const panel=byId.get((match[1]||'')+'upright-'+(Number(match[2])+(right?1:0)));
    if(!panel)continue;
    const height=door.pose.origin[2]+cup.y-panel.pose.origin[2];
    const plate=plates.get(panel.id+':'+face+':'+Math.round((height-16)*100));
    if(!plate)continue;
    if(!byPanel.has(panel.id))byPanel.set(panel.id,[]);
    byPanel.get(panel.id).push({face,plate:[plate.x,height],cup,closedCup:rigidTransform(door.pose).point([cup.x,cup.y,-3])});
  }
  return byPanel;
}

export function fittingInspectionTargets(parts, plan, members, run, bay) {
  const prefix = run === 'return' ? 'wing-' : '';
  const byId = new Map(parts.map(part => [part.id, part]));
  const left = byId.get(prefix + 'upright-' + (bay + 1));
  const right = byId.get(prefix + 'upright-' + (bay + 2));
  const result = {};
  if (!left || !right || plan.issues.length) return result;
  function view(panel, hole, span, code, section = [], localDirection) {
    const transform = rigidTransform(panel.pose);
    const sign = hole.face === 'bottom' ? -1 : 1;
    return {position:transform.point([hole.x, hole.y, sign < 0 ? 0 : panel.thickness]),
      direction:transform.vector(localDirection ?? [-1, .12, sign * (span > 350 ? .32 : .65)]), span, code, section};
  }
  const joints = (plan.joints || []).filter(joint => joint.run === run && joint.station === 'front');
  const joint = joints.find(j => j.cam.partId === left.id && j.passage.edge === 'yMin') ||
    joints.find(j => j.cam.partId === right.id && j.passage.edge === 'yMin');
  if (joint) {
    const zikon = joint.cam.hardware === zikon808.housing;
    const cam = byId.get(joint.cam.partId), receiver = byId.get(joint.receiver.partId);
    if (cam && receiver) {
      // Look across the section from behind the cap so the cam, stud and
      // receiver are visible together. Mirror this view for the opposite face.
      const acrossBore = joint.cam.face === 'bottom' ? .72 : -.72;
      result.joinery = view(cam, joint.cam, 126, zikon ? 'WOW Zikon 808 / 810' : 'Häfele Minifix 15',
        [cam.id, receiver.id], [-1, .35, acrossBore]);
    }
  }
  const bayPrefix = prefix + 'bay-' + (bay + 1) + '-';
  const cups = plan.operations.filter(op => op.role === 'hinge-cup' && op.partId.startsWith(bayPrefix + 'door-1'));
  const cup = cups[Math.floor(cups.length / 2)];
  if (cup) {
    const door = byId.get(cup.partId), panel = isRightHinged(door) ? right : left;
    const height = door.pose.origin[2] + cup.y - panel.pose.origin[2];
    const face = panel === left ? 'top' : 'bottom';
    const plate = plan.operations.find(op => op.role === 'hinge-plate' && op.partId === panel.id && op.face === face && Math.abs(op.y - height + 16) < .01);
    if (plate) result.hinge = {...view(panel, {...plate, x:plate.x - 15, y:height}, 190, 'Blum ' + cup.hardware, [door.id]),
      link:{panel:panel.id, face, plate:[plate.x,height], cup}};
  }
  const drawerSection = parts.filter(part => part.id.startsWith(bayPrefix + 'drawer-')).map(part => part.id);
  const rail = members.get(left.id)?.find(m => m.face === 'top' && m.member === 'cabinet');
  if (rail) result.runner = view(left, {face:rail.face, x:rail.start + rail.length * .43, y:rail.center}, rail.length + 115, 'SAMET ' + rail.sku, drawerSection);
  else {
    const bore = plan.operations.find(op => op.role === 'runner-system' && op.partId === left.id && op.face === 'top');
    if (bore) result.runner = view(left, {...bore, x:bore.x - 37 + 450 * .43}, 565, 'Blum ' + bore.hardware, drawerSection);
  }
  if(result.runner)result.runner.direction=rigidTransform(left.pose).vector([-.56,.68,.58]);
  return result;
}
