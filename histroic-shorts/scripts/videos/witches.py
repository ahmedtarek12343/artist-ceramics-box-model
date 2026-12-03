"""Cue frames and sound for "Who are Doctor Doom's three witches?"."""


def cues(wf, st, L, FPS, x):
    return dict(
        three=wf("hook", "three"), witches=wf("hook", "witches"), really=wf("hook", "really"),
        one=st("wanda") - 3, confirmed=wf("wanda", "confirmed"), scarlet=wf("wanda", "scarlet"),
        scene=st("scene") - 3, doom=wf("scene", "doom"), lifts=wf("scene", "lifts"), off=wf("scene", "off"), your=wf("scene", "your") - 3, mine=wf("scene", "mine"),
        two=st("hela") - 3, hela=wf("hela", "hela"), doom2=wf("hela", "doom") - 3, hell=wf("hela", "hell"), and2=wf("hela", "and") - 3, controls=wf("hela", "controls"), underworld=wf("hela", "underworld"),
        three_=st("clea") - 3, clea=wf("clea", "clea"), sorc=wf("clea", "sorceress") - 6, dark=wf("clea", "dark"), doctor=wf("clea", "doctor"), partner=wf("clea", "partner"),
        threeW=st("three") - 3, kinds=wf("three", "kinds"), magic=wf("three", "magic"), all=wf("three", "all"), control=wf("three", "control"),
        so=st("end") - 3, masks=wf("end", "masks"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("impact", 0, .55, 0.0), ("swish", 2, .3, 0.0, dict(dur=.9)), ("pop", C["witches"], .4, 0.0),
        ("crackle", C["confirmed"], .25, 0.0, dict(dur=.7)), ("stamp", C["scarlet"] - 2, .6, 0.0),
        ("swish", C["lifts"], .4, 0.0, dict(dur=.9)), ("boom", C["lifts"] + 4, .35, 0.0), ("impact", C["mine"], .7, 0.0),
        ("stamp", C["hela"] - 2, .6, 0.0), ("crackle", C["hell"], .3, 0.0, dict(dur=.8)), ("boom", C["underworld"], .45, 0.0),
        ("stamp", C["clea"] - 2, .6, 0.0), ("swish", C["dark"], .3, .2, dict(dur=.8)), ("ping", C["doctor"], .35, .3), ("pop", C["partner"], .4, .3),
        ("pop", C["kinds"], .35, -.4), ("pop", C["kinds"] + 8, .35, 0.0), ("pop", C["magic"], .35, .4),
        ("thunder", C["all"], .45, 0.0), ("impact", C["control"], .85, 0.0), ("stamp", C["masks"], .5, 0.0),
    ]

    def section(t):
        if t < S["one"]: return (0.6, None, 0.6)
        if t < S["scene"]: return (0.8, "drive", 0.4)
        if t < S["two"]: return (0.5, None, 0.7)
        if t < S["threeW"]: return (0.85, "drive", 0.4)
        if t < S["all"]: return (0.6, None, 0.6)
        if t < S["control"]: return (1.0, "drive", 0.4)
        return (0.25, None, 0.5)

    pads = [
        ([38, 45, 50], 0, S["one"], 700, .1, .3),
        ([45, 52, 57], S["one"], S["scene"] - S["one"], 1000, .2, .26),
        ([41, 48, 53], S["scene"], S["two"] - S["scene"], 700, .3, .28),
        ([45, 52, 57, 60], S["two"], S["threeW"] - S["two"], 1100, .3, .26),
        ([38, 45, 50, 53], S["threeW"], S["end"] - S["threeW"], 800, .2, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=108, fx_lowpass=6500, fx_peak=.6)
