# PROTOTYPE - NOT FOR PRODUCTION
"""Village, water landings and plants. Called by the shared Blender build."""


def village():
    timber, bark, beam = '946038:wood', '503829:wood', '6d442d:wood'
    straw, cord, gold = 'e1bc78:straw', 'c29658:straw', 'd7aa59:metal'
    paper, lime = 'f7eacc:cloth', 'f4ebd7:rock'
    ink, slate, stone = '272d30:metal', '425057:rock', '968c7b:rock'
    blue = '386678:cloth'
    sides = (-1, 1)
    scale = 1

    def scaled(p):
        return tuple(i * scale for i in p)

    def block(c, center, size, bevel=0, roll=0):
        box(c, scaled(center), scaled(size), bevel * scale, (0, 0, roll))

    def rod(c, path, r, n=6):
        tube(c, [scaled(p) for p in path], r * scale, n)

    def skin(c, grid, drop, side=False):
        """Give a bent rectangular patch its own unwrapped top, back and sewn edges."""
        h, w = len(grid), len(grid[0])
        verts = [scaled((x+d, y, z) if side else (x, y-d, z))
                 for d in (0, drop) for row in grid for x, y, z in row]
        uv = [(j / (w-1), 1 - i / (h-1)) for i in range(h) for j in range(w)]
        k = h * w
        faces = []
        for i in range(h-1):
            for j in range(w-1):
                a = i*w+j
                faces += [(a, a+w, a+w+1, a+1), (a+k, a+k+1, a+k+w+1, a+k+w)]
        edge = [i*w for i in range(h)] + list(range(k-w+1, k))
        edge += [i*w+w-1 for i in reversed(range(h-1))] + list(reversed(range(1, w-1)))
        for a, b in zip(edge, edge[1:]+edge[:1]):
            faces.append((a, a+k, b+k, b))
        mesh(c, verts, faces, False, uv + uv)

    def lantern(x, y, z):
        rod(bark, [(x, y-.35, z), (x, y+.36, z)], .021)
        loft(paper, [(a*scale, b*scale, b*scale, x*scale, z*scale)
                     for a, b in [(y-.22, .105), (y-.17, .167), (y, .19),
                                  (y+.17, .167), (y+.22, .105)]], 12, fold=.06)
        for a in [-.23, .23]:
            rod(beam, [(x, y+a-.035, z), (x, y+a+.035, z)], .125, 10)
        rod(cord, [(x, y-.31, z), (x, y-.47, z)], .038)

    # One structural bay repeated at two scales, with different roofs and joinery.
    for hut in (False, True):
        start('hut' if hut else 'house')
        scale = .676 if hut else 1
        block(lime if not hut else 'dec5a0:rock', (0, 1.45, 0), (4.84, 2.19, 3.25), .065)
        block(slate, (0, .217, 0), (5.06, .434, 3.46), .048)
        for i in range(7):
            block(stone if i % 3 else 'ada28b:rock', ((i-3)*.712, .235, 1.727),
                  (.696, .348, .1), .021)
        block(beam, (0, .47, 0), (5, .116, 3.43))
        block(bark, (0, 2.392, 0), (5.38, .19, 3.9), .028)
        # The gables follow the curve of the underside rather than the ridge line.
        cross = [(-1.65, 2.38), (1.65, 2.38), (1.07, 2.94), (0, 4.13), (-1.07, 2.94)]
        verts = [scaled((x, y, z)) for x in (-2.41, 2.41) for z, y in cross]
        mesh(lime, verts, [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] +
             [(i, i+5, (i+1)%5+5, (i+1)%5) for i in range(5)], False)
        for s in sides:
            block(beam, (s*2.437, 2.98, 0), (.12, .12, 2.3))
            block(beam, (s*2.436, 3.22, 0), (.13, 1.52, .16))
            for k in sides:
                x, z = s*2.393, k*1.622
                block(beam, (x, 1.35, z), (.185, 2.52, .19), .025)
                block(stone, (x, .28, z), (.306, .56, .302), .031)
                block(timber, (x, 2.3, k*1.76), (.34, .24, .39), .02)
                block(bark, (x, 2.22, k*1.73), (.44, .1, .34))
                block(beam, (s*1.58, 1.412, 1.68*k), (.16, 1.88, .16))
        door = .756
        block(stone, (door, .126, 1.88), (1.62, .25, .574), .048)
        block('b2a891:rock', (door, .291, 1.856), (1.45, .171, .379), .035)
        block(bark, (door, 1.31, 1.757), (1.33, 1.93, .16), .024)
        for s in sides:
            block(timber, (door+.588*s, 1.33, 1.83), (.122, 1.95, .172), .018)
            for i in range(3):
                block(beam if i == 0 else timber, (door+(.096+i*.173)*s, 1.28, 1.845),
                      (.16, 1.764, .059))
            for h in (.66, 1.91):
                block(beam, (door+.27*s, h, 1.906), (.505, .106, .067))
            rod(gold, [(door+.14*s, 1.31, 1.856), (door+.14*s, 1.31, 1.943)], .059, 8)
        block(beam, (door, 2.244, 1.858), (1.68, .172, .218), .024)
        # Paper window with a deep sill, paired mullions and a square border.
        wx = -1.024
        block(bark, (wx, 1.431, 1.69), (1.64, 1.21, .138), .02)
        block(paper, (wx, 1.431, 1.76), (1.472, 1.05, .036))
        block(timber, (wx, .827, 1.784), (1.826, .135, .248), .02)
        for i in range(-3, 4):
            block(beam, (wx+i*.205, 1.431, 1.798), (.045, 1.09, .048))
        for i in (-1, 0, 1):
            block(beam, (wx, 1.431+i*.37, 1.804), (1.52, .046, .052))
        if not hut:
            lantern(-2.036, 1.98, 1.915)
            lantern(2.036, 1.98, 1.915)
        ridge = bark if hut else '313c40:tile'
        roof = 'bf8f52:straw' if hut else '61737c:tile'
        xs = [-3, -2.77, -2.36, -1.56, 0, 1.56, 2.36, 2.77, 3]
        rows = (0, .24, .5, .77, 1)
        for s in sides:
            def roof_point(x, t, lift=0):
                y = 4.224 - 2.58*t + .876*t*t + (.15 + .32*t*t)*(x/3)**6
                return x, y+lift, s*t*(2.044+.079*(x/3)**6)

            skin(roof, [[roof_point(s*x, t) for x in xs] for t in rows], .185 if hut else .14)
            rod(beam, [roof_point(x, .967, -.17) for x in xs], .071)
            for x in (-2.97, 2.97):
                rod(ridge, [roof_point(x, t, .018) for t in rows], .103, 7)
            if hut:
                for i in range(55):
                    x = -2.81+i*.104
                    t = random.uniform(.67, .85)
                    path = [roof_point(x, t, .022), roof_point(x, .92, .045),
                            roof_point(x, 1, .026), roof_point(x+random.uniform(-.038,.038),
                            random.uniform(1.017,1.057), -random.uniform(.128, .324))]
                    tube(straw if i % 3 else cord, [scaled(p) for p in path],
                         [scale*r for r in (.012,.061,.056,.017)], 4)
                for t in (.35,.659):
                    rod(cord, [roof_point(x,t,.092) for x in xs], .043)
            else:
                for i in range(23):
                    x = (i-11)*.25
                    rod('48575e:tile', [roof_point(x, t, .04) for t in rows], .064, 6)
                    rod('334147:rock', [roof_point(x, .991, .021), roof_point(x, 1.03, .019)], .086, 7)
        rod(ridge, [(x, 4.314+.172*(x/3)**6, 0) for x in xs], .131, 8)
        for s in sides:
            rod(ridge, [(s*2.71, 4.393, 0), (s*3.014, 4.571, 0),
                        (s*3.126, 4.788, 0)], .068)
    scale = 1

    def banner(x, y, z, height, width, c):
        """Wind-bent cloth, its long axis across the passage to keep the path clear."""
        rod(beam, [(x, 0, z), (x, y, z)], .052)
        rod(timber, [(x+.046, y-.126, z-.093), (x-.7*width-.035, y-.126, z+width+.058)], .038)
        ball(gold, (x, y, z), (.076, .091, .076), 7, 4)
        for top, bottom, color in ((0, .1, straw), (.1, .9, c), (.9, 1, straw)):
            # A slightly tilted cloth lets the back face follow the pleats.
            grid = [[(x-.7*width*t-.083*sin(t*6.1)*f-.064*f, y-.135-f*height+.09*f*t,
                      z+width*t) for t in (0, .25, .5, .75, 1)] for f in (top, bottom)]
            skin(color, grid, .018, side=True)

    start('stall')
    banner(1.846, 3.506, .511, 1.23, .626, 'c68641:brocade')
    block(bark, (0, .838, 0), (2.87, .146, 1.286), .03)
    for i in range(4):
        block(timber, (0, .928, (i-1.5)*.321), (2.924, .08, .312), .011)
    block(beam, (0, .666, .558), (2.658, .283, .094), .012)
    for s in sides:
        for k in sides:
            rod(beam, [(1.31*s, 0, .564*k), (1.31*s, 2.403+.224*k, .564*k)], .071, 8)
            rod(cord, [(1.31*s, 2.161+.224*k, .564*k), (1.31*s, 2.28+.224*k, .564*k)], .083)
            block(timber, (s*1.109, .48, k*.538), (.108, .81, .136), .012, .718*s)
        rod(timber, [(-1.599, 2.456+.212*s, s*.663), (1.599, 2.456+.212*s, s*.663)], .055)
    for i in range(7):
        x = -1.551+i*.443
        c = blue if i % 2 == 0 else paper
        skin(c, [[(x+a, y+b, z) for a, b in ((0, 0), (.2215, .024), (.443, 0))]
                 for y, z in ((2.229,-.906), (2.28,-.625), (2.424,0),
                              (2.71,.685), (2.706,.91), (2.418,.966))], .039)
        rod(cord, [(x, 2.414, .967), (x+.222, 2.444, .967), (x+.443, 2.414, .967)], .016, 5)
    lantern(-1.319, 2.119, .847)
    for x, r, c in [(-1.015,.25,'b57745:rock'), (-.49,.212,'62939c:metal'), (-.064,.17,slate)]:
        loft(c, [(.967+y*r, w*r, w*r, x, .061) for y,w in
                 [(0,.56),(.24,.78),(1.07,1),(1.62,.93),(1.98,.49),
                  (2.19,.47),(2.25,.626),(2.4,.61),(2.4,.39),(1.87,.34)]], 12)
        for h,w in [(1.57,.96), (2.31,.636)]:
            rod(straw, [(x,.967+(h-.045)*r,.061), (x,.967+(h+.045)*r,.061)], w*r, 12)
    loft('ddac65:weave', [(.965,.34,.3,.696,.057), (1.267,.422,.363,.696,.057)], 14)
    loft(beam, [(1.235,.436,.376,.696,.057), (1.281,.436,.376,.696,.057)], 14)
    for i in range(8):
        a = i*tau/8
        ball('ebad56:skin' if i%3 else 'd68b3a:skin',
             (.696+.265*cos(a),1.312,.057+.221*sin(a)), (.115,.094,.109), 7, 4)
    for i in range(3):
        a = i*tau/3
        ball('f7c773:skin', (.696+.122*cos(a),1.419,.057+.108*sin(a)), (.122,.106,.122), 7, 4)

    for dock in (False, True):
        start('dock' if dock else 'pier')
        length, w, y, count = (2.6, 1.6, .15, 8) if dock else (14, 1.1, .30, 36)
        posts = (-1.19, 1.19) if dock else (-6.59, -4, -1.38, 1.38, 4, 6.59)
        for s in sides:
            x = s*(w-.122)
            block(bark, (x, y-.156, 0), (.173,.202,length))
            for z in posts:
                tube(beam, [(x,-.50 if dock else -1.4,z), (x,y+.066,z),
                            (x,1.10 if dock else .607,z)], [.115,.117,.106], 8)
                b = .786 if dock else .49
                rod(cord, [(x,b-.052,z), (x,b+.048,z)], .127, 8)
                if dock:
                    for t in (-.053, .053):
                        rod(straw, [(x,b+t-.013,z), (x,b+t+.013,z)], .131, 8)
            for z1,z2 in zip(posts, posts[1:]):
                b = .786 if dock else .49
                rod(cord, [(x,b,z1), (x,b-.132,(z1+z2)/2), (x,b,z2)], .023, 5)
        for i in range(count):
            z = ((i+.5)/count-.5)*length
            plank = (timber, 'a76e43:wood', 'aa7b4d:wood', '9a6945:wood')[i%4]
            block(plank, (0, y+random.uniform(-.006,.006), z),
                  (2*w-.014+random.uniform(-.024,.024), .154, length/count-.012), .014 if dock else 0)
        if dock:
            banner(1.222, 3.131, .893, .872, .532, '46768a:brocade')
            loft('dcb570:weave', [(.23,.206,.19,-1,-.66), (.65,.274,.252,-1,-.66)], 10)
            loft(beam, [(.619,.284,.26,-1,-.66), (.663,.284,.26,-1,-.66)], 10)
            ball('a87346:soil', (-1,.653,-.66), (.255,.133,.219))
            block(timber, (-1.07,.456,-.156), (.438,.452,.376), .021)
            for a in (.29,.613):
                block(beam, (-1.07,a,-.156), (.462,.058,.403))

    start('jam')
    rod(beam, [(0,0,0), (0,1.842,0)], .051, 8)
    for h in (.39, 1.616):
        rod(cord, [(0,h-.059,0), (0,h+.059,0)], .059, 8)
    for i, c in enumerate(('d2a66a:wood', 'f0ce92:wood', 'ddae74:wood')):
        block(c, (0,1.873+i*.231,0), (1.064 if i==1 else .971,.225,.079), .012)
    for s in sides:
        for a in sides:
            block(ink, (0,2.104,(.046+.002*a)*s), (.955,.086,.009), 0, .577*a)
            for b in sides:
                rod(beam, [(.412*a,2.104+.241*b,.036*s), (.412*a,2.104+.241*b,.057*s)], .025)
    # Rock strata share an orientation within each mass. The chipped edge of
    # each layer follows the same seam as the one above it.
    def crag(x, y, z, w, h, d, c, n=9, soft=False):
        angle = random.random()*.55
        edge = [random.uniform(.78,1.04) for _ in range(n)]
        verts = []
        layers = [(0,.84,0), (.18,1,0), (.77,.787,-.1), (.97,.52,-.2)]
        if soft:
            layers = [(0,1,0), (.23,.901,0), (.718,.563,-.081), (.97,.248,-.126)]
        for level, radius, drift in layers:
            for i in range(n):
                a = angle + tau*i/n
                r = radius * edge[i]
                dy = 0 if level == 0 else .082*cos(a+.6)+random.uniform(-.047,.047)
                verts.append((x+w*(drift+sin(a)*r), y+h*(level+dy), z+d*cos(a)*r))
        faces = []
        for j in range(3):
            for i in range(n):
                a,b = j*n+i, j*n+(i+1)%n
                faces.append((a,b,b+n,a+n))
        faces += [tuple(reversed(range(n))), tuple(range(n*3,n*4))]
        mesh(c, verts, faces, soft, bevel=0 if soft or w < .22 else w*.028)

    start('rock')
    crag(-.12, -.367, -.138, .727, 1.47, .82, '818783:rock', 8)
    crag(.413, -.367, .227, .357, 1.071, .636, '626666:rock', 7)
    crag(-.336, -.367, .538, .403, .721, .407, 'a79d87:rock', 6)
    crag(.571, -.367, -.456, .203, .595, .29, 'a19584:rock', 5)

    start('pile')
    crag(0, 0, 0, 1.69, 1.05, 1.67, 'a4683f:soil', 15, True)
    crag(-.647, 0, .721, 1.023, .523, .852, 'c38751:soil', 11, True)
    crag(.819, 0, .746, .51, .42, .55, '895536:soil', 9, True)
    for x,y,z,r in ((.242,.826,.02,.342),(-.52,.78,.308,.281), (.872,.287,.773,.264),
                    (-.67,.35,1.031,.216), (1.282,.04,.615,.148), (-.22,.29,1.103,.17)):
        crag(x,y,z,r,r*.83,r*1.07,stone if x > 0 else '8f5937:soil',6)

    dark, pine, jade, tip = '283d38:leaf', '405d50:leaf', '65806b:leaf', '8f9e71:leaf'

    def canopy(c, x,y,z,w,h,d, n):
        # Irregular fan outline, lifted tips and a pinched base. The low side
        # is always more scalloped than the sunlit crown.
        rot = random.random()*tau
        verts = [(x,y-h*.73,z)]
        uv = [(.5,.5)]
        faces = []
        for j in range(2):
            for i in range(n):
                a = rot+tau*i/n
                r = (1-.33*j) * random.uniform(.89,1.09) * (1 if i%2 or j else .77)
                dx,dz = sin(a)*r, cos(a)*r
                lift = .69*j+random.uniform(-.24,.14)+dx*.21
                verts.append((x+w*dx,y+h*lift,z+d*dz))
                uv.append((.5+.454*dx,.5+.454*dz))
        verts.append((x-.13*w,y+h,z+.15*d))
        uv.append((.445,.565))
        for i in range(n):
            a,b = i+1,(i+1)%n+1
            faces += [(0,b,a), (a,b,b+n,a+n), (a+n,b+n,2*n+1)]
        mesh(c, verts, faces, True, uv)

    start('pine')
    tube(bark, [(0,.023,0),(-.138,.414,.046),(.121,1.204,.018),(-.19,2.242,-.08),
                (.193,3.042,.094),(.106,3.632,.023),(.321,4.064,-.079)],
         [.27,.192,.151,.113,.087,.061,.021], 7)
    for i in range(4):
        a = i*1.571+.34
        tube(bark, [(-.08,.359,.04), (.221*sin(a),.112,.221*cos(a)),
                    (.514*sin(a),.014,.514*cos(a))], [.133,.083,.023], 4)
    # One deformed trunk, seven alternating platforms of paired needle fans.
    for j,(ax,ay,az,x,y,z,w) in enumerate([
        (.12,1.222,.018,-1.027,1.96,.338,.708), (-.101,1.939,-.047,.814,2.276,-.546,.812),
        (-.193,2.201,-.08,-.44,2.497,-.781,.57), (-.115,2.416,-.05,-.834,2.948,.35,.731),
        (.13,2.92,.07,.865,3.347,.42,.61), (.164,3.311,.063,-.374,3.641,-.149,.637),
        (.106,3.632,.023,.288,4.026,-.079,.711)]):
        tube(beam, [(ax,ay,az), (.52*x+.48*ax,y-.339,.45*z),
                    (.836*x,y-.279,.71*z),(x,y,z)], [.081,.06,.045,.023], 4)
        canopy(pine if j%3 else dark, x,y,z,w,w*.316,w*.804,14)
        canopy(jade if j % 2 else pine, x-.247*w,y+.151,z+.267*w,w*.79,w*.341,w*.68,8)

    def blade(c, base, a, reach, rise, curl, w):
        x,y,z = base
        u,v = sin(a),cos(a)
        # A folded kite with a central vein. Four triangles on each side.
        verts = [(x,y,z), (x+reach*u*.48+w*v, y+rise*.636, z+reach*v*.48-w*u),
                 (x+reach*u, y+rise+curl, z+reach*v),
                 (x+reach*u*.48-w*v, y+rise*.636, z+reach*v*.48+w*u),
                 (x+reach*u*.45, y+rise*.731, z+reach*v*.45)]
        faces = [(i, (i+1)%4, 4) for i in range(4)]
        # Closed underside with its own normals for direct and grazing sunlight.
        verts.append((x+reach*u*.491, y+rise*.621, z+reach*v*.491))
        for i in range(4):
            faces.append(((i+1)%4,i,5))
        mesh(c, verts, [f[::-1] for f in faces], False, [(.5,0),(1,.5),(.5,1),(0,.5),(.5,.53),(.5,.53)])

    start('grass')
    for i in range(10):
        a = i*2.4
        blade([pine,jade,tip,'bead6d:leaf'][i%4], (.078*sin(a),-.019,.078*cos(a)),
              a, random.uniform(.134,.298), random.uniform(.213,.379), -.054*i/10, random.uniform(.021,.049))

    start('bush')
    for i in range(6):
        a = i*2.4
        x,z = (.47*sin(a),.418*cos(a)) if i else (0,0)
        h = .554 if not i else random.uniform(.193,.406)
        canopy([jade,pine,dark][i%3], x,h,z,.416,.367,.363,10)
        for k in range(3):
            blade([tip,jade,pine][k], (x,h+.124,z), a+k*1.751, .35,.37,-.062*k,.094)
        tube(bark, [(x*.77,-.024,z*.77),(x,h+.06,z)], [.053,.082], 4)

    start('bamboo')
    for j,(x,z,h,drift) in enumerate([(-.387,-.09,3.813,-.397),(.098,.175,4.347,.225),
                                       (.309,-.248,3.217,.338)]):
        def culm(f):
            return (x+drift*f**1.72, -.031+h*f, z+.107*f)
        tube(pine if j else jade, [culm(i/7) for i in range(8)],
             [.067-.005*i for i in range(7)]+[.013], 5)
        for k in range(2):
            blade(jade if k else pine, culm(.996), j+k*2.38, .36, .247, -.136*k, .065)
        for i in range(1,7):
            f = i/7
            rod(tip, [culm(f-.006),culm(f+.006)], .07-.005*i, 5)
            if i < 3:
                continue
            a = i*2.41+j
            u,v = sin(a),cos(a)
            bx,by,bz = culm(f)
            twig = (bx+u*.424, by+.354, bz+v*.424)
            tube(pine, [(bx,by,bz), (twig[0]+u*.018,twig[1]+.015,twig[2]+v*.018)], [.024,.013], 4)
            for k in range(3):
                blade([jade,pine,tip][(k+j+i)%3], twig, a+(k-1)*1.04,
                      random.uniform(.316,.486), .215, -.12*k-.087, .063)


village()
