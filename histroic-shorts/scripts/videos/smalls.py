"""Cue frames and sound for "The Hat That Stole a Warship" (Robert Smalls, 1862)."""


def cues(wf, st, L, FPS, x):
    return dict(
        hat=wf("hook", "hat"), stole=wf("hook", "stole"), warship=wf("hook", "warship"),
        who=st("who") - 3, planter=wf("who", "planter"), everyone=wf("who", "everyone"),
        pilot=st("pilot") - 3, robert=wf("pilot", "robert"), enslaved=wf("pilot", "enslaved"), watching=wf("pilot", "watching"),
        night=st("night") - 3, ashore=wf("night", "ashore"), smalls=wf("night", "smalls") - 3, coat=wf("night", "coat"), hat2=wf("night", "hat"), boilers=wf("night", "boilers"),
        family=st("family") - 3, wife=wf("family", "wife"),
        forts=st("forts") - 3, blow=wf("forts", "blow"),
        signal=st("signal") - 3, secret=wf("signal", "signal"), dark=wf("signal", "dark") - 6, only=wf("signal", "only"), sumter=wf("signal", "fort") - 3, passed=wf("signal", "pass"),
        union=st("union") - 3, enemy=wf("union", "enemy"), aimed=wf("union", "aimed"),
        sheet=st("sheet") - 3, flag=wf("sheet", "flag"), white=wf("sheet", "white"),
        free=st("free") - 3, silent=wf("free", "silent"), free2=wf("free", "free"),
        after=st("after") - 3, under=wf("after", "under"), house=wf("after", "house"), congress=wf("after", "congress"),
        endq=st("end") - 3, school=wf("end", "school"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("pop", C["hat"], .4, 0.0), ("impact", C["stole"], .5, 0.0),
        ("ping", C["everyone"], .3, .2), ("pop", C["robert"], .35, -.2),
        ("swish", C["coat"], .3, 0.0, dict(dur=.6)), ("pop", C["hat2"], .45, 0.0), ("boom", C["boilers"], .35, 0.0),
        ("ping", C["wife"], .3, -.3),
        ("boom", C["blow"], .4, 0.0), ("ping", C["secret"], .4, .2), ("ping", C["secret"] + 9, .4, .2), ("stamp", C["passed"], .5, 0.0),
        ("impact", C["aimed"], .6, 0.0), ("swish", C["white"], .35, 0.0, dict(dur=.9)),
        ("swell", C["free2"] - 20, .4, 0.0, dict(dur=1.0)), ("stamp", C["congress"], .5, 0.0),
    ]

    def section(t):
        if t < S["who"]: return (0.6, None, 0.6)
        if t < S["night"]: return (0.7, "drive", 0.4)
        if t < S["forts"]: return (0.6, "slow", 0.5)
        if t < S["union"]: return (0.75, "heart", 0.5)
        if t < S["free"]: return (0.9, "heart", 0.5)
        if t < S["after"]: return (0.3, None, 0.7)
        return (0.8, "drive", 0.4)

    pads = [
        ([38, 45, 50], 0, S["night"], 800, .2, .28),
        ([41, 48, 53], S["night"], S["forts"] - S["night"], 700, .3, .28),
        ([36, 43, 48], S["forts"], S["free"] - S["forts"], 600, .3, .3),
        ([45, 52, 57, 60], S["free"], S["end"] - S["free"], 1200, .5, .28),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=96, fx_lowpass=6500, fx_peak=.6)
