"""Cue frames and sound for "Those were for charity, Clark" (Superman #199, The Flash #175, The Flash: Rebirth #3)."""


def cues(wf, st, L, FPS, x):
    return dict(
        keep=wf("hook", "keep"), until=wf("hook", "until"), shut=wf("hook", "shut"), five=wf("hook", "five"),
        first=st("first") - 3, race=wf("first", "race"), charity=wf("first", "charity"), year=wf("first", "nineteen"), ended=wf("first", "ended"), tie=wf("first", "tie"),
        again=st("again") - 3, raced=wf("again", "raced"), tied=wf("again", "tied"),
        chase=st("chase") - 3, ran=wf("chase", "ran"), kill=wf("chase", "kill"), chased=wf("chase", "chased"),
        remind=st("remind") - 3, reminded=wf("remind", "reminded"), won=wf("remind", "won"),
        line=st("line") - 3, said=wf("line", "said"), those=wf("line", "those"), clark=wf("line", "clark"), left=wf("line", "left"), behind=wf("line", "behind"),
        ask=st("ask") - 3, easy=wf("ask", "easy"), still=wf("ask", "still"), faster=wf("ask", "faster"),
        end=round(x["total"] * FPS) + 6,  # the last word, a breath, and the hard cut back to the first frame
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    step = dict(dur=.06, lp=900)
    soft = dict(dur=.08, lp=1400)
    t_go = C["race"] + 8                      # they leave the line
    t_tape1 = C["tie"] - 2                    # both chests on the tape
    t_tape2 = C["tied"] - 1
    t_off = C["left"] + 3                     # the Flash is gone
    t_launch = C["still"] - 14                # Superman goes after him
    effects = [  # one quiet sound per thing you can see, nothing repeated; no whooshes, no laughs (sfx_* are CC0 recordings)
        ("crackle", 1, .13, 0.25, dict(dur=.7)),                               # the lightning coming off the Flash
        ("sfx_thunder_big", 18, .3, 0.3),                                      # the bolt behind them
        ("pop", C["five"] - 2, .14, 0.2),                                      # the bubble of question marks
        ("hum", C["first"] + 4, .08, 0.0, dict(dur=S["again"] - S["first"] - .4)),   # the avenue outside the United Nations
        *[("sfx_knock", round(t_go + 7.5 * k), .07, -0.1 + .1 * (k % 2), step) for k in range(4)],   # their first strides off the line
        ("sfx_latch", t_tape1 + 1, .26, 0.0),                                  # the photo finish: the camera
        ("rip", t_tape2 + 2, .16, 0.0),                                        # the second tape tears
        *[("sfx_knock", round(t_tape2 + 10 + 5 * k), .06, 0.1, step) for k in range(2)],   # they pull up
        ("crackle", C["chase"] + 6, .12, 0.2, dict(dur=.5)),                   # flat out again: his lightning
        ("sfx_thunder_massive", C["kill"], .42, 0.3),                          # the strike he is running at
        ("sfx_cape", C["chased"] - 12, .2, -0.4),                              # Superman comes down after him
        ("sfx_knock", C["won"] - 2, .12, -0.3, soft),                          # he taps his own chest, twice
        ("sfx_knock", C["won"] + 8, .1, -0.3, soft),
        ("crackle", t_off - 2, .2, 0.0, dict(dur=.5)),                         # the Flash digs in
        ("sfx_boomhit", t_off, .42, 0.2),                                      # and is gone
        ("thunder", C["easy"] - 10, .14, 0.4),                                 # the storm, further off
        ("stamp", C["easy"] - 2, .12, 0.3),                                    # the two sides of the question land
        ("stamp", C["still"] - 2, .12, 0.35),
        ("impact", t_launch, .2, -0.3),                                        # Superman throws himself after him
    ]

    def wind(t):  # the storm only
        return 1.0 if t < S["first"] or t >= S["chase"] else 0.0

    def section(t):
        if t < S["five"]: return (0.85, "drive", 0.45)           # the storm
        if t < S["first"]: return (0.5, None, 0.6)               # five words: a breath
        if t < t_tape1 / FPS: return (0.6, "drive", 0.6)         # 1967: lighter
        if t < S["again"]: return (0.3, None, 0.7)               # the photograph
        if t < t_tape2 / FPS + .3: return (0.65, "drive", 0.55)  # the rematch
        if t < S["chase"]: return (0.35, None, 0.65)             # the shrug
        if t < S["remind"]: return (0.9, "drive", 0.42)          # the chase
        if t < S["line"]: return (0.55, None, 0.6)               # Superman, pleased with himself
        if t < S["left"]: return (0.15, None, 0.75)              # the line: almost nothing
        if t < S["ask"]: return (0.95, "drive", 0.4)             # gone
        if t < t_launch / FPS: return (0.45, None, 0.6)          # the question
        return (0.85, "drive", 0.45)                             # after him again: the same as the first bar

    pads = [
        ([38, 45, 50], 0, S["first"], 800, .1, .3),
        ([43, 50, 55], S["first"], S["again"] - S["first"], 1100, .2, .24),
        ([41, 48, 53], S["again"], S["chase"] - S["again"], 1000, .2, .24),
        ([36, 43, 48], S["chase"], S["line"] - S["chase"], 800, .2, .3),
        ([38, 45, 50], S["line"], S["end"] - S["line"], 800, .3, .28),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=116, fx_lowpass=6500, fx_peak=.34, beds=[], wind=wind, fire=False)
