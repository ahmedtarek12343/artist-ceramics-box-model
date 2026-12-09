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
    effects = [  # one sound per big story beat, no whooshes
        ("thunder", 0, .4, 0.0),                       # frame 0: Gotham at night, the signal in the clouds
        ("crackle", C["batman"], .2, 0.0, dict(dur=.4)),  # lightning behind him on "Batman"
        ("boom", C["powers"], .45, 0.0),               # "powers": the push in on his face
        ("ping", C["money"], .3, -0.2),                # the gold glints
        ("clang", C["gadgets"], .35, 0.2),             # the batarangs
        ("impact", C["training"], .45, 0.1),           # the punch into the bag
        ("impact", C["training"] + 17, .3, 0.15),      # and a second one
        ("boom", C["body"] + 12, .45, 0.0),            # the hard landing
        ("impact", C["pay"], .4, 0.0),                 # "pay": where it hurts
        ("crackle", C["pay"] + 2, .2, 0.0, dict(dur=.35)),
        ("crackle", C["cartilage"], .25, 0.0, dict(dur=.5)),  # the X-ray lights up red
        ("stamp", C["kneeW"], .45, 0.0),               # "knee"
        ("pop", C["billionaire"], .4, -0.1),           # the champagne cork
        ("swell", C["night"] - 6, .3, 0.1),            # the signal in the window
        ("thunder", C["arkham"] + 2, .45, 0.0),        # Arkham in the storm
        ("clang", C["escaping"], .45, 0.0),            # the gate bursts open
        ("thunder", C["arkhamW"] - 1, .35, 0.0),       # lightning on "Arkham"
        ("boom", C["killed"], .35, -0.1),              # "killed"
        ("impact", C["still"], .4, 0.0),               # "still": he grabs the Joker
        ("thunder", C["live"], .4, 0.0),               # COULD YOU LET THE JOKER LIVE?
    ]

    def section(t):
        if t < S["body"]: return (0.85, "drive", 0.5)
        if t < S["playboy"]: return (0.6, None, 0.6)
        if t < S["arkham"]: return (0.8, "drive", 0.45)
        if t < S["robin"]: return (0.95, "drive", 0.4)
        if t < S["still"]: return (0.45, None, 0.6)
        if t < S["endL"]: return (0.9, "drive", 0.4)
        return (0.4, None, 0.6)

    pads = [
        ([38, 45, 50], 0, S["body"], 800, .1, .3),
        ([36, 43, 48], S["body"], S["playboy"] - S["body"], 900, .2, .28),
        ([41, 48, 53], S["playboy"], S["arkham"] - S["playboy"], 1000, .2, .26),
        ([38, 45, 50, 53], S["arkham"], S["end"] - S["arkham"], 700, .3, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=100, fx_lowpass=6500, fx_peak=.6)
