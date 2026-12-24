# PROTOTYPE - NOT FOR PRODUCTION
"""CPU turntable stills from the *packed* buffers, including ink and AO."""
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 6
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = True
scene.cycles.transparent_max_bounces = 32
scene.render.resolution_x = 640
scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('Paper')
scene.world.color = (.66,.71,.75)
cam = bpy.data.cameras.new('Portrait')
cam.type = 'ORTHO'
camera = bpy.data.objects.new('Portrait',cam)
scene.collection.objects.link(camera)
scene.camera = camera
for direction, power, angle, tint in [((-4,-5,7),2.15,.25,(1,.88,.71)),((3,4,5),1.7,.38,(.83,.94,1))]:
    sun = bpy.data.lights.new('Sun','SUN')
    sun.energy, sun.angle, sun.color = power, angle, tint
    lamp = bpy.data.objects.new('Light',sun)
    lamp.rotation_euler = Vector(direction).to_track_quat('Z','Y').to_euler()
    scene.collection.objects.link(lamp)
bpy.ops.mesh.primitive_plane_add(size=200)
floor = bpy.context.object
paper = bpy.data.materials.new('Rice')
paper.diffuse_color = (.75,.67,.52,1)
floor.data.materials.append(paper)

def shader(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    net = mat.node_tree
    net.nodes.clear()
    make = lambda t: net.nodes.new('ShaderNode'+t)
    link = net.links.new
    output = make('OutputMaterial')
    if name=='Ink':
        mix = make('MixShader')
        link(make('NewGeometry').outputs['Backfacing'],mix.inputs[0])
        link(make('BsdfTransparent').outputs[0],mix.inputs[1])
        pigment = make('Emission')
        pigment.inputs[0].default_value = (.015,.013,.012,1)
        link(pigment.outputs[0],mix.inputs[2])
        link(mix.outputs[0],output.inputs[0])
    else:
        img = make('TexImage')
        img.image = bpy.data.images.load(str(out/'atlas.png'))
        vc = make('VertexColor')
        vc.layer_name = 'AO'
        mix = make('MixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        link(img.outputs[0],mix.inputs[1])
        link(vc.outputs[0],mix.inputs[2])
        diffuse = make('BsdfDiffuse')
        link(mix.outputs[0],diffuse.inputs[0])
        link(diffuse.outputs[0],output.inputs[0])
    return mat

painted, black = shader('Gouache'),shader('Ink')
def xyz(p):
    return (p.x,-p.z,p.y)

def preview(key,groups,study=False):
    positions,outer,normals,colors,uvs,faces = [],[],[],[],[],[]
    width = rig.get(key,{}).get('outline',dict(house=.06,hut=.05,pier=.04,stall=.04,
        dock=.04,pine=.038,rock=.027,pile=.04,jam=.016,bamboo=.013,bush=.017,grass=0,heap=.019).get(key,.012))
    for name,(raw,indices) in groups.items():
        for org,rot in poses(key,name):
            offset = len(positions)
            for tup in struct.iter_unpack('<3f3b2H3B3bx',base64.b64decode(raw)):
                v = org+rot@Vector(tup[:3])
                positions.append(xyz(v))
                outer.append(xyz(v+rot@Vector(tup[11:])*(width/127)))
                normals.append(xyz((rot@Vector(tup[3:6])).normalized()))
                colors.append([*(i/255 for i in tup[8:11]),1])
                uvs.append(tuple(i/65535 for i in tup[6:8]))
            faces.extend(tuple(offset+i for i in f) for f in struct.iter_unpack('<3H',base64.b64decode(indices)))
    objects = []
    for name,pts,mat in [('Body',positions,painted),('Ink',outer,black)]:
        if mat==black and not width: continue
        me = bpy.data.meshes.new(name)
        me.from_pydata(pts,[],faces)
        me.update()
        obj = bpy.data.objects.new(name,me)
        scene.collection.objects.link(obj)
        objects.append(obj)
        me.materials.append(mat)
        if mat==black:
            obj.visible_shadow = obj.visible_diffuse = obj.visible_glossy = False
        else:
            layer = me.uv_layers.new()
            for loop in me.loops: layer.data[loop.index].uv = uvs[loop.vertex_index]
            vc = me.color_attributes.new(name='AO',type='BYTE_COLOR',domain='POINT')
            for j,tint in enumerate(colors): vc.data[j].color_srgb = tint
            for f in me.polygons: f.use_smooth = True
            me.normals_split_custom_set_from_vertices(normals)
    if study:
        return objects,positions
    floor.location.z = min(p[2] for p in positions)-.003
    az = dict(boat=1.09,zhisou=.86,turtle=.83,biandan=1.19,hoe=.84,pier=.94,son=.17,kid=.53).get(key,.35)
    el = .12 if key in rig and key not in ('boat','turtle') else .38
    direction = Vector((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))
    q = direction.to_track_quat('Z','Y')
    camera.rotation_euler = q.to_euler()
    p = np.array([q.inverted()@Vector(v) for v in positions])
    camera.location = q@Vector((p.max(0)+p.min(0))/2)+direction*25
    cam.ortho_scale = max(np.ptp(p,axis=0)[:2])*1.14
    scene.render.filepath = str(out/(key+'.png'))
    bpy.ops.render.render(write_still=True)
    for obj in objects:
        bpy.data.meshes.remove(obj.data,do_unlink=True)


def hands():
    # Match the camera-relative XYZ rotations used by placeHands in index.html.
    mat = mathutils.Matrix
    basis = mat.Rotation(pi/2,4,'X')
    floor.hide_render = True
    cam.type = 'PERSP'
    cam.clip_start = .05
    cam.lens = cam.sensor_width/(2*np.tan(radians(36))*16/9)
    scene.render.resolution_x,scene.render.resolution_y = 1280,720
    camera.matrix_world = basis
    for key,pos,rot in [('jiben',(-.273,-.362,-.74),(.182,0,0)),
                        ('hoe',(.4,-.38,-.68),(-.5,-.74,-.35))]:
        objects,_ = preview(key,payload['meshes'][key],True)
        pose = basis@mat.Translation(pos)
        for axis,angle in zip('XYZ',rot):
            pose = pose@mat.Rotation(angle,4,axis)
        for obj in objects:
            obj.matrix_world = pose@mat.Scale(.55,4)@basis.inverted()
    scene.render.filepath = str(out/'hands.png')
    bpy.ops.render.render(write_still=True)

def cast_sheet():
    # Two ranks on the same paper ground, framed like the in-game study sheet.
    elevation = .174
    floor.location.z = -.003
    for i,key in enumerate(rig):
        objects,pts = preview(key,payload['meshes'][key],True)
        angle = dict(boat=1.19,zhisou=.79,turtle=.88,son=.21,kid=.49,giant=-.35).get(key,.33)
        yaw = Euler((0,0,angle)).to_matrix()
        p = np.array([yaw@Vector(v) for v in pts])
        scale = min(2.29/np.ptp(p[:,2]),2.68/np.ptp(p[:,0]))
        center = (p.min(0)+p.max(0))*.5
        for obj in objects:
            obj.rotation_euler.z = angle
            obj.scale = (scale,)*3
            obj.location = ((i%5-2)*3-center[0]*scale, (1.53 if i<5 else -1.53)/sin(elevation)-center[1]*scale,0)
    scene.render.resolution_x,scene.render.resolution_y = 2000,860
    direction = Vector((0,-cos(elevation),sin(elevation)))
    camera.rotation_euler = direction.to_track_quat('Z','Y').to_euler()
    camera.location = Vector((0,0,1.04))+direction*35
    cam.ortho_scale = 15.25
    scene.render.filepath = str(out/'figures.png')
    bpy.ops.render.render(write_still=True)

if not args.sheet:
    for key,groups in payload['meshes'].items():
        preview(key,groups)
if not args.only:
    cast_sheet()
    for obj in list(scene.objects):
        if obj.type=='MESH' and obj!=floor:
            bpy.data.meshes.remove(obj.data,do_unlink=True)
    hands()
