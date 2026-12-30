"""Cue frames for "Which Spider-Man Could Beat Doctor Doom?" (script/spidervsdoom.json). Every line's start is a cue; word cues are the beats."""
IDS = ["hook", "firelord", "surfer", "black", "loud", "cosmic", "living", "face", "end"]


def cues(w, st, L, FPS, x):
    C = {i: st(i) for i in IDS}
    C.update(versus=w("hook", "versus"), doctor=w("hook", "doctor"), spidey=w("hook", "spidey's"), better=w("hook", "better"), suit=w("hook", "suit"),
             beat=w("firelord", "beat"), guy=w("firelord", "guy"), galactus=w("firelord", "galactus"),
             mugged=w("surfer", "mugged"), silver=w("surfer", "silver"), rode=w("surfer", "rode"), around=w("surfer", "around"), stolen=w("surfer", "stolen"),
             blackw=w("black", "black"), knock=w("black", "knock"), out_=w("black", "out"), keeps=w("black", "keeps"), swinging=w("black", "swinging"),
             hates=w("loud", "hates"), noise=w("loud", "noise"), only=w("loud", "only"), iam=w("loud", "i"), doomw=w("loud", "doom", 1),
             fine=w("cosmic", "fine"), cosmicw=w("cosmic", "cosmic"), punch=w("cosmic", "punch"), hulk=w("cosmic", "hulk"), space=w("cosmic", "space"),
             steals=w("living", "steals"), forl=w("living", "for"), robbed=w("living", "robbed"), galactus2=w("living", "galactus"),
             tried=w("face", "tried"), this_=w("face", "this"), blew=w("face", "blew"), facew=w("face", "face"),
             wins=w("end", "wins"), its=w("end", "it's"), close=w("end", "close"))
    C["out"] = round(L["end"]["end"] * FPS) + 2  # the last word runs into the first again
    return C
