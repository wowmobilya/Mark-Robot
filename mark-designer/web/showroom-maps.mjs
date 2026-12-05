// The exporter and interactive viewer embed the same maps and real capture size (metres).
const surfaces={
  deck:{prefix:'wood_floor_deck',repeat:[1.8,1.8],suffixes:['diff_1k','nor_gl_1k','arm_1k']},
  marble:{prefix:'marble_rock_02',repeat:[2.00208,2.00208]},
  wall:{prefix:'white_plaster_02',repeat:[1,1]},
  rug:{prefix:'poly_wool_herringbone',repeat:[.27008,.27570]}
};
export async function loadShowroomMaps(type,load){
  async function read(surface){
    const {prefix,repeat,suffixes}=surface;
    const names=suffixes?suffixes.map(s=>prefix+'_'+s+'.jpg'):['color','normal','arm'].map(s=>prefix+'-'+s+'.jpg');
    const [color,normal,arm]=await Promise.all(names.map(load));
    return {color,normal,arm,repeat};
  }
  // All rooms share the polished stone, painted plaster, wool and timber scans.
  const needed=type==='studio'?[surfaces.marble,surfaces.wall]:[surfaces.marble,surfaces.wall,surfaces.rug,surfaces.deck];
  const [floor,wall,rug,wood]=await Promise.all(needed.map(read));
  return type==='studio'?{floor,wall}:{floor,wall,rug,wood};
}
