"""Cue frames and sound for "What Doom wants in Avengers: Doomsday"."""


def cues(wf, st, L, FPS, x):
    return dict(
        eye=wf("hook", "eye"), says=wf("hook", "says"), stolen=wf("hook", "stolen"), lives=wf("hook", "lives"),
        who=st("who") - 3, fromW=wf("who", "from"),
        heist=st("heist") - 3, snap=wf("heist", "snap"), broke=wf("heist", "broke"), itself=wf("heist", "itself"),
        cost=st("cost") - 3, broke2=wf("cost", "broke"), paid=wf("cost", "paid"), price=wf("cost", "price"),
        child=st("child") - 3, personal=wf("child", "personal"), lost=wf("child", "lost"), childW=wf("child", "child"),
        rdj=st("rdj") - 3, heroes=wf("rdj", "heroes"), downey=wf("rdj", "downey"), revenge=wf("rdj", "revenge"), possible=wf("rdj", "possible"),
        thanos=st("remake") - 3, save=wf("remake", "save"), doomW=wf("remake", "doom"), remake=wf("remake", "remake"),
        endL=st("end") - 3, happy=wf("end", "happy"), costE=wf("end", "cost"), childE=wf("end", "child"), real=wf("end", "real"), villain=wf("end", "villain"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [  # v2: one sound per big story beat, no whooshes
        ("blast", 0, .7, 0.0),
        ("impact", 16, .35, -0.4),
        ("stamp", C["stolen"], .6, 0.0),
        ("impact", C["who"] + 4, .3, 0.3),
        ("burst", C["snap"], .6, 0.0),
        ("thunder", C["broke"], .6, 0.0),
        ("boom", C["broke2"], .5, -0.3),
        ("impact", C["paid"], .6, 0.0),
        ("blast", C["rdj"] + 4, .55, 0.0),
        ("impact", C["heroes"], .55, 0.0),
        ("blast", C["revenge"], .6, 0.0),
        ("crackle", C["possible"], .35, 0.0, dict(dur=.8)),
        ("stamp", C["doomW"], .45, 0.0),
        ("boom", C["remake"], .6, 0.0),
        ("riser", C["end"] - 18, .35, 0.0, dict(dur=.6)),
    ]

    def section(t):
        if t < S["who"]: return (0.75, "drive", 0.5)
        if t < S["heist"]: return (0.3, None, 0.7)
        if t < S["child"]: return (0.9, "drive", 0.45)
        if t < S["rdj"] + 0.4: return (0.2, None, 0.8)
        if t < S["endL"]: return (1.0, "drive", 0.4)
        return (0.5, None, 0.6)

    pads = [
        ([38, 45, 50], 0, S["who"], 800, .1, .3),
        ([36, 43, 48], S["who"], S["heist"] - S["who"], 700, .3, .3),
        ([41, 48, 53], S["heist"], S["child"] - S["heist"], 1000, .2, .26),
        ([34, 41, 46], S["child"], S["rdj"] - S["child"], 600, .3, .32),
        ([38, 45, 50, 53], S["rdj"], S["endL"] - S["rdj"], 1100, .2, .26),
        ([36, 43, 46], S["endL"], S["end"] - S["endL"], 600, .3, .32),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=100, fx_lowpass=6500, fx_peak=.6)
