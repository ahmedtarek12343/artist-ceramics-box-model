"""Cue frames and sound for the Hal Jordan Short (Emerald Twilight, Green Lantern #48-50)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        greatest=wf("hook", "greatest"), took=wf("hook", "took"), ring=wf("hook", "ring"), every=wf("hook", "every"), stop=wf("hook", "stop"),
        city=st("city"), wiped=wf("city", "wiped"), seven=wf("city", "seven"), rebuilt=wf("city", "rebuilt"), green=wf("city", "green"),
        dad=wf("city", "dad"), died=wf("city", "died"),
        dry=st("ring"), ran=wf("ring", "ran"), bosses=wf("ring", "bosses"), personal=wf("ring", "personal"),
        fight=st("fight"), flew=wf("fight", "flew"), word=wf("fight", "word"), beat=wf("fight", "beat"), sent=wf("fight", "sent"),
        drained=wf("fight", "drained"), battery=wf("fight", "battery"), powers=wf("fight", "powers"),
        monster=st("monster"), ten=wf("monster", "ten"), fear=wf("monster", "fear"), locked=wf("monster", "locked"), head=wf("monster", "head"),
        ask=st("ask"), blame=wf("ask", "blame"), hal=wf("ask", "hal"), monster2=wf("ask", "monster"),
        end=round(L["ask"]["end"] * FPS) + 12,  # a short tail after the question, then it loops
    )


def audio(C, FPS):
    """Voice and a quiet bed only until the scenes exist: each effect is added with the thing it belongs to."""
    S = {k: v / FPS for k, v in C.items()}
    return dict(effects=[], section=lambda t: (0.5, None, 0.5), pads=[([40, 47, 52], 0, S["end"], 900, .2, .26)],
                growls=[], bpm=88, fx_lowpass=6000, fx_peak=.5, wind=lambda t: 0.0, fire=False)
