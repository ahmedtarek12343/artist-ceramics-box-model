"""Cue frames and sound for "Who is on Doctor Doom's side - and are the Avengers doomed?"."""


def cues(wf, st, L, FPS, x):
    return dict(
        alone=wf("hook", "alone"), and_=wf("hook", "and") - 3, doomed=wf("hook", "doomed"),
        first=st("sent") - 3, army=wf("sent", "army"), sentinels=wf("sent", "sentinels"), robots=wf("sent", "robots") - 3, hunt=wf("sent", "hunt"), now=wf("sent", "now") - 3, him=wf("sent", "him"),
        second=st("witch") - 3, three=wf("witch", "three"), witches=wf("witch", "witches"), one=wf("witch", "one") - 3, scarlet=wf("witch", "scarlet"),
        thor=st("thor") - 3, attacks=wf("thor", "attacks"), doomT=wf("thor", "doom"), andT=wf("thor", "and", 1) - 3, plan=wf("thor", "plan"),
        how=st("how") - 3, stop=wf("how", "stop"),
        teams=st("teams") - 3, asOne=wf("teams", "one"), avengers=wf("teams", "avengers") - 3, xmen=wf("teams", "xmen") - 3, four=wf("teams", "fantastic") - 3,
        but=st("fight") - 3, fighting=wf("fight", "fighting"), other=wf("fight", "other"),
        even=st("miracle") - 3, says=wf("miracle", "says"), were=wf("miracle", "we're") - 3, miracle=wf("miracle", "miracle"),
        so=st("end") - 3, doomedEnd=wf("end", "doomed"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("impact", 0, .55, 0.0), ("swish", C["alone"], .3, 0.0, dict(dur=.8)), ("boom", C["doomed"], .45, 0.0),
        ("stamp", C["first"] + 3, .5, 0.0), ("boom", C["sentinels"], .5, 0.0), ("crackle", C["hunt"], .25, 0.0, dict(dur=.7)), ("impact", C["him"], .6, 0.0),
        ("stamp", C["second"] + 3, .5, 0.0), ("pop", C["witches"], .4, 0.0), ("stamp", C["scarlet"] - 2, .6, 0.0),
        ("thunder", C["thor"] + 3, .45, 0.0), ("swish", C["attacks"], .4, 0.0, dict(dur=.7)), ("impact", C["doomT"], .7, 0.0), ("boom", C["plan"], .5, 0.0),
        ("ping", C["stop"], .3, 0.0),
        ("pop", C["avengers"] + 3, .4, -.4), ("pop", C["xmen"] + 3, .4, 0.0), ("pop", C["four"] + 3, .4, .4),
        ("impact", C["fighting"], .7, 0.0), ("crackle", C["other"], .3, 0.0, dict(dur=.8)),
        ("thunder", C["were"], .4, 0.0), ("boom", C["miracle"], .5, 0.0), ("impact", C["doomedEnd"], .8, 0.0),
    ]

    def section(t):
        if t < S["first"]: return (0.6, None, 0.6)
        if t < S["thor"]: return (0.85, "drive", 0.4)
        if t < S["how"]: return (1.0, "drive", 0.4)
        if t < S["teams"]: return (0.35, None, 0.7)
        if t < S["even"]: return (0.9, "drive", 0.4)
        if t < S["so"]: return (0.5, None, 0.7)
        return (0.25, None, 0.5)

    pads = [
        ([38, 45, 50], 0, S["first"], 700, .1, .3),
        ([45, 52, 57], S["first"], S["thor"] - S["first"], 1000, .2, .26),
        ([41, 48, 53], S["thor"], S["teams"] - S["thor"], 800, .3, .28),
        ([45, 52, 57, 60], S["teams"], S["even"] - S["teams"], 1100, .3, .26),
        ([38, 45, 50, 53], S["even"], S["end"] - S["even"], 800, .2, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=108, fx_lowpass=6500, fx_peak=.6)
