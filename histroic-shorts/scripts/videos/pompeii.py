"""Cue frames and sound for the Flash at Pompeii (script/pompeii.json)."""
HARP = 62  # the note public/audio/pompeii/harp.wav plays


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        kids=wf("hook", "kids"), roof=wf("hook", "roof"), pompeii=wf("hook", "pompeii"), one=wf("hook", "one"), knocked=wf("hook", "knocked"),
        volcano=st("rocks"), dropping=wf("rocks", "dropping"), rocks=wf("rocks", "rocks"), lunch=wf("rocks", "lunch"), every=wf("rocks", "every"), foot=wf("rocks", "foot"),
        showed=st("bang"), sound=wf("bang", "sound"), bang=wf("bang", "bang"), hit=wf("bang", "hit"), street=wf("bang", "street"), once=wf("bang", "once"),
        yell=st("yell"), yelling=wf("yell", "yelling"), running=wf("yell", "running"), honest=wf("yell", "honestly"), point=wf("yell", "point"),
        comics=st("comic"), emptied=wf("comic", "emptied"), city=wf("comic", "city"), nuclear=wf("comic", "nuclear"), bomb=wf("comic", "bomb"), here=wf("comic", "here"), jog=wf("comic", "jog"),
        only=st("cloud"), morning=wf("cloud", "morning"), cloud=wf("cloud", "cloud"), hotter=wf("cloud", "hotter"), comes=wf("cloud", "comes"), mountain=wf("cloud", "mountain"), nobody=wf("cloud", "nobody"), makes=wf("cloud", "makes"),
        walks=wf("walk", "walks"), house=wf("walk", "house"), night=wf("walk", "night"), legs=wf("walk", "legs"), give=wf("walk", "give"), carries=wf("walk", "carries"),
        think=st("end"), out=wf("end", "out"), tells=wf("end", "tells"), hurry=wf("end", "hurry"),
        end=round(L["end"]["end"] * FPS) + 14,
    )


def audio(C, FPS):
    """One quiet recorded sound per thing that is seen to happen (earshot, script/pompeii-sfx.json; the frames are the shot
    scripts', blender/pompeii/shot_*.py), and a harp that stops dead at the crash, the bang and the step. No hum, no wind, no
    drone, no whoosh (the camera's whips are silent)."""
    S = {k: v / FPS for k, v in C.items()}
    snap, bang, gone, step = C["roof"] + 1, C["bang"] + 1, C["yell"] - 1, C["jog"] - 8
    effects = [
        ("creak", 3, .07, -.2),                        # the roof over him, in his own slow time
        ("roof", snap + 5, .32, -.2),                  # time comes back, and the roof with it
        ("skid2", snap + 3, .1, 0),                    # his heels
        ("volcano", C["volcano"] + 2, .13, 0),         # the camera goes up to it
        ("thud", C["rocks"] - 13, .1, -.3),            # a rock on the pavement
        ("crash", C["rocks"] + 1, .24, .2),            # a rock through the cart
        ("thud", C["foot"] - 2, .22, .25),             # another one into a roof
        ("tiles", C["foot"] + 12, .07, .1),            # its tiles in the road
        ("skid", C["sound"] - 16, .1, 0),              # he arrives
        ("bang", bang, .34, 0),                        # the sonic boom
        ("creak2", C["hit"] + 8, .09, -.2),            # the beams over the two kids
        ("roof2", gone - 9, .2, -.1),                  # it comes down on us
        ("tile", C["point"] - 12, .15, -.2),           # the last tile, behind them
        ("bomb", C["nuclear"] - 12, .08, .1),          # it comes down the sky
        ("step_a", step + 7, .1, 0),                   # his one step
        ("tiles", step + 22, .12, .3),                 # what it does
        ("volcano", C["morning"] + 13, .12, 0),        # the mountain coughs
        ("cloud", C["walks"] - 126, .24, 0),           # the ash, down the mountain and up the street
        ("step_a", C["walks"] - 2, .05, -.05), ("step_b", C["walks"] + 11, .045, -.05),   # on his toes
        ("steps", C["night"] - 2, .07, .3),            # a man comes out running
        ("lift2", C["give"] + 6, .08, -.05),           # he catches the old man
        ("step_b", C["think"] + 16, .04, 0), ("step_a", C["think"] + 27, .04, 0),
        ("steps", C["hurry"] + 6, .07, 0),             # and he is off
    ]
    bpm = 96
    bar = 4 * 60 / bpm
    chords = [(38, 45, 50, 53), (36, 43, 48, 52), (34, 41, 46, 50), (33, 40, 45, 49)]  # D minor, C, B flat, A
    pattern = [n for a, b, c, d in chords for n in (a + 12, b + 12, c + 12, d + 12, c + 12, b + 12, d + 12, b + 12)]
    sil = [(snap / FPS - .1, snap / FPS + 1.3), (bang / FPS - .1, bang / FPS + 1.5), (step / FPS + .2, S["only"] - .1)]  # nothing but the crash, the bang, the step

    def section(t):
        if any(a < t < b for a, b in sil): return (0, None, 0)
        if t < snap / FPS: return (0.7, "drive", 0)       # he is running
        if t < S["showed"]: return (0.55, None, 0)        # the town under the rocks
        if t < bang / FPS: return (0.8, "drive", 0)       # here he comes
        if t < S["comics"]: return (0.5, None, 0)         # told off
        if t < S["here"]: return (0.85, "drive", 0)       # the comic's city
        if t < S["only"]: return (0.35, None, 0)
        if t < S["walks"] - .4: return (0.55, "slow", 0)  # the cloud
        if t < S["hurry"]: return (0.65, None, 0)         # the walk
        return (0.8, "drive", 0)                          # and he runs: the first bar again

    loud = lambda t: 0 if any(a - bar < t < b for a, b in sil) else .12 if t < S["morning"] else .17
    pads = [(list(chords[k % 4]), k * bar, bar + .25, 700, .6, loud(k * bar)) for k in range(int(S["end"] / bar) + 1)]
    return dict(effects=effects, section=section, pads=[p for p in pads if p[5]], pattern=pattern, pluck=("harp", HARP), bpm=bpm, drone=0,
                fx_lowpass=6000, fx_peak=.5, wind=lambda t: 0.0, fire=False)
