"""Cue frames and sound for the Hal Jordan Short (Emerald Twilight, Green Lantern #48-50)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    S = st("went")
    return dict(  # the cue names are the shots' (blender/hal/shot_*.py); the words are draft 3's (script/hal.v3.json)
        greatest=wf("hook", "greatest"), took=wf("hook", "took"), ring=wf("hook", "ring"), every=wf("hook", "every"), stop=wf("hook", "stop"),
        city=st("town"), wiped=wf("town", "wiped"), seven=wf("town", "seven"),
        rebuilt=wf("rebuild", "built"), green=wf("rebuild", "green"), dad=wf("rebuild", "dad"), died=wf("rebuild", "died"),
        proud=st("proud"), dry=wf("proud", "ran") - 20, ran=wf("proud", "ran"), cityout=wf("proud", "city"),   # his father is still speaking when the ring wavers
        bosses=wf("bosses", "bosses"), personal=wf("bosses", "come"),             # he has heard enough at "personal use"; he is in the air on "punished"
        fight=S - 6, flew=S, word=wf("went", "went") + 18,                          # he comes down on "So he went" and lands just after it
        beat=wf("went", "down"), sent=wf("went", "stop"),                          # the punch on "knocked down"; the fist of light on "to stop him"
        drained=wf("went", "turned"), battery=wf("went", "powers"), powers=wf("went", "powers"),  # the light starts to run on "that powers every ring" and is all in him on "drained it"
        monster=st("fear"), ten=wf("fear", "ten"), fear=wf("fear", "fear"), locked=wf("fear", "locked"), head=wf("fear", "working"),
        ask=st("end"), blame=wf("end", "think"), hal=wf("end", "done"), monster2=wf("end", "anyway"),
        end=round(L["end"]["end"] * FPS) + 12,  # a short tail after the last word, then it loops
    )


def audio(C, FPS):
    """One quiet sound per thing that visibly happens (the frames are the shot scripts', blender/hal/shot_*.py), a bed
    that changes with the story. No whooshes."""
    S = {k: v / FPS for k, v in C.items()}
    # Recorded parts, made by earshot from script/hal-sfx.json into public/audio/hal/ (the owner on the first mix, December
    # 19, 2026: "the sfx is bad so slop", "the sfx of the ring when he builds the city is so annoying": it was a mains hum
    # held for nine seconds). An effect ends when its action ends; what lasts is a place (the beds), never a tone.
    effects = [
        ("lit", 19, .075, 0),                          # the hand of light draws itself round the man (shot_oa: THROW + 5 .. CATCH)
        ("ring_off", C["took"] - 3, .1, 0, dict(dur=.3, lp=4500)),  # the ring comes off his finger
        ("city_rise", C["rebuilt"] + 3, .11, 0),       # the city stands up out of the ground; then only the wind
        ("lit_small", C["dad"] - 16, .07, 0),         # his father, out of a new beam
        ("gutter", C["dry"], .07, 0),                 # the ring gutters
        ("city_out", C["cityout"] - 6, .09, 0),       # the towers go out
        ("lit_small", C["bosses"] - 3, .07, 0),       # the Guardian's image comes out of the ring
        ("push_off", C["fight"] - 21, .12, 0, dict(lp=4000)),  # he pushes off the road (shot_coast: UP)
        ("landing", C["flew"] + 18, .16, 0, dict(lp=5000)),    # he lands on Oa
        ("punch_big", C["beat"] + 2, .34, 0),         # his fist on the big man's jaw
        ("body_down", C["beat"] + 26, .2, 0),         # the big man hits the floor
        ("lit_small", C["sent"] - 12, .08, 0),        # the fist of light draws itself before his fist
        ("fist_hit", C["sent"] - 1, .26, 0),          # ... in the man's chest
        ("drain", C["battery"] - 8, .18, 0, dict(dur=(C["monster"] - 6 - C["battery"] + 8) / FPS)),  # the battery runs out into him
        ("monster", C["fear"] - 4, .15, 0),            # the thing comes out of the dark
        ("strings", C["locked"], .06, 0, dict(dur=.8, lp=3000)),  # its strings pull tight and lift his arms
        ("teeth", C["head"], .13, 0),                 # his own face turns into its face
    ]
    # no wind over the crater: its gusts (17 dB up and down) were the "weird noises ... so apparent at 0:15"
    beds = [("bed_battery", C["fight"] - 4, C["monster"] - 6, -26, 1.2)]  # the battery burns, until he drains it

    def section(t):
        if t < S["city"]: return (0.8, "drive", 0.45)      # the hook: the ring torn off
        if t < S["dry"]: return (0.5, None, 0.5)           # the crater, the city of light, his father
        if t < S["fight"]: return (0.4, None, 0.5)         # it all goes out
        if t < S["monster"]: return (1.0, "drive", 0.45)   # Oa: the fight, the battery
        if t < S["ask"]: return (0.55, "slow", 0.5)        # the thing in the window
        return (0.4, None, 0.5)

    pads = [
        ([38, 45, 50], 0, S["city"], 900, .15, .26),
        ([41, 48, 53, 57], S["city"], S["dry"] - S["city"], 1100, .25, .24),
        ([40, 47, 52], S["dry"], S["fight"] - S["dry"], 700, .25, .24),
        ([38, 45, 50, 53], S["fight"], S["monster"] - S["fight"], 900, .15, .26),
        ([37, 44, 49], S["monster"], S["end"] - S["monster"], 600, .3, .26),
    ]
    return dict(effects=effects, section=section, pads=pads, beds=beds, bpm=94, fx_lowpass=6000, fx_peak=.5,
                wind=lambda t: 0.0, fire=False)
