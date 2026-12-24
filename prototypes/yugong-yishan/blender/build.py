# PROTOTYPE - NOT FOR PRODUCTION
"""Rebuild in place from the repository root:
 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P prototypes/yugong-yishan/blender/build.py
Optional after -- : --no-render, or --only son kid ... (preview subset, no export).
"""
from math import *
from pathlib import Path
import bpy, mathutils, numpy as np
from mathutils import Vector, Euler
from mathutils.bvhtree import BVHTree
import base64, json, struct, zlib, random, sys, argparse

root = Path(__file__).resolve().parent
out = root.parents[2] / '.scratch/codex/r2'
out.mkdir(parents=True, exist_ok=True)
cli = argparse.ArgumentParser()
cli.add_argument('--only', nargs='+')
cli.add_argument('--no-render', action='store_true')
cli.add_argument('--sheet', action='store_true', help='Render just the cast together')
args = cli.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
rig = json.loads((root/'rig.json').read_text())
models = {}
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def start(name):
    global current
    current = name
    random.seed(name + '-20261224')
    models[name] = {}
    part('body')

def part(key):
    global batch
    batch = models[current].setdefault(key, [])

def mesh(c, verts, faces, smooth=True, uv=None, sub=0, bevel=0):
    """Evaluate Blender modifiers and split only UV and hard-normal seams.
    Coordinates stay Y up until the final Cycles stage.
    """
    if args.only and current not in args.only:
        return
    color, _, tile = c.lstrip('#').partition(':')
    tile = tile or 'paper'
    rgb = tuple(bytes.fromhex(color))
    me = bpy.data.meshes.new('surface')
    me.from_pydata(verts, [], faces)
    me.update()
    for f in me.polygons:
        f.use_smooth = smooth
    layer = me.uv_layers.new()
    # Box projection for cut timber, cylindrical unwrapping for continuous sections.
    if uv is None:
        p = np.array(verts, dtype=float)
        a = p.min(0)
        span = np.maximum(p.max(0)-a, 1e-6)
        p = (p-a)/span
    for f in me.polygons:
        if uv is None:
            axes = [0,1,2]
            axes.pop(max(axes,key=lambda k: abs(f.normal[k])))
            axes.sort(key=lambda i: span[i])
            coords = [(p[i,axes[0]],p[i,axes[1]]) for i in f.vertices]
        else:
            coords = [uv[i] for i in f.vertices]
            if isinstance(uv,Angular) and len(coords)<=4 and max(t[0] for t in coords)-min(t[0] for t in coords)>.65:
                coords = [(1 if u<.01 else u,v) for u,v in coords]
        for j,co in zip(f.loop_indices,coords):
            layer.data[j].uv = co
    source = me
    if sub or bevel:
        ob = bpy.data.objects.new('carving', me)
        scene.collection.objects.link(ob)
        if bevel:
            mod = ob.modifiers.new('edge wear','BEVEL')
            mod.width = bevel
            mod.segments = 1
            mod.harden_normals = True
        if sub:
            mod = ob.modifiers.new('silhouette','SUBSURF')
            mod.levels = sub
            mod.uv_smooth = 'PRESERVE_BOUNDARIES'
        evaluated = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = evaluated.to_mesh()
    layer = me.uv_layers.active.data
    me.calc_loop_triangles()
    normals = [tuple(n.vector) for n in me.corner_normals]
    vertices = [tuple(v.co) for v in me.vertices]
    weld = [tuple(v.normal) for v in me.vertices]
    lookup, points, triangles = {}, [], []
    for tri in me.loop_triangles:
        face = []
        for i,j in zip(tri.vertices,tri.loops):
            k = (i, normals[j], tuple(layer[j].uv))
            if k not in lookup:
                lookup[k] = len(points)
                points.append((vertices[i],k[1],atlas_uv(tile,*k[2]),weld[i]))
            face.append(lookup[k])
        triangles.append(tuple(face))
    batch.append((rgb,points,triangles))
    if sub or bevel:
        evaluated.to_mesh_clear()
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(source)

class Angular(list):
    """Identify closed UV strips with a seam on the hidden side."""

def box(c,center,size,bevel=0,rot=(0,0,0)):
    r = Euler(rot).to_matrix()
    v = [tuple(Vector(center)+r@Vector((x*size[0]/2,y*size[1]/2,z*size[2]/2)))
         for z in (-1,1) for y in (-1,1) for x in (-1,1)]
    mesh(c,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],False,bevel=bevel)

def rings(c,rows,caps=True,sub=0,vs=None):
    n = len(rows[0])
    h = len(rows)
    faces = []
    for j in range(h-1):
        for i in range(n):
            k = j*n+i
            b = j*n+(i+1)%n
            faces.append((k,b,b+n,k+n))
    if caps:
        faces.extend([tuple(reversed(range(n))), tuple(range((h-1)*n,h*n))])
    uv = Angular((i/n,vs[j] if vs else j/(h-1)) for j in range(h) for i in range(n))
    mesh(c,[p for row in rows for p in row],faces,True,uv,sub)

def loft(c,rows,n=10,caps=True,sub=0,fold=0):
    sections = []
    for j,row in enumerate(rows):
        y,w,d,x,z = (*row,0,0)[:5]
        section = []
        for i in range(n):
            a = tau*(i/n-.5)
            k = 1+fold*(sin(5*a+j*.34)+.42*cos(3*a-j*.55))
            section.append((x+w*sin(a)*k,y+fold*w*.35*sin(3*a+.9*j),z+d*cos(a)*k))
        sections.append(section)
    rings(c,sections,caps,sub)

def ball(c,center,radii,n=8,m=5):
    x,y,z = center
    w,h,d = radii
    pts,uv,faces = [(x,y-h,z)],Angular([(.5,0)]),[]
    for j in range(1,m):
        b = pi*(j/m-.5)
        for i in range(n):
            a = tau*(i/n-.5)
            pts.append((x+w*sin(a)*cos(b),y+h*sin(b),z+d*cos(a)*cos(b)))
            uv.append((i/n,j/m))
            k,l = (j-1)*n+1+i,(j-1)*n+1+(i+1)%n
            faces.append((0,l,k) if j==1 else (k-n,l-n,l,k))
            if j==m-1: faces.append((k,l,1+(m-1)*n))
    pts.append((x,y+h,z))
    uv.append((.5,1))
    mesh(c,pts,faces,True,uv)

def tube(c,points,r,n=6,caps=True):
    p = list(map(Vector,points))
    rings3 = []
    right = None
    for j,o in enumerate(p):
        axis = (p[min(len(p)-1,j+1)]-p[max(0,j-1)]).normalized()
        if right is None or abs(right.dot(axis))>.995:
            right = Vector((1,0,0)) if abs(axis.x)<.95 else Vector((0,0,1))
        front = right.cross(axis).normalized()
        right = axis.cross(front)
        rad = r[j] if isinstance(r,(list,tuple)) else r
        rings3.append([tuple(o+rad*(front*cos(tau*i/n)+right*sin(tau*i/n))) for i in range(n)])
    rings(c,rings3,caps)

def run(script):
    path = root/script
    exec(compile(path.read_text(),str(path),'exec'), globals())

run('paint.py')
run('people.py')
for source in ('tools.py','village.py'):
    if not args.only or (root/source).exists():
        run(source)
run('export.py')
