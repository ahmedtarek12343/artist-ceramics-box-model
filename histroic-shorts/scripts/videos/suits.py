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
    effects = []
    beds = []

    def wind(t):
        return 0.0

    def section(t):
        return (0.7, "drive", 0.5)

    pads = [([38, 45, 50], 0, S["end"], 800, .1, .3)]
    return dict(effects=effects, section=section, pads=pads, growls=[], bpm=104, fx_lowpass=6500, fx_peak=.34, beds=beds, wind=wind, fire=False)
