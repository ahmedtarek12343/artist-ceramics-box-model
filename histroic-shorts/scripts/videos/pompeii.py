"""Cue frames and sound for the Flash at Pompeii (script/pompeii.json)."""
HARP = 62  # the note public/audio/pompeii/harp.wav plays


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        flash=wf("hook", "flash"), buried=wf("hook", "buried"), worst=wf("hook", "worst"), run=wf("hook", "run"),
        town=st("town"), people=wf("town", "people"), volcano=wf("town", "volcano's"), heads=wf("town", "heads"),
        comics=st("grab"), bomb=wf("grab", "bomb"), kids=wf("grab", "kids"), off=wf("grab", "off"),
        sound=wf("boom", "sound"), bang=wf("boom", "bang"), roofs=wf("boom", "roof"), rock=wf("boom", "rock"),
        falls=wf("roof", "down"), stood=wf("roof", "standing"), stop=st("stop"), running=wf("stop", "running"),
        morning=wf("cloud", "morning"), cloud=wf("cloud", "cloud"), mountain=wf("cloud", "mountain"), kills=wf("cloud", "kills"),
        walks=wf("walk", "walks"), house=wf("walk", "house"), carry=wf("walk", "carrying"),
        out=st("end"), slowest=wf("end", "slowest"),
        end=round(L["end"]["end"] * FPS) + 10,
    )


def audio(C, FPS):
    """One quiet recorded sound per thing that is seen to happen (earshot, script/pompeii-sfx.json; the frames are the shot
    scripts', blender/pompeii/shot_*.py), and a harp that stops dead at the bang. No hum, no wind, no drone, no whoosh."""
    S = {k: v / FPS for k, v in C.items()}
    bang, drop = C["bang"] - 5, C["falls"] - 13
    effects = [
        ("skid", C["buried"] - 14, .1, 0),             # he skids up to us
        ("tile", C["run"] - 14, .12, -.2),             # a tile comes off a roof and breaks beside him
        ("volcano", C["volcano"] - 6, .13, .1),        # the camera goes up to it
        ("patter", C["heads"] - 4, .06, .2),           # stones on the baker's cushion
        ("bomb", C["bomb"] - 34, .08, .1),             # it comes down the sky
        ("lift", C["kids"] - 10, .07, 0),              # the kids go up on his arms
        ("bang", bang, .34, 0),                        # the sonic boom
        ("skid2", bang + 9, .1, 0),
        ("creak", drop - 22, .07, -.2),                # the beams give
        ("roof", drop + 8, .3, -.2),                   # it comes down into the street
        ("cloud", C["mountain"] - 34, .2, 0),          # the ash comes down the mountain and up the street
        ("step_a", C["walks"] - 2, .05, -.1), ("step_b", C["walks"] + 11, .045, -.1),  # only him, walking
        ("lift2", C["carry"] - 20, .07, -.1),          # he picks the old man up
        ("step_a", C["out"] - 14, .045, 0), ("step_b", C["out"] + 2, .04, 0),
    ]
    bpm = 88
    bar = 4 * 60 / bpm
    chords = [(38, 45, 50, 53), (36, 43, 48, 52), (34, 41, 46, 50), (33, 40, 45, 49)]  # D minor, C, B flat, A
    pattern = [n for a, b, c, d in chords for n in (a + 12, b + 12, c + 12, d + 12, c + 12, b + 12, d + 12, b + 12)]

    def section(t):
        if t < S["town"]: return (0.8, "drive", 0)        # he is running
        if t < S["comics"]: return (0.6, None, 0)         # the town
        if t < S["off"]: return (0.85, "drive", 0)        # the comic's city, the kids
        if t < bang / FPS - 0.1: return (0.45, None, 0)   # the stones hang in the air
        if t < bang / FPS + 1.6: return (0, None, 0)      # nothing but the bang
        if t < S["morning"]: return (0.4, None, 0)
        if t < S["walks"]: return (0.55, "slow", 0)       # the cloud
        return (0.7, None, 0)                             # the walk

    loud = lambda t: 0 if bang / FPS - bar < t < bang / FPS + 1.6 else .12 if t < S["morning"] else .18
    pads = [(list(chords[k % 4]), k * bar, bar + .25, 700, .6, loud(k * bar)) for k in range(int(S["end"] / bar) + 1)]
    return dict(effects=effects, section=section, pads=[p for p in pads if p[5]], pattern=pattern, pluck=("harp", HARP), bpm=bpm, drone=0,
                fx_lowpass=6000, fx_peak=.5, wind=lambda t: 0.0, fire=False)
