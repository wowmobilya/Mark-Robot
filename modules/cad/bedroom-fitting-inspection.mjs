import {hafeleRailSocket,ovalRail,wardrobeRailSockets} from './bedroom-rail-socket.mjs?v=587';
import {rigidTransform} from '../../cad-face-sketch.mjs?v=350';
import {isRightHinged} from './bedroom-hinge-side.mjs?v=538';
import {findSmartSlide} from './bedroom-concealed-runner.mjs?v=592';
import {findSametRunner} from './bedroom-hardware.mjs?v=593';
import {zikon808} from './bedroom-joinery.mjs?v=592';

export function sametPreviewMembers(parts, plan, spec) {
  const result = new Map();
  const byId = new Map(parts.map(part => [part.id, part]));
  function add(part, face, start, center, profile, member) {
    if (!result.has(part.id)) result.set(part.id, []);
    result.get(part.id).push({face, start, center, length:profile.length, height:profile.height,
      clearance:profile.sideClearance, member, family:profile.family, sku:profile.code});
  }
  for (const mount of plan.runnerMounts || []) {
    const run = mount.run === 'return' ? spec.returnWing : spec;
    const selection=run?.bays[mount.bay - 1]?.hardware?.runner;
    const profile=findSametRunner(selection)||findSmartSlide(selection);
    const left = byId.get(mount.leftPanel), right = byId.get(mount.rightPanel);
    const drawer = mount.partId.replace(/bottom$/, '');
    const leftDrawer = byId.get(drawer + 'side-1'), rightDrawer = byId.get(drawer + 'side-2');
    if (!profile || !left || !right || !leftDrawer || !rightDrawer) continue;
    // In each run local X follows the rail. The manual centres the slide on the
    // drawer side and sets both members back 2 mm from their front datum.
    const origin = part => (part.wardrobeLocalPose || part.pose).origin;
    const front = Math.max(origin(left)[1], origin(right)[1], origin(leftDrawer)[1]);
    if(profile.family==='concealed'){
      const underside=origin(byId.get(mount.partId))[2];
      for(const [panel,drawerSide,face] of [[left,leftDrawer,'top'],[right,rightDrawer,'bottom']]){
        add(panel,face,front-origin(panel)[1]+profile.frontSetback,underside-origin(panel)[2],profile,'cabinet');
        add(drawerSide,face,0,profile.bottomRecess,profile,'drawer');
      }
      continue;
    }
    const center = origin(leftDrawer)[2] + leftDrawer.height / 2;
    add(left, 'top', front - origin(left)[1] + profile.frontSetback, center - origin(left)[2], profile, 'cabinet');
    add(right, 'bottom', front - origin(right)[1] + profile.frontSetback, center - origin(right)[2], profile, 'cabinet');
    add(leftDrawer, 'bottom', profile.frontSetback, leftDrawer.height / 2, profile, 'drawer');
    add(rightDrawer, 'top', profile.frontSetback, rightDrawer.height / 2, profile, 'drawer');
  }
  return result;
}

// Virtual mount coordinates are deliberately separate from panel drilling.
export function referenceHingeParts(parts,plan){
  const mounts=new Map();
  if(plan.issues.length)return mounts;
  function add(id,row){
    if(!mounts.has(id))mounts.set(id,[]);
    mounts.get(id).push(row);
  }
  for(const row of plan.hingeReviews||[]){
    const r=row.reference;
    if(!r)continue;
    const panel=(row.run==='return'?'wing-':'')+'upright-'+(row.bay+(r.face==='bottom'?1:0));
    for(const station of r.stations){
      const cup={partId:row.partId,face:'bottom',x:station.x,y:station.y,depth:13,diameter:35,
        hardware:r.profile,role:r.frame?'frame-hinge':'hinge-cup',reference:true};
      add(row.partId,cup);
      if(!r.frame)for(const dy of [-22.5,22.5]){
        const door=parts.find(p=>p.id===row.partId);
        const screw=/71B7[56]50/.test(r.profile);
        add(row.partId,{...cup,x:cup.x+(cup.x<door.width/2?9.5:-9.5),y:cup.y+dy,diameter:screw?3.5:8,role:screw?'hinge-boss-screw':'hinge-inserta'});
      }
      for(const dy of [-16,16])add(panel,{partId:panel,face:r.face,x:r.plateX,y:station.plateY+dy,
        hardware:'174H7100E',role:'hinge-plate',diameter:5,reference:true});
    }
  }
  return mounts;
}

// Connect a door cup only to its own installed plate, using the actual drilling
// positions (including shelf-clearance shifts and either side of a divider).
export function mountedHingeLinks(parts,plan){
  const byPanel=new Map();
  if(plan.issues.length)return byPanel;
  const byId=new Map(parts.map(part=>[part.id,part]));
  const plates=new Map();
  const refs=[...referenceHingeParts(parts,plan).values()].flat();
  for(const op of [...plan.operations,...refs]){
    if(op.role!=='hinge-plate')continue;
    const key=op.partId+':'+op.face;
    if(!plates.has(key))plates.set(key,[]);
    plates.get(key).push(op);
  }
  for(const cup of [...plan.operations,...(plan.frameMounts||[]),...refs]){
    if(cup.role!=='hinge-cup'&&cup.role!=='frame-hinge')continue;
    const match=/^(wing-)?bay-(\d+)-door-\d+$/.exec(cup.partId);
    const door=byId.get(cup.partId);
    if(!match||!door)continue;
    const right=isRightHinged(door),face=right?'bottom':'top';
    const panel=byId.get((match[1]||'')+'upright-'+(Number(match[2])+(right?1:0)));
    if(!panel)continue;
    const height=door.pose.origin[2]+cup.y-panel.pose.origin[2];
    // The plate is rounded to 0.001 mm but the door datum can be fractional.
    // An absolute tolerance avoids dropping an arm across a rounding boundary.
    const plate=plates.get(panel.id+':'+face)?.find(p=>Math.abs(p.y-(height-16))<=.001);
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
      if(zikon&&joint.receiver.hardware===zikon808.insert){
        const socket=joint.receiver,side=socket.face==='bottom'?-1:1;
        const sleeve=view(receiver,socket,36,zikon808.insert,[cam.id,receiver.id],[-.65,-1,.4*side]);
        const surface=side<0?0:receiver.thickness;
        sleeve.position=rigidTransform(receiver.pose).point([socket.x,socket.y,surface-side*socket.depth/2]);
        result.sleeve=sleeve;
      }
    }
  }
  const bayPrefix = prefix + 'bay-' + (bay + 1) + '-';
  const refs=[...referenceHingeParts(parts,plan).values()].flat();
  const cups = [...plan.operations,...(plan.frameMounts||[]),...refs].filter(op => (op.role === 'hinge-cup'||op.role==='frame-hinge') && op.partId.startsWith(bayPrefix + 'door-'));
  const cup = cups[Math.floor(cups.length / 2)];
  if (cup) {
    const door = byId.get(cup.partId), panel = isRightHinged(door) ? right : left;
    const height = door.pose.origin[2] + cup.y - panel.pose.origin[2];
    const face = panel === left ? 'top' : 'bottom';
    const plate = [...plan.operations,...refs].find(op => op.role === 'hinge-plate' && op.partId === panel.id && op.face === face && Math.abs(op.y - height + 16) < .01);
    // At 90° opening the cup flange and the plate face the interior of the bay.
    // Look across that bay toward the joint, centring the span between the open cup and plate.
    if (plate) result.hinge = {...view(panel, {...plate, x:plate.x - 42, y:height+5}, 173, 'Blum ' + cup.hardware, [door.id],
      [-.48,.24,face==='top'?1:-1]),
      reference:Boolean(cup.reference),link:{panel:panel.id, face, plate:[plate.x,height], cup}};
  }
  const seamMounts=(plan.rearSeamMounts||[]).filter(m=>m.run===run&&(m.supportId===left.id||m.supportId===right.id));
  if(seamMounts.length){
    const screw=seamMounts[Math.floor(seamMounts.length/2)],sheet=byId.get(screw.partId);
    if(sheet)result.rearScrew=view(sheet,screw,42,'MESAN '+screw.hardware,[],[.25,.12,-1]);
  }
  const socket=wardrobeRailSockets(parts).get(left.id)?.find(mount=>mount.face==='top');
  if(socket){
    const pinned=socket.railSocket===hafeleRailSocket.id;
    const height=pinned?hafeleRailSocket.height:ovalRail.socketHeight;
    const code=pinned?'Häfele '+hafeleRailSocket.socket:'MESAN '+ovalRail.socket;
    result.railSocket=view(left,{...socket,y:socket.y+height/2},145,code,[],[-.9,-.28,.9]);
  }
  const shelfMounts=[...(plan.manualFasteners||[]),...plan.operations].filter(op=>op.role==='shelf-pin');
  const support=shelfMounts.find(op=>op.partId===left.id&&op.face==='top') || shelfMounts.find(op=>op.partId===right.id&&op.face==='bottom');
  if(support){
    const panel=byId.get(support.partId);
    const sign=support.face==='top'?1:-1;
    result.shelfPin=view(panel,support,42,support.hardware,[],[-.7,-.52,.85*sign]);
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
