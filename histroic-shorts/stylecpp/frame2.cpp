// Frame 2, drawn to "Round two" of style.md, in plain C++ (no libraries).
// The place follows the four place references: a dark base with bright accents, one low warm sun against a cool dusk,
// lit lamps and fires, wet cobbles that mirror them, snow on the tops, haze, soft far things, bloom and a vignette.
// The people follow the two character references (our own earlier Shorts): flat 2D cards with a black outline, thinner
// lines inside, two or three flat tones a colour and a drawn face, standing in the 3D world and throwing a shadow on it.
// Build: g++ -O2 -std=c++17 -pthread frame2.cpp -o frame2      Run: frame2 out.ppm [width 1080]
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

// ---- 3D distance shapes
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
static inline double sdCylY(V p, double r, double h) {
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

// ======================================================================= the people: flat cards
struct P2 { double x, y; };
static inline double sdCircle2(P2 p, P2 c, double r) { return std::hypot(p.x - c.x, p.y - c.y) - r; }
static inline double sdBox2(P2 p, P2 c, P2 h, double r) {
    double qx = std::fabs(p.x - c.x) - h.x + r, qy = std::fabs(p.y - c.y) - h.y + r;
    return std::hypot(std::max(qx, 0.0), std::max(qy, 0.0)) + std::min(std::max(qx, qy), 0.0) - r;
}
static inline double sdTaper2(P2 p, P2 a, P2 b, double ra, double rb) {   // a limb: a segment, thicker at one end
    double pax = p.x - a.x, pay = p.y - a.y, bax = b.x - a.x, bay = b.y - a.y;
    double h = clampd((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
    return std::hypot(pax - bax * h, pay - bay * h) - mixd(ra, rb, h);
}
static double sdPoly2(P2 p, const P2 *v, int n, double r = 0.0) {         // any polygon, corners rounded by r
    double d = (p.x - v[0].x) * (p.x - v[0].x) + (p.y - v[0].y) * (p.y - v[0].y), s = 1.0;
    for (int i = 0, j = n - 1; i < n; j = i, i++) {
        double ex = v[j].x - v[i].x, ey = v[j].y - v[i].y, wx = p.x - v[i].x, wy = p.y - v[i].y;
        double t = clampd((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t;
        d = std::min(d, bx * bx + by * by);
        bool c1 = p.y >= v[i].y, c2 = p.y < v[j].y, c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * std::sqrt(d) - r;
}

static const V INK{0.02, 0.02, 0.03};
static const double OUTLINE = 0.009, INNER = 0.007, EDGE = 0.0015;        // metres on the card: 8 to 10 px outside, 4 to 5 px inside, when the figure fills a 1080 frame

struct Brush {                                                             // paints one card, part over part
    P2 p; V col{0, 0, 0}; double sil = 1e9, glow = 0;
    template <class F> void part(F f, V base, V shade, V light, bool cel = true, bool line = true, double emit = 0) {
        double d = f(p);
        sil = std::min(sil, d);
        if (d > EDGE) return;
        V c = base;
        if (cel) {                                                         // light from the upper left: a darker shape away from it, a lighter streak toward it
            double ds = f(P2{p.x + 0.6 * 0.055, p.y - 0.8 * 0.055}), dh = f(P2{p.x - 0.6 * 0.05, p.y + 0.8 * 0.05});
            c = mixv(c, shade, sstep(-0.004, 0.004, ds));
            c = mixv(c, light, sstep(-0.034, -0.030, dh) * sstep(-0.010, -0.014, dh));
        }
        if (line) c = mixv(c, INK, sstep(-INNER - EDGE, -INNER + EDGE, d));
        double a = sstep(EDGE, -EDGE, d);
        col = mixv(col, c, a); glow = mixd(glow, emit, a);
    }
};
struct CardOut { V col; double alpha, glow, sil; };
static CardOut finish(Brush &b) {
    V c = mixv(b.col, INK, sstep(-EDGE, EDGE, b.sil));
    return {c, sstep(OUTLINE + EDGE, OUTLINE - EDGE, b.sil), b.sil > 0 ? 0.0 : b.glow, b.sil};
}

// Our Doom, as a card: green hood, tunic and cape, steel mask and limbs, gold clasps; one hand up with light in it, a fist on his hip.
static CardOut doomCard(P2 p) {
    Brush b; b.p = p;
    const V G{0.10, 0.50, 0.20}, Gs{0.04, 0.30, 0.13}, Gl{0.30, 0.72, 0.36}, D{0.04, 0.27, 0.11}, Ds{0.02, 0.15, 0.07}, Dl{0.10, 0.40, 0.18};
    const V S{0.66, 0.70, 0.78}, Ss{0.38, 0.43, 0.58}, Sl{0.93, 0.95, 0.98}, Au{0.96, 0.72, 0.18}, Aus{0.70, 0.42, 0.08}, Aul{1.0, 0.92, 0.55};
    static const P2 cape[] = {{-0.30, 1.52}, {0.30, 1.52}, {0.64, 0.95}, {0.80, 0.07}, {0.50, 0.02}, {0.26, 0.11}, {-0.26, 0.11}, {-0.50, 0.02}, {-0.80, 0.07}, {-0.64, 0.95}};
    b.part([&](P2 q) { return sdPoly2(q, cape, 10, 0.02); }, D, Ds, Dl);
    for (double s : {-1.0, 1.0}) {
        b.part([&](P2 q) { return sdTaper2(q, P2{s * 0.15, 0.88}, P2{s * 0.19, 0.16}, 0.125, 0.09); }, S, Ss, Sl);                 // legs
        b.part([&](P2 q) { return sdBox2(q, P2{s * 0.20, 0.085}, P2{0.125, 0.085}, 0.035); }, Ss, V{0.26, 0.30, 0.42}, S);          // boots
        b.part([&](P2 q) { return sdBox2(q, P2{s * 0.17, 0.52}, P2{0.105, 0.05}, 0.03); }, S, Ss, Sl);                              // knee plates
    }
    static const P2 tunic[] = {{-0.37, 1.50}, {0.37, 1.50}, {0.33, 1.08}, {0.45, 0.56}, {0.0, 0.47}, {-0.45, 0.56}, {-0.33, 1.08}};
    b.part([&](P2 q) { return sdPoly2(q, tunic, 7, 0.02); }, G, Gs, Gl);
    b.part([&](P2 q) { return sdBox2(q, P2{0, 1.05}, P2{0.345, 0.048}, 0.012); }, V{0.40, 0.22, 0.08}, V{0.24, 0.12, 0.04}, V{0.56, 0.34, 0.14});
    b.part([&](P2 q) { return sdCircle2(q, P2{0, 1.05}, 0.068); }, Au, Aus, Aul);
    // his left arm (on the right of the picture): the fist on his hip
    b.part([&](P2 q) { return sdTaper2(q, P2{0.42, 1.40}, P2{0.62, 1.13}, 0.108, 0.092); }, S, Ss, Sl);
    b.part([&](P2 q) { return sdTaper2(q, P2{0.62, 1.13}, P2{0.44, 1.00}, 0.094, 0.10); }, S, Ss, Sl);
    b.part([&](P2 q) { return sdCircle2(q, P2{0.40, 0.985}, 0.098); }, S, Ss, Sl);
    // his right arm (on the left): up, the open hand full of green light
    b.part([&](P2 q) { return sdTaper2(q, P2{-0.42, 1.40}, P2{-0.68, 1.22}, 0.108, 0.092); }, S, Ss, Sl);
    b.part([&](P2 q) { return sdTaper2(q, P2{-0.68, 1.22}, P2{-0.80, 1.56}, 0.094, 0.105); }, S, Ss, Sl);
    static const P2 fing[] = {{-0.935, 1.80}, {-0.875, 1.855}, {-0.805, 1.86}, {-0.74, 1.815}, {-0.69, 1.70}};
    for (const P2 &f : fing) b.part([&](P2 q) { return sdTaper2(q, P2{-0.82, 1.66}, f, 0.034, 0.026); }, S, Ss, Sl, false);
    b.part([&](P2 q) { return sdCircle2(q, P2{-0.82, 1.66}, 0.098); }, S, Ss, Sl);
    b.part([&](P2 q) { return sdCircle2(q, P2{-0.825, 1.675}, 0.05); }, V{0.12, 0.95, 0.30}, V{0.12, 0.95, 0.30}, V{0.12, 0.95, 0.30}, false, false, 1.6);
    static const P2 drape[] = {{-0.52, 1.44}, {-0.30, 1.63}, {0.30, 1.63}, {0.52, 1.44}, {0.30, 1.35}, {0.0, 1.29}, {-0.30, 1.35}};
    b.part([&](P2 q) { return sdPoly2(q, drape, 7, 0.03); }, G, Gs, Gl);                                                         // the hood's fall on his shoulders
    b.part([&](P2 q) { return std::min(sdCircle2(q, P2{0, 1.72}, 0.238), sdBox2(q, P2{0, 1.60}, P2{0.20, 0.12}, 0.08)); }, G, Gs, Gl);   // the hood
    b.part([&](P2 q) { double ex = q.x / 0.168, ey = (q.y - 1.70) / 0.198; return (std::hypot(ex, ey) - 1.0) * 0.168; }, V{0.02, 0.09, 0.05}, V{0.01, 0.05, 0.03}, V{0.02, 0.09, 0.05}, false);
    static const P2 mask[] = {{-0.125, 1.80}, {-0.06, 1.862}, {0.06, 1.862}, {0.125, 1.80}, {0.132, 1.66}, {0.088, 1.545}, {0.0, 1.515}, {-0.088, 1.545}, {-0.132, 1.66}};
    b.part([&](P2 q) { return sdPoly2(q, mask, 9, 0.012); }, S, Ss, Sl);
    for (double s : {-1.0, 1.0}) {
        const P2 eye[] = {{s * 0.108, 1.752}, {s * 0.028, 1.716}, {s * 0.028, 1.684}, {s * 0.102, 1.700}};                      // eye holes that slant down to the nose: a scowl
        b.part([&](P2 q) { return sdPoly2(q, eye, 4, 0.004); }, V{0.03, 0.03, 0.04}, INK, INK, false, false);
        b.part([&](P2 q) { return sdCircle2(q, P2{s * 0.064, 1.713}, 0.015); }, V{0.70, 1.0, 0.76}, V{0.70, 1.0, 0.76}, V{1, 1, 1}, false, false, 2.2);
        b.part([&](P2 q) { return sdCircle2(q, P2{s * 0.104, 1.79}, 0.009); }, Ss, Ss, Ss, false, false);                           // rivets
        b.part([&](P2 q) { return sdCircle2(q, P2{s * 0.100, 1.61}, 0.009); }, Ss, Ss, Ss, false, false);
        b.part([&](P2 q) { return sdCircle2(q, P2{s * 0.205, 1.445}, 0.056); }, Au, Aus, Aul);                                      // clasps
    }
    static const P2 nose[] = {{0.0, 1.682}, {0.024, 1.615}, {-0.024, 1.615}};
    b.part([&](P2 q) { return sdPoly2(q, nose, 3, 0.003); }, Ss, Ss, Ss, false, false);
    b.part([&](P2 q) { return sdBox2(q, P2{0, 1.573}, P2{0.064, 0.023}, 0.004); }, V{0.03, 0.03, 0.04}, INK, INK, false, false);  // the mouth grille and its bars
    for (int i = -2; i <= 2; i++) b.part([&](P2 q) { return sdBox2(q, P2{i * 0.024, 1.573}, P2{0.0055, 0.020}, 0.001); }, S, S, S, false, false);
    b.part([&](P2 q) { return sdTaper2(q, P2{-0.16, 1.432}, P2{0.16, 1.432}, 0.010, 0.010); }, Au, Aus, Aul, false, false);        // the chain between the clasps
    return finish(b);
}

// A castle guard: helmet with a nose bar, mail, a red tabard with our pale diamond, a spear held upright.
static CardOut guardCard(P2 p) {
    Brush b; b.p = p;
    const V M{0.46, 0.50, 0.62}, Ms{0.26, 0.29, 0.44}, Ml{0.72, 0.76, 0.86}, R{0.72, 0.10, 0.09}, Rs{0.44, 0.04, 0.07}, Rl{0.92, 0.30, 0.22};
    const V S{0.66, 0.70, 0.78}, Ss{0.38, 0.43, 0.58}, Sl{0.93, 0.95, 0.98}, Sk{0.93, 0.72, 0.56}, Sks{0.72, 0.48, 0.38};
    b.part([&](P2 q) { return sdTaper2(q, P2{0.56, 0.02}, P2{0.56, 2.12}, 0.020, 0.020); }, V{0.46, 0.28, 0.12}, V{0.28, 0.15, 0.06}, V{0.62, 0.42, 0.20}, false);   // the spear
    static const P2 head[] = {{0.56, 2.38}, {0.615, 2.17}, {0.56, 2.10}, {0.505, 2.17}};
    b.part([&](P2 q) { return sdPoly2(q, head, 4, 0.004); }, S, Ss, Sl);
    for (double s : {-1.0, 1.0}) {
        b.part([&](P2 q) { return sdTaper2(q, P2{s * 0.14, 0.86}, P2{s * 0.17, 0.16}, 0.115, 0.085); }, V{0.20, 0.22, 0.36}, V{0.11, 0.12, 0.24}, V{0.32, 0.36, 0.52});
        b.part([&](P2 q) { return sdBox2(q, P2{s * 0.185, 0.08}, P2{0.12, 0.08}, 0.035); }, V{0.24, 0.14, 0.08}, V{0.13, 0.07, 0.04}, V{0.38, 0.24, 0.14});
    }
    b.part([&](P2 q) { return sdTaper2(q, P2{-0.36, 1.36}, P2{-0.44, 0.98}, 0.098, 0.085); }, M, Ms, Ml);                           // the arm at his side
    b.part([&](P2 q) { return sdCircle2(q, P2{-0.45, 0.90}, 0.085); }, V{0.30, 0.18, 0.10}, V{0.17, 0.09, 0.05}, V{0.44, 0.28, 0.16});
    static const P2 body[] = {{-0.33, 1.46}, {0.33, 1.46}, {0.30, 1.04}, {0.36, 0.62}, {-0.36, 0.62}, {-0.30, 1.04}};
    b.part([&](P2 q) { return sdPoly2(q, body, 6, 0.02); }, M, Ms, Ml);
    static const P2 tab[] = {{-0.20, 1.46}, {0.20, 1.46}, {0.22, 0.60}, {0.0, 0.50}, {-0.22, 0.60}};
    b.part([&](P2 q) { return sdPoly2(q, tab, 5, 0.01); }, R, Rs, Rl);
    static const P2 dia[] = {{0.0, 1.30}, {0.09, 1.16}, {0.0, 1.02}, {-0.09, 1.16}};
    b.part([&](P2 q) { return sdPoly2(q, dia, 4, 0.003); }, V{0.95, 0.90, 0.78}, V{0.95, 0.90, 0.78}, V{1, 1, 1}, false);
    b.part([&](P2 q) { return sdBox2(q, P2{0, 0.99}, P2{0.31, 0.04}, 0.01); }, V{0.30, 0.17, 0.08}, V{0.17, 0.09, 0.04}, V{0.44, 0.28, 0.14});
    b.part([&](P2 q) { return sdTaper2(q, P2{0.36, 1.36}, P2{0.52, 1.10}, 0.098, 0.085); }, M, Ms, Ml);                             // the arm that holds the spear
    b.part([&](P2 q) { return sdTaper2(q, P2{0.52, 1.10}, P2{0.56, 1.24}, 0.085, 0.08); }, M, Ms, Ml);
    b.part([&](P2 q) { return sdCircle2(q, P2{0.56, 1.28}, 0.085); }, V{0.30, 0.18, 0.10}, V{0.17, 0.09, 0.05}, V{0.44, 0.28, 0.16});
    b.part([&](P2 q) { return sdBox2(q, P2{0, 1.49}, P2{0.11, 0.07}, 0.03); }, Sk, Sks, Sk, false);                                  // neck
    b.part([&](P2 q) { return sdCircle2(q, P2{0, 1.70}, 0.205); }, Sk, Sks, V{1.0, 0.84, 0.70});                                    // a big round head, as on our cards
    b.part([&](P2 q) { return std::max(sdCircle2(q, P2{0, 1.72}, 0.232), 1.735 - q.y); }, S, Ss, Sl);                               // the helmet's dome
    b.part([&](P2 q) { return sdBox2(q, P2{0, 1.745}, P2{0.25, 0.028}, 0.012); }, S, Ss, Sl);                                       // its brim
    b.part([&](P2 q) { return sdBox2(q, P2{0, 1.665}, P2{0.024, 0.085}, 0.01); }, S, Ss, Sl);                                       // the nose bar
    for (double s : {-1.0, 1.0}) {
        b.part([&](P2 q) { return sdCircle2(q, P2{s * 0.085, 1.672}, 0.036); }, V{1, 1, 1}, V{0.86, 0.88, 0.95}, V{1, 1, 1}, true, true);   // eyes with a ring, a pupil and a light
        b.part([&](P2 q) { return sdCircle2(q, P2{s * 0.085 + 0.008, 1.668}, 0.017); }, INK, INK, INK, false, false);
        b.part([&](P2 q) { return sdCircle2(q, P2{s * 0.085 + 0.002, 1.676}, 0.006); }, V{1, 1, 1}, V{1, 1, 1}, V{1, 1, 1}, false, false);
        b.part([&](P2 q) { return sdTaper2(q, P2{s * 0.045, 1.722}, P2{s * 0.125, 1.712}, 0.008, 0.006); }, INK, INK, INK, false, false);   // level brows: he is on watch
    }
    b.part([&](P2 q) { return sdTaper2(q, P2{-0.05, 1.568}, P2{0.05, 1.572}, 0.007, 0.006); }, INK, INK, INK, false, false);         // a shut mouth
    return finish(b);
}

struct Card { int kind; double x, z, s; bool flip; };
static const Card CARDS[] = {{1, -1.62, -3.6, 1.0, true}, {1, 1.58, -2.0, 1.0, false}, {0, 0.0, 0.6, 1.0, false}};   // far to near
static inline CardOut cardAt(const Card &c, double X, double Y) {
    P2 p{(X - c.x) / c.s * (c.flip ? -1 : 1), Y / c.s};
    if (std::fabs(p.x) > 1.05 || p.y < -0.05 || p.y > 2.5) return {{0, 0, 0}, 0, 0, 1.0};
    return c.kind == 0 ? doomCard(p) : guardCard(p);
}

// ======================================================================= the place
enum Mat { GROUND, STONE, ROOF, WALL, WOOD, POST, BANNER, LAMP, FIRE, BOWL, ROCK, SNOW };
struct Hit { double d; int m; V lp; };
struct Tower { double x, h, r; };
static const double CZ = -14.0;
static const Tower TOWERS[] = {{-3.7, 4.2, 0.95}, {-1.35, 6.0, 1.10}, {1.30, 4.9, 1.00}, {3.75, 6.4, 1.05}};
static const double POSTZ[] = {1.0, -2.0, -5.0, -8.0, -11.0};
static const double FIREZ[] = {0.2, -6.2};

static Hit map(V p, bool forShadow = false) {                       // things made of light cast no shadow
    Hit h{p.y, GROUND, p};
    auto U = [&](double d, int m, V lp) { if (d < h.d) { h.d = d; h.m = m; h.lp = lp; } };
    double ax = std::fabs(p.x), sx = p.x < 0 ? -1 : 1;
    if (ax > 1.2 && ax < 3.3 && p.y < 3.3 && p.z < 3.0) {
        for (double z : POSTZ) {                                    // lamp posts with banners
            if (std::fabs(p.z - z) > 0.9) continue;
            V l{(p.x - sx * 2.28) * sx, p.y, p.z - z};
            U(sdCapsule(l, V{0, 0, 0}, V{0, 2.7, 0}, 0.04), POST, l);
            U(sdCylY(l - V{0, 0.12, 0}, 0.09, 0.12), POST, l);
            U(sdCapsule(l, V{0, 2.7, 0}, V{-0.42, 2.7, 0}, 0.03), POST, l);
            U(sdRoundBox(l - V{-0.42, 2.50, 0}, V{0.075, 0.11, 0.075}, 0.02), forShadow ? POST : LAMP, l - V{-0.42, 2.50, 0});
            U(sdCone(l - V{-0.42, 2.67, 0}, 0.05, 0.13, 0.02), POST, l);
            U(sdRoundBox(l - V{-0.20, 1.92, 0}, V{0.17, 0.44, 0.02}, 0.01), BANNER, l - V{-0.20, 1.92, 0});
        }
        // a low wall each side of the path, with fire bowls on it
        V w{ax - 2.55, p.y - 0.36, p.z + 4.5};
        U(sdRoundBox(w, V{0.24, 0.36, 7.2}, 0.03) - 0.012 * (fbm(p * 5.0, 3) - 0.5), WALL, p);
        for (double z : FIREZ) {
            V l{ax - 2.55, p.y, p.z - z};
            if (std::fabs(l.z) > 0.8) continue;
            U(sdCone(l - V{0, 0.86, 0}, 0.13, 0.07, 0.10), BOWL, l);
            U(std::max(sdEllipsoid(l - V{0, 1.10, 0}, V{0.30, 0.16, 0.30}), l.y - 1.13), BOWL, l);
            if (!forShadow) U(sdEllipsoid(l - V{0, 1.34, 0}, V{0.17, 0.30, 0.17}) - 0.07 * (fbm(V{l.x * 6, l.y * 4, l.z * 6 + z}, 3) - 0.5), FIRE, l - V{0, 1.34, 0});
        }
    }
    // things near the camera: a barrel and a crate on the right, a snowy rock on the left
    { V l = p - V{1.02, 0.36, 3.55}; double b = len(l) - 0.6; if (b < 0.3) U(sdCylY(l, 0.25 + 0.035 * std::cos(l.y * 3.6), 0.36), WOOD, l); else U(b + 0.2, WOOD, l); }
    { V l = p - V{1.62, 0.24, 2.95}; U(sdRoundBox(l, V{0.24, 0.24, 0.24}, 0.012), WOOD, l + V{9, 0, 0}); }
    static const double RK[][4] = {{-1.05, 0.05, 3.85, 0.42}, {3.4, 0.2, -6.0, 0.9}, {-3.7, 0.25, -7.2, 1.0}, {-3.3, 0.1, -1.0, 0.6}, {3.5, 0.1, 0.5, 0.55}};
    for (auto &k : RK) {
        V l = p - V{k[0], k[1], k[2]}; double b = len(l) - k[3];
        if (b < 0.4) U(sdEllipsoid(l, V{k[3], k[3] * 0.62, k[3] * 0.9}) - 0.10 * (fbm(p * 2.3, 3) - 0.5), ROCK, l); else U(b + 0.2, ROCK, l);
    }
    if (p.z < CZ + 4.0) {                                           // the castle
        V c = p - V{0, 0, CZ};
        U(sdRoundBox(c - V{0, 1.9, 0}, V{4.3, 1.9, 0.7}, 0.02), STONE, c);
        if (std::fabs(c.x) < 4.3) { double rx = std::fmod(c.x + 40.4, 0.8) - 0.4; U(sdRoundBox(V{rx, c.y - 4.0, c.z}, V{0.24, 0.22, 0.7}, 0.02), STONE, c); }
        U(sdRoundBox(c - V{0, 1.75, 0.9}, V{1.45, 1.75, 0.35}, 0.02), STONE, c);                 // the gatehouse stands out from the wall
        for (const Tower &T : TOWERS) {
            V l = c - V{T.x, 0, 0.2};
            U(sdCylY(l - V{0, T.h / 2, 0}, T.r, T.h / 2), STONE, l);
            U(sdCylY(l - V{0, T.h - 0.12, 0}, T.r + 0.10, 0.12), STONE, l);                        // a ring under each roof
            U(sdCone(l - V{0, T.h + T.r * 1.15, 0}, T.r * 1.15, T.r * 1.30, 0.02), ROOF, l - V{0, T.h, 0});
        }
        for (double s : {-1.0, 1.0}) U(sdRoundBox(c - V{s * 2.45, 2.2, 0.74}, V{0.36, 1.05, 0.02}, 0.01), BANNER, (c - V{s * 2.45, 2.2, 0.74}) * 0.42);
    }
    return h;
}
static V normalAt(V p, double e) {
    return norm(V{map(p + V{e, 0, 0}).d - map(p - V{e, 0, 0}).d, map(p + V{0, e, 0}).d - map(p - V{0, e, 0}).d, map(p + V{0, 0, e}).d - map(p - V{0, 0, e}).d});
}

static const double EXPOSURE = 1.05, SATURATION = 1.22, CONTRAST = 0.90, VIGNETTE = 0.30, BLACK = 0.10;   // tuned by measuring the frame against style.md, round two
static const V SUN = norm(V{-0.66, 0.27, 0.52});                 // low, from the front left: long shadows across the path
static const V SUNCOL{1.00, 0.58, 0.30};
static const V HAZE{0.19, 0.19, 0.38};
struct Lamp { V p, c; double i; };
static std::vector<Lamp> LAMPS;
static void makeLamps() {
    for (double z : POSTZ) for (double s : {-1.0, 1.0}) LAMPS.push_back({V{s * 1.86, 2.50, z}, V{1.00, 0.56, 0.18}, 1.5});
    for (double z : FIREZ) for (double s : {-1.0, 1.0}) LAMPS.push_back({V{s * 2.55, 1.45, z}, V{1.00, 0.42, 0.10}, 2.6});
    LAMPS.push_back({V{0, 1.3, CZ + 2.3}, V{1.00, 0.60, 0.20}, 5.0});   // the light that spills out of the gate
}

static V sky(V d) {
    double e = std::asin(clampd(d.y, -1, 1)), a = std::atan2(d.x, -d.z);
    V col = mixv(V{0.95, 0.46, 0.26}, V{0.36, 0.26, 0.58}, sstep(0.0, 0.22, e));     // peach at the horizon, violet, then deep blue
    col = mixv(col, V{0.05, 0.11, 0.40}, sstep(0.12, 0.75, e));
    if (d.y > 0.0) {
        double u = d.x / (d.y + 0.22) * 1.1, v = d.z / (d.y + 0.22) * 1.1;
        double c = fbm(V{u * 1.4 + 3.1, v * 1.4, 0.3}, 5), c2 = fbm(V{u * 1.4 + 3.25, v * 1.4 + 0.12, 0.3}, 4);
        V cloud = mixv(V{0.07, 0.08, 0.20}, mixv(V{0.95, 0.42, 0.30}, V{0.30, 0.26, 0.46}, sstep(0.05, 0.45, e)), sstep(-0.05, 0.06, c - c2 + 0.02));   // lit from below by the low sun
        col = mixv(col, cloud, sstep(0.38, 0.52, c) * 0.9);
        double st = hash3((int)std::floor(a * 260), (int)std::floor(e * 260), 3);
        if (st > 0.9965) col = col + V{0.9, 0.9, 1.0} * (sstep(0.25, 0.6, e) * (st - 0.9965) * 220);
        V moon = norm(V{0.33, 0.80, -0.50});
        col = col + V{1.0, 0.96, 0.86} * (2.2 * sstep(0.99955, 0.99975, dot(d, moon)));
    }
    double ridge = 0.13 + 0.34 * std::pow(fbm(V{a * 6.5 + 5.0, 0.5, 0.0}, 5), 1.3) + 0.05 * (fbm(V{a * 15.0, 1.5, 0.0}, 3) - 0.5) + 0.03 * std::sin(a * 9 + 1);
    if (e < ridge) {                                                 // far mountains: violet rock, snow that catches the last sun on one side
        double depth = ridge - e, sl = fbm(V{a * 6.5 + 5.06, 0.5, 0.0}, 5) - fbm(V{a * 6.5 + 4.94, 0.5, 0.0}, 5);
        double lit = clampd(0.55 - sl * 10.0, 0.0, 1.0);
        V rock = mixv(V{0.04, 0.05, 0.15}, V{0.30, 0.17, 0.22}, lit) * (0.8 + 0.4 * fbm(V{a * 50, e * 70, 2.0}, 3));
        double snow = sstep(0.09, 0.03, depth + 0.03 * fbm(V{a * 40, e * 40, 1.0}, 3) - 0.015);
        rock = mixv(rock, mixv(V{0.20, 0.24, 0.50}, V{1.00, 0.66, 0.52}, lit), snow);
        col = mixv(rock, HAZE, 0.22);
    }
    double hills = 0.055 + 0.045 * fbm(V{a * 9.0 + 1.0, 2.5, 0.0}, 4);
    if (e < hills) col = mixv(mixv(V{0.04, 0.06, 0.13}, V{0.09, 0.11, 0.20}, fbm(V{a * 60, e * 90, 3.0}, 3)), HAZE, 0.35);
    if (d.y < 0.0) col = mixv(col, V{0.10, 0.09, 0.14}, sstep(0.0, -0.03, d.y));
    return col;
}

struct Surf { V alb; double spec, gloss; V emit; double wet; V n; };

static double cobble(double x, double z, double *tone) {            // the height of the cobbles, 0 in the joints to 1 on a stone's crown
    double row = std::floor(z / 0.30), u = x / 0.36 + (((int)row & 1) ? 0.5 : 0.0), v = z / 0.30;
    double fu = u - std::floor(u), fv = v - std::floor(v);
    if (tone) *tone = hash3((int)std::floor(u), (int)row, 23);
    double ex = std::min(fu, 1 - fu) * 0.36, ez = std::min(fv, 1 - fv) * 0.30;
    return sstep(0.0, 0.07, std::min(ex, ez));
}
static double snowOnGround(V p) {                                   // snow lies off the path and in drifts against the walls
    double ax = std::fabs(p.x - 0.12 * std::sin(p.z * 0.35));
    return sstep(0.50, 0.62, fbm(V{p.x * 0.9, p.z * 0.9, 4.0}, 4) + 0.30 * sstep(1.0, 2.2, ax) - 0.12 * sstep(1.2, 0.2, ax));
}

static Surf surface(const Hit &h, V p, V n) {
    Surf s{{0.5, 0.5, 0.5}, 0.0, 16, {0, 0, 0}, 0.0, n};
    V l = h.lp;
    auto rough = [&](double scale, double k) {                      // small bumps in the surface, as a tilt of the normal
        double e = 0.01, f0 = fbm(p * scale, 3);
        V g{fbm((p + V{e, 0, 0}) * scale, 3) - f0, fbm((p + V{0, e, 0}) * scale, 3) - f0, fbm((p + V{0, 0, e}) * scale, 3) - f0};
        s.n = norm(s.n - (g - s.n * dot(g, s.n)) * (k / e));
    };
    auto snowTop = [&](double amount) {                             // snow sits on whatever faces up
        double k = sstep(0.45, 0.80, n.y + 0.35 * (fbm(p * 3.0, 3) - 0.5)) * amount;
        s.alb = mixv(s.alb, V{0.86, 0.90, 1.00}, k); s.spec *= (1 - k);
        if (k > 0.5) s.n = n;
    };
    switch (h.m) {
    case GROUND: {
        double tone, c = cobble(p.x, p.z, &tone), e = 0.012;
        double cx = cobble(p.x + e, p.z, nullptr) - c, cz = cobble(p.x, p.z + e, nullptr) - c;
        double sn = snowOnGround(p), puddle = sstep(0.52, 0.60, fbm(V{p.x * 1.1 + 7, p.z * 1.1, 2.0}, 3)) * (1 - sn);
        V stone = mixv(V{0.15, 0.13, 0.15}, V{0.30, 0.24, 0.23}, tone) * (0.8 + 0.4 * fbm(p * 9.0, 3));
        s.alb = mixv(V{0.05, 0.045, 0.05}, stone, c);
        s.n = norm(V{-cx / e * 0.035 * (1 - puddle), 1.0, -cz / e * 0.035 * (1 - puddle)});
        s.wet = mixd(0.55, 1.0, puddle); s.spec = 0.5; s.gloss = 60;
        if (sn > 0.0) { s.alb = mixv(s.alb, V{0.86, 0.90, 1.00} * (0.9 + 0.2 * fbm(p * 4.0, 3)), sn); s.n = norm(mixv(s.n, V{0, 1, 0}, sn)); s.wet *= (1 - sn); s.spec *= (1 - sn); }
        break;
    }
    case STONE: case WALL: {
        double sz = h.m == WALL ? 0.22 : 0.34, w = h.m == WALL ? 0.40 : 0.62;
        double row = std::floor(p.y / sz), u = (p.x + p.z * 0.7) / w + (((int)row & 1) ? 0.5 : 0.0);
        double fu = u - std::floor(u), fv = p.y / sz - row;
        double joint = std::min(std::min(fu, 1 - fu) * w, std::min(fv, 1 - fv) * sz), tone = hash3((int)std::floor(u), (int)row, 5);
        s.alb = mixv(V{0.20, 0.18, 0.27}, mixv(V{0.34, 0.30, 0.40}, V{0.42, 0.33, 0.30}, sstep(0.7, 0.95, tone)), tone) * mixd(0.45, 1.0, sstep(0.008, 0.035, joint));
        s.alb = s.alb * mixd(0.60, 1.0, sstep(0.0, 1.6, p.y)) * (0.85 + 0.3 * fbm(p * 7.0, 3));   // dirt low on the wall, wear everywhere
        rough(9.0, 0.012);
        if (h.m == STONE) {
            V c = p - V{0, 0, CZ};
            if (n.z > 0.5) {
                double gy = c.y - 1.55, gx = c.x;
                if (std::fabs(gx) < 0.95 && (gy < 0 || gx * gx + gy * gy < 0.95 * 0.95) && c.y > 0.05 && c.z > 1.0) {      // the gate, lit from inside, with its grille
                    double bar = std::min(std::fabs(std::fmod(gx + 5.0, 0.32) - 0.16), std::fabs(std::fmod(c.y, 0.42) - 0.21));
                    s.alb = V{0.02, 0.02, 0.02}; s.emit = V{1.00, 0.55, 0.14} * (bar < 0.03 ? 0.02 : 8.0); s.n = n;
                }
                for (const Tower &T : TOWERS) {
                    double wx = c.x - T.x;
                    if (std::fabs(wx) > T.r || c.y < 1.7 || c.y > T.h - 0.5) continue;
                    double wy = std::fmod(c.y - 1.7, 1.35) - 0.55;
                    bool on = hash3((int)(T.x * 10), (int)std::floor((c.y - 1.7) / 1.35), 9) > 0.25;                       // some windows are dark
                    if (std::fabs(wx) < 0.17 && (wy < 0 ? wy > -0.32 : wx * wx + wy * wy < 0.17 * 0.17)) {
                        bool frame = std::fabs(wx) < 0.02 || std::fabs(wy + 0.1) < 0.02;
                        s.alb = V{0.02, 0.02, 0.03}; s.emit = on && !frame ? V{1.00, 0.58, 0.16} * 7.0 : V{0.02, 0.03, 0.06}; s.n = n;
                    }
                }
            }
        }
        snowTop(1.0);
        break;
    }
    case ROOF: {
        s.alb = mixv(V{0.07, 0.08, 0.20}, V{0.13, 0.14, 0.30}, fbm(V{l.x * 5, l.y * 9, l.z * 5}, 3)) * mixd(0.6, 1.0, sstep(0.02, 0.06, std::fabs(std::fmod(l.y + 9.0, 0.22) - 0.11)));
        s.spec = 0.2; s.gloss = 30;
        double k = sstep(0.42, 0.60, fbm(V{l.x * 1.6, l.y * 1.1, l.z * 1.6}, 4) + 0.10 * n.y);   // snow in patches down the slates
        s.alb = mixv(s.alb, V{0.86, 0.90, 1.00}, k); s.spec *= (1 - k);
        break;
    }
    case WOOD: {
        bool crate = l.x > 4;
        V q = crate ? l - V{9, 0, 0} : l;
        double plank = crate ? std::min(std::fabs(std::fmod(q.y + 2.0, 0.16) - 0.08), std::fabs(std::fmod(q.x + q.z + 2.0, 0.48) - 0.24)) : std::fabs(std::fmod(std::atan2(q.z, q.x) * 0.25 + 9.0, 0.13) - 0.065) * 4;
        s.alb = mixv(V{0.30, 0.16, 0.07}, V{0.46, 0.27, 0.12}, fbm(V{q.x * 3, q.y * 14, q.z * 3}, 3)) * mixd(0.45, 1.0, sstep(0.006, 0.02, plank));
        if (!crate && (std::fabs(std::fabs(q.y) - 0.22) < 0.03)) { s.alb = V{0.10, 0.10, 0.12}; s.spec = 0.5; s.gloss = 40; }   // the barrel's hoops
        rough(14.0, 0.008); snowTop(0.9);
        break;
    }
    case POST: s.alb = V{0.05, 0.05, 0.06}; s.spec = 0.4; s.gloss = 40; break;
    case BOWL: s.alb = V{0.07, 0.06, 0.06}; s.spec = 0.3; s.gloss = 30; break;
    case BANNER: {
        s.alb = V{0.62, 0.05, 0.05} * (0.85 + 0.3 * fbm(p * 6.0, 3));
        if (std::fabs(l.x) / 0.10 + std::fabs(l.y - 0.08) / 0.15 < 1.0) s.alb = V{0.93, 0.88, 0.76};   // a plain pale diamond: our own mark
        if (l.y < -0.36) s.alb = V{0.80, 0.58, 0.16};                                                 // a gold hem
        break;
    }
    case LAMP: {
        bool frame = std::fabs(l.x) > 0.062 || std::fabs(l.z) > 0.062 || std::fabs(l.y) > 0.095;
        s.alb = V{0.04, 0.04, 0.05}; s.emit = frame ? V{0, 0, 0} : V{1.00, 0.58, 0.16} * 14.0; break;
    }
    case FIRE: { double k = clampd(0.5 - l.y * 1.6, 0, 1); s.alb = V{0, 0, 0}; s.emit = mixv(V{1.00, 0.20, 0.03}, V{1.00, 0.78, 0.30}, k) * (2.5 + 5.0 * k); break; }
    case ROCK: s.alb = mixv(V{0.20, 0.17, 0.18}, V{0.36, 0.29, 0.27}, fbm(p * 3.0, 4)); rough(6.0, 0.02); snowTop(1.0); break;
    case SNOW: s.alb = V{0.86, 0.90, 1.00}; break;
    }
    return s;
}

// a card's silhouette as seen along a ray: for its shadow
static double cardShade(V p, V dir) {
    double res = 1.0;
    for (const Card &c : CARDS) {
        if (std::fabs(dir.z) < 1e-6) continue;
        double t = (c.z - p.z) / dir.z;
        if (t < 0.02) continue;
        V q = p + dir * t;
        CardOut o = cardAt(c, q.x, q.y);
        res = std::min(res, sstep(-0.01, 0.03 + 0.02 * t, o.sil));           // softer the further the shadow falls
    }
    return res;
}
static double shadow(V p, V dir, double tmax) {
    double res = 1.0, t = 0.03;
    for (int i = 0; i < 70 && t < tmax; i++) {
        double d = map(p + dir * t, true).d;
        if (d < 0.0008) return 0.0;
        res = std::min(res, 10.0 * d / t);
        t += clampd(d, 0.02, 0.6);
    }
    return clampd(res, 0, 1) * cardShade(p, dir);
}
static double occl(V p, V n) {
    double o = 0, w = 1;
    for (int i = 1; i <= 5; i++) { double hgt = 0.045 * i * i; o += w * (hgt - map(p + n * hgt).d); w *= 0.62; }
    return clampd(1 - 1.6 * o, 0, 1);
}

static V trace(V ro, V rd, int bounce, double *depthOut) {
    double t = 0.05; Hit h{0, 0, {0, 0, 0}}; bool hit = false;
    const int steps = bounce ? 110 : 260;
    for (int i = 0; i < steps && t < 70; i++) {
        h = map(ro + rd * t);
        if (h.d < 0.0006 * t + 0.0004) { hit = true; break; }
        t += h.d * 0.82;
    }
    V col;
    if (!hit) { col = sky(rd); t = 400.0; }
    else {
        V p = ro + rd * t, n = normalAt(p, 0.0006 * t + 0.0005);
        Surf s = surface(h, p, n);
        double sh = shadow(p + n * 0.004, SUN, 30), ao = occl(p, n);
        V light = SUNCOL * (5.0 * std::max(dot(s.n, SUN), 0.0) * sh);
        light = light + V{0.14, 0.24, 0.62} * ((0.5 + 0.5 * s.n.y) * 0.17 * ao);     // the dusk sky fills the shadows blue
        light = light + V{0.55, 0.26, 0.12} * ((0.5 - 0.5 * s.n.y) * 0.10 * ao);
        for (const Lamp &L : LAMPS) {                                               // every lamp and fire lights what is near it
            V dl = L.p - p; double d2 = dot(dl, dl);
            if (d2 > 60) continue;
            light = light + L.c * (L.i * std::max(dot(s.n, dl * (1 / std::sqrt(d2))), 0.0) / (1.0 + 0.9 * d2) * (0.4 + 0.6 * ao));
        }
        col = s.alb * light;
        if (s.spec > 0) col = col + SUNCOL * (s.spec * 2.2 * std::pow(std::max(dot(s.n, norm(SUN - rd)), 0.0), s.gloss) * sh);
        if (s.wet > 0 && bounce == 0) {                                             // wet stone mirrors the lamps, the sky and the people
            double fres = 0.07 + 0.80 * std::pow(1 - std::max(dot(s.n, rd * -1.0), 0.0), 4.0);
            double dd;
            V r = trace(p + n * 0.01, norm(reflectv(rd, s.n)), 1, &dd);
            col = mixv(col, r, clampd(fres * s.wet, 0, 0.85));
        }
        col = col + s.emit;
        col = mixv(col, HAZE, 1.0 - std::exp(-0.013 * t));
    }
    for (const Card &c : CARDS) {                                                   // the cards, far to near, over whatever is behind them
        if (std::fabs(rd.z) < 1e-6) continue;
        double tc = (c.z - ro.z) / rd.z;
        if (tc < 0.05 || tc > t) continue;
        V q = ro + rd * tc;
        CardOut o = cardAt(c, q.x, q.y);
        if (o.alpha <= 0.0) continue;
        V foot{q.x, 0.02, c.z + 0.05};
        V tint = V{0.34, 0.40, 0.66} + SUNCOL * 0.62;                               // a card is not shaded like a solid: it only takes the colour of the light it stands in
        for (const Lamp &L : LAMPS) { V dl = L.p - V{c.x, 1.2, c.z}; tint = tint + L.c * (0.20 * L.i / (1.0 + 0.9 * dot(dl, dl))); }
        V cc = o.col * tint * mixd(0.80, 1.0, sstep(0.0, 0.5, q.y)) + o.col * o.glow;
        cc = mixv(cc, HAZE, 1.0 - std::exp(-0.013 * tc));
        col = mixv(col, cc, o.alpha);
        if (o.alpha > 0.5) t = tc;
        (void)foot;
    }
    if (depthOut) *depthOut = t;
    return col;
}

// ---- the caption: one word, white capitals with a black outline and a soft shadow
struct Seg { double ax, ay, bx, by; };
static std::vector<Seg> word() {
    std::vector<Seg> S; const double H = 34, Y0 = -17;
    auto poly = [&](double ox, double w, std::vector<std::pair<double, double>> pts) {
        for (size_t i = 0; i + 1 < pts.size(); i++) S.push_back({ox + pts[i].first * w, Y0 + (1 - pts[i].second) * H, ox + pts[i + 1].first * w, Y0 + (1 - pts[i + 1].second) * H});
    };
    auto ring = [&](double ox, double w) {
        std::vector<std::pair<double, double>> p;
        for (int i = 0; i <= 24; i++) { double a = i / 24.0 * 6.283185307; double c = std::cos(a), s = std::sin(a); p.push_back({0.5 + 0.5 * std::copysign(std::pow(std::fabs(c), 0.6), c), 0.5 + 0.5 * std::copysign(std::pow(std::fabs(s), 0.6), s)}); }
        poly(ox, w, p);
    };
    double x = -(30 + 34 + 34 + 42 + 3 * 24) / 2.0;
    poly(x, 30, {{0, 0}, {0, 1}, {0.45, 1}, {0.80, 0.90}, {1, 0.65}, {1, 0.35}, {0.80, 0.10}, {0.45, 0}, {0, 0}}); x += 30 + 24;
    ring(x, 34); x += 34 + 24;
    ring(x, 34); x += 34 + 24;
    poly(x, 42, {{0, 0}, {0, 1}, {0.5, 0.22}, {1, 1}, {1, 0}});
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

template <class F> static void rows(int H, F f) {
    int nth = std::max(1u, std::thread::hardware_concurrency());
    std::vector<std::thread> th;
    for (int i = 0; i < nth; i++) th.emplace_back([=] { for (int y = i; y < H; y += nth) f(y); });
    for (auto &t : th) t.join();
}

int main(int argc, char **argv) {
    const char *out = argc > 1 ? argv[1] : "frame2.ppm";
    const int W = argc > 2 ? std::atoi(argv[2]) : 1080, H = W * 16 / 9;
    const double k = W / 1080.0;
    makeLamps();
    const V ro{0.05, 1.25, 6.7}, ta{0.05, 2.05, 0.0};
    const V fw = norm(ta - ro), rt = norm(cross(fw, V{0, 1, 0})), up = cross(rt, fw);
    const double tanh_ = std::tan(25.0 * 3.14159265358979 / 180.0);
    std::vector<V> hdr((size_t)W * H), tmp((size_t)W * H);
    std::vector<float> dep((size_t)W * H);
    rows(H, [&](int y) {
        for (int x = 0; x < W; x++) {
            V c{0, 0, 0}; double dz = 0;
            for (int s = 0; s < 4; s++) {
                double sx = x + 0.25 + 0.5 * (s & 1), sy = y + 0.25 + 0.5 * (s >> 1), d;
                double u = (2 * sx / W - 1) * tanh_ * W / H, v = (1 - 2 * sy / H) * tanh_;
                c = c + trace(ro, norm(fw + rt * u + up * v), 0, &d); dz += d;
            }
            hdr[(size_t)y * W + x] = c * 0.25; dep[(size_t)y * W + x] = (float)(dz * 0.25);
        }
    });
    // far things go soft: the lens is focused on the man in front
    static const double DISC[16][2] = {{0.0, 0.0}, {0.54, 0.0}, {-0.27, 0.47}, {-0.27, -0.47}, {0.27, 0.47}, {0.27, -0.47}, {-0.54, 0.0}, {1.0, 0.0}, {0.5, 0.87}, {-0.5, 0.87}, {-1.0, 0.0}, {-0.5, -0.87}, {0.5, -0.87}, {0.0, 0.76}, {0.0, -0.76}, {0.76, 0.38}};
    auto coc = [&](float z) { return clampd(std::fabs(1.0 / 6.1 - 1.0 / z) * 15.0, 0.0, 5.5) * k; };
    rows(H, [&](int y) {
        for (int x = 0; x < W; x++) {
            double r = coc(dep[(size_t)y * W + x]);
            if (r < 0.7) { tmp[(size_t)y * W + x] = hdr[(size_t)y * W + x]; continue; }
            V c{0, 0, 0}; double wsum = 0;
            for (auto &o : DISC) {
                int xx = std::clamp((int)std::lround(x + o[0] * r), 0, W - 1), yy = std::clamp((int)std::lround(y + o[1] * r), 0, H - 1);
                double w = coc(dep[(size_t)yy * W + xx]) >= 0.5 * r ? 1.0 : 0.12;      // what is sharp does not smear onto what is soft
                c = c + hdr[(size_t)yy * W + xx] * w; wsum += w;
            }
            tmp[(size_t)y * W + x] = c * (1.0 / wsum);
        }
    });
    hdr.swap(tmp);
    // bloom: what is brighter than white spills light round itself, at a quarter of the size
    const int bw = W / 4, bh = H / 4;
    std::vector<V> b0((size_t)bw * bh), b1((size_t)bw * bh), b2((size_t)bw * bh);
    for (int y = 0; y < bh; y++) for (int x = 0; x < bw; x++) {
        V c{0, 0, 0};
        for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { V q = hdr[(size_t)(y * 4 + j) * W + x * 4 + i] * EXPOSURE; c = c + V{std::max(q.x - 1.0, 0.0), std::max(q.y - 1.0, 0.0), std::max(q.z - 1.0, 0.0)}; }
        b0[(size_t)y * bw + x] = c * (1 / 16.0);
    }
    auto blur = [&](const std::vector<V> &src, std::vector<V> &dst, double sigma) {
        int r = (int)std::ceil(sigma * 3); std::vector<double> g(2 * r + 1); double gs = 0;
        for (int i = -r; i <= r; i++) { g[i + r] = std::exp(-0.5 * i * i / (sigma * sigma)); gs += g[i + r]; }
        std::vector<V> mid((size_t)bw * bh);
        rows(bh, [&](int y) { for (int x = 0; x < bw; x++) { V c{0, 0, 0}; for (int i = -r; i <= r; i++) c = c + src[(size_t)y * bw + std::clamp(x + i, 0, bw - 1)] * g[i + r]; mid[(size_t)y * bw + x] = c * (1 / gs); } });
        rows(bh, [&](int y) { for (int x = 0; x < bw; x++) { V c{0, 0, 0}; for (int i = -r; i <= r; i++) c = c + mid[(size_t)std::clamp(y + i, 0, bh - 1) * bw + x] * g[i + r]; dst[(size_t)y * bw + x] = c * (1 / gs); } });
    };
    blur(b0, b1, 2.6 * k); blur(b0, b2, 9.0 * k);
    // snow in the air: soft flakes, bigger when they are nearer
    struct Flake { double x, y, r, a; };
    std::vector<Flake> flakes;
    for (int i = 0; i < 150; i++) { double z = hash3(i, 7, 1); flakes.push_back({hash3(i, 1, 1) * W, hash3(i, 2, 1) * H, (1.2 + 6.0 * z * z * z) * k, 0.20 + 0.5 * hash3(i, 3, 1)}); }
    const std::vector<Seg> cap = word();
    std::vector<unsigned char> img((size_t)W * H * 3);
    rows(H, [&](int y) {
        for (int x = 0; x < W; x++) {
            double bx = clampd((x + 0.5) / 4.0 - 0.5, 0, bw - 1.001), by = clampd((y + 0.5) / 4.0 - 0.5, 0, bh - 1.001);
            int ix = (int)bx, iy = (int)by; double fx = bx - ix, fy = by - iy;
            auto samp = [&](const std::vector<V> &b) { return mixv(mixv(b[(size_t)iy * bw + ix], b[(size_t)iy * bw + ix + 1], fx), mixv(b[(size_t)(iy + 1) * bw + ix], b[(size_t)(iy + 1) * bw + ix + 1], fx), fy); };
            V c = hdr[(size_t)y * W + x] * EXPOSURE + samp(b1) * 0.55 + samp(b2) * 0.70;
            double ch[3] = {c.x, c.y, c.z};
            for (double &q : ch) q = std::max(std::pow(1.0 - std::exp(-std::max(q, 0.0)), 1 / 2.2) - BLACK, 0.0) / (1.0 - BLACK);    // a soft shoulder, then sRGB gamma
            double luma = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
            double vx = (x + 0.5) / W * 2 - 1, vy = (y + 0.5) / H * 2 - 1, vig = 1.0 - VIGNETTE * (vx * vx + vy * vy) * 0.5;
            for (double &q : ch) {
                q = clampd(luma + (q - luma) * SATURATION, 0, 1);
                q = mixd(q, q * q * (3 - 2 * q), CONTRAST) * vig;                             // contrast round middle grey, darker corners
            }
            for (const Flake &f : flakes) {
                double d = std::hypot(x + 0.5 - f.x, y + 0.5 - f.y);
                if (d < f.r) { double a = f.a * sstep(f.r, f.r * 0.35, d); ch[0] = mixd(ch[0], 0.93, a); ch[1] = mixd(ch[1], 0.95, a); ch[2] = mixd(ch[2], 1.0, a); }
            }
            double d = segDist(cap, (x + 0.5 - W / 2.0) / k, (y + 0.5 - 0.70 * H) / k);       // 70% down: on his tunic, clear of the face
            double shd = 0.85 * sstep(22.0, 15.0, d), blk = sstep(16.6, 15.4, d), wht = sstep(8.6, 7.4, d);
            for (double &q : ch) { q = q * (1 - shd); q = q * (1 - blk); q = mixd(q, 1.0, wht); }
            unsigned char *px = &img[((size_t)y * W + x) * 3];
            for (int i = 0; i < 3; i++) px[i] = (unsigned char)std::lround(clampd(ch[i], 0, 1) * 255.0);
        }
    });
    FILE *f = std::fopen(out, "wb");
    if (!f) { std::perror(out); return 1; }
    std::fprintf(f, "P6\n%d %d\n255\n", W, H);
    std::fwrite(img.data(), 1, img.size(), f);
    std::fclose(f);
    std::printf("wrote %s %dx%d\n", out, W, H);
    return 0;
}
