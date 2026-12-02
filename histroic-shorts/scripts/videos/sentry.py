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
