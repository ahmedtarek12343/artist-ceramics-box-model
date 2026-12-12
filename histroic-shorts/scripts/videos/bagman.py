"""Cue frames and sound for "Spider-Man and the paper bag" (one story: Amazing Spider-Man #258)."""


def cues(wf, st, L, FPS, x):
    # draft 3: walked home; the suit took him out at night; the blast; the bag and the sign; Venom
    # (draft 4, the shorter recorded script, is kept as script/bagman-draft4.json and in git at the "BagMan v9" commit)
    return dict(
        home=wf("hook", "home"), paper=wf("hook", "paper"), head=wf("hook", "head"), better=wf("hook", "better"), wearing=wf("hook", "wearing"),
        tired=st("tired") - 3, waking=wf("tired", "waking"), exhausted=wf("tired", "exhausted"), took=wf("tired", "took"), black=wf("tired", "black"), four=wf("tired", "four"),
        alive=st("alive") - 3, found=wf("alive", "found"), why=wf("alive", "why"), aliveW=wf("alive", "alive"), taking=wf("alive", "taking"), night=wf("alive", "night"), slept=wf("alive", "slept"),
        blast=st("blast") - 3, wouldnt=wf("blast", "wouldn't"), off=wf("blast", "off"), blasted=wf("blast", "blasted"), sound=wf("blast", "sound"),
        bag=st("bag") - 3, costume=wf("bag", "costume"), mask=wf("bag", "mask"), torch=wf("bag", "torch"), gave=wf("bag", "gave"), uniform=wf("bag", "uniform"), bagW=wf("bag", "bag"), kick=wf("bag", "kick"), sign=wf("bag", "sign"), know=wf("bag", "know"),
        venom=st("venom") - 3, locked=wf("venom", "locked"), day=wf("venom", "day"), one=wf("venom", "one"), venomW=wf("venom", "venom"),
        end=round(x["total"] * FPS) + 44,  # after the last word: the grin holds, then up and out of the lab window to the first frame (the loop)
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    soft = dict(dur=.08, lp=1400)
    step = dict(dur=.06, lp=900)
    glass = dict(lp=1600)
    t_land = 32
    t_walk = C["better"] - 11                   # he starts walking
    t_slap = C["exhausted"] - 2
    t_pull, t_snap = C["wouldnt"] - 2, C["off"]
    t_fire, t_tear = C["blasted"], C["sound"] - 4
    t_pat = C["kick"] - 1
    t_walk2 = C["sign"]
    t_v = C["venomW"] - 2
    effects = [  # one quiet sound per thing you can see, nothing repeated; no whooshes, no laughs (sfx_* are CC0 recordings)
        ("hum", 0, .1, 0.0, dict(dur=S["black"])),                            # the streets below the roof, day then dawn
        ("flutter", t_land - 2, .16, 0.25),                                    # the pigeons on the parapet take off
        ("hum", C["taking"] + 4, .09, 0.0, dict(dur=S["blast"] - S["taking"] - .3)),   # the city under the night swing
        ("sfx_thud", t_land, .4, 0.0),                                        # he lands on the roof
        *[("sfx_knock", round(t_walk + 9 + 15.8 * k), .07, 0.1, step) for k in range(1, 4)],   # his steps on the roof
        ("ping", C["aliveW"] - 10, .13, 0.25),                                 # the monitor finds two life signs: the only scanner sound
        ("squelch", C["aliveW"] + 18, .32, 0.0),                               # the suit bristles
        ("thwip", C["taking"] + 2, .2, -0.1),                                 # the line it swings him on
        ("squelch", t_pull, .16, 0.0),                                        # the mask stretches
        ("pop", t_snap, .24, 0.0),                                            # and snaps back
        ("laser", t_fire, .2, 0.3, dict(dur=.5)),                                           # the sonic blaster
        ("swell", t_fire, .16, 0.2, dict(dur=(t_tear - t_fire) / FPS)),       # its tone, held
        ("squelch", t_fire + 11, .2, -0.2),                                   # the suit writhes
        ("burst", t_tear, .28, 0.0),                                          # it lets go
        ("sfx_knock", t_tear + 5, .24, -0.2, glass),                          # into the tube; it hits the glass
        ("sfx_knock", t_tear + 13, .3, -0.2, glass),
        ("sfx_knock", C["costume"] + 12, .16, -0.3, glass),
        ("crackle", C["torch"] - 3, .14, -0.3, dict(dur=.4)),                 # the Human Torch: a flick of flame
        ("sfx_knock", C["gave"] + 14, .12, 0.15, soft),                       # the folded suit lands in his hand
        ("sfx_knock", t_pat, .15, 0.0, soft),                                 # two pats on the back
        ("sfx_knock", t_pat + 7, .13, 0.0, soft),
        *[("sfx_knock", round(t_walk2 + 8 + 14.4 * k), .06, 0.3, step) for k in range(1, 3)],    # he walks off
        ("sfx_knock", C["venom"] + 6, .2, 0.0, glass),                        # the goo against the glass
        ("sfx_latch", C["locked"], .26, 0.0),                                 # the tube locks
        ("sfx_boomhit", t_v, .42, 0.0),                                       # it throws itself at the glass, grinning
        ("sfx_knock", t_v, .3, 0.0, glass),
    ]
    beds = []

    def wind(t):  # the rooftop and the night sky only
        return 1.0 if t < S["took"] or S["taking"] <= t < S["blast"] or t >= S["end"] - 16 / FPS else 0.0

    def section(t):
        if t < S["tired"]: return (0.8, "drive", 0.5)
        if t < S["took"]: return (0.4, None, 0.65)          # dawn on the roof: quiet
        if t < S["aliveW"] - .1: return (0.55, None, 0.6)
        if t < S["blast"]: return (0.85, "drive", 0.45)     # alive; out at night
        if t < S["blasted"] - .3: return (0.6, None, 0.6)
        if t < S["bag"]: return (0.9, "drive", 0.45)        # the blast
        if t < S["venom"]: return (0.65, "drive", 0.55)     # the bag: lighter
        if t < S["venomW"] - .1: return (0.25, None, 0.7)   # the tube: almost nothing
        return (0.95, "drive", 0.4)                         # Venom

    pads = [
        ([38, 45, 50], 0, S["tired"], 800, .1, .3),
        ([36, 43, 48], S["tired"], S["taking"] - S["tired"], 900, .2, .26),
        ([41, 48, 53], S["taking"], S["bag"] - S["taking"], 1000, .2, .28),
        ([38, 45, 50], S["bag"], S["venom"] - S["bag"], 800, .2, .26),
        ([36, 42, 48], S["venom"], S["end"] - S["venom"], 700, .3, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=104, fx_lowpass=6500, fx_peak=.34, beds=beds, wind=wind, fire=False)
