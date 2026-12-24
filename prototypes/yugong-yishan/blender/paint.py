# PROTOTYPE - NOT FOR PRODUCTION
"""Bake seamless fibres, ink strokes and portraits to a padded sRGB atlas.
The portrait brush works in unrolled radians and vertical head radii.
"""
tiles = 'paper wood cloth straw weave rock metal leaf soil hair skin tile yugong son kid giant zhisou god kuae brocade'.split()
N, pad = 384, 12
side = N+2*pad
atlas = np.empty((4*side,5*side,3),np.uint8)

def atlas_uv(tile,u,v):
    k = tiles.index(tile)
    return ((k%5*side+pad+.5+u*(N-1))/(side*5),(k//5*side+pad+.5+v*(N-1))/(side*4))

def portrait(name,u,v):
    x,y = (u-.5)*tau, v*2-1
    a = abs(x)
    aged = name in ('yugong','zhisou')
    child, fear = name=='kid',name=='god'
    stern = name in ('giant','kuae')
    skin = dict(yugong='e9ae78',son='efb078',kid='ffca94',giant='cc8350',
                zhisou='e8b380',god='ee9863',kuae='e4a367')[name]
    shade = .83+.19*np.exp(-x*x*.68-y*y*2.1)-.13*np.maximum(0,y)
    canvas = shade[:,:,None]*np.array(list(bytes.fromhex(skin)))
    def brush(mask,col,alpha=1):
        w = (alpha*mask)[:,:,None]
        canvas[:] += (np.array(list(bytes.fromhex(col)))-canvas)*w
    def oval(cx,cy,w,h,col,k=1,soft=.09,sym=True):
        dist = ((a if sym else x)-cx)**2/w**2+((y-cy)/h)**2
        brush(np.clip((1-dist)/soft+.4,0,1),col,k)
    def line(coords,col='321e1a',sym=True,alpha=1):
        # Tapered quadratic brush.
        X = a if sym else x
        A,B,D = map(np.array,coords)
        mask = np.zeros_like(x)
        for t in np.linspace(0,1,45):
            px,py,r = A*(1-t)**2+2*B*t*(1-t)+D*t*t
            mask = np.maximum(mask,np.clip((r-np.hypot(X-px,y-py))*135+.5,0,1))
        brush(mask,col,alpha)
    oval(.69,-.255,.45,.29,'c45332',.55,1)
    oval(.65,-.18,.31,.13,'ffaf70',.43,1)
    oval(.1,-.26,.21,.095,'9c4e28',.49,1)
    oval(.4,.105,.42,.23,'7a3622',.36,1)
    eye = .435 if child else .40
    h = .19 if child or fear else .082 if aged else .129
    w = .193 if fear else .156
    oval(eye,-.048,w+.024,h+.023,'42231b')
    oval(eye,-.055,w,h,'fff1d7')
    pupil = eye-.02+(.035 if name=='zhisou' else 0)
    r = .06 if fear else .118 if child else .091
    oval(pupil,-.047,r,h*.98 if not fear else .089,'251817')
    oval(pupil,-.076,r*.87,h*.52,'663b25')
    oval(pupil,-.034,r*.69,h*.67 if not fear else .059,'170f12')
    for s in (-1,1):
        oval(s*pupil-.03,-.01,.032,.033,'fff8de',sym=False)
    line([(eye-w-.04,-.05,.012),(eye,.018+h*1.56,.047),(eye+w+.09,-.025,.009)],'281918')
    if fear:
        line([(.115,.395,.044),(.315,.19,.086),(.76,.22,.012)])
        oval(0,-.497,.163,.169,'35161c')
        oval(0,-.59,.11,.055,'b06453')
        oval(.894,.012,.055,.109,'fff6cb',.85,sym=False)
    else:
        angle = .22 if stern else .125 if name in ('son','yugong') else -.034
        line([(.127,.21-angle/2,.044),(.404,.35,.084 if not child else .045),(.765,.203+angle/2,.01)],
             'fff0ce' if aged else '2b1b19')
        if aged:
            for j in range(2):
                line([(.57,-.104-j*.04,.013),(.73,-.128-j*.071,.018),(.86,-.08-j*.12,.002)],'803e21',alpha=.7)
                line([(0,.39+j*.107,.009),(.24,.38+j*.11,.018),(.51,.41+j*.1,.002)],'93502d',alpha=.55)
        if child:
            oval(0,-.485,.161,.103,'491e1a')
            oval(0,-.534,.105,.041,'d5815d')
            for dx,dy in [(0,0),(.109,.05),(.18,-.03)]: oval(.56+dx,-.284+dy,.022,.018,'984428')
        else:
            line([(-.221,-.435,.013),(.013,-.409 if stern else -.56,.032),(.255,-.45 if stern else -.378,.012)],sym=False)
            line([(-.081,-.54,.006),(.01,-.552,.017),(.106,-.53,.004)],'a55330',False)
    return canvas

def paint():
    rng = np.random.default_rng(20261224)
    v,u = np.mgrid[0:N,0:N]/N
    sn = lambda x:np.sin(tau*x)
    noise = rng.normal(0,1,u.shape)
    grain = sn(7*u+2*v+sn(4*v)*.09)*.02+sn(26*u+v)*.014
    grain += sn(52*u+sn(3*v+u)*.14)*.023
    f = u+.011*sn(2*v+u*2)+.008*sn(3*v-u)
    weave = np.mod(np.floor(u*24)+np.floor(v*14),2)
    warp = abs(np.sin(pi*24*u))
    weft = abs(np.sin(pi*14*v))
    straw = .79+.12*abs(sn(23*f))+.047*sn(95*f)+.03*sn(2*v+3*u)
    stone = sn(4*u+sn(v*3)*.27+v)*.045+sn(12*u+v*5+sn(5*v+u*3)*.43)*.031
    fabric = .928+.026*sn(118*u)+.026*sn(103*v)+grain*.42
    def border(x): return np.exp(-(x/.009)**2)
    patterns = dict(
        paper=.96+grain*.2,
        wood=.836+.054*sn(9*f)+.066*sn(26*f+.13*sn(v*3))+.04*sn(78*f)+.04*sn(4*u-v),
        cloth=fabric-.124*border(v-.089)-.124*border(v-.92),
        straw=straw, weave=np.where(weave,.52+.39*warp**.48+.055*weft,.58+.38*weft**.6+.04*warp)+grain*.72,
        rock=.86+stone+grain-.17*np.exp(-((stone-.051)/.006)**2),
        metal=.75+.14*sn(2*u+v)+.05*sn(v*6)+grain*.65,
        leaf=.84+.08*sn(6*v+abs(u-.5)*3)+.15*border(u-.5)+grain,
        soil=.85+stone+grain+.052*noise,
        hair=.75+.102*sn(18*f)+.053*sn(64*f)+.096*sn(2*v+u),
        skin=.949+.048*sn(.5*v)+grain*.28,
        tile=.78+.17*abs(sn(u*8))-.23*(np.mod(v*6,1)<.07),
        brocade=fabric-.22*(abs(abs(sn(8*u)) - abs(sn(3*v)))<.15)-.18*border(v-.112))
    for i,tile in enumerate(tiles):
        if tile in patterns:
            b = np.clip((patterns[tile]+.012*noise)*255,0,255).astype('uint8')
            a = np.repeat(b[:,:,None],3,axis=2)
        else:
            a = portrait(tile,u,v).clip(0,255).astype('uint8')
        x,y = i%5*side,i//5*side
        atlas[y:y+side,x:x+side] = np.pad(a,((pad,pad),(pad,pad),(0,0)),mode='edge')

def png(a):
    def chunk(kind,b):
        return struct.pack('>I',len(b))+kind+b+struct.pack('>I',zlib.crc32(kind+b))
    header = struct.pack('>IIBBBBB',a.shape[1],a.shape[0],8,2,0,0,0)
    raw = b''.join(b'\0'+row.tobytes() for row in a[::-1])
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',header)+chunk(b'IDAT',zlib.compress(raw,6))+chunk(b'IEND',b'')

paint()
texture = png(atlas)
(out/'atlas.png').write_bytes(texture)

def bake_relief():
    """Cycles bakes raking light into the weave, wood and straw pigment.
    Keep faces free of embossing. Working in linear light avoids grey fringes.
    """
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 1
    scene.cycles.seed = 2412
    scene.render.bake.margin = 0
    bpy.ops.mesh.primitive_plane_add()
    board = bpy.context.object
    mat = bpy.data.materials.new('Embossed fibres')
    mat.use_nodes = True
    board.data.materials.append(mat)
    tree = mat.node_tree
    tree.nodes.clear()
    make = lambda t: tree.nodes.new('ShaderNode'+t)
    link = tree.links.new
    # Only bake the physical material samples, never the ink portraits.
    original = bpy.data.images.load(str(out/'atlas.png'))
    src = make('TexImage')
    src.image = original
    bump = make('Bump')
    link(src.outputs[0],bump.inputs['Height'])
    bump.inputs['Distance'].default_value = .0017
    bump.inputs['Strength'].default_value = .61
    dot = make('VectorMath')
    dot.operation = 'DOT_PRODUCT'
    link(bump.outputs['Normal'],dot.inputs[0])
    dot.inputs[1].default_value = (-.55,.5,1.04)
    mix = make('MixRGB')
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1
    link(src.outputs[0],mix.inputs[1])
    link(dot.outputs['Value'],mix.inputs[2])
    emit = make('Emission')
    link(mix.outputs[0],emit.inputs[0])
    link(emit.outputs[0],make('OutputMaterial').inputs['Surface'])
    target = make('TexImage')
    w,h = original.size
    target.image = result = bpy.data.images.new('Pigment',w,h,float_buffer=True)
    tree.nodes.active = target
    bpy.ops.object.bake(type='EMIT',margin=0)
    buf = np.empty(w*h*4,dtype=np.float32)
    result.pixels.foreach_get(buf)
    rgb = buf.reshape(h,w,4)[:,:,:3].clip(0,1)
    srgb = np.where(rgb<.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)
    for tile in ('wood','straw','weave','metal','rock','leaf','tile','brocade'):
        i = tiles.index(tile)
        y,x = i//5*side,i%5*side
        region = np.s_[y:y+side,x:x+side]
        assert srgb[region].mean()>.3
        atlas[region] = np.rint(srgb[region]*255).astype('uint8')
    bpy.data.meshes.remove(board.data,do_unlink=True)
    bpy.data.materials.remove(mat)
    bpy.data.images.remove(result)
    bpy.data.images.remove(original)

bake_relief()
texture = png(atlas)
(out/'atlas.png').write_bytes(texture)
