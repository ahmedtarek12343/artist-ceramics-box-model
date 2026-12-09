"""Cue frames and sound for "Why everyone wants to be Batman"."""
import math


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
    # the frames his boots hit the ledge in the run (the same formula as the scene: the low points of the sprint cycle)
    t_run, t_jump = C["batman"] + 21, C["powers"] - 2
    steps = [round(t_run + (t_jump - t_run) * ((n * math.pi - 1.4) / 2.5 / 6.3) ** (1 / 1.6)) for n in range(1, 6)]
    step = dict(dur=.07, lp=1500)
    effects = [  # every sound has a source on screen; no whooshes, no hits on words, no laughs (sfx_* are CC0 recordings)
        ("sfx_thunder_big", 0, .5, 0.0),               # frame 0: lightning as he drops in
        ("sfx_slam", 9, .45, 0.0),                     # he lands on the ledge
        ("sfx_thunder_massive", C["batman"], .55, 0.0),  # the big bolt on "Batman"
        *[("sfx_knock", f, .09 + .01 * i, 0.0, step) for i, f in enumerate(steps)],  # boots on wet stone, quiet
        ("sfx_cape", C["powers"] - 2, .35, 0.1),       # he dives off the ledge on "powers"
        ("sfx_shimmer", C["money"], .25, -0.2),        # the gold glints
        ("sfx_latch", C["gadgets"] + 7, .3, -0.1),     # he takes the batarang off the rack
        ("sfx_drop", C["gadgets"] + 18, .25, 0.0),     # and throws it
        ("sfx_punch", C["training"], .5, 0.1),         # three punches into the bag
        ("sfx_punch", C["training"] + 13, .32, 0.15),
        ("sfx_punch", C["training"] + 26, .6, 0.1),
        ("sfx_knock", C["actually"] + 1, .2, 0.0),     # fist into palm, twice
        ("sfx_knock", C["actually"] + 11, .16, 0.0),
        ("sfx_latch", C["do"] + 9, .22, 0.1),          # the grapple gun fires
        ("sfx_slam", C["body"] + 12, .5, 0.0),         # the hard landing
        ("sfx_knock", C["pay"], .22, 0.0, dict(dur=.1)),  # "pay": the knee gives
        ("sfx_thud", C["pay"] + 17, .5, 0.1),          # he hits the floor
        ("sfx_clink", C["act"], .3, -0.2),             # the toast
        ("sfx_cork", C["billionaire"], .4, -0.15),     # the champagne cork
        ("sfx_applause", C["billionaire"] + 3, .16, 0.0),
        ("sfx_thunder_big", C["arkham"], .45, 0.0),    # lightning through the gala window: cut to Arkham in the storm
        ("sfx_metal", C["escaping"], .4, 0.0),         # the gate bursts open
        *[("sfx_knock", C["escaping"] + f, .08, 0.0, step) for f in (8, 15, 22)],  # the Joker's shoes on the wet yard
        ("sfx_knock", C["killed"] - 2, .2, -0.1, dict(lp=2500)),  # his hand on the glass (nothing else in this scene)
        ("sfx_knock", C["still"] + 1, .28, 0.0),       # "still": he grabs the Joker
        ("sfx_thunder_massive", C["live"], .42, 0.0),  # lightning on the last word
        ("sfx_cape", C["end"] - 9, .3, 0.0, dict(dur=.3)),  # he leaps: the cape opens (the loop point follows)
    ]
    # rain where we are outside in the storm, a low murmur under the gala
    beds = [
        ("bed_rain", 0, C["gear"] + 14, -24, .3),
        ("bed_party", C["playboy"], C["arkham"] + 14, -29, .3),
        ("bed_rain", C["arkham"], C["robin"] + 14, -21, .3),
        ("bed_rain", C["still"], C["end"], -24, .3),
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
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=100, fx_lowpass=6500, fx_peak=.34, beds=beds, wind=wind, fire=False)
