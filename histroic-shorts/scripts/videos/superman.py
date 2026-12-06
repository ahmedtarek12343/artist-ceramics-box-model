"""Cue frames and sound for "Superman vs the Sentry: who wins?"."""


def cues(wf, st, L, FPS, x):
    return dict(
        versus=wf("hook", "versus"), sentryH=wf("hook", "sentry"), somebody=wf("hook", "somebody's") - 3, lose=wf("hook", "lose"),
        suns=st("suns") - 3, power=wf("suns", "power"), million=wf("suns", "million"), exploding=wf("suns", "exploding"), sunsWord=wf("suns", "suns"),
        one=st("one") - 3, stronger=wf("one", "stronger"), oneWord=wf("one", "one"),
        bench=st("bench") - 3, pressed=wf("bench", "benchpressed"), earth=wf("bench", "earth"), five=wf("bench", "five"), days=wf("bench", "days"),
        ares=st("ares") - 3, ripped=wf("ares", "ripped"), half=wf("ares", "half"), hands=wf("ares", "hands"),
        back=st("back") - 3, apart=wf("back", "apart"), puts=wf("back", "puts") - 3, together=wf("back", "together"),
        void=st("void") - 3, doesnt=wf("void", "doesn't"), voidWord=wf("void", "void"), inside=wf("void", "inside"),
        so=st("end") - 3, wins=wf("end", "wins"), honestly=wf("end", "honestly") - 3, close=wf("end", "close"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    fire0 = C["back"] + 7  # the frame the heat vision starts (the scene's `fire0`)
    beam = max(.25, (C["apart"] + 2 - fire0) / FPS)
    effects = [
        # the opening fight (the scene's own clock in supermanFight.ts starts at frame 0): the two beams locked,
        # then only the blows that land, and the cross-counter on "lose"
        ("laser", 0, .5, 0.0, dict(dur=17 / FPS)), ("impact", 19, .5, 0.2), ("impact", 38, .42, 0.1), ("boom", 44, .5, 0.0),
        ("boom", 57, .5, 0.0), ("impact", 62, .42, 0.0), ("impact", 80, .42, 0.2), ("impact", 89, .42, -0.2),
        ("laser", 99, .45, 0.0, dict(dur=7 / FPS)), ("clash", C["lose"], .8, 0.0),
        ("stamp", C["suns"] + 3, .45, 0.0), ("blast", C["exploding"], .5, 0.0),
        ("ping", C["oneWord"], .35, 0.0),
        ("stamp", C["bench"] + 3, .45, 0.0), ("boom", C["earth"], .5, 0.0), ("impact", C["days"], .5, 0.0),
        ("rip", C["half"], .6, 0.0), ("burst", C["half"] + 1, .4, 0.0),
        ("laser", fire0, .6, -0.2, dict(dur=beam)), ("burst", C["apart"], .65, 0.3), ("pop", C["together"], .4, 0.3),
        ("thunder", C["voidWord"], .5, 0.0),
        # the ending runs the same clock from -89 to 0: a kick, an uppercut, then both fire and the video loops
        ("impact", C["end"] - 76, .5, 0.0), ("impact", C["end"] - 64, .5, 0.1), ("laser", C["end"] - 16, .5, 0.0, dict(dur=16 / FPS)),
    ]

    def section(t):
        if t < S["suns"]: return (0.7, "drive", 0.5)
        if t < S["bench"]: return (0.85, "drive", 0.4)
        if t < S["back"]: return (1.0, "drive", 0.4)
        if t < S["void"]: return (0.9, "drive", 0.4)
        if t < S["so"]: return (0.4, None, 0.7)
        return (0.8, "drive", 0.45)

    pads = [
        ([38, 45, 50], 0, S["suns"], 800, .1, .3),
        ([45, 52, 57], S["suns"], S["bench"] - S["suns"], 1100, .2, .26),
        ([41, 48, 53], S["bench"], S["back"] - S["bench"], 900, .3, .28),
        ([43, 50, 55], S["back"], S["void"] - S["back"], 1000, .2, .26),
        ([36, 43, 46], S["void"], S["so"] - S["void"], 600, .3, .32),
        ([38, 45, 50, 53], S["so"], S["end"] - S["so"], 900, .2, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[(C["voidWord"] - 2, C["so"])], bpm=108, fx_lowpass=6500, fx_peak=.6)
