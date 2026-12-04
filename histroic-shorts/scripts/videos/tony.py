"""Cue frames and sound for "Is Doctor Doom really Tony Stark?"."""


def cues(wf, st, L, FPS, x):
    return dict(
        doom=wf("hook", "doom"), tony=wf("hook", "tony"),
        marvel=st("worse") - 3, answered=wf("worse", "answered"), worse=wf("worse", "worse"),
        same=st("face") - 3, robert=wf("face", "robert"), both=wf("face", "both"),
        comics=st("comics") - 3, once=wf("comics", "once"), iron=wf("comics", "iron"),
        asked=st("asked") - 3, directly=wf("asked", "directly"),
        answer=st("answer") - 3, no=wf("answer", "no"), victor=wf("answer", "victor"),
        closed=st("closed") - 3, notEven=wf("closed", "not"),
        never=st("never") - 3, isnt=wf("never", "isn't"), variant=wf("never", "variant"),
        hero=st("copy") - 3, saved=wf("copy", "saved"), copy=wf("copy", "copy"), man=wf("copy", "man"), endIt=wf("copy", "end"),
        who=st("end") - 3, first=wf("end", "first"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("impact", 0, .55, 0.0), ("stamp", C["tony"], .5, 0.0), ("swish", C["marvel"], .3, 0.0, dict(dur=.8)), ("boom", C["worse"], .4, 0.0),
        ("pop", C["same"] + 3, .4, 0.0), ("stamp", C["both"], .55, 0.0),
        ("swish", C["once"], .3, 0.0, dict(dur=.8)), ("impact", C["iron"], .6, 0.0),
        ("ping", C["directly"], .3, 0.0), ("impact", C["no"], .85, 0.0), ("stamp", C["victor"], .6, 0.0),
        ("pop", C["closed"] + 3, .35, 0.0), ("crackle", C["notEven"], .3, 0.0, dict(dur=.8)),
        ("swish", C["isnt"], .3, 0.0, dict(dur=.8)), ("boom", C["variant"], .45, 0.0),
        ("thunder", C["copy"], .45, 0.0), ("impact", C["endIt"], .7, 0.0), ("stamp", C["first"], .5, 0.0),
    ]

    def section(t):
        if t < S["same"]: return (0.6, None, 0.6)
        if t < S["asked"]: return (0.8, "drive", 0.4)
        if t < S["no"]: return (0.35, None, 0.7)
        if t < S["never"]: return (0.6, None, 0.6)
        if t < S["who"]: return (1.0, "drive", 0.4)
        return (0.25, None, 0.5)

    pads = [
        ([38, 45, 50], 0, S["same"], 700, .1, .3),
        ([45, 52, 57], S["same"], S["asked"] - S["same"], 1000, .2, .26),
        ([41, 48, 53], S["asked"], S["never"] - S["asked"], 700, .3, .28),
        ([38, 45, 50, 53], S["never"], S["end"] - S["never"], 900, .2, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=108, fx_lowpass=6500, fx_peak=.6)
