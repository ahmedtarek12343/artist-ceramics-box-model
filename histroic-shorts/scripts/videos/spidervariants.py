"""Cue frames for "Three Spider-Men who aren't the one you know" (script/spidervariants.json).
One line of the script is one scene of 2 to 3 seconds, so every line's start is a cue; word cues are added as scenes need them."""
IDS = ["hook", "clone", "three", "noir", "idol", "suit", "vulture", "miguel", "boss", "reset", "rigged", "fangs", "ben", "exile", "test", "quit", "glider", "opinion", "end"]


def cues(w, st, L, FPS, x):
    """w(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    C = {i: st(i) for i in IDS}
    C.update(dust=w("hook", "dust"), statue=w("idol", "statue"), finished=w("vulture", "finished"), fangs_w=w("fangs", "fangs"), caught=w("glider", "caught"), copy=w("end", "copy"))
    C["end"] = st("end")
    C["out"] = round(L["end"]["end"] * FPS) + 8  # a short tail after the last word for the loop
    return C


def audio(C, FPS):
    """One recorded sound per thing that is seen to happen (earshot, script/spidervariants-sfx.json), on the frames the takes act them
    (src/scenes/SpiderTakes.tsx). No hum, no wind, no whoosh. The music is a STAND-IN from the Drake Short ("Movement Proposition",
    Kevin MacLeod, incompetech.com, CC BY 4.0) until the owner says yes to a track of this Short's own; it sits 19 dB under the voice."""
    s = lambda f: f / FPS
    three, noir, idol, st, suit, v, hit = C["three"], C["noir"], C["idol"], C["statue"], C["suit"], C["vulture"], C["finished"]
    boss, rs, rg, fg = C["boss"], C["reset"], C["rigged"], C["fangs"]
    ben, ex, t, q, g, got = C["ben"], C["exile"], C["test"], C["quit"], C["glider"], C["caught"]
    hooked, run0 = boss + 62, rs + 4
    effects = [
        # the roof: he goes to dust; the Scarlet Spider lands
        ("dust", 0, .6, .1), ("dust", 30, .4, .15), ("land_roof", three + 6, .8, .1),
        # the street: off the lamp, the statue, the goggles, the line, the Vulture
        ("land_road", noir + 32, .8, 0), ("crack", idol + 26, .5, -.1), ("statue_drop", st + 12, .6, -.2), ("goggles", suit + 44, .4, 0),
        ("web", v + 3, .5, .2), ("land_road", hit - 15, .7, -.1), ("punch", hit, .9, .1),
        # the lab: the boss and the glass, the run, the tank, the three taps, the machine, out of it
        ("run_a", boss - 14, .25, .4), ("run_b", boss - 2, .25, .35), ("glass", boss + 22, .35, .1), ("glass_drop", hooked + 17, .5, .15),
        *[(("run_a", "run_b")[k % 2], round(run0 + 3 + 5.5 * k), .4, .2 - .1 * k) for k in range(6)], ("shut", rs + 38, .6, -.2),
        *[("tap", rg + 8 + 13 * k, .45, -.3) for k in range(3)], ("surge", rg + 46, .7, -.1), ("shut", fg + 2, .5, -.1), ("jump_lab", fg + 22, .7, 0),
        # the roof again: two palms, one walks off, the paper, the glider
        ("palm", ben + 30, .25, 0), *[(("gravel_a", "gravel_b")[k % 2], ex + 23 + 13 * k, .3, .1) for k in range(5)],
        ("gravel_a", t - 2, .3, -.3), ("gravel_b", t + 5, .3, -.25), ("paper", t + 6, .4, 0),
        *[(("gravel_a", "gravel_b")[k % 2], q + 12 + 8 * k, .25, -.3) for k in range(3)],
        ("glider", g - 4, .6, .4), ("impact", got, .95, .1), ("body", got - 6, .6, 0),
        *[(("gravel_a", "gravel_b")[k % 2], got + 11 + 5 * k, .4, -.2) for k in range(3)], ("kneel", got + 30, .35, -.1),
        ("dust", C["copy"] - 2, .5, .1),
    ]
    end = s(C["out"])
    score = ("movement-proposition.mp3", [(0, 0.0, 0, end, [(0, 0)], .3, .5)])
    return dict(length=C["out"], effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-19, drone=0, fx_lowpass=7000, fx_peak=.5, wind=lambda t: 0.0, fire=False)
