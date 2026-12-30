"""Cue frames for "Which Spider-Man Could Beat Doctor Doom?" (script/spidervsdoom.json). Every line's start is a cue; word cues are the beats."""
IDS = ["hook", "unfair", "regular", "field", "black", "ko", "loud", "yell", "cosmic", "hulk", "finally", "stolen", "except", "blew", "end"]
WORDS = dict(  # cue name: (line, word, which one of them)
    versus=("hook", "versus"), doctor=("hook", "doctor"), doomw=("hook", "doom"),
    unfairw=("unfair", "unfair"), depends=("unfair", "depends"), which=("unfair", "which"), spiderman=("unfair", "spiderman"),
    beat=("regular", "beat"), guy=("regular", "guy"), worked=("regular", "worked"), galactus=("regular", "galactus"),
    cant=("field", "can't"), through=("field", "through"), dooms=("field", "doom's"), force=("field", "force"),
    puts=("black", "puts"), blackw=("black", "black"), suit=("black", "suit"),
    knocks=("ko", "knocks"), outw=("ko", "out"), suit2=("ko", "suit"), gets=("ko", "gets"), without=("ko", "without"),
    hates=("loud", "hates"), loudw=("loud", "loud"), noise=("loud", "noise"),
    just=("yell", "just"), yells=("yell", "yells"), own=("yell", "own"), name=("yell", "name"), shout=("yell", "doom", 1),
    goes=("cosmic", "goes"), cosmicw=("cosmic", "cosmic"),
    time=("hulk", "time"), punch=("hulk", "punch"), put=("hulk", "put"), hulkw=("hulk", "hulk"), orbit=("hulk", "orbit"),
    like=("finally", "like"), fin=("finally", "finally"),
    stole=("stolen", "stolen"), power=("stolen", "power"), before=("stolen", "before"), silver=("stolen", "silver"), surfer=("stolen", "surfer"), andfrom=("stolen", "and"), galactus2=("stolen", "galactus"),
    tried=("except", "tried"), onsp=("except", "spiderman"), once=("except", "once"),
    machine=("blew", "machine"), blewup=("blew", "blew"), facew=("blew", "face"),
    wins=("end", "wins"), its=("end", "it's"), even=("end", "even"), close=("end", "close"))


def cues(w, st, L, FPS, x):
    C = {i: st(i) for i in IDS}
    C.update({k: w(*v) for k, v in WORDS.items()})
    C["out"] = round(L["end"]["end"] * FPS) + 2  # the last word runs into the first again
    return C
