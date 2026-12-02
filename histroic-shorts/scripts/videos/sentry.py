"""Cue frames and sound for "Could the Sentry defeat Doctor Doom?"."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = frame a word is spoken, st(line) = frame a line starts."""
    return dict(
        hBeats=wf("hook", "beats"), hSentry=wf("hook", "sentry"), hWithout=wf("hook", "without") - 3, hSingle=wf("hook", "single"), hPunch=wf("hook", "punch"),
        power=st("power") - 3, pSentry=wf("power", "sentry"), pPower=wf("power", "power"), million=wf("power", "million"), exploding=wf("power", "exploding"), suns=wf("power", "suns"),
        powerB=wf("power", "he") - 3, ripped=wf("power", "ripped"), avenger=wf("power", "avenger"), half=wf("power", "half"),
        plan=st("plan") - 3, plDoom=wf("plan", "doom"), doesnt=wf("plan", "doesn't"), plHim=wf("plan", "him"),
        planB=wf("plan", "he") - 3, fights=wf("plan", "fights"), inside=wf("plan", "inside"), plHim2=wf("plan", "him", 1),
        void=st("void") - 3, worst=wf("void", "worst"), enemy=wf("void", "enemy"), lives=wf("void", "lives"), vInside=wf("void", "inside"), head=wf("void", "head"),
        voidB=wf("void", "the") - 3, voidWord=wf("void", "void"),
        spell=st("spell") - 4, spellWord=wf("spell", "spell"), all=wf("spell", "all"), need=wf("spell", "need"),
        travel=st("no") - 14, no=st("no") - 1, noAudio=round(x["na"] * FPS), turn=round(L["no"]["end"] * FPS) + 3, erupt=round(L["no"]["end"] * FPS) + 19,
        awake=st("awake") - 4, hero=wf("awake", "hero"), gone=wf("awake", "gone"), awakeB=wf("awake", "but") - 3, aVoid=wf("awake", "void"), awakeWord=wf("awake", "awake"),
        awakeC=wf("awake", "and") - 3, it=wf("awake", "it"), nott=wf("awake", "not"), orders=wf("awake", "orders"),
        question=st("question") - 3, who=wf("question", "who"), wins=wf("question", "wins"), split=wf("question", "doom") - 5, doomWord=wf("question", "doom"), voidQ=wf("question", "void"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    """Which sounds play (one per big story beat) and how the music follows the story."""
    S = {k: v / FPS for k, v in C.items()}
    land = C["hSentry"] + 10
    takeover = (C["erupt"] - C["turn"]) / FPS
    effects = [
        ("thunder", 0, 1.0, 0.0), ("crackle", 2, .35, -.3),
        ("blast", C["hBeats"] - 1, .95, .2), ("impact", land, .9, 0.0), ("stamp", C["hPunch"] - 1, .9, 0.0),
        ("crackle", C["pPower"], .3, .3), ("thunder", C["million"], .55, -.2), ("boom", C["exploding"], .6, .4), ("boom", C["suns"], .85, -.3),
        ("rip", C["ripped"] - 1, .95, 0.0), ("impact", C["ripped"], .7, 0.0), ("impact", C["half"], .45, 0.0),
        ("thunder", C["plDoom"], .35, .5), ("impact", C["inside"], .4, 0.0),
        ("impact", C["head"], .45, 0.0), ("boom", C["voidWord"] - 2, 1.0, 0.0), ("thunder", C["voidWord"], .6, 0.0),
        ("blast", C["need"] - 2, .75, -.3),
        ("impact", C["no"], 1.0, 0.0), ("blast", C["no"], .5, .2),
        ("swell", C["turn"], .8, 0.0, {"dur": takeover}), ("riser", C["turn"], .45, 0.0, {"dur": takeover}),
        ("crackle", C["turn"] + 2, .4, -.4, {"dur": .45}), ("crackle", C["turn"] + 9, .45, .4, {"dur": .4}),
        ("boom", C["erupt"], 1.0, 0.0), ("impact", C["erupt"], .8, 0.0), ("boom", C["awake"], .5, 0.0),
        ("boom", C["gone"] - 1, .6, 0.0), ("thunder", C["awakeWord"], .7, 0.0),
        ("impact", C["nott"], 1.0, -.2),
        ("blast", C["question"] + 2, .6, .3), ("boom", C["wins"], .95, 0.0), ("thunder", C["wins"], .5, 0.0),
        ("impact", C["doomWord"], .6, -.3), ("impact", C["voidQ"], .95, .3), ("boom", C["voidQ"], .6, 0.0),
    ]

    def section(t):
        """(pulse level, drum mode, tick level) for each stretch of the story"""
        if t < S["hWithout"]: return (0.0, None, 0.0)                    # hook: effects carry it
        if t < S["power"]: return (0.5, None, 0.0)                       # "without a single punch": pulse sneaks in
        if t < S["ripped"] - .25: return (1.0, "drive", 0.3)             # power: full drive
        if t < S["ripped"]: return (0.0, None, 0.0)                      # a breath before the rip
        if t < S["plan"]: return (0.8, "drive", 0.3)
        if t < S["void"]: return (0.45, None, 0.8)                       # Doom's plan: sneaky, ticking
        if t < S["voidWord"] - .3: return (0.25, "heart", 0.0)           # dread: heartbeat
        if t < S["spell"]: return (0.0, None, 0.0)                       # The Void: drone only
        if t < S["travel"]: return (0.5, None, 0.6)                      # the spell: ticking build
        if t < S["awake"]: return (0.0, None, 0.0)                       # hit + takeover: effects only
        if t < S["awakeC"]: return (0.3, "slow", 0.0)                    # the Void awake: slow, heavy
        if t < S["question"]: return (0.55, "slow", 0.4)
        return (1.0, "drive", 0.4)                                       # the clash and the question: full

    pads = [  # (midi notes, start s, length s, filter cutoff, fade-in s, gain)
        ([50, 57, 62], S["pPower"], S["powerB"] - S["pPower"], 1100, .8, .32),
        ([46, 53, 58], S["powerB"], S["plan"] - S["powerB"], 900, .1, .28),
        ([38, 39, 45, 51], S["void"], S["spell"] - S["void"], 700, 2.5, .34),
        ([38, 44, 45], S["erupt"], S["awakeC"] - S["erupt"], 600, .4, .3),
        ([50, 53, 57, 62], S["question"], S["end"] - S["question"], 1300, .3, .3),
    ]
    growls = [(C["voidWord"] - 2, C["spell"]), (C["turn"], C["awakeC"] + 20), (C["question"], C["end"])]
    return dict(effects=effects, section=section, pads=pads, growls=growls, bpm=112)
