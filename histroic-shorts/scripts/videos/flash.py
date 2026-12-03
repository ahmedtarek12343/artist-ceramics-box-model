"""Cue frames and sound for "Why the Flash is impossible to defeat"."""


def cues(wf, st, L, FPS, x):
    return dict(
        beat=wf("hook", "beat"), flash=wf("hook", "flash"), already=wf("hook", "already") - 3, won=wf("hook", "won"), moved=wf("hook", "moved"),
        city=st("city") - 3, emptied=wf("city", "emptied"), cityWord=wf("city", "city"), bomb=wf("city", "bomb"), exploding=wf("city", "exploding"),
        people=st("people") - 3, million=wf("people", "million"), carried=wf("people", "carried") - 3, oneBy=wf("people", "one"),
        walls=st("walls") - 3, vibrate=wf("walls", "vibrate"), wallsWord=wf("walls", "walls"), andYou=wf("walls", "and") - 2, you=wf("walls", "you"),
        steal=st("steal") - 3, stealWord=wf("steal", "steal"), speed=wf("steal", "speed"), frozen=wf("steal", "frozen"), statue=wf("steal", "statue"),
        punch=st("punch") - 3, hits=wf("punch", "hits"), light=wf("punch", "light"), punchWord=wf("punch", "punch") - 2, lands=wf("punch", "lands"), star=wf("punch", "star"),
        time=st("time") - 3, lose=wf("time", "lose"), anyway=wf("time", "anyway"), runs=wf("time", "runs") - 3, back=wf("time", "back"), again=wf("time", "again"),
        cons=st("end") - 3, consequences=wf("end", "consequences"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("impact", 0, .6, 0.0), ("crackle", 2, .35, 0.0, dict(dur=.5)), ("pop", C["won"], .5, 0.0), ("stamp", C["moved"], .6, .2),
        ("boom", C["bomb"], .4, 0.0), ("swish", C["emptied"], .35, -.3, dict(dur=.8)), ("stamp", C["million"], .6, 0.0),
        ("pop", C["oneBy"], .35, .3),
        ("crackle", C["vibrate"], .3, 0.0, dict(dur=.6)), ("squelch", C["you"], .5, 0.0),
        ("crackle", C["stealWord"], .4, 0.0, dict(dur=.7)), ("stamp", C["statue"], .7, 0.0),
        ("swish", C["hits"], .4, -.3, dict(dur=.6)), ("impact", C["lands"], .9, 0.0), ("boom", C["lands"], .5, 0.0), ("ping", C["star"], .35, .3),
        ("impact", C["lose"], .5, 0.0), ("glitch", C["runs"] + 2, .45, 0.0), ("pop", C["again"], .45, 0.0),
        ("thunder", C["cons"] + 4, .5, 0.0), ("impact", C["consequences"], .8, 0.0),
    ]

    def section(t):
        if t < S["city"]: return (0.7, "drive", 0.4)
        if t < S["people"]: return (0.5, None, 0.7)          # the frozen bomb: ticking
        if t < S["walls"]: return (0.9, "drive", 0.4)
        if t < S["punch"]: return (0.7, "drive", 0.4)
        if t < S["lands"] - .25: return (1.0, "drive", 0.4)
        if t < S["time"]: return (0.0, None, 0.0)            # the hit: effects only
        if t < S["runs"]: return (0.3, None, 0.5)
        if t < S["cons"]: return (0.9, "drive", 0.4)
        return (0.0, None, 0.0)                              # the question: drop out

    pads = [
        ([50, 57, 62], 0, S["city"], 1300, .1, .26),
        ([45, 52, 56], S["city"], S["walls"] - S["city"], 800, .3, .26),
        ([50, 57, 62, 65], S["walls"], S["lands"] - S["walls"], 1300, .3, .26),
        ([38, 39, 45], S["cons"], S["end"] - S["cons"], 600, .1, .32),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=124, fx_lowpass=6500, fx_peak=.6)
