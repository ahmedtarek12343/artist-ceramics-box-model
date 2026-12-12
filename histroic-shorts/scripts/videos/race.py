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
    effects = []

    def wind(t):
        return 0.0

    def section(t):
        return (0.7, "drive", 0.5)

    pads = [([38, 45, 50], 0, S["end"], 800, .1, .3)]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=112, fx_lowpass=6500, fx_peak=.34, beds=[], wind=wind, fire=False)
