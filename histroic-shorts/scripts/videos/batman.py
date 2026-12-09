"""Cue frames and sound for "Why everyone wants to be Batman"."""


def cues(wf, st, L, FPS, x):
    return dict(
        people=wf("hook", "people"), batman=wf("hook", "batman"), powers=wf("hook", "powers"),
        gear=st("gear") - 3, money=wf("gear", "money"), gadgets=wf("gear", "gadgets"), training=wf("gear", "training"), feels=wf("gear", "feels"), actually=wf("gear", "actually"), do=wf("gear", "do"),
        body=st("body") - 3, pay=wf("body", "pay"), though=wf("body", "though"),
        knee=st("knee") - 3, rises=wf("knee", "rises"), doctor=wf("knee", "doctor"), cartilage=wf("knee", "cartilage"), kneeW=wf("knee", "knee"),
        playboy=st("playboy") - 3, act=wf("playboy", "act"), billionaire=wf("playboy", "billionaire"), nobody=wf("playboy", "nobody"), night=wf("playboy", "night"),
        arkham=st("arkham") - 3, comics=wf("arkham", "comics"), joker=wf("arkham", "joker"), escaping=wf("arkham", "escaping"), arkhamW=wf("arkham", "arkham"),
        robin=st("robin") - 3, killed=wf("robin", "killed"), robins=wf("robin", "robins"), still=wf("robin", "still"), killW=wf("robin", "kill"),
        endL=st("end") - 3, could=wf("end", "could"), let=wf("end", "let"), jokerE=wf("end", "joker"), live=wf("end", "live"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [  # one sound per big story beat, no whooshes (placeholder until the scenes are built)
        ("thunder", 0, .4, 0.0),                       # frame 0: Gotham at night, the signal in the clouds
        ("boom", C["powers"], .45, 0.0),               # "powers"
        ("ping", C["money"], .3, -0.2),                # money
        ("clang", C["gadgets"], .4, 0.2),              # gadgets
        ("impact", C["training"], .45, 0.0),           # training: a punch
        ("impact", C["pay"], .45, 0.0),                # "pay"
        ("crackle", C["cartilage"], .25, 0.0, dict(dur=.5)),  # the X-ray
        ("stamp", C["kneeW"], .45, 0.0),               # KNEE
        ("pop", C["billionaire"], .4, 0.1),            # the champagne cork
        ("thunder", C["night"], .35, 0.0),             # "night"
        ("clang", C["escaping"], .45, 0.0),            # the gate gives
        ("boom", C["arkhamW"], .45, 0.0),              # ARKHAM
        ("boom", C["killed"], .35, -0.1),              # "killed"
        ("impact", C["still"], .4, 0.0),               # "still"
        ("thunder", C["live"], .4, 0.0),               # COULD YOU STILL LET THE JOKER LIVE?
    ]

    def section(t):
        if t < S["body"]: return (0.85, "drive", 0.5)
        if t < S["playboy"]: return (0.6, None, 0.6)
        if t < S["arkham"]: return (0.8, "drive", 0.45)
        if t < S["endL"]: return (0.95, "drive", 0.4)
        return (0.4, None, 0.6)

    pads = [
        ([38, 45, 50], 0, S["body"], 800, .1, .3),
        ([36, 43, 48], S["body"], S["playboy"] - S["body"], 900, .2, .28),
        ([41, 48, 53], S["playboy"], S["arkham"] - S["playboy"], 1000, .2, .26),
        ([38, 45, 50, 53], S["arkham"], S["end"] - S["arkham"], 700, .3, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=100, fx_lowpass=6500, fx_peak=.6)
