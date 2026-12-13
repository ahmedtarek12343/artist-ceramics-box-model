"""Cue frames and sound for "The cure for Spider-Man's six arms" (v3 script, 3D cast)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        cure=wf("hook", "cure"), six=wf("hook", "six"), kill=wf("hook", "kill"), first=wf("hook", "first"),
        drink=st("drink"), drank=wf("drink", "drank"), formula=wf("drink", "formula"), powers=wf("drink", "powers"),
        gwen=wf("drink", "gwen"), but=wf("drink", "but"), grew=wf("drink", "grew"), four=wf("drink", "four"), arms=wf("drink", "arms"),
        hide=st("hide"), hid=wf("hide", "hid"), beach=wf("hide", "beach"), though=wf("hide", "though"),
        lizard=wf("hide", "lizard"), stress=wf("hide", "stress"),
        morbius=st("morbius"), vampire=wf("morbius", "vampire"), washed=wf("morbius", "washed"), attacked=wf("morbius", "attacked"),
        went=wf("morbius", "went"), full=wf("morbius", "full"), lizard2=wf("morbius", "lizard"),
        bite=st("bite"), bit=wf("bite", "bit"), somehow=wf("bite", "somehow"), mind=wf("bite", "mind"), back=wf("bite", "back"),
        cure2=st("cure"), cureW=wf("cure", "cure"), armsC=wf("cure", "arms"), came=wf("cure", "came"), blood=wf("cure", "blood"),
        ask=st("ask"), take=wf("ask", "take"), vampire2=wf("ask", "vampire"), blood2=wf("ask", "blood"), six2=wf("ask", "six"), arms2=wf("ask", "arms"),
        end=round(L["ask"]["end"] * FPS) + 12,  # a short tail after the question, then it loops
    )


def audio(C, FPS):
    """One quiet sound per thing that visibly happens; music that changes with the story. No whooshes."""
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("impact", 2, .35, 0.0),                       # Morbius slams into Spider-Man's hands on the sand
        ("crackle", C["kill"] - 2, .2, 0.0, dict(dur=.3)),  # his fangs snap shut
        ("impact", C["first"], .3, 0.2),               # Spider-Man shoves him back
        ("squelch", C["grew"], .3, 0.0),               # the new arms push out of his sides
        ("squelch", C["four"] + 4, .25, 0.1),          # the second pair
        ("ping", C["lizard"], .18, 0.2),               # Connors' hand twitches into a claw
        ("crackle", C["washed"], .2, 0.0, dict(dur=.6)),  # Morbius drags himself out of the surf
        ("impact", C["attacked"], .35, -0.1),          # he lunges
        ("impact", C["lizard2"], .45, 0.0),            # the Lizard rears up
        ("crackle", C["bit"], .25, 0.0, dict(dur=.3)),  # the bite
        ("ping", C["mind"], .2, 0.0),                  # the Lizard's eyes clear
        ("pop", C["cure2"] + 5, .16, 0.1),             # the red drop lands in the flask
        ("squelch", C["came"] + 12, .25, 0.0),         # the third pair of arms draws back in
        ("squelch", C["came"] + 24, .22, 0.1),         # then the second
    ]

    def section(t):
        if t < S["drink"]: return (0.9, "drive", 0.45)     # the fight at frame 0
        if t < S["hide"]: return (0.55, None, 0.5)         # Peter's room: quiet, then the arms
        if t < S["morbius"]: return (0.5, None, 0.4)       # the porch at dusk
        if t < S["cure2"]: return (1.0, "drive", 0.45)     # Morbius and the Lizard
        if t < S["ask"]: return (0.6, "slow", 0.5)         # the lab
        return (0.4, None, 0.5)

    pads = [
        ([40, 47, 52], 0, S["drink"], 900, .15, .28),
        ([45, 52, 57], S["drink"], S["hide"] - S["drink"], 800, .2, .24),
        ([43, 50, 55], S["hide"], S["morbius"] - S["hide"], 1000, .2, .24),
        ([40, 47, 52, 55], S["morbius"], S["cure2"] - S["morbius"], 900, .2, .28),
        ([45, 52, 57, 60], S["cure2"], S["end"] - S["cure2"], 1100, .3, .26),
    ]
    outdoors = lambda t: 0.5 if (t < S["drink"] or S["hide"] <= t < S["cure2"] or t >= S["ask"]) else 0.0
    return dict(effects=effects, section=section, pads=pads, growls=[(S["lizard2"], S["mind"])], bpm=96, fx_lowpass=6000, fx_peak=.55, wind=outdoors, fire=False)
