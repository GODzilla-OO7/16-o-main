"""Small bpy helpers. Geometry comes in glTF space and is turned to Blender space (x,-z,y)."""
import bpy, numpy as np, math
from mathutils import Vector, Matrix
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def g2b(V): V = np.asarray(V, float); return np.stack([V[..., 0], -V[..., 2], V[..., 1]], -1)
def b2g(V): V = np.asarray(V, float); return np.stack([V[..., 0], V[..., 2], -V[..., 1]], -1)
def mat(name, col, rough=.7, metal=0, vcol=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
def mesh(name, V, F, material=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(g2b(V).tolist(), [], [list(map(int, f)) for f in F]); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material: me.materials.append(material)
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    return o
def render(path, cam, look, size=(500, 800), fov=30, samples=20, bg=(.55, .65, .8), sun=3.5):
    sc = bpy.context.scene
    for n in ('_cam', '_sun', '_fill'):
        if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])
    c = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam')); sc.collection.objects.link(c); sc.camera = c
    a, b = Vector(g2b(cam)), Vector(g2b(look)); c.location = a; c.rotation_euler = (b - a).to_track_quat('-Z', 'Y').to_euler()
    c.data.sensor_fit = 'VERTICAL'; c.data.angle = math.radians(fov)
    l = bpy.data.objects.new('_sun', bpy.data.lights.new('_sun', 'SUN')); l.data.energy = sun; l.data.angle = .1; l.rotation_euler = (math.radians(42), 0, math.radians(38)); sc.collection.objects.link(l)
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    n = sc.world.node_tree.nodes.get('Background') or sc.world.node_tree.nodes.new('ShaderNodeBackground')
    n.inputs[0].default_value = (*bg, 1); n.inputs[1].default_value = .7
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 3
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.filepath = path; sc.render.image_settings.file_format = 'JPEG' if path.endswith('jpg') else 'PNG'
    bpy.ops.render.render(write_still=True)
