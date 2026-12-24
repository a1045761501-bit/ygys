# PROTOTYPE - NOT FOR PRODUCTION
"""Close-up implements and sampan. Values use the view model's local axes."""
def tools():
    cane, rush, split = 'e4b468:straw', 'b77b40:straw', 'ffe2a0:straw'
    teak, oak, elm = '693e27:wood', '9f6133:wood', 'd39958:wood'
    iron, steel, bright = '303946:metal', '687682:metal', 'dce3dc:metal'
    cord, gold = '35586a:cloth', 'ddb36c:metal'
    sides = (-1, 1)

    # Sections run counterclockwise viewed from the last station. Duplicate
    # the seam so the longitudinal fibres can cross the full length of the UV.
    def sweep(c, rows, smooth=True, ends=True):
        n, m = len(rows[0]), len(rows)
        v, uv, faces = [], [], []
        for j, row in enumerate(rows):
            for i in range(n + 1):
                v.append(row[i % n])
                uv.append((i / n, j / (m - 1)))
                k = len(v) - 1
                if i and j:
                    faces.append((k - n - 2, k - n - 1, k, k - 1))
        if ends:
            for j in (0, m - 1):
                k = len(v)
                v.extend(rows[j])
                uv.extend((.5+.48*cos(tau*i/n), .5+.48*sin(tau*i/n)) for i in range(n))
                f = tuple(range(k, k+n))
                faces.append(f if j else f[::-1])
        mesh(c, v, faces, smooth=smooth, uv=uv)

    def binding(path, radius, thickness, turns, c=cane, samples=7):
        # A continuous spiral tied around a bent shaft.
        points = []
        for i in range(turns * samples + 1):
            t = i / (turns * samples)
            p = Vector(path(t))
            tangent = (Vector(path(t+.001)) - Vector(path(t-.001))).normalized()
            left = tangent.cross(Vector((0, 0, 1))).normalized()
            a = t * tau * turns
            points.append(tuple(p + radius * (cos(a)*left + sin(a)*tangent.cross(left))))
        tube(c, points, thickness, n=4)

    def hamper(z, base, h, rx, rz, large):
        def pos(t, a, offset=0):
            scale = .67 + .33*t + .034*sin(pi*t)
            return ((rx*scale + offset)*sin(a), base + h*t,
                    z + (rz*scale + offset)*cos(a))

        def rim(t, offset=0, n=24 if large else 18):
            return [pos(t, tau*i/n, offset) for i in range(n)]

        # Two sides of plaited cane. The inside curves back onto a raised floor.
        sweep('f9c577:weave', [rim(t) for t in (0, .12, .58, 1)], ends=False)
        sweep('e4b065:weave', [rim(t,-.009) for t in (1, .58, .12, .085)], ends=False)
        # Cap only the floor, keeping the mouth open.
        sweep('f4be74:weave', [rim(0), rim(.093,-.003)])
        bands = [(.042, 0, .008, rush), (.96, 0, .009, rush), (1.035, -.003, .009, cane)]
        if large:
            bands.append((.90, .001, .006, teak))
        for t, w, r, color in bands:
            line = rim(t, w)
            tube(color, line+[line[0]], r, n=5, caps=False)
        for i in range(16 if large else 10):
            a = i*tau / (16 if large else 10)
            if large and i % 2 == 0:
                tube(rush, [pos(t, a, .002) for t in (.052,.48,.92)], .004, n=5)
            tube(cord if i % 4 == 0 else split, [
                pos(.875,a,.002), pos(.98,a+.026,.012), pos(1.106,a+.047,-.005),
                pos(.985,a+.062,-.02), pos(.88,a+.082,-.008)
            ], .0045, n=4)

    start('jiben')
    hamper(0, -.073, .14, .201, .184, True)

    def handle(t):
        a = pi * t
        return (.207*cos(a), .036+.208*sin(a), -.007-.035*sin(a))
    tube(elm, [handle(i/24) for i in range(25)], .014, n=8)
    for s in sides:
        tube(rush, [(s*.195, 0, -.012), (s*.207,.048,-.007), (s*.204,.078,-.014)],
             [.01,.017,.016], n=8)
        binding(lambda t: handle(.055 + t*.063 if s == 1 else .945 - t*.063),
                .015,.0055,4,cord)
    tube(teak, [handle(.367+i*.266/8) for i in range(9)], .018, n=8)
    binding(lambda t: handle(.37+t*.26), .018, .0064, 13)

    start('biandan')
    def yoke(t):
        return (0, .189 - .055*(t/.73)**2, t)
    tube(elm, [yoke(i*.091) for i in range(-8,9)],
         [.018+.009*abs(i/8)**2 for i in range(-8,9)], n=9)
    tube(cord, [yoke(i*.034) for i in range(-4,5)], .024, n=10)
    for s in sides:
        z = .62*s
        hamper(z, -.142, .16, .18, .173, False)
        for k in sides:
            tube(rush, [(k*.167,-.008,z), (k*.182,.036,z-.018*s),
                        (k*.018,.163,z), (0,.171,z)], .009)
            tube(cane, [(k*.175,-.013,z), (k*.19,.027,z-.018*s),
                        (k*.024,.157,z)], .004, n=4)
        tube(teak, [yoke(z-.034), yoke(z+.034)], .029, n=10)
        tube(split, [yoke(z-.023), yoke(z-.01)], .031, n=10)
        tube(split, [yoke(z+.01), yoke(z+.023)], .031, n=10)

    start('hoe')
    # A slightly bowed ash shaft with a wedged tang and a ferrule.
    loft('b57742:wood', [
        (-.45,.021,.021), (-.446,.026,.026), (-.407,.024,.024),
        (-.28,.022,.022), (-.03,.020,.020,.001,.007),
        (.256,.018,.018,.002,.003), (.374,.022,.022),
        (.44,.023,.023), (.466,.023,.023), (.47,.019,.019)
    ], n=16)
    box(teak, (0,.47,0), (.009,.006,.036), .0013)
    loft(iron, [(.368,.023,.023), (.381,.033,.033), (.405,.037,.037),
                (.434,.037,.037), (.454,.034,.034), (.459,.029,.029)], n=14)
    for y,r in ((.379,.034),(.449,.036)):
        loft(steel, [(y-.004,r-.001,r-.001), (y,r,r), (y+.005,r,r)], n=14)
    loft(cord, [(.266,.022,.022),(.284,.021,.021),(.37,.025,.025)], n=12)
    binding(lambda t: (.001, .298+t*.066,.002), .024,.0056,6, rush, 14)
    binding(lambda t: (.001, .297+t*.065,.002), .025,.003,2, split, 15)
    loft(gold, [(.272,.023,.023),(.278,.023,.023)], n=12)
    # Crown the underside and scoop the face. Camera at rest sees the
    # underside, including the steel rib and irregular honed cutting edge.
    def blade(z,y,w,d,bow):
        xs = (-1,-.91,-.65,-.37,-.28,-.11,0,.11,.38,.71,.91,1)
        def point(x, s):
            dent = .003 if z>.13 and x in (-.28,.71) else 0
            return (x*w, y+s*d + bow*x*x, z + .012*(1-x*x) - dent)
        return [point(x,-1) for x in xs] + [point(x,1) for x in reversed(xs)]
    lip = blade(.122,.383,.099,.006,.012)
    sweep(steel, [blade(.009,.423,.03,.026,0), blade(.048,.428,.052,.024,.003),
                  blade(.082,.409,.086,.014,.009), blade(.115,.388,.098,.008,.012),
                  lip], ends=False)
    sweep(bright,[lip,blade(.144,.361,.096,.0014,.013)])
    tube(iron,[(0,.418,.019),(0,.41,.056),(0,.393,.098),(0,.38,.126)],
         [.032,.022,.011,.002],n=9)
    for s in sides:
        ball(gold,(s*.036,.416,.044),(.006,.006,.006),n=7,m=4)
    # Hammer marks start on the actual edge and fade into the bevel.
    edge = blade(.144,.361,.096,.0014,.013)
    for i in (2,3,7,9):
        a,b = Vector(edge[i]),Vector(lip[i])
        tube(steel,[tuple(a.lerp(b,t)) for t in (.12,.65)], [.0006,.0017], n=4)

    def wheel(x, y, z, r):
        def axle(c, length, radius):
            tube(c, [(x+s*length*.5,y,z) for s in sides], radius, n=10)
        def tyre(c, radius, thickness, half_width):
            # Hoop with a square inner rebate and worn outer corners.
            rows = []
            for i in range(23):
                a = tau*i/22
                rows.append([(x+d*half_width, y+(radius+b*thickness)*cos(a),
                              z+(radius+b*thickness)*sin(a))
                             for d,b in ((-1,-1),(1,-1),(1,.65),(.78,1),(-.78,1),(-1,.65))])
            sweep(c, rows, smooth=False, ends=False)

        tyre(oak, r, .026, .038)
        tyre(iron, r+.025, .006, .035)
        for i in range(6):
            a = i*pi/6
            tube(elm, [(x, y+s*r*cos(a), z+s*r*sin(a)) for s in sides], .015, n=5)
        axle(teak, .1, .057)
        axle(gold, .124, .041)
        axle(iron, .16, .023)

    def cart(big):
        start('bigcart' if big else 'cart')
        w, h, l, length = (.38,.14,.477,1.39) if big else (.23,.10,.33,.99)
        y, z, r = (-.20,0,.278) if big else (-.15,.446,.198)
        # The underside sits flush with the axle. The inner floor is a
        # separate surface to retain the partial-fill position in placeHands.
        box(teak, (0,-h,0), (w*2,.04,l*2), .006)
        for i in range(-2,3):
            box(elm if i%2 else oak, (i*w*.38,-h+.027,0), (w*.376,.016,l*2),.003)
        tube(teak, [(s*(w+.04),y,z) for s in sides], .036, n=8)
        for x in ((-.456,.456) if big else (0,)):
            wheel(x,y,z,r)
        for s in sides:
            for j,c in enumerate((oak,elm,oak)):
                yy = (j-1)*.6*h+.08*h
                box(c, (s*w,yy,0), (.039,.61*h,2*l), .005)
                box(c, (0,yy,s*l), (2*w,.61*h,.038), .005)
            # Patinated metal corner straps with bronze pegs.
            for k in sides:
                a, b = s*w, k*l
                box(iron, (a*.95,.035*h,b*.975), (.089,h*2.17,.076), .009)
                for u in (-1,1):
                    tube(gold,[(a*.95,u*.6*h,b*.975+k*t) for t in (.033,.047)],
                         .011, n=7)
            box(teak, (s*w,h,0), (.051,.03,2*l+.058),.006)
            box(teak, (0,h,s*l), (2*w,.029,.05),.006)
            # Mortised handles, joined to the axle by angled braces.
            end = s*(w-.059)
            tube(oak,[(s*w,y,z),(s*w,-.062,-l),(end,.065,-length)],
                 [.032,.031,.026], n=8)
            tube(cord, [(end+s*.016,.036,.17-length), (end,.066,-length)], .031,n=9)
            tube(rush,[(end+s*.014,.04,.15-length),(end+s*.013,.046,.127-length)],.033,n=9)
            for k in sides:
                tube(teak, [(s*(w+.022),y,z), (s*(w+.021),h,k*l*.74)],
                     .023, n=6)
    cart(False)
    cart(True)

    def clod(x,y,z,w,h,d,c):
        loft(c,[(y,w*.85,d*.83,x,z), (y+h*.34,w,d,x,z),
                (y+h*.81,w*.73,d*.58,x-w*.08,z+d*.05),
                (y+h,w*.32,d*.29,x+w*.14,z+d*.07)], n=9, fold=.091)

    start('heap')
    loft('945431:soil',[(-1.49,.65,.65),(-.42,.925,.92),(.22,.87,.88),
                        (.62,.68,.61),(.86,.34,.32)], n=14, fold=.053)
    clod(-.24,.35,.16,.47,.62,.51,'b67840:soil')
    clod(.33,.34,-.09,.48,.43,.46,'a36338:soil')
    for i in range(13):
        a = tau*i/13
        r = random.uniform(.31,.81)
        w = random.uniform(.075,.17)
        clod(sin(a)*r, .77-r*r*.74, cos(a)*r, w,w*1.74,w*.94,
             ('756553:rock','bb824f:soil','826140:rock')[i%3])

    start('boat')
    # Carvel planking follows the same stations as the inner hold. The raised
    # bow and shallower stern sit either side of the flat-bottomed midship.
    stations = [(-1.35,.197,.149),(-1.21,.321,.075),(-.91,.408,.027),
                (-.51,.452,.009),(-.12,.47,0),(.36,.467,0),
                (.78,.418,.031),(1.15,.339,.079),(1.46,.246,.14),
                (1.71,.126,.235),(1.86,.037,.314)]
    def hull_row(z,w,h):
        return [(-w*.60,h,z),(w*.60,h,z),(w*.76,h+.058,z),
                (w*.955,h+.222,z),(w,h+.30,z),(w*.89,h+.30,z),
                (w*.705,h+.126,z),(-w*.705,h+.126,z),
                (-w*.89,h+.30,z),(-w,h+.30,z),(-w*.955,h+.222,z),(-w*.76,h+.058,z)]
    sweep(oak,[hull_row(*station) for station in stations],smooth=False)
    for s in sides:
        for color, k, yy, radius in ((teak,.79,.089,.012), (teak,.928,.188,.012),
                                     (cord,.981,.26,.029), (elm,1,.307,.027)):
            tube(color, [(s*w*k,h+yy,z) for z,w,h in stations], radius, n=6)
        for z,w,h in stations[1:-1]:
            tube(gold, [(s*w*.986,h+.257,z), (s*(w+.031),h+.257,z)], .015,n=6)
    for z,w,h in stations[1:-1]:
        box(elm,(0,h+.182,z), (1.46*w,.061,.083),.009)

    # Bamboo awning arched over the stern. Join the outer weave to an
    # inner lining, then bind both edges to steamed wooden ribs.
    def arch(z, r):
        return [(r*cos(i*pi/12),.319+1.214*r*sin(i*pi/12),z) for i in range(13)]
    sweep('eec17c:weave', [arch(z,.412)+arch(z,.39)[::-1] for z in (-.972,-.7,-.466,-.206)])
    for z in (-.975,-.722,-.464,-.203):
        tube(teak, arch(z,.418),.025,n=6)
    for i in (2,4,6,8,10):
        tube(cane, [arch(z,.42)[i] for z in (-.973,-.204)], .012,n=5)
    # Front curtain scallops and a short sculling oar.
    for i in range(-1,2):
        x = i*.153
        box(cord,(x,.701,-.184),(.15,.225-.04*abs(i),.036),.015)
        box(gold,(x,.608+.02*abs(i),-.166),(.14,.013,.007))
    tube(teak, [(-.34,.344,-1.27),(.296,.55,-1.016)], .028,n=7)
    box(elm,(.354,.566,-.986),(.203,.033,.125),.015,(0,-.35,.32))
    box(teak, (0,.446,1.403),(.414,.044,.164),.013)
    tube(teak, [(0,.442,1.403),(0,.586,1.403)],.036,n=8)
    tube(cane, [(0,.482,1.403),(0,.536,1.403)],.045,n=8)

    part('load')
    clod(0,.141,.38,.391,.359,.641,'a56b42:soil')
    clod(.061,.309,.587,.242,.248,.37,'c18a56:soil')
    clod(-.144,.375,.301,.16,.201,.168,'847e75:rock')

tools()
