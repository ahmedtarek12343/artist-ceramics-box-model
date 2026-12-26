"""Cue frames for "Three Spider-Men who aren't the one you know" (script/spidervariants.json).
One line of the script is one scene of 2 to 3 seconds, so every line's start is a cue; word cues are added as scenes need them."""
IDS = ["hook", "three", "noir", "idol", "suit", "vulture", "miguel", "boss", "reset", "rigged", "fangs", "ben", "exile", "test", "quit", "glider", "opinion", "end"]


def cues(w, st, L, FPS, x):
    """w(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    C = {i: st(i) for i in IDS}
    C.update(dust=w("hook", "dust"), statue=w("idol", "statue"), finished=w("vulture", "finished"), fangs_w=w("fangs", "fangs"), caught=w("glider", "caught"), copy=w("end", "copy"))
    C["end"] = st("end")
    C["out"] = round(L["end"]["end"] * FPS) + 8  # a short tail after the last word for the loop
    return C


def audio(C, FPS):
    """Preview v3 (the owner on v2: "the SFX and sound effects, the sound overall ... much more engaging"). Recorded sounds only
    (earshot, script/spidervariants-sfx.json), one for each thing the picture shows, on the frame it happens
    (blender/spider/shotlist.py). The big blows have weight under them; the small things stay small. No whoosh, hum or wind.
    Music: "Five Armies", Kevin MacLeod, incompetech.com, CC BY 4.0: a new track for this Short, cut so that its own bars fall on the
    story: loud on frame 0, a build to the punch, its peak as he breaks out of the tank, nothing at all once the glider hits, and up
    again into the loop."""
    s = lambda f: f / FPS
    du, three, noir, idol, st, suit, v, hit = (C[k] for k in ("dust", "three", "noir", "idol", "statue", "suit", "vulture", "finished"))
    mig, boss, rs, rg, fg, fw = (C[k] for k in ("miguel", "boss", "reset", "rigged", "fangs", "fangs_w"))
    ben, ex, t, q, g, got, op, copy = (C[k] for k in ("ben", "exile", "test", "quit", "glider", "caught", "opinion", "copy"))
    hooked, jump, dz = boss + 62, fg + 14, q + 44
    walk = lambda a, n, step, gain, pan=0.0: [(("gravel_a", "gravel_b")[k % 2], a + step * k, gain, pan) for k in range(n)]
    effects = [
        # the hook: the mask goes, then all of him; the Scarlet Spider comes down on us; the other two
        ("bass_hit", 0, .55, 0), ("ash_long", 0, .6, .1), ("ash_burst", du, .9, 0), ("bass_hit", du, .5, 0),
        ("land_big", three + 6, 1.0, .1), ("bass_hit", three + 6, .6, 0), ("goggles", three + 50, .35, 0), ("claws", noir - 8, .4, .1),
        # Noir: down out of the rain; the bite; the statue; the coat; the line; the Vulture
        ("web", noir - 2, .5, -.3), ("cloak", noir + 9, .3, -.2),  # (he swings in on it)
        ("land_wet", noir + 32, 1.0, 0), ("bass_hit", noir + 32, .6, 0), ("cloak", noir + 36, .3, 0),
        ("bite", idol + 6, .7, .1), ("spiders", idol + 40, .4, -.2), ("smash", st + 12, .9, -.2), ("spiders", st + 16, .5, -.2),
        ("cloak", suit + 8, .35, 0), ("goggles", suit + 44, .6, 0), ("web", v + 3, .8, .2),
        # (v5: down the web, the kick, the Vulture into the crates, and only then Noir on his feet again)
        ("web", hit - 12, .6, -.3), ("punch_big", hit, 1.0, 0), ("bass_hit", hit, .7, 0), ("crates", hit + 12, 1.0, .3), ("land_wet", hit + 14, .4, -.2), ("cloak", hit + 26, .3, -.1),
        # 2099: he lands; the boss and the glass; the run; the tank; the three taps; the alarm; out of it
        ("jump_lab", mig + 37, .7, 0), ("glass", boss + 22, .5, .1), ("glass_break", hooked + 17, .9, .15),
        *[(("run_a", "run_b")[k % 2], round(rs + 5 + 5.5 * k), .6, .2 - .1 * k) for k in range(6)], ("tank_slam", rs + 46, .9, -.1),
        *[("tap", rg + 8 + 13 * k, .6, -.3) for k in range(3)], ("surge", rg + 46, 1.0, -.1), ("alarm", rg + 52, .4, .2), ("alarm", rg + 68, .4, .2),
        ("impact", rg + 68, .4, 0), ("impact", rg + 78, .5, 0),
        ("burst_glass", fg + 2, .7, 0), ("jump_lab", jump + 8, .9, 0), ("bass_hit", jump + 8, .7, 0), ("claws", fw + 20, .7, 0),
        # the roof: two palms; he walks off into the rain; the test; the suit
        ("palm", ben + 30, .6, 0), *walk(ex + 12, 8, 11, .4, .1), ("thunder_far", ex + 44, .55, .2),
        *walk(t - 2, 2, 8, .35, -.3), ("paper", t + 6, .6, 0), ("paper", q + 14, .5, 0), *walk(q + 8, 3, 8, .4, -.3), ("cloak", dz - 4, .5, .1),
        # the glider
        ("glider_in", g - 6, .9, .4), ("impact_big", got, 1.0, .1), ("body", got + 14, .8, 0), ("land_big", got + 16, .5, 0),
        *walk(got + 9, 3, 5, .5, -.2), ("slide", got + 21, .7, -.1),
        ("ash_long", copy - 6, .7, .1),
    ]
    end, S = s(C["out"]), {k: s(f) for k, f in C.items()}
    cut = S["caught"] + .06  # it stops dead under the blow
    m = "five-armies.mp3"
    score = [(m, [
        (S["three"] + .2, 38.52, 0, S["noir"], [(0, 1), (S["three"], 1), (S["noir"], 0)], .02, .12),
        (S["finished"], 88.50, S["noir"], S["miguel"], [(S["noir"], 3), (S["suit"], 2), (S["finished"], 2)], .04, .12),
        (S["fangs"], 113.75, S["miguel"], S["ben"] + .1, [(S["miguel"], 0), (S["rigged"], 0), (S["fangs"], 0)], .04, .5),
        (S["ben"], 63.79, S["ben"], S["quit"] + .3, [(0, 3)], .3, .4),
        (S["caught"], 132.70, S["quit"], cut, [(S["quit"], -4), (S["glider"], 0), (cut, 1)], .25, .05),
        (S["opinion"] + .6, 70.11, S["opinion"] + .3, S["copy"] + .1, [(0, 3)], .8, .4),
        (end, 30.08, S["copy"] - .5, end, [(S["copy"] - .5, -8), (end, 0)], .4, .02),
    ])]
    beds = [("rain_street", C["noir"], C["miguel"], -22, .12), ("rain_street", three + 46, three + 72, -23, .05), ("rain_roof", ex + 21, C["test"], -21, .35)]
    return dict(length=C["out"], effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-13.5, drone=0, fx_lowpass=9500, fx_peak=.48, beds=beds, wind=lambda t: 0.0, fire=False)

