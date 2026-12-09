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
    effects = [  # one sound per big story beat, no whooshes (sfx_* and the beds are CC0 recordings or made by scripts/make_beds_batman.py)
        ("sfx_thunder_big", 0, .55, 0.0),              # frame 0: lightning, the cape already snapping open
        ("sfx_cape", 0, .35, 0.0),
        ("sfx_thunder_massive", C["batman"], .6, 0.0),  # the big bolt on "Batman"
        ("sfx_cape", C["powers"], .45, 0.0),           # he leaps at the lens on "powers"
        ("sfx_boomhit", C["powers"] + 14, .5, 0.0),    # the cape fills the frame
        ("sfx_shimmer", C["money"], .35, -0.2),        # the gold glints
        ("sfx_latch", C["gadgets"], .45, 0.2),         # the gadget rack
        ("clang", C["gadgets"] + 1, .2, 0.2),
        ("sfx_punch", C["training"], .6, 0.1),         # the punch into the bag
        ("sfx_punch", C["training"] + 17, .4, 0.15),   # and a second one
        ("sfx_slam", C["body"] + 12, .6, 0.0),         # the hard landing
        ("sfx_knock", C["pay"], .45, 0.0),             # "pay": it hurts
        ("crackle", C["pay"] + 2, .2, 0.0, dict(dur=.35)),
        ("sfx_cape", C["pay"] + 8, .3, 0.1),           # he topples
        ("sfx_thud", C["pay"] + 17, .65, 0.1),         # and hits the floor
        ("crackle", C["cartilage"], .25, 0.0, dict(dur=.5)),  # the X-ray lights up red
        ("stamp", C["kneeW"], .45, 0.0),               # "knee"
        ("sfx_laughs", C["act"] - 10, .4, 0.0),        # the joke lands: the guests laugh
        ("sfx_clink", C["act"], .4, -0.2),             # the toast
        ("sfx_clink", C["act"] + 3, .3, 0.25),
        ("sfx_clink", C["act"] + 6, .25, -0.05),
        ("sfx_cork", C["billionaire"], .5, -0.15),     # the champagne cork
        ("sfx_applause", C["billionaire"] + 3, .3, 0.0),
        ("sfx_laughs", C["billionaire"] + 3, .35, 0.1),
        ("swell", C["night"] - 6, .3, 0.1),            # the signal in the window
        ("sfx_thunder_big", C["arkham"] + 2, .55, 0.0),  # Arkham in the storm
        ("sfx_latch", C["escaping"] - 2, .35, 0.0),    # the lock gives
        ("sfx_metal", C["escaping"], .55, 0.0),        # the gate bursts open
        ("sfx_thunder_big", C["arkhamW"] - 1, .4, 0.0),  # lightning on "Arkham"
        ("sfx_drop", C["killed"], .45, -0.1),          # "killed"
        ("sfx_knock", C["still"], .4, 0.0),            # "still": he grabs the Joker
        ("sfx_cape", C["still"] - 2, .3, 0.0),
        ("sfx_thunder_massive", C["live"], .5, 0.0),   # COULD YOU LET THE JOKER LIVE?
    ]
    # rain where we are outside in the storm, a crowd under the whole gala
    beds = [
        ("bed_rain", 0, C["gear"] + 14, -21, .3),
        ("bed_party", C["playboy"], C["arkham"] + 14, -19, .25),
        ("bed_rain", C["arkham"], C["robin"] + 14, -17, .3),
        ("bed_rain", C["still"], C["end"], -22, .3),
    ]

    def wind(t):  # outdoors only: the rooftop, Arkham, the rooftop again
        return 1.0 if t < S["gear"] or S["arkham"] <= t < S["robin"] or t >= S["still"] else 0.0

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
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=100, fx_lowpass=6500, fx_peak=.6, beds=beds, wind=wind, fire=False)
