"""Metric catalog set. All set dressing is generated in Blender from local geometry."""
import math
import bpy
from mathutils import Vector


def gpu(scene):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "METAL", "HIP", "CUDA", "ONEAPI"):
        try:
            prefs.compute_device_type = backend
            prefs.refresh_devices()
            if any(d.type == backend for d in prefs.devices):
                for device in prefs.devices:
                    device.use = device.type == backend
                scene.cycles.device = "GPU"
                return
        except (TypeError, RuntimeError):
            pass


def textured(name, low, high, scale, distance, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bs = nodes.get("Principled BSDF")
    bs.inputs["Roughness"].default_value = roughness
    tex = nodes.new("ShaderNodeTexCoord")
    stretch = nodes.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = scale
    links.new(tex.outputs["Object"], stretch.inputs[0])
    grain = nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 1
    grain.inputs["Detail"].default_value = 3
    links.new(stretch.outputs[0], grain.inputs[0])
    ramp = nodes.new("ShaderNodeValToRGB")
    for element, col in zip(ramp.color_ramp.elements, (low, high)):
        element.color = (*col, 1)
    links.new(grain.outputs["Fac"], ramp.inputs[0])
    links.new(ramp.outputs[0], bs.inputs["Base Color"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .2
    bump.inputs["Distance"].default_value = distance
    links.new(grain.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bs.inputs["Normal"])
    mat.diffuse_color = (*tuple((x+y)/2 for x,y in zip(low,high)), 1)
    return mat


def plane(name, size, position, mat, angle=0):
    bpy.ops.mesh.primitive_plane_add(size=size, location=position, rotation=(angle,0,0))
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def set_room(center, span, floor_z):
    """A warm floor, plaster backdrop and daylight. The backdrop is one-sided for orbit shots."""
    cx, cy, _ = center
    wood = textured("Honey oak · open grain", (.22,.134,.075), (.54,.38,.245), (1.6,78,20), .00035, .59)
    floor = plane("Oak floor", span*100, (cx,cy,floor_z), wood)
    # Staggered plank seams mixed with a narrow grain, both in real metres.
    tree = wood.node_tree
    nodes, links = tree.nodes, tree.links
    brick = nodes.new("ShaderNodeTexBrick")
    links.new(next(n for n in nodes if n.type=="TEX_COORD").outputs["Object"], brick.inputs["Vector"])
    for key,val in (("Scale",1),("Mortar Size",.0009),("Mortar Smooth",.85),("Brick Width",1.4),("Row Height",.19)):
        brick.inputs[key].default_value=val
    brick.inputs["Color1"].default_value=(1,1,1,1)
    brick.inputs["Color2"].default_value=(.81,.78,.75,1)
    brick.inputs["Mortar"].default_value=(.45,.37,.27,1)
    mix=nodes.new("ShaderNodeMixRGB"); mix.blend_type="MULTIPLY"; mix.inputs[0].default_value=.83
    links.new(next(n for n in nodes if n.type=="VALTORGB").outputs[0],mix.inputs[1])
    links.new(brick.outputs["Color"],mix.inputs[2])
    links.new(mix.outputs[0],nodes.get("Principled BSDF").inputs["Base Color"])
    plaster = textured("Lime plaster", (.435,.338,.251), (.66,.54,.415), (11,11,11), .00065, .92)
    wall=plane("Studio backdrop",span*45,(cx,cy+span*.84,floor_z),plaster,math.pi/2)
    t=plaster.node_tree
    # Cameras behind the sheet can see the furniture throughout a turntable orbit.
    mixer=t.nodes.new("ShaderNodeMixShader")
    t.links.new(t.nodes.new("ShaderNodeNewGeometry").outputs["Backfacing"],mixer.inputs[0])
    t.links.new(t.nodes.get("Principled BSDF").outputs[0],mixer.inputs[1])
    t.links.new(t.nodes.new("ShaderNodeBsdfTransparent").outputs[0],mixer.inputs[2])
    t.links.new(mixer.outputs[0],t.nodes.get("Material Output").inputs["Surface"])
    return floor,wall
