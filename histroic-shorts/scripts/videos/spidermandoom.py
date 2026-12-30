"""Cue frames for "Why Doctor Doom Once Kidnapped the Wrong Spider-Man" (script/spidermandoom.json). Every line's start is a cue; word cues are the beats."""
IDS = ["hook", "flash", "tv", "couch", "leave", "santa", "howout", "laser", "floor", "blind", "four", "brag", "end"]


def cues(w, st, L, FPS, x):
    C = {i: st(i) for i in IDS}
    C.update(knocked=w("hook", "knocked"), spider=w("hook", "spiderman"), wrong=w("hook", "wrong"), guy=w("hook", "guy"),
             peter=w("flash", "peter"), bully=w("flash", "bully"), dressed=w("flash", "dressed"), scare=w("flash", "scare"),
             every=w("tv", "every"), surrender=w("tv", "surrender"), or_=w("tv", "or"), finished=w("tv", "finished"),
             couchw=w("couch", "couch"), watching=w("couch", "watching"), kidnapped=w("couch", "kidnapped"),
             second=w("leave", "second"), thinks=w("leave", "thinks"), leaving=w("leave", "leaving"),
             comes=w("santa", "comes"), chimney=w("santa", "chimney"), santaw=w("santa", "santa"), goes=w("howout", "goes"), how=w("howout", "how'd"), get=w("howout", "get"),
             fingers=w("laser", "fingers"), dodges=w("laser", "dodges"), drops=w("floor", "drops"), floorw=w("floor", "floor"), swings=w("floor", "swings"),
             blinds=w("blind", "blinds"), now=w("blind", "now"), losing=w("blind", "losing"), fantastic=w("four", "fantastic"), show=w("four", "show"), doomw=w("four", "doom"), leaves=w("four", "leaves"),
             everybody=w("brag", "everybody"), did=w("brag", "did"), ran=w("end", "ran"), say=w("end", "say"), won=w("end", "won"))
    C["out"] = round(L["end"]["end"] * FPS) + 2  # the last word runs into the first again
    return C
