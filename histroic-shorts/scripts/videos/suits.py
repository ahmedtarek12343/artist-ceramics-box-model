"""Cue frames and sound for "Spider-Man's weirdest suits"."""


def cues(wf, st, L, FPS, x):
    return dict(
        home=wf("hook", "home"), paper=wf("hook", "paper"), head=wf("hook", "head"),
        alive=st("alive") - 3, four=wf("alive", "four"), black=wf("alive", "black"), strange=wf("alive", "strange"), reed=wf("alive", "reed"), worked=wf("alive", "worked"), aliveW=wf("alive", "alive"),
        bag=st("bag") - 3, off=wf("bag", "off"), nothing=wf("bag", "nothing"), torch=wf("bag", "torch"), gave=wf("bag", "gave"), spare=wf("bag", "spare"), suitW=wf("bag", "suit"), bagW=wf("bag", "bag"), mask=wf("bag", "mask"),
        armor=st("armor") - 3, built=wf("armor", "built"), silver=wf("armor", "silver"), bullets=wf("armor", "bullets"), didnt=wf("armor", "didn't"), last=wf("armor", "last"), issue=wf("armor", "issue"),
        cosmic=st("cosmic") - 3, little=wf("cosmic", "little"), captain=wf("cosmic", "captain"), power=wf("cosmic", "power"), punch=wf("cosmic", "punch"), hulk=wf("cosmic", "hulk"), orbit=wf("cosmic", "orbit"),
        endL=st("end") - 3, which=wf("end", "which"), actually=wf("end", "actually"), wear=wf("end", "wear"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    soft = dict(dur=.08, lp=2200)
    glass = dict(lp=1600)
    t_k = C["silver"] + 3                      # he knocks on the chest plate, twice
    t_b = [C["bullets"] + d for d in (-3, 4, 11, 18)]
    t_cr, t_sh = C["didnt"] - 3, C["issue"] - 3
    t_c, t_hit = C["captain"] - 2, C["hulk"] - 2
    effects = [  # every sound has a source on screen; quiet; no whooshes, no laughs (sfx_* are CC0 recordings)
        ("sfx_thud", 38, .4, 0.0),                           # he lands on the roof
        ("ping", C["four"] - 4, .09, 0.25),                  # Reed's scanner, running
        ("squelch", C["strange"] - 2, .2, 0.0),              # the suit moves on its own
        ("ping", C["aliveW"] - 3, .24, 0.25),                # the monitor finds two life signs
        ("squelch", C["aliveW"] + 4, .32, 0.0),              # the suit bursts open
        ("sfx_knock", C["bag"] + 4, .3, -0.2, glass),        # the goo throws itself at the glass
        ("sfx_knock", C["bag"] + 15, .24, -0.2, glass),
        ("sfx_knock", C["off"] + 5, .18, -0.3, glass),
        ("crackle", C["torch"] - 3, .14, -0.3, dict(dur=.4)),  # the Human Torch: a flick of flame
        ("sfx_knock", C["gave"] + 14, .12, 0.15, soft),      # the folded suit lands in his hand
        ("sfx_knock", t_k, .22, 0.0, dict(dur=.1)),          # knuckles on steel
        ("sfx_knock", t_k + 9, .2, 0.0, dict(dur=.1)),
        *[("sfx_clink", f, .16 + .02 * i, -0.1, dict(dur=.2)) for i, f in enumerate(t_b)],  # bullets off the plate
        ("sfx_clink", t_cr, .3, 0.0, dict(dur=.3)),          # the one that cracks it
        ("sfx_knock", t_cr, .2, 0.0),
        ("sfx_metal", t_sh, .4, 0.0),                        # the armor comes apart
        ("sfx_clink", t_sh + 13, .12, 0.25, dict(dur=.2)),   # the last pieces on the floor
        ("sfx_clink", t_sh + 18, .08, -0.25, dict(dur=.2)),
        ("sfx_shimmer", t_c, .3, 0.0),                       # the suit changes
        ("crackle", C["power"] - 16, .12, 0.2, dict(dur=.6)),  # power over the fist
        ("sfx_punch", t_hit, .6, 0.1),                       # the punch
        ("impact", t_hit, .3, 0.1),
        ("sfx_shimmer", t_hit + 17, .14, 0.5, dict(dur=.5)),  # the glint where the Hulk went
        ("thwip", C["wear"] + 1, .4, 0.1),                   # he fires a line
    ]
    beds = []

    def wind(t):  # the rooftop only
        return 1.0 if t < S["alive"] or S["cosmic"] <= t < S["orbit"] or t >= S["endL"] else 0.0

    def section(t):
        if t < S["alive"]: return (0.8, "drive", 0.5)
        if t < S["aliveW"] - .1: return (0.55, None, 0.6)
        if t < S["bag"]: return (0.85, "drive", 0.45)
        if t < S["armor"]: return (0.6, None, 0.6)
        if t < S["cosmic"]: return (0.8, "drive", 0.5)
        if t < S["captain"]: return (0.5, None, 0.6)
        if t < S["orbit"]: return (0.95, "drive", 0.4)
        if t < S["endL"]: return (0.2, None, 0.7)       # orbit: almost nothing
        return (0.7, "drive", 0.5)

    pads = [
        ([38, 45, 50], 0, S["alive"], 800, .1, .3),
        ([36, 43, 48], S["alive"], S["bag"] - S["alive"], 900, .2, .28),
        ([41, 48, 53], S["bag"], S["armor"] - S["bag"], 1000, .2, .26),
        ([38, 45, 50], S["armor"], S["cosmic"] - S["armor"], 800, .2, .28),
        ([40, 47, 52, 55], S["cosmic"], S["orbit"] - S["cosmic"], 900, .3, .3),
        ([38, 45, 50], S["orbit"], S["end"] - S["orbit"], 700, .3, .26),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=104, fx_lowpass=6500, fx_peak=.34, beds=beds, wind=wind, fire=False)
