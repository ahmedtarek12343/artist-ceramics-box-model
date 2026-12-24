// One frame drawn to the numbers in style.md, in plain C++ (no libraries): a ray-marched 3D scene with our own Doom,
// his green plastic bots, a castle, mountains and a sky, and a one-word caption on top.
// What it takes from style.md: no ink outlines (shapes are told apart by shading, light and colour only), one daylight
// sun, coloured shadows, green kept for the villain, a third of the picture grey and a third orange and tan, no
// vignette, and a white one-word caption 65.4% down, 2.6% of the height tall, with an 8 px black outline.
// Build: g++ -O2 -std=c++17 -pthread frame.cpp -o frame      Run: frame out.ppm [width 1080]
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>

struct V { double x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, double s) { return {a.x * s, a.y * s, a.z * s}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline double dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline double len(V a) { return std::sqrt(dot(a, a)); }
static inline V norm(V a) { return a * (1.0 / std::max(len(a), 1e-12)); }
static inline double clampd(double x, double a, double b) { return x < a ? a : (x > b ? b : x); }
static inline double mixd(double a, double b, double t) { return a + (b - a) * t; }
static inline V mixv(V a, V b, double t) { return a + (b - a) * t; }
static inline double sstep(double a, double b, double x) { double t = clampd((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static inline V reflectv(V d, V n) { return d - n * (2 * dot(d, n)); }

// ---- noise
static inline double hash3(int x, int y, int z) {
    uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u;
    h = (h ^ (h >> 13)) * 1274126177u;
    return ((h ^ (h >> 16)) & 0xffffff) / double(0xffffff);
}
static double vnoise(V p) {
    int ix = (int)std::floor(p.x), iy = (int)std::floor(p.y), iz = (int)std::floor(p.z);
    double fx = p.x - ix, fy = p.y - iy, fz = p.z - iz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    double c[2][2][2];
    for (int a = 0; a < 2; a++) for (int b = 0; b < 2; b++) for (int d = 0; d < 2; d++) c[a][b][d] = hash3(ix + a, iy + b, iz + d);
    double x00 = mixd(c[0][0][0], c[1][0][0], fx), x10 = mixd(c[0][1][0], c[1][1][0], fx), x01 = mixd(c[0][0][1], c[1][0][1], fx), x11 = mixd(c[0][1][1], c[1][1][1], fx);
    return mixd(mixd(x00, x10, fy), mixd(x01, x11, fy), fz);
}
static double fbm(V p, int oct = 4) {
    double s = 0, a = 0.5;
    for (int i = 0; i < oct; i++) { s += a * vnoise(p); p = p * 2.03 + V{1.7, 9.2, 4.1}; a *= 0.5; }
    return s;
}

// ---- distance shapes
static inline double sdSphere(V p, double r) { return len(p) - r; }
static inline double sdRoundBox(V p, V b, double r) {
    V q{std::fabs(p.x) - b.x, std::fabs(p.y) - b.y, std::fabs(p.z) - b.z};
    V m{std::max(q.x, 0.0), std::max(q.y, 0.0), std::max(q.z, 0.0)};
    return len(m) + std::min(std::max(q.x, std::max(q.y, q.z)), 0.0) - r;
}
static inline double sdCapsule(V p, V a, V b, double r) {
    V pa = p - a, ba = b - a;
    double h = clampd(dot(pa, ba) / dot(ba, ba), 0, 1);
    return len(pa - ba * h) - r;
}
static inline double sdEllipsoid(V p, V r) {
    double k0 = len(V{p.x / r.x, p.y / r.y, p.z / r.z}), k1 = len(V{p.x / (r.x * r.x), p.y / (r.y * r.y), p.z / (r.z * r.z)});
    return k0 * (k0 - 1.0) / std::max(k1, 1e-9);
}
static inline double sdCylY(V p, double r, double h) {            // upright, centred, half height h
    double dx = std::hypot(p.x, p.z) - r, dy = std::fabs(p.y) - h;
    return std::min(std::max(dx, dy), 0.0) + std::hypot(std::max(dx, 0.0), std::max(dy, 0.0));
}
static inline double sdCone(V p, double h, double r1, double r2) { // upright, centred, half height h, radius r1 below, r2 above
    double qx = std::hypot(p.x, p.z), qy = p.y;
    double k1x = r2, k1y = h, k2x = r2 - r1, k2y = 2 * h;
    double cax = qx - std::min(qx, qy < 0 ? r1 : r2), cay = std::fabs(qy) - h;
    double t = clampd(((k1x - qx) * k2x + (k1y - qy) * k2y) / (k2x * k2x + k2y * k2y), 0, 1);
    double cbx = qx - k1x + k2x * t, cby = qy - k1y + k2y * t;
    double s = (cbx < 0 && cay < 0) ? -1 : 1;
    return s * std::sqrt(std::min(cax * cax + cay * cay, cbx * cbx + cby * cby));
}
static inline double sdTorusZ(V p, double R, double r) { return std::hypot(std::hypot(p.x, p.y) - R, p.z) - r; }
static inline double smin(double a, double b, double k) { double h = clampd(0.5 + 0.5 * (b - a) / k, 0, 1); return mixd(b, a, h) - k * h * (1 - h); }

enum Mat { GROUND, STONE, ROOF, CLOTH, CAPE, STEEL, MASK, GOLD, BELT, POST, BANNER, LAMP, PLASTIC, ROCK, SHIELD };
struct Hit { double d; int m; V lp; };                           // distance, material, point in the object's own space

// ---- our Doom: hooded green tunic and cape, steel mask, arms and legs, gold clasps. A bot is the same man in one green plastic.
static Hit doom(V p, bool bot) {
    Hit h{1e9, 0, p};
    auto U = [&](double d, int m) { if (d < h.d) { h.d = d; h.m = bot ? PLASTIC : m; } };
    V q{std::fabs(p.x), p.y, p.z};
    U(sdCapsule(q, V{0.13, 0.12, 0}, V{0.14, 0.80, 0}, 0.105), STEEL);                       // legs
    U(sdRoundBox(q - V{0.13, 0.06, 0.06}, V{0.085, 0.05, 0.15}, 0.03), STEEL);               // boots
    U(sdCone(p - V{0, 0.78, 0}, 0.30, 0.37, 0.275), CLOTH);                                  // skirt of the tunic
    U(sdCone(p - V{0, 1.26, 0}, 0.20, 0.275, 0.31), CLOTH);                                  // chest
    U(sdCylY(p - V{0, 1.04, 0}, 0.298, 0.04), BELT);
    U(sdSphere(p - V{0, 1.04, 0.295}, 0.055), GOLD);
    U(sdRoundBox(p - V{0, 0.80, -0.30}, V{0.50 - 0.12 * clampd(p.y / 1.5, 0, 1), 0.72, 0.025}, 0.04), CAPE);
    // his left arm hangs, the fist closed
    U(sdCapsule(p, V{0.38, 1.40, 0}, V{0.46, 1.02, 0.02}, 0.10), STEEL);
    U(sdCapsule(p, V{0.46, 1.02, 0.02}, V{0.42, 0.70, 0.14}, 0.09), STEEL);
    U(sdSphere(p - V{0.42, 0.62, 0.16}, 0.105), STEEL);
    // his right arm is up and out, the palm behind the shield he is holding open
    U(sdCapsule(p, V{-0.38, 1.40, 0}, V{-0.60, 1.30, 0.16}, 0.10), STEEL);
    U(sdCapsule(p, V{-0.60, 1.30, 0.16}, V{-0.72, 1.56, 0.38}, 0.09), STEEL);
    U(sdSphere(p - V{-0.74, 1.62, 0.42}, 0.10), STEEL);
    double hood = smin(sdSphere(p - V{0, 1.70, -0.02}, 0.24), sdEllipsoid(p - V{0, 1.47, -0.02}, V{0.42, 0.13, 0.27}), 0.10);
    U(std::max(hood, -sdSphere(p - V{0, 1.69, 0.21}, 0.178)), CLOTH);                        // the hood, open at the face
    U(sdEllipsoid(p - V{0, 1.68, 0.045}, V{0.135, 0.175, 0.13}), MASK);
    U(sdSphere(q - V{0.15, 1.42, 0.245}, 0.045), GOLD);                                      // clasps and their chain
    U(sdCapsule(p, V{-0.15, 1.405, 0.26}, V{0.15, 1.405, 0.26}, 0.012), GOLD);
    return h;
}

static const V DOOM_AT{0.12, 0, 2.2};
static const double DOOM_YAW = 0.22;
static const V SHIELD_AT{-0.60, 1.64, 2.98};                     // in front of his raised palm (his own point -0.78, 1.64, 0.62)
struct Bot { double x, z, yaw; };
static const Bot BOTS[] = {{1.45, -1.8, -0.25}, {2.25, -4.0, -0.35}, {-1.95, -3.6, 0.30}, {0.85, -5.6, -0.1}, {-0.95, -6.8, 0.15}, {2.7, -7.5, -0.3}, {-2.8, -8.2, 0.3}};
struct Tower { double x, h, r; };
static const double CZ = -14.0;                                  // the castle's depth
static const Tower TOWERS[] = {{-3.7, 4.2, 0.95}, {-1.35, 6.0, 1.10}, {1.30, 4.9, 1.00}, {3.75, 6.4, 1.05}};

static inline V rotY(V p, double a) { double c = std::cos(a), s = std::sin(a); return {c * p.x - s * p.z, p.y, s * p.x + c * p.z}; }

static Hit map(V p, bool forShadow = false) {   // things made of light (the shield, the lamps) cast no shadow
    Hit h{p.y, GROUND, p};
    auto U = [&](double d, int m, V lp) { if (d < h.d) { h.d = d; h.m = m; h.lp = lp; } };
    // Doom
    { V l = rotY(p - DOOM_AT, DOOM_YAW); double b = len(l - V{0, 1.0, 0}) - 1.45; if (b < 0.3) { Hit d = doom(l, false); U(d.d, d.m, l); } else U(b + 0.25, STEEL, l); }
    // the shield: two rings and a hub of green light
    if (!forShadow) { V l = p - SHIELD_AT; double b = len(l) - 0.5; if (b < 0.2) { U(sdTorusZ(l, 0.36, 0.022), SHIELD, l); U(sdTorusZ(l, 0.22, 0.016), SHIELD, l); U(sdSphere(l, 0.05), SHIELD, l); } else U(b + 0.15, SHIELD, l); }
    for (const Bot &B : BOTS) {
        V l = rotY(p - V{B.x, 0, B.z}, B.yaw); double b = len(l - V{0, 1.0, 0}) - 1.45;
        if (b < 0.3) { Hit d = doom(l, true); U(d.d, d.m, l); } else U(b + 0.25, PLASTIC, l);
    }
    // lamp posts with banners, both sides of the path
    if (std::fabs(std::fabs(p.x) - 1.75) < 0.9 && p.y < 3.2) {
        double sx = p.x < 0 ? -1 : 1;
        for (int i = 0; i < 5; i++) {
            double z = 1.0 - 3.0 * i;
            if (std::fabs(p.z - z) > 0.9) continue;
            V l{(p.x - sx * 1.95) * sx, p.y, p.z - z};                                       // the arm points at the path (-x here)
            U(sdCapsule(l, V{0, 0, 0}, V{0, 2.7, 0}, 0.04), POST, l);
            U(sdCapsule(l, V{0, 2.7, 0}, V{-0.42, 2.7, 0}, 0.03), POST, l);
            if (!forShadow) U(sdSphere(l - V{-0.42, 2.52, 0}, 0.08), LAMP, l);
            U(sdRoundBox(l - V{-0.20, 1.95, 0}, V{0.17, 0.42, 0.02}, 0.01), BANNER, l - V{-0.20, 1.95, 0});
        }
    }
    // boulders beside the path
    static const double RK[][4] = {{2.7, 0.15, -0.3, 0.55}, {-2.5, 0.2, -1.6, 0.7}, {3.3, 0.2, -6.0, 0.9}, {-3.6, 0.25, -6.6, 1.0}, {1.9, 0.05, 1.6, 0.3}};
    for (auto &k : RK) {
        V l = p - V{k[0], k[1], k[2]}; double b = len(l) - k[3];
        if (b < 0.4) U(sdEllipsoid(l, V{k[3], k[3] * 0.7, k[3] * 0.9}) - 0.10 * (fbm(p * 2.3, 3) - 0.5), ROCK, l); else U(b + 0.2, ROCK, l);
    }
    // the castle: a wall with battlements and four towers with pointed roofs
    if (p.z < CZ + 4.0) {
        V c = p - V{0, 0, CZ};
        U(sdRoundBox(c - V{0, 1.9, 0}, V{4.3, 1.9, 0.7}, 0.02), STONE, c);
        if (std::fabs(c.x) < 4.3) { double rx = std::fmod(c.x + 40.4, 0.8) - 0.4; U(sdRoundBox(V{rx, c.y - 4.0, c.z}, V{0.24, 0.22, 0.7}, 0.02), STONE, c); }
        for (const Tower &T : TOWERS) {
            V l = c - V{T.x, 0, 0.2};
            U(sdCylY(l - V{0, T.h / 2, 0}, T.r, T.h / 2), STONE, l);
            U(sdCone(l - V{0, T.h + T.r * 1.15, 0}, T.r * 1.15, T.r * 1.28, 0.02), ROOF, l);
        }
    }
    return h;
}

static V normalAt(V p, double e) {
    return norm(V{map(p + V{e, 0, 0}).d - map(p - V{e, 0, 0}).d, map(p + V{0, e, 0}).d - map(p - V{0, e, 0}).d, map(p + V{0, 0, e}).d - map(p - V{0, 0, e}).d});
}

static const V SUN = norm(V{-0.55, 0.62, 0.56});                  // high, from the front left: the same side all over the frame
static const V SUNCOL{1.00, 0.90, 0.72};
static const double EXPOSURE = 0.52, SATURATION = 1.35, CONTRAST = 0.70;   // tuned by measuring the frame against style.md
static const V HAZE{0.56, 0.70, 0.93};

static V sky(V d) {
    double e = std::asin(clampd(d.y, -1, 1)), a = std::atan2(d.x, -d.z);
    V col = mixv(V{0.56, 0.74, 0.96}, V{0.10, 0.32, 0.84}, std::pow(clampd(e / 1.0, 0, 1), 0.60));
    if (d.y > 0.0) {
        double u = d.x / (d.y + 0.22) * 1.1, v = d.z / (d.y + 0.22) * 1.1;
        double c = fbm(V{u * 1.4 + 3.1, v * 1.4, 0.3}, 5), c2 = fbm(V{u * 1.4 + 3.25, v * 1.4 + 0.12, 0.3}, 4);
        double cover = sstep(0.36, 0.50, c);
        V cloud = mixv(V{0.50, 0.58, 0.78}, V{1.00, 0.98, 0.94}, sstep(-0.05, 0.06, c - c2 + 0.02));   // grey underside, sunlit top
        col = mixv(col, cloud, cover * 0.92);
    }
    // far mountains with snow, then a nearer band of dark wooded hills
    double ridge = 0.20 + 0.46 * std::pow(fbm(V{a * 6.5 + 5.0, 0.5, 0.0}, 5), 1.3) + 0.05 * (fbm(V{a * 15.0, 1.5, 0.0}, 3) - 0.5) + 0.03 * std::sin(a * 9 + 1);
    if (e < ridge) {
        double depth = ridge - e, sl = fbm(V{a * 6.5 + 5.06, 0.5, 0.0}, 5) - fbm(V{a * 6.5 + 4.94, 0.5, 0.0}, 5);   // which way the slope faces
        double lit = clampd(0.62 - sl * 9.0, 0.25, 1.0);
        V rock = mixv(V{0.20, 0.23, 0.38}, V{0.62, 0.52, 0.46}, lit) * (0.8 + 0.4 * fbm(V{a * 50, e * 70, 2.0}, 3));
        double snow = sstep(0.06, 0.025, depth + 0.03 * fbm(V{a * 40, e * 40, 1.0}, 3) - 0.015);
        rock = mixv(rock, mixv(V{0.72, 0.78, 0.90}, V{0.98, 0.97, 0.95}, lit), snow);
        col = mixv(rock, HAZE, 0.22);
    }
    double hills = 0.055 + 0.045 * fbm(V{a * 9.0 + 1.0, 2.5, 0.0}, 4);
    if (e < hills) col = mixv(mixv(V{0.17, 0.27, 0.20}, V{0.30, 0.40, 0.24}, fbm(V{a * 60, e * 90, 3.0}, 3)), HAZE, 0.30);
    if (d.y < 0.0) col = mixv(col, V{0.55, 0.45, 0.25}, sstep(0.0, -0.03, d.y));
    return col;
}

struct Surf { V alb; double spec, gloss, metal; V emit; };

static Surf surface(const Hit &h, V p, V n) {
    Surf s{{0.5, 0.5, 0.5}, 0.0, 16, 0.0, {0, 0, 0}};
    V l = h.lp;
    switch (h.m) {
    case GROUND: {
        double edge = 1.30 + 0.18 * (fbm(V{p.z * 0.7, 0.0, 3.0}, 3) - 0.5);
        double ax = std::fabs(p.x - 0.12 * std::sin(p.z * 0.35));
        double dirt = fbm(V{p.x * 1.3, p.z * 1.3, 7.0}, 4);
        V grass = mixv(V{0.74, 0.44, 0.08}, V{0.48, 0.40, 0.06}, sstep(0.38, 0.62, dirt));       // ochre straw with olive patches
        grass = mixv(grass, V{0.86, 0.60, 0.12}, sstep(0.60, 0.75, fbm(V{p.x * 9, p.z * 9, 1.0}, 3)) * 0.6);
        if (ax < edge) {                                                                         // the stone path: slabs with dark joints
            double row = std::floor(p.z / 0.78), u = p.x / 1.02 + (((int)row & 1) ? 0.5 : 0.0), v = p.z / 0.78;
            double fu = u - std::floor(u), fv = v - std::floor(v);
            double joint = std::min(std::min(fu, 1 - fu) * 1.02, std::min(fv, 1 - fv) * 0.78);
            double tone = hash3((int)std::floor(u), (int)row, 11);
            V slab = mixv(V{0.58, 0.32, 0.14}, V{0.74, 0.46, 0.21}, tone) * (0.85 + 0.3 * fbm(p * 6.0, 3));
            slab = mixv(V{0.20, 0.13, 0.08}, slab, sstep(0.015, 0.05, joint));
            s.alb = mixv(slab, grass, sstep(edge - 0.18, edge, ax));
        } else s.alb = grass;
        break;
    }
    case STONE: {
        double row = std::floor(p.y / 0.34), u = (p.x + p.z * 0.7) / 0.62 + (((int)row & 1) ? 0.5 : 0.0);
        double fu = u - std::floor(u), fv = p.y / 0.34 - row;
        double joint = std::min(std::min(fu, 1 - fu) * 0.62, std::min(fv, 1 - fv) * 0.34);
        s.alb = mixv(V{0.24, 0.21, 0.37}, V{0.36, 0.32, 0.49}, hash3((int)std::floor(u), (int)row, 5)) * mixd(0.62, 1.0, sstep(0.01, 0.04, joint));
        s.alb = s.alb * mixd(0.72, 1.0, sstep(0.0, 1.6, p.y));                                   // dirt low on the wall
        V c = p - V{0, 0, CZ};
        if (n.z > 0.5) {
            // the gate, lit from inside, with a grille
            double gy = c.y - 1.55, gx = c.x;
            bool gate = std::fabs(gx) < 0.95 && (gy < 0 || gx * gx + gy * gy < 0.95 * 0.95) && c.y > 0.05 && std::fabs(c.x) < 4.2 && c.y < 2.6 && c.z > 0.5;
            if (gate) {
                double bar = std::min(std::fabs(std::fmod(gx + 5.0, 0.32) - 0.16), std::fabs(std::fmod(c.y, 0.42) - 0.21));
                s.alb = V{0.05, 0.04, 0.03}; s.emit = V{1.00, 0.66, 0.10} * (bar < 0.03 ? 0.05 : 1.25);
            }
            for (const Tower &T : TOWERS) {                                                      // arched windows up each tower
                double wx = c.x - T.x;
                if (std::fabs(wx) > T.r || c.y < 1.7 || c.y > T.h - 0.3) continue;
                double wy = std::fmod(c.y - 1.7, 1.35) - 0.55;
                if (std::fabs(wx) < 0.17 && (wy < 0 ? wy > -0.32 : wx * wx + wy * wy < 0.17 * 0.17)) { s.alb = V{0.05, 0.04, 0.03}; s.emit = V{1.00, 0.68, 0.11} * 1.2; }
            }
        }
        break;
    }
    case ROOF: s.alb = mixv(V{0.13, 0.14, 0.34}, V{0.20, 0.20, 0.44}, fbm(V{l.x * 5, l.y * 9, l.z * 5}, 3)); s.spec = 0.15; s.gloss = 30; break;
    case CLOTH: s.alb = V{0.03, 0.34, 0.08} * (0.94 + 0.12 * fbm(l * 30.0, 3)); s.spec = 0.06; s.gloss = 12; break;
    case CAPE: s.alb = V{0.02, 0.22, 0.06} * (0.94 + 0.12 * fbm(l * 30.0, 3)); s.spec = 0.05; s.gloss = 10; break;
    case STEEL: {
        s.alb = V{0.66, 0.68, 0.72}; s.spec = 0.7; s.gloss = 70; s.metal = 0.85;
        double band = std::fabs(std::fmod(l.y + 10.0, 0.11) - 0.055);                            // plate joints, as a darker line of shading
        s.alb = s.alb * mixd(0.55, 1.0, sstep(0.004, 0.012, band));
        break;
    }
    case MASK: {
        s.alb = V{0.70, 0.71, 0.74}; s.spec = 0.8; s.gloss = 90; s.metal = 0.9;
        double ex = std::fabs(l.x), ey = l.y - (1.725 - 0.25 * (ex - 0.065));                    // eye holes, slanted down to the nose
        if (ex > 0.032 && ex < 0.100 && std::fabs(ey) < 0.016) { s.alb = V{0.02, 0.02, 0.02}; s.spec = 0; s.metal = 0; s.emit = V{0.10, 0.85, 0.30} * (std::fabs(ey) < 0.007 && ex > 0.045 && ex < 0.088 ? 0.9 : 0.0); }
        if (std::fabs(l.y - 1.595) < 0.024 && ex < 0.07 && std::fmod(l.x + 1.0, 0.028) < 0.012) { s.alb = V{0.03, 0.03, 0.03}; s.spec = 0; s.metal = 0; }   // the mouth grille
        if (ex < 0.012 && l.y > 1.62 && l.y < 1.70) s.alb = s.alb * 0.8;                         // the ridge of the nose
        break;
    }
    case GOLD: s.alb = V{0.95, 0.66, 0.16}; s.spec = 0.8; s.gloss = 60; s.metal = 0.9; break;
    case BELT: s.alb = V{0.30, 0.17, 0.07}; s.spec = 0.2; s.gloss = 24; break;
    case POST: s.alb = V{0.07, 0.06, 0.07}; s.spec = 0.3; s.gloss = 40; break;
    case BANNER: {
        s.alb = V{0.72, 0.07, 0.06};
        if (std::fabs(l.x) / 0.10 + std::fabs(l.y - 0.08) / 0.15 < 1.0) s.alb = V{0.93, 0.88, 0.76};   // a plain pale diamond: our own mark
        break;
    }
    case LAMP: s.alb = V{0.2, 0.15, 0.05}; s.emit = V{1.0, 0.62, 0.10} * 1.25; break;
    case PLASTIC: s.alb = V{0.02, 0.44, 0.09}; s.spec = 0.55; s.gloss = 55; break;
    case ROCK: s.alb = mixv(V{0.40, 0.25, 0.13}, V{0.62, 0.40, 0.20}, fbm(p * 3.0, 4)); break;
    case SHIELD: s.alb = V{0.02, 0.2, 0.05}; s.emit = V{0.05, 1.0, 0.18} * 1.15; break;
    }
    return s;
}

static double shadow(V p, V dir, double tmax) {
    double res = 1.0, t = 0.03;
    for (int i = 0; i < 70 && t < tmax; i++) {
        double d = map(p + dir * t, true).d;
        if (d < 0.0008) return 0.0;
        res = std::min(res, 14.0 * d / t);                           // a soft edge: one sun with some width
        t += clampd(d, 0.02, 0.6);
    }
    return clampd(res, 0, 1);
}
static double occl(V p, V n) {
    double o = 0, w = 1;
    for (int i = 1; i <= 5; i++) { double hgt = 0.045 * i * i; o += w * (hgt - map(p + n * hgt).d); w *= 0.62; }
    return clampd(1 - 1.6 * o, 0, 1);
}

static V trace(V ro, V rd) {
    double t = 0.05; Hit h{0, 0, {0, 0, 0}}; bool hit = false;
    for (int i = 0; i < 260 && t < 70; i++) {
        h = map(ro + rd * t);
        if (h.d < 0.0006 * t + 0.0004) { hit = true; break; }
        t += h.d * 0.82;
    }
    if (!hit) return sky(rd);
    V p = ro + rd * t, n = normalAt(p, 0.0006 * t + 0.0005);
    Surf s = surface(h, p, n);
    double sh = shadow(p + n * 0.004, SUN, 30), ao = occl(p, n);
    double nl = std::max(dot(n, SUN), 0.0);
    V skyAmb = V{0.22, 0.38, 0.95} * (0.5 + 0.5 * n.y) * 0.42;      // the shadow side is filled by the blue sky, so shadows keep a colour
    V bounce = V{0.70, 0.40, 0.14} * (0.5 - 0.5 * n.y) * 0.26;      // and by warm light off the ground from below
    V light = SUNCOL * (2.5 * nl * sh) + (skyAmb + bounce) * ao;
    V sl = SHIELD_AT - p; double sd = len(sl);                      // the shield lights what is near it green
    light = light + V{0.15, 1.0, 0.30} * (0.9 * std::max(dot(n, sl * (1 / sd)), 0.0) / (1.0 + 3.2 * sd * sd));
    V col = s.alb * light * (1.0 - 0.55 * s.metal);
    if (s.spec > 0) {
        V hv = norm(SUN - rd), r = reflectv(rd, n);
        double fres = 0.25 + 0.75 * std::pow(1 - std::max(dot(n, rd * -1.0), 0.0), 3.0);
        V tint = mixv(V{1, 1, 1}, s.alb, s.metal);
        col = col + tint * SUNCOL * (s.spec * 2.6 * std::pow(std::max(dot(n, hv), 0.0), s.gloss) * sh);
        col = col + tint * sky(norm(V{r.x, std::fabs(r.y) * 0.8 + 0.05, r.z})) * (s.spec * 0.55 * fres * ao);   // metal and plastic mirror the sky
    }
    col = col + s.emit;
    return mixv(col, HAZE, 1.0 - std::exp(-0.006 * t));            // haze fades the far things
}

// ---- the caption: one word, white capitals, stem 16 px, black outline 8 px, a soft shadow out to 14 px (all at 1080 wide)
struct Seg { double ax, ay, bx, by; };
static std::vector<Seg> word() {
    std::vector<Seg> S; const double H = 34, Y0 = -17;             // skeleton height: 50 px letters less the 16 px stem
    auto poly = [&](double ox, double w, std::vector<std::pair<double, double>> pts) {
        for (size_t i = 0; i + 1 < pts.size(); i++) S.push_back({ox + pts[i].first * w, Y0 + (1 - pts[i].second) * H, ox + pts[i + 1].first * w, Y0 + (1 - pts[i + 1].second) * H});
    };
    auto ring = [&](double ox, double w) {
        std::vector<std::pair<double, double>> p;
        for (int i = 0; i <= 24; i++) { double a = i / 24.0 * 6.283185307; double c = std::cos(a), s = std::sin(a); p.push_back({0.5 + 0.5 * std::copysign(std::pow(std::fabs(c), 0.6), c), 0.5 + 0.5 * std::copysign(std::pow(std::fabs(s), 0.6), s)}); }
        poly(ox, w, p);
    };
    double x = -(30 + 34 + 34 + 42 + 3 * 24) / 2.0;
    poly(x, 30, {{0, 0}, {0, 1}, {0.45, 1}, {0.80, 0.90}, {1, 0.65}, {1, 0.35}, {0.80, 0.10}, {0.45, 0}, {0, 0}}); x += 30 + 24;   // D
    ring(x, 34); x += 34 + 24;                                                                                               // O
    ring(x, 34); x += 34 + 24;                                                                                               // O
    poly(x, 42, {{0, 0}, {0, 1}, {0.5, 0.22}, {1, 1}, {1, 0}});                                                                 // M
    return S;
}
static double segDist(const std::vector<Seg> &S, double x, double y) {
    double best = 1e9;
    for (const Seg &s : S) {
        double px = x - s.ax, py = y - s.ay, bx = s.bx - s.ax, by = s.by - s.ay;
        double h = clampd((px * bx + py * by) / std::max(bx * bx + by * by, 1e-9), 0, 1);
        best = std::min(best, std::hypot(px - bx * h, py - by * h));
    }
    return best;
}

int main(int argc, char **argv) {
    const char *out = argc > 1 ? argv[1] : "frame.ppm";
    const int W = argc > 2 ? std::atoi(argv[2]) : 1080, H = W * 16 / 9;
    const V ro{0.05, 1.25, 6.7}, ta{0.05, 2.05, 0.0};
    const V fw = norm(ta - ro), rt = norm(cross(fw, V{0, 1, 0})), up = cross(rt, fw);
    const double tanh_ = std::tan(25.0 * 3.14159265358979 / 180.0);   // 50 degrees top to bottom
    std::vector<unsigned char> img((size_t)W * H * 3);
    const std::vector<Seg> cap = word();
    const double k = W / 1080.0;
    auto rowjob = [&](int t0, int nth) {
        for (int y = t0; y < H; y += nth) for (int x = 0; x < W; x++) {
            V c{0, 0, 0};
            for (int s = 0; s < 4; s++) {                              // four rays a pixel
                double sx = x + 0.25 + 0.5 * (s & 1), sy = y + 0.25 + 0.5 * (s >> 1);
                double u = (2 * sx / W - 1) * tanh_ * W / H, v = (1 - 2 * sy / H) * tanh_;
                c = c + trace(ro, norm(fw + rt * u + up * v));
            }
            c = c * 0.25 * EXPOSURE;
            double ch[3] = {c.x, c.y, c.z};
            for (double &q : ch) q = std::pow(1.0 - std::exp(-q), 1 / 2.2);   // a soft shoulder so nothing clips white, then sRGB gamma
            double luma = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
            for (double &q : ch) {                                     // the grade: saturation up, then contrast round middle grey; no vignette
                q = clampd(luma + (q - luma) * SATURATION, 0, 1);
                q = mixd(q, q * q * (3 - 2 * q), CONTRAST);
            }
            // the caption, 65.4% down
            double d = segDist(cap, (x + 0.5 - W / 2.0) / k, (y + 0.5 - 0.654 * H) / k);
            double shd = 0.85 * sstep(22.0, 15.0, d), blk = sstep(16.6, 15.4, d), wht = sstep(8.6, 7.4, d);
            for (double &q : ch) { q = q * (1 - shd); q = q * (1 - blk); q = mixd(q, 1.0, wht); }
            unsigned char *px = &img[((size_t)y * W + x) * 3];
            for (int i = 0; i < 3; i++) px[i] = (unsigned char)std::lround(clampd(ch[i], 0, 1) * 255.0);
        }
    };
    int nth = std::max(1u, std::thread::hardware_concurrency());
    std::vector<std::thread> th;
    for (int i = 0; i < nth; i++) th.emplace_back(rowjob, i, nth);
    for (auto &t : th) t.join();
    FILE *f = std::fopen(out, "wb");
    if (!f) { std::perror(out); return 1; }
    std::fprintf(f, "P6\n%d %d\n255\n", W, H);
    std::fwrite(img.data(), 1, img.size(), f);
    std::fclose(f);
    std::printf("wrote %s %dx%d\n", out, W, H);
    return 0;
}
