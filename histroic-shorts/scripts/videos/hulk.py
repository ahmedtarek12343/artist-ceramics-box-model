"""Cue frames and sound for "The Hulk vs the Sentry: who won?" (World War Hulk)."""


def cues(wf, st, L, FPS, x):
    return dict(
        sentryH=wf("hook", "sentry"), fought=wf("hook", "fought"), neither=wf("hook", "neither") - 3, standing=wf("hook", "standing"),
        beaten=st("beaten") - 3, world=wf("beaten", "world"), already=wf("beaten", "already"), iron=wf("beaten", "iron"), mister=wf("beaten", "mister"), doctor=wf("beaten", "doctor"),
        arena=st("arena") - 3, garden=wf("arena", "garden"), arenaWord=wf("arena", "arena"),
        call=st("call") - 3, called=wf("call", "called"), afraid=wf("call", "afraid"),
        suns=st("suns") - 3, hit=wf("suns", "hit"), million=wf("suns", "million"), exploding=wf("suns", "exploding"), sunsWord=wf("suns", "suns"),
        back=st("back") - 3, hitBack=wf("back", "back"), ground=wf("back", "ground"), brk=wf("back", "break"),
        swing=st("swing") - 3, swinging=wf("swing", "swinging"), ran=wf("swing", "ran"), out=wf("swing", "out"),
        two=st("end") - 3, bruce=wf("end", "bruce"), bob=wf("end", "bob"), so=wf("end", "so") - 3, won=wf("end", "won"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("impact", 0, .7, 0.0), ("boom", C["standing"], .5, 0.0),
        ("stamp", C["beaten"] + 3, .45, 0.0), ("impact", C["iron"], .4, -0.3), ("impact", C["mister"], .4, 0.3), ("impact", C["doctor"], .45, 0.0),
        ("boom", C["arenaWord"], .5, 0.0),
        ("ping", C["afraid"], .35, 0.0),
        ("blast", C["hit"], .55, 0.0), ("blast", C["exploding"], .5, 0.0),
        ("impact", C["hitBack"], .7, 0.0), ("thunder", C["brk"], .5, 0.0),
        ("impact", C["swinging"], .5, -0.3), ("impact", C["swinging"] + 9, .5, 0.3), ("impact", C["ran"], .4, 0.0),
        ("pop", C["bruce"], .3, -0.2), ("pop", C["bob"], .3, 0.2),
        ("boom", C["won"], .6, 0.0),
    ]

    def section(t):
        if t < S["beaten"]: return (0.75, "drive", 0.5)
        if t < S["call"]: return (0.9, "drive", 0.4)
        if t < S["suns"]: return (0.45, None, 0.6)
        if t < S["swing"]: return (1.0, "drive", 0.4)
        if t < S["two"]: return (0.9, "drive", 0.4)
        return (0.4, None, 0.7)

    pads = [
        ([38, 45, 50], 0, S["beaten"], 800, .1, .3),
        ([41, 48, 53], S["beaten"], S["call"] - S["beaten"], 900, .2, .28),
        ([36, 43, 46], S["call"], S["suns"] - S["call"], 600, .3, .32),
        ([45, 52, 57], S["suns"], S["swing"] - S["suns"], 1100, .2, .26),
        ([43, 50, 55], S["swing"], S["two"] - S["swing"], 1000, .2, .26),
        ([38, 45, 50, 53], S["two"], S["end"] - S["two"], 700, .4, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=104, fx_lowpass=6500, fx_peak=.6)
