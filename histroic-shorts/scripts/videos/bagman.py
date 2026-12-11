"""Cue frames and sound for "Spider-Man and the paper bag" (one story: Amazing Spider-Man #258)."""


def cues(wf, st, L, FPS, x):
    # draft 4 (the recorded script). Names kept from draft 3 where the scene still uses them.
    return dict(
        home=wf("hook", "fought"), paper=wf("hook", "paper"), head=wf("hook", "head"), better=wf("hook", "kick"), wearing=wf("hook", "back"),
        tired=st("tired") - 3, black=wf("tired", "black"), exhausted=wf("tired", "exhausted"), took=wf("tired", "took"), reed=wf("tired", "reed"),
        alive=st("alive") - 3, found=wf("alive", "found"), aliveW=wf("alive", "alive"), trying=wf("alive", "trying"), bond=wf("alive", "bond"), good=wf("alive", "good"),
        blasted=wf("alive", "blasted"), sound=wf("alive", "sound"),
        bag=st("bag") - 3, left=wf("bag", "left"), costume=wf("bag", "costume"), home2=wf("bag", "home"), face=wf("bag", "face"),
        torch=st("torch") - 3, masks=wf("torch", "masks"), torchW=wf("torch", "torch"), gave=wf("torch", "gave"), uniform=wf("torch", "uniform"),
        bagW=wf("torch", "bag"), little=wf("torch", "little"), something=wf("torch", "something"), backW=wf("torch", "back"),
        end=round(x["total"] * FPS) + 9,   # a short tail after the last word for the loop
    )


def audio(T, FPS):
    # the scene (src/scenes/BagMan.tsx) maps a few beats onto the recorded words; the same mapping here
    C = dict(T)
    ARR = T["reed"] + 7
    C.update(waking=T["black"] + 14, black=ARR, four=ARR + 30, why=T["found"] + 10, taking=T["trying"] - 4, blast=T["trying"] - 4,
             wouldnt=T["trying"] + 6, off=T["good"] - 4, mask=T["home2"], torch=T["torchW"], kick=T["little"], sign=T["backW"])
    S = {k: v / FPS for k, v in C.items()}
    soft = dict(dur=.08, lp=1400)
    step = dict(dur=.06, lp=900)
    glass = dict(lp=1600)
    t_land, t_fix = 32, C["paper"] - 4
    t_walk = C["better"] - 11                        # he starts walking
    t_up, t_top, t_drop = C["waking"] - 3, C["waking"] + 7, C["exhausted"] - 3   # the stretch, and everything falls
    t_fly0, t_fly1 = C["took"] - 14, C["black"] - 3  # the camera flies over the avenue up to the 4
    t_nod = C["four"] - 14
    t_alarm = C["aliveW"] - 3
    t_bristle = C["aliveW"] + 8
    t_pull, t_snap = C["wouldnt"] - 2, C["off"]
    t_fire, t_tear = C["blasted"], C["sound"] - 4
    t_flame, t_catch = C["torch"] - 3, C["gave"] + 14
    t_pat = C["kick"] - 1
    effects = [  # the short list the calm cut had: one quiet sound per thing you can see, nothing repeated (sfx_* are CC0 recordings)
        ("hum", 0, .1, 0.0, dict(dur=S["black"])),                            # the streets below the roof
        ("flutter", t_land - 2, .16, 0.25),                                   # the pigeons on the parapet take off
        ("sfx_thud", t_land, .4, 0.0),                                        # he lands on the roof
        *[("sfx_knock", round(t_walk + 9 + 15.8 * k), .07, 0.1, step) for k in range(1, 4)],   # his steps on the roof
        ("ping", C["black"] + 8, .08, 0.0),                                   # Reed's scanner, running
        ("ping", C["four"], .07, 0.0),
        ("ping", t_alarm, .24, 0.25),                                         # the monitor finds two life signs (once)
        ("squelch", t_bristle, .3, 0.0),                                      # the suit bristles
        ("squelch", t_pull, .16, 0.0),                                        # the mask stretches
        ("pop", t_snap, .24, 0.0),                                            # and snaps back
        ("laser", t_fire, .2, 0.3, dict(dur=.5)),                             # the sonic blaster
        ("swell", t_fire, .16, 0.2, dict(dur=(t_tear - t_fire) / FPS)),       # its tone, held
        ("squelch", t_fire + 11, .2, -0.2),                                   # the suit writhes
        ("burst", t_tear, .28, 0.0),                                          # it lets go
        ("sfx_knock", t_tear + 5, .24, -0.2, glass),                          # into the tube; it hits the glass
        ("sfx_knock", t_tear + 13, .3, -0.2, glass),
        ("sfx_knock", C["costume"] + 12, .16, -0.3, glass),                   # once more, behind the screen
        ("crackle", t_flame, .14, -0.3, dict(dur=.4)),                        # the Human Torch: a flick of flame
        ("sfx_knock", t_catch, .12, 0.15, soft),                              # the folded suit lands in his hand
        ("sfx_knock", t_pat, .15, 0.0, soft),                                 # two pats on the back
        ("sfx_knock", t_pat + 7, .13, 0.0, soft),
        *[("sfx_knock", round(C["sign"] + 3 + 14.4 * k), .06, 0.3, step) for k in range(1, 3)],    # he walks off
    ]
    beds = []

    def wind(t):  # the rooftops only
        return 1.0 if t < S["took"] or t >= S["end"] - 14 / FPS else 0.0

    def section(t):
        if t < S["tired"]: return (0.8, "drive", 0.5)
        if t < S["took"] - .4: return (0.4, None, 0.65)        # the stretch: quiet
        if t < S["aliveW"] - .1: return (0.55, None, 0.6)     # the flight and the lab
        if t < S["blasted"] - .3: return (0.85, "drive", 0.45)  # alive
        if t < S["bag"]: return (0.95, "drive", 0.4)          # the blast
        if t < S["torch"] - .2: return (0.5, None, 0.6)       # no costume: a little lost
        return (0.75, "drive", 0.5)                           # Johnny helps out

    pads = [
        ([38, 45, 50], 0, S["tired"], 800, .1, .3),
        ([36, 43, 48], S["tired"], S["aliveW"] - S["tired"], 900, .2, .26),
        ([41, 48, 53], S["aliveW"], S["bag"] - S["aliveW"], 1000, .2, .28),
        ([38, 45, 50], S["bag"], S["end"] - S["bag"], 800, .2, .26),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=104, fx_lowpass=6500, fx_peak=.34, beds=beds, wind=wind, fire=False)
