"""Cue frames and sound for "Everything Being Spider-Man Cost Peter Parker" (long form). Pilot: the hook + number one."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = frame a word is spoken, st(line) = frame a line starts."""
    return dict(
        # hook
        bit=wf("hook1", "bit"), got=wf("hook1", "he") - 2, strength=wf("hook1", "strength"), speed=wf("hook1", "speed"),
        sense=wf("hook1", "sense") - 2, danger=wf("hook1", "danger"), andBill=wf("hook1", "and") - 2, bill=wf("hook1", "bill"),
        because=st("hook2") - 3, mask=wf("hook2", "mask"), takes=wf("hook2", "takes"), something=wf("hook2", "something"),
        thisIs=wf("hook2", "this") - 3, cost=wf("hook2", "cost"), inOrder=wf("hook2", "in") - 2, seven=wf("hook2", "seven"),
        andLast=st("hook3") - 3, worst=wf("hook3", "worst"), nobody=wf("hook3", "nobody"), handed=wf("hook3", "handed") - 2, himself=wf("hook3", "himself"),
        # number one: his uncle
        n1=st("n1") - 3, one=wf("n1", "one"), uncle=wf("n1", "uncle"),
        atFirst=st("n1a") - 3, money=wf("n1a", "money"), putOn=wf("n1a", "peter") - 3, television=wf("n1a", "television"), star=wf("n1a", "star"),
        oneNight=st("n1b") - 3, thief=wf("n1b", "thief"), past=wf("n1b", "past"), guard=wf("n1b", "guard"), stop=wf("n1b", "stop"),
        could=wf("n1b", "peter") - 3, hand=wf("n1b", "hand"), let=wf("n1b", "let") - 4, notMy=wf("n1b", "not") - 1, problem=wf("n1b", "problem"),
        daysLater=st("n1c") - 3, police=wf("n1c", "police"), burglar=wf("n1c", "burglar"), ben=wf("n1c", "uncle") - 4, dead=wf("n1c", "dead"),
        hunted=st("n1d") - 3, cornered=wf("n1d", "cornered") - 3, pulled=wf("n1d", "pulled"), light=wf("n1d", "light"),
        same=wf("n1d", "it") - 3, sameWord=wf("n1d", "same"), theOne=wf("n1d", "one") - 5, walk=wf("n1d", "walk"),
        born=st("n1e") - 3, bornWord=wf("n1e", "born"), notSpider=wf("n1e", "not") - 1, guilt=wf("n1e", "guilt"),
        great=st("n1f") - 3, responsibility=wf("n1f", "responsibility"), motto=wf("n1f", "motto"), sentence=wf("n1f", "sentence"),
        serving=wf("n1f", "and") - 3, ever=wf("n1f", "ever"),
        end=round(x["total"] * FPS) + 45,
    )


def audio(C, FPS):
    """Long form is calmer than a Short: fewer hits, softer effects, music that leaves room for the story."""
    S = {k: v / FPS for k, v in C.items()}
    effects = [
        ("impact", 0, .5, 0.0), ("pop", C["bit"], .45, 0.0),
        ("stamp", C["strength"], .55, -.3), ("stamp", C["speed"], .55, 0.0), ("stamp", C["danger"], .55, .3),
        ("swish", C["andBill"] + 2, .4, .3, dict(dur=.7)), ("ping", C["bill"], .3, .3),
        ("pop", C["takes"], .35, .3), ("stamp", C["cost"], .6, 0.0), ("stamp", C["seven"], .6, 0.0),
        ("impact", C["worst"], .5, 0.0), ("pop", C["himself"], .4, 0.0),
        ("stamp", C["n1"] + 3, .7, 0.0), ("boom", C["uncle"], .3, 0.0),
        ("ping", C["money"], .3, 0.0), ("pop", C["television"], .35, -.3), ("pop", C["star"], .4, .3),
        ("swish", C["thief"], .4, -.4, dict(dur=.9)), ("pop", C["stop"], .45, -.4), ("pop", C["notMy"], .35, .2),
        ("boom", C["daysLater"] + 4, .3, 0.0), ("impact", C["dead"], .45, 0.0),
        ("thwip", C["hunted"] + 6, .5, -.3), ("swish", C["pulled"], .4, .3, dict(dur=.5)), ("impact", C["sameWord"], .7, 0.0),
        ("boom", C["walk"], .35, 0.0),
        ("impact", C["guilt"], .7, 0.0), ("stamp", C["sentence"], .55, 0.0), ("stamp", C["ever"] + 6, .6, .3),
    ]

    def section(t):
        """(pulse level, drum mode, tick level) for each stretch of the story"""
        if t < S["andBill"]: return (0.5, None, 0.3)                    # the powers: light pulse
        if t < S["because"]: return (0.0, None, 0.0)                    # "and a bill": a breath
        if t < S["andLast"]: return (0.7, "drive", 0.3)                 # the promise: seven things
        if t < S["n1"]: return (0.3, None, 0.6)                         # the last one: thin, ticking
        if t < S["atFirst"]: return (0.0, None, 0.0)                    # chapter card: one hit only
        if t < S["oneNight"]: return (0.8, "drive", 0.3)                # showbiz: bright and busy
        if t < S["daysLater"]: return (0.45, None, 0.5)                 # the hallway: tense
        if t < S["hunted"]: return (0.0, None, 0.0)                     # Uncle Ben: silence
        if t < S["same"]: return (0.8, "slow", 0.3)                     # the hunt: heavy
        if t < S["born"]: return (0.0, None, 0.0)                       # the reveal: silence
        if t < S["great"]: return (0.3, None, 0.0)
        return (0.5, "slow", 0.2)                                       # the sentence

    pads = [  # (midi notes, start s, length s, filter cutoff, fade-in s, gain)
        ([50, 57, 62], 0, S["andBill"], 1200, .2, .22),
        ([45, 52, 57], S["because"], S["n1"] - S["because"], 900, .4, .24),
        ([50, 54, 57, 62], S["atFirst"], S["oneNight"] - S["atFirst"], 1400, .3, .24),
        ([45, 48, 52], S["oneNight"], S["daysLater"] - S["oneNight"], 800, .4, .24),
        ([38, 45, 48], S["daysLater"], S["hunted"] - S["daysLater"], 600, .8, .3),
        ([38, 41, 45], S["hunted"], S["same"] - S["hunted"], 700, .3, .28),
        ([45, 48, 52, 57], S["same"], S["end"] - S["same"], 800, .6, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=96, fx_lowpass=6000, fx_peak=.5)
