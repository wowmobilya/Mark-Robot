import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fittings} from '../modules/cad/sofa-fittings.mjs';
import {fittingMesh,fittingSize} from '../modules/cad/sofa-fitting-mesh.mjs';

test('every Doctor Sofa ID has a compact, finite, oriented preview with a centred envelope',()=>{
  const previews=new Set();
  for(const {id} of fittings){
    const size=fittingSize(id), parts=fittingMesh(id), hash=createHash('sha256');
    assert.ok(size.length===3&&size.every(v=>Number.isFinite(v)&&v>0));
    assert.ok(parts.length&&parts.length<=7);
    const min=[1,1,1],max=[-1,-1,-1];
    let triangles=0;
    for(const {positions:p,normals:n,indices:f,color,roughness,metallic} of parts){
      assert.ok(p instanceof Float32Array&&n instanceof Float32Array&&f instanceof Uint32Array);
      assert.ok(p.length===n.length&&p.length%3===0&&f.length%3===0);
      assert.match(color,/^#[\da-f]{6}$/i);
      assert.ok([roughness,metallic].every(x=>x>=0&&x<=1));
      hash.update(p).update(f).update(color);
      for(let i=0;i<p.length;i+=3){
        assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-6);
        for(let k=0;k<3;k++){
          min[k]=Math.min(min[k],p[i+k]);max[k]=Math.max(max[k],p[i+k]);
        }
      }
      for(let i=0;i<f.length;i+=3){
        const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
        const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
        const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
        const alignment=(y*w-z*v)*n[a]+(z*u-x*w)*n[a+1]+(x*v-y*u)*n[a+2];
        assert.ok(alignment>0,'degenerate or inverted face, product '+id+' index '+i+' finish '+color);
      }
      triangles+=f.length/3;
    }
    assert.ok(triangles>=12&&triangles<=1800,'triangle budget '+id);
    assert.deepEqual(min,[-.5,-.5,-.5]);assert.deepEqual(max,[.5,.5,.5]);
    previews.add(hash.digest('hex'));
  }
  assert.equal(previews.size,fittings.length);
});

test('trim and mechanical products sharing a DR code have independent transferable geometry',()=>{
  assert.deepEqual(fittings.filter(item=>item.code==='DR-88').map(x=>x.id),[373,374]);
  assert.notDeepEqual(fittingSize(373),fittingSize(374));
  const a=fittingMesh('374')[0],b=fittingMesh(374)[0];
  assert.deepEqual(a.positions,b.positions);
  structuredClone(a,{transfer:[a.positions.buffer]});
  assert.ok(b.positions.byteLength>0);
  assert.throws(()=>fittingMesh('DR-88'),RangeError);
  assert.throws(()=>fittingSize(380),RangeError);
});
