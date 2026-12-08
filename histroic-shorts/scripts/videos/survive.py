"""Cue frames and sound for "Who might not survive Avengers: Doomsday?"."""


def cues(wf, st, L, FPS, x):
    return dict(
        survive=wf("hook", "survive"), avengers=wf("hook", "avengers"), doomsday=wf("hook", "doomsday"),
        steve=st("steve") - 3, steveW=wf("steve", "steve"), came=wf("steve", "came"), family=wf("steve", "family"),
        brutal=st("brutal") - 3, chris=wf("brutal", "chris"), says=wf("brutal", "says"), what=wf("brutal", "what"), steve2=wf("brutal", "steve"), time=wf("brutal", "time"), brutalW=wf("brutal", "brutal"),
        loki=st("loki") - 3, lokiW=wf("loki", "loki"), holding=wf("loki", "holding"), timeline=wf("loki", "timeline"), together=wf("loki", "together"),
        sky=st("sky") - 3, trailer=wf("sky", "trailer"), worlds=wf("sky", "worlds"), filling=wf("sky", "filling"), skyW=wf("sky", "sky"),
        magneto=st("magneto") - 3, magnetoW=wf("magneto", "magneto"), teaser=wf("magneto", "teaser"), xavier=wf("magneto", "xavier"), game=wf("magneto", "game"), chess=wf("magneto", "chess"),
        rumor=st("rumor") - 3, rumorW=wf("rumor", "rumor"), dies=wf("rumor", "dies"), fighting=wf("rumor", "fighting"), doom=wf("rumor", "doom"),
        three=st("three") - 3, father=wf("three", "father"), guardian=wf("three", "guardian"), old=wf("three", "old"), villain=wf("three", "villain"),
        endL=st("end") - 3, who=wf("end", "who"), make=wf("end", "make"), out=wf("end", "out"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [  # one sound per big story beat, no whooshes (placeholder until the scenes are built)
        ("impact", 0, .55, 0.0),                       # frame 0: Doom's eyes and hand blaze
        ("crackle", C["avengers"], .35, 0.0, dict(dur=.8)),  # the ring of green fire round the three
        ("boom", C["doomsday"], .6, 0.0),              # both arms up, lightning
        ("stamp", C["steveW"] - 2, .5, 0.0),           # STEVE ROGERS
        ("ping", C["family"], .3, 0.2),                # the family, the warm light
        ("thunder", C["chris"] + 13, .45, -0.2),       # Mjolnir slaps into his hand
        ("crackle", C["says"], .45, 0.1, dict(dur=.6)),  # lightning from the storm into the hammer
        ("clash", C["what"] + 1, .4, 0.2),                 # the thrown hammer slams into Doom's force bubble
        ("laser", C["steve2"] - 2, .3, 0.1, dict(dur=.45)),  # Doom's blast (the Homelander heat-ray sample)
        ("impact", C["time"] + 12, .6, -0.3),          # into the pickup (thrown off his feet on "time")
        ("boom", max(C["brutalW"] + 6, C["time"] + 24), .6, 0.0),  # Doom drops over him: "brutal"
        ("stamp", C["lokiW"] - 2, .5, 0.0),            # LOKI
        ("crackle", C["holding"], .3, 0.0, dict(dur=.7)),  # the timelines strain in his hands
        ("swell", C["timeline"] - 20, .4, 0.0, dict(dur=.7)),  # the tree of timelines branches across the void
        ("boom", C["together"], .55, 0.0),             # the wave of light: "together"
        ("ping", C["trailer"], .28, -0.2),             # the other Earth fades into the sky
        ("boom", C["worlds"], .45, -0.2),              # a second Earth
        ("impact", C["filling"], .3, 0.3),             # a third Earth
        ("thunder", C["skyW"], .4, 0.0),               # the sky fills
        ("stamp", C["magnetoW"] - 2, .5, 0.0),         # MAGNETO
        ("pop", C["chess"] + 10, .3, 0.1),             # the queen sets down on its square
        ("stamp", C["rumorW"] - 2, .5, 0.0),           # the RUMOR stamp
        ("clash", C["rumorW"] + 12, .45, 0.1),         # Magneto's iron spearhead breaks on Doom's force bubble
        ("blast", C["dies"], .5, -0.2),                # Doom's beam hits the iron shield
        ("impact", C["fighting"], .35, 0.1),           # the shield is blown apart
        ("boom", C["doom"], .6, 0.0),                  # the blast that ends it
        ("ping", C["father"], .25, 0.0),               # A FATHER
        ("crackle", C["guardian"], .25, 0.0, dict(dur=.5)),  # A GUARDIAN
        ("impact", C["villain"], .35, 0.0),            # AN OLD VILLAIN
        ("thunder", C["who"], .35, 0.0),               # SO WHO DOESN'T MAKE IT OUT?
    ]

    def section(t):
        if t < S["steve"]: return (0.85, "drive", 0.5)
        if t < S["loki"]: return (0.8, "drive", 0.45)
        if t < S["magneto"]: return (0.6, None, 0.6)
        if t < S["three"]: return (0.9, "drive", 0.45)
        if t < S["endL"]: return (1.0, "drive", 0.4)
        return (0.4, None, 0.6)

    pads = [
        ([38, 45, 50], 0, S["steve"], 800, .1, .3),
        ([41, 48, 53], S["steve"], S["loki"] - S["steve"], 1000, .2, .26),
        ([43, 50, 55], S["loki"], S["magneto"] - S["loki"], 1100, .2, .26),
        ([36, 43, 48], S["magneto"], S["three"] - S["magneto"], 900, .2, .28),
        ([38, 45, 50, 53], S["three"], S["end"] - S["three"], 700, .3, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=104, fx_lowpass=6500, fx_peak=.6)
