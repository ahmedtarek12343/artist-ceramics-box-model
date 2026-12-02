"""Cue frames and sound for "Could Spider-Man appear in Avengers: Doomsday?"."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = frame a word is spoken, st(line) = frame a line starts."""
    return dict(
        missing=wf("hook", "missing"), avengers=wf("hook", "avengers") - 2, doomsday=wf("hook", "doomsday"),
        but=wf("hook", "but") - 2, three=wf("hook", "three"), clues=wf("hook", "clues"), coming=wf("hook", "coming"),
        andLast=wf("hook", "and") - 2, last=wf("hook", "last"), hiding=wf("hook", "hiding"), movie=wf("hook", "movie"),
        clue1=st("clue1") - 3, one=wf("clue1", "one"), takes=wf("clue1", "takes"), before=wf("clue1", "before"), dooms1=wf("clue1", "doomsday"),
        clue2=st("clue2") - 3, two=wf("clue2", "two"), comics=wf("clue2", "comics"), war=wf("clue2", "war") - 3, doom2=wf("clue2", "doom"),
        where=wf("clue2", "where") - 2, found=wf("clue2", "found"), black=wf("clue2", "black"), suit=wf("clue2", "suit"),
        problem=st("problem") - 3, problemWord=wf("problem", "problem"), no=wf("problem", "no"), avenger=wf("problem", "avenger"),
        remembers=wf("problem", "remembers"), peter=wf("problem", "peter"), parker=wf("problem", "parker"),
        clue3=st("clue3") - 3, threeWord=wf("clue3", "three"), credits=wf("clue3", "credits"), neds=wf("clue3", "ned's") - 3, tracker=wf("clue3", "tracker"),
        finds=wf("clue3", "finds"), spider3=wf("clue3", "spiderman"), york=wf("clue3", "york"), then=wf("clue3", "then") - 2, outer=wf("clue3", "outer"), space=wf("clue3", "space"),
        question=st("question") - 3, qDoomsday=wf("question", "doomsday"), orr=wf("question", "or"), saving=wf("question", "saving"), secret=wf("question", "secret"), wars=wf("question", "wars"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    """Which sounds play (one per big story beat, no whooshes) and how the music follows the story."""
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("impact", 0, .6, 0.0), ("pop", C["missing"], .5, 0.0),
        ("stamp", C["doomsday"], .8, 0.0),
        ("thwip", C["but"] + 1, .7, .2), ("stamp", C["three"], .7, -.2),
        ("pop", C["last"], .4, .3), ("ping", C["hiding"], .3, 0.0),
        ("stamp", C["clue1"] + 3, .7, -.2), ("swish", C["clue1"] + 9, .5, -.3, dict(dur=.8)), ("thwip", C["takes"] - 1, .6, -.3), ("thunder", C["dooms1"], .7, -.3),
        ("stamp", C["clue2"] + 3, .7, -.2), ("blast", C["doom2"] - 2, .8, .2),
        ("squelch", C["found"], .9, 0.0), ("impact", C["black"], .8, 0.0),
        ("stamp", C["problem"] + 3, .7, -.2), ("pop", C["no"], .4, -.4), ("pop", C["avenger"], .4, 0.0), ("pop", C["remembers"], .4, .4),
        ("stamp", C["clue3"] + 3, .7, -.2), ("stamp", C["credits"], .6, 0.0), ("ping", C["spider3"], .4, 0.0),
        ("glitch", C["then"], .45, 0.0), ("impact", C["space"], .55, 0.0), ("boom", C["space"], .35, 0.0),
        ("impact", C["qDoomsday"], .7, -.3), ("impact", C["wars"], .9, .3),
    ]

    def section(t):
        """(pulse level, drum mode, tick level) for each stretch of the story"""
        if t < S["but"]: return (0.5, None, 0.4)                        # the hook: pulse from the first second
        if t < S["clue1"]: return (0.8, "drive", 0.4)                   # "three clues": drive kicks in
        if t < S["dooms1"] - .2: return (1.0, "drive", 0.4)             # clue one: swinging
        if t < S["clue2"]: return (0.0, None, 0.0)                      # a breath on "Doomsday"
        if t < S["found"]: return (0.7, "slow", 0.3)                    # Doom: heavier
        if t < S["problem"]: return (0.0, None, 0.0)                    # the black suit: effects only
        if t < S["clue3"]: return (0.35, None, 0.8)                     # one problem: thin, ticking
        if t < S["then"]: return (0.7, "drive", 0.6)                    # the tracker: building
        if t < S["question"]: return (0.0, None, 0.0)                   # the glitch: music drops out
        return (1.0, "drive", 0.4)                                      # the question: full

    pads = [  # (midi notes, start s, length s, filter cutoff, fade-in s, gain)
        ([50, 57, 62], S["clue1"], S["clue2"] - S["clue1"], 1200, .4, .28),
        ([38, 44, 45], S["war"], S["problem"] - S["war"], 700, .3, .3),
        ([45, 52, 57], S["problem"], S["clue3"] - S["problem"], 900, .5, .22),
        ([38, 39, 45], S["then"], S["question"] - S["then"], 700, .1, .3),
        ([50, 53, 57, 62], S["question"], S["end"] - S["question"], 1300, .3, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=116, fx_lowpass=6500, fx_peak=.6)
