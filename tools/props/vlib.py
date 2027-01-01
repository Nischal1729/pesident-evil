"""
Vehicle construction kit on top of lib.py: curved sheet panels with real openings, plate thickness with a lining of its
own, panes that sit in those openings, rubber seals, cushions, wheels.

A panel is a function f(a, b) -> Vector over a 2D outline (metres, or whatever suits: along the car x height, angle x
height ...). `panel` triangulates the outline with its holes and interior points, lifts it through f and gives it a
thickness; `pane` fills one of the holes with glass; `seal` runs a rubber lip round it.
"""
import math
import bmesh
import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import lib
from lib import V


# ------------------------------------------------------------------------------------------------ 2D outlines
def rounded(pts, r, n=3):
    """Polygon with rounded corners. r: one radius or one per corner."""
    out, m = [], len(pts)
    for i in range(m):
        p0, p, p1 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % m])
        ri = r[i] if isinstance(r, (list, tuple)) else r
        if ri <= 0:
            out.append(tuple(p))
            continue
        d0, d1 = (p0 - p), (p1 - p)
        q = min(ri, d0.length * 0.49, d1.length * 0.49)
        a, b = p + d0.normalized() * q, p + d1.normalized() * q
        for k in range(n + 1):
            t = k / n
            out.append(tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * p + t * t * b))
    return out


def rect(a0, b0, a1, b1, r=0.0, n=3):
    return rounded([(a0, b0), (a1, b0), (a1, b1), (a0, b1)], r, n) if r > 0 else [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]


def inside(p, poly):
    x, y = p
    c = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


def edge_dist(p, poly):
    d = 1e9
    P = Vector(p)
    for i in range(len(poly)):
        a, b = Vector(poly[i - 1]), Vector(poly[i])
        ab = b - a
        t = 0.0 if ab.length_squared < 1e-12 else max(0.0, min(1.0, (P - a).dot(ab) / ab.length_squared))
        d = min(d, (a + ab * t - P).length)
    return d


def dense(poly, step):
    """Split long edges so the outline follows a curved surface. step: number or (da, db)."""
    sa, sb = step if isinstance(step, tuple) else (step, step)
    out = []
    for i in range(len(poly)):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
        d = b - a
        n = max(1, math.ceil(max(abs(d.x) / sa, abs(d.y) / sb) - 1e-6))
        out += [tuple(a + d * (k / n)) for k in range(n)]
    return out


def shrink(poly, d):
    """Outline moved inwards by d (outwards when negative)."""
    m = len(poly)
    area = sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(m))
    sg = 1 if area > 0 else -1
    out = []
    for i in range(m):
        p0, p, p1 = Vector(poly[i - 1]), Vector(poly[i]), Vector(poly[(i + 1) % m])
        e0, e1 = (p - p0), (p1 - p)
        if e0.length < 1e-9 or e1.length < 1e-9:
            out.append(tuple(p))
            continue
        n0 = Vector((-e0.y, e0.x)).normalized() * sg
        n1 = Vector((-e1.y, e1.x)).normalized() * sg
        n = (n0 + n1)
        n = n.normalized() if n.length > 1e-6 else n0
        k = d / max(0.35, n.dot(n0))
        out.append(tuple(p + n * k))
    return out


# ------------------------------------------------------------------------------------------------ surfaces
def normal(f, a, b, h=2e-3):
    n = (f(a + h, b) - f(a - h, b)).cross(f(a, b + h) - f(a, b - h))
    return n.normalized() if n.length > 1e-12 else Vector((0, 0, 1))


def offset(f, d, ref=None):
    """The surface moved by d along its normal; ref: point on the inner side (positive d moves away from it)."""
    def g(a, b):
        p = f(a, b)
        n = normal(f, a, b)
        if ref is not None and n.dot(p - ref) < 0:
            n = -n
        return p + n * d
    return g


def orient(ob, ref):
    """Make an open sheet face away from the point `ref` (or along it, when `ref` is ('dir', vector))."""
    s = 0.0
    for p in ob.data.polygons:
        d = ref[1] if isinstance(ref, tuple) else p.center - ref
        s += p.normal.dot(d) * p.area
    if s < 0:
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.update()
    return ob


def triangulate(outer, holes, step):
    sa, sb = step if isinstance(step, tuple) else (step, step)
    loops = [dense(outer, step)] + [dense(h, step) for h in holes]
    pts, edges = [], []
    for lp in loops:
        o = len(pts)
        pts += lp
        edges += [(o + i, o + (i + 1) % len(lp)) for i in range(len(lp))]
    a0, a1 = min(p[0] for p in outer), max(p[0] for p in outer)
    b0, b1 = min(p[1] for p in outer), max(p[1] for p in outer)
    na, nb = max(1, round((a1 - a0) / sa)), max(1, round((b1 - b0) / sb))
    # distances are measured in units of the grid so that long thin steps work too
    sc = lambda poly: [(x / sa, y / sb) for x, y in poly]
    L = [sc(lp) for lp in [outer] + list(holes)]
    for i in range(1, na):
        for j in range(1, nb):
            p = (a0 + (a1 - a0) * i / na, b0 + (b1 - b0) * j / nb)
            q = (p[0] / sa, p[1] / sb)
            if not inside(p, outer) or any(inside(p, h) for h in holes):
                continue
            if min(edge_dist(q, lp) for lp in L) < 0.42:
                continue
            pts.append(p)
    vs, _, fs, *_ = delaunay_2d_cdt([Vector(p) for p in pts], edges, [], 0, 1e-6)
    keep = []
    for f in fs:
        c = sum((vs[i] for i in f), Vector((0, 0))) / len(f)
        if inside(c, outer) and not any(inside(c, h) for h in holes):
            keep.append(tuple(f))
    return [tuple(v) for v in vs], keep


def panel(name, f, outer, holes=(), mat=None, *, step=0.12, ref=V(0, 0, 1.0), thick=0.0, lining=None, rim=None, smooth=35, even=True):
    """Sheet over the outline with holes. thick: plate thickness inwards; lining / rim: materials of the inner side and
    of the cut edges (default: the outer one)."""
    vs, fs = triangulate(outer, list(holes), step)
    ob = lib.new_obj(name, [f(a, b) for a, b in vs], fs, mat)
    bm = bmesh.new()                     # loose points of the triangulation
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()
    orient(ob, ref)
    if thick > 0:
        thicken(ob, thick, lining, rim, even)
    lib.smooth(ob, smooth)
    return ob


def thicken(ob, t, lining=None, rim=None, even=True):
    me = ob.data
    base = me.materials[0]
    for m in (lining or base, rim or lining or base):
        me.materials.append(m)
    md = ob.modifiers.new('sol', 'SOLIDIFY')
    md.thickness = t
    md.offset = -1.0
    md.use_even_offset = even
    md.use_rim = True
    md.material_offset = 1
    md.material_offset_rim = 2
    lib.apply_mods(ob)
    return ob


def pane(name, f, hole, *, inset=0.006, step=0.3, ref=V(0, 0, 1.0), grow=0.004):
    """Glass for a hole: the same surface a little further in."""
    g = offset(f, -inset, ref)
    vs, fs = triangulate(shrink(hole, -grow), [], step)
    ob = lib.new_obj(name, [g(a, b) for a, b in vs], fs, lib.pbr('glass', '#1d262b', 0.05, var=0.0, rough_var=0.0))
    orient(ob, ref)
    lib.smooth(ob, 60)
    return ob


def band(name, f, outline, w_out, w_in, mat, *, out=0.004, ref=V(0, 0, 1.0), step=0.15):
    """Flat trim round an outline: from w_in inside it to w_out outside it, standing `out` proud of the surface."""
    g = offset(f, out, ref)
    ol = dense(outline, step)
    a, b = shrink(ol, -w_out), shrink(ol, w_in)
    c = offset(f, -0.004, ref)
    n = len(ol)
    verts = [c(*p) for p in a] + [g(*p) for p in a] + [g(*p) for p in b] + [c(*p) for p in b]
    faces = []
    for r in range(3):
        for i in range(n):
            j = (i + 1) % n
            faces.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    ob = lib.new_obj(name, verts, faces, mat)
    orient(ob, ref)
    lib.smooth(ob, 40)
    return ob


def seal(name, f, outline, r, mat, *, segs=5, ref=V(0, 0, 1.0), out=0.0, step=0.2):
    g = offset(f, out, ref) if out else f
    return lib.tube(name, [g(a, b) for a, b in dense(outline, step)], r, segs, mat, closed=True, cap=False)


def ribbon(name, f, pts, w, mat, *, out=0.0014, ref=V(0, 0, 1.0), step=0.08, closed=False):
    """Thin flat strip lying on a surface along a line (shut lines, joints, decal stripes): crisp at any distance."""
    P = dense(pts, step) if closed else [p for i in range(len(pts) - 1) for p in dense([pts[i], pts[i + 1]], step)[:max(1, math.ceil(max(abs(pts[i + 1][0] - pts[i][0]), abs(pts[i + 1][1] - pts[i][1])) / step - 1e-6))]] + [pts[-1]]
    n = len(P)
    C, N = [f(*p) for p in P], []
    for p, c in zip(P, C):
        q = normal(f, *p)
        d = ref[1] if isinstance(ref, tuple) else c - ref
        N.append(q if q.dot(d) > 0 else -q)
    vs = []
    for i in range(n):
        a, b = C[(i - 1) % n if closed else max(0, i - 1)], C[(i + 1) % n if closed else min(n - 1, i + 1)]
        t = (b - a).cross(N[i])
        t = t.normalized() * w / 2 if t.length > 1e-9 else V(0, 0, 0)
        vs += [C[i] + t + N[i] * out, C[i] - t + N[i] * out]
    fs = [(2 * i, 2 * i + 1, 2 * ((i + 1) % n) + 1, 2 * ((i + 1) % n)) for i in range(n if closed else n - 1)]
    ob = lib.new_obj(name, vs, fs, mat)
    bm = bmesh.new()                       # each quad faces the way its surface does
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    flip = [fc for i, fc in enumerate(bm.faces) if fc.normal.dot(N[i]) < 0]
    bmesh.ops.reverse_faces(bm, faces=flip)
    bm.to_mesh(ob.data)
    bm.free()
    lib.smooth(ob, 60)
    return ob


def tunnel(name, f, outline, d0, d1, mat, *, ref=V(0, 0, 1.0), step=0.08, shrink_in=0.0):
    """Walls of a recess: from the surface moved by d0 to the surface moved by d1, along an outline; they face inwards."""
    a = dense(outline, step)
    b = shrink(a, shrink_in) if shrink_in else a
    g0, g1 = offset(f, d0, ref), offset(f, d1, ref)
    n = len(a)
    vs = [g0(*p) for p in a] + [g1(*p) for p in b]
    c = sum(vs, Vector((0, 0, 0))) / len(vs)
    ob = lib.new_obj(name, vs, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat)
    orient(ob, c)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    lib.smooth(ob, 50)
    return ob


def weld(obs, name, dist=0.002, smooth=50):
    """Join open sheets and merge the points they share, so that the shading runs over the joint."""
    ob = lib.join(obs, name) if len(obs) > 1 else obs[0]
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    bm.to_mesh(ob.data)
    bm.free()
    lib.smooth(ob, smooth)
    return ob


def grid(name, f, a_vals, b_vals, mat, *, ref=V(0, 0, 1.0), smooth=40, thick=0.0, lining=None, rim=None, even=True):
    """Regular quad sheet (no holes): cheaper and smoother than `panel`."""
    na, nb = len(a_vals), len(b_vals)
    vs = [f(a, b) for a in a_vals for b in b_vals]
    fs = [(i * nb + j, (i + 1) * nb + j, (i + 1) * nb + j + 1, i * nb + j + 1) for i in range(na - 1) for j in range(nb - 1)]
    ob = lib.new_obj(name, vs, fs, mat)
    orient(ob, ref)
    if thick > 0:
        thicken(ob, thick, lining, rim, even)
    lib.smooth(ob, smooth)
    return ob


def well(name, uc, zc, r, sg, s_in, s_out, th0, th1, n, mat):
    """Inside of a wheel housing: one sheet facing the axle, from `s_in` out to the skin of the body `s_out(u, z)`."""
    def f(t, k):
        u, z = uc + r * math.cos(math.radians(t)), zc + r * math.sin(math.radians(t))
        return V(u, sg * (s_in + (s_out(u, z) - s_in) * k), z)
    ob = grid(name, f, lin(th0, th1, n), [0.0, 1.0], mat, ref=V(uc, sg * (s_in + 0.15), zc))
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return lib.smooth(ob, 40) or ob


def lin(a, b, n):
    return [a + (b - a) * k / n for k in range(n + 1)]


def curve(pts, smooth=True):
    """Function through (x, y) points: monotone cubic (or straight) interpolation, flat beyond the ends."""
    P = sorted(pts)
    xs, ys = [p[0] for p in P], [p[1] for p in P]
    n = len(P)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]] if n > 2 else [d[0], d[0]]

    def g(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = 0
        while x > xs[i + 1]:
            i += 1
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        if not smooth:
            return ys[i] + (ys[i + 1] - ys[i]) * t
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
    return g


# ------------------------------------------------------------------------------------------------ parts
def pad(name, size, loc, mat, *, r=0.035, rot=(0, 0, 0), crown=0.0, seg=2):
    """Upholstered cushion: soft edges, optionally a crowned top. size (s, u, z) = (across, along, up)."""
    ob = lib.box(name, size, mat=mat, bev=min(r, min(size) * 0.45), seg=seg, smooth_angle=180)
    if crown:
        for v in ob.data.vertices:
            if v.co.z > 0:
                x, y = v.co.x / (size[0] / 2), v.co.y / (size[1] / 2)
                v.co.z += crown * max(0.0, 1 - x * x) * max(0.0, 1 - y * y)
    lib.xform(ob, loc, rot)
    lib.smooth(ob, 60)
    return ob


def steel_wheel(name, uc, s, r, width, rim_r, tyre_m, rim_m, *, hole_m=None, segs=24, hub_m=None, holes=8, out=1, dish=0.03, face=0.0, zc=None):
    """Pressed steel disc wheel: tyre, rim with a lip, a dished centre with round holes, hub cap and nuts.
    out: +1 when the outside is on the left. zc: axle height (default r)."""
    z = r if zc is None else zc
    parts = [lib.tyre(name + '_tyre', r, width, rim_r, tyre_m, segs=segs, axis='X', loc=V(uc, s, z), low=True)]
    hw = width * 0.42
    prof = [(rim_r + 0.012, hw), (rim_r - 0.004, hw), (rim_r - 0.018, hw - 0.018), (rim_r - 0.022, face), (rim_r * 0.80, face - 0.004),
            (rim_r * 0.62, face + dish), (rim_r * 0.42, face + dish * 1.1), (rim_r * 0.40, face + dish * 0.6), (rim_r * 0.22, face + dish * 0.6), (rim_r * 0.20, face + dish * 1.7), (0.0, face + dish * 1.8)]
    d = lib.lathe(name + '_rim', prof, segs, rim_m, axis='Z', cap=False, smooth_angle=32)
    d.data.transform(lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
    if out < 0:
        d.data.transform(lib.Matrix.Diagonal((-1, 1, 1, 1)))
        lib.clean(d)
    lib.xform(d, V(uc, s, z))
    orient(d, ('dir', V(0, out, 0)))
    parts.append(d)
    back = lib.cyl(name + '_back', rim_r + 0.01, 0.012, loc=V(uc, s - out * width * 0.3, z), mat=hole_m or tyre_m, axis='X', segs=segs)
    parts.append(back)
    if hole_m:
        for k in range(holes):
            a = 2 * math.pi * k / holes
            rr = rim_r * 0.70
            h = lib.cyl(name + '_hole', rim_r * 0.085, 0.006, loc=V(uc + math.cos(a) * rr, s + out * (face + dish * 0.55), z + math.sin(a) * rr), mat=hole_m, axis='X', segs=6)
            parts.append(h)
    if hub_m:
        for k in range(5 if rim_r < 0.2 else 8):
            a = 2 * math.pi * (k + 0.5) / (5 if rim_r < 0.2 else 8)
            rr = rim_r * 0.31
            parts.append(lib.cyl(name + '_nut', rim_r * 0.05, 0.016, loc=V(uc + math.cos(a) * rr, s + out * (face + dish * 0.62), z + math.sin(a) * rr), mat=hub_m, axis='X', segs=6))
    return parts


def moves(obs, v=1.0):
    """Mark parts for the vertex shader: 1 turns with the handlebar, 0.5 opens with the lid."""
    for o in obs:
        a = o.data.attributes.get('_st') or o.data.attributes.new('_st', 'FLOAT', 'POINT')
        for d in a.data:
            d.value = v
    return obs


def mirror_s(obs):
    """Copies of the parts on the other side of the vehicle."""
    out = []
    for o in obs:
        q = lib.dup(o)
        lib.xform(q, scale=(-1, 1, 1))
        out.append(q)
    return out


def backed(ob):
    """An open sheet of a far model and a copy facing the other way (materials are single sided)."""
    q = lib.dup(ob)
    bm = bmesh.new()
    bm.from_mesh(q.data)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(q.data)
    bm.free()
    return [ob, q]
