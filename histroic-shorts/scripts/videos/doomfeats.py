"""Cue frames for "Can anyone stop Doctor Doom" (script/doomfeats.json)."""


def cues(w, st, L, FPS, x):
    """One named frame per story beat. w(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    return dict(
        no=w("hook", "no"), doom=w("hook", "doom"), finished=w("hook", "finished"), one=w("hook", "one"), move=w("hook", "move"),
        then=st("planet"), crashed=w("planet", "crashed"), took=w("planet", "took"), left=w("planet", "left"), built=w("planet", "built"), planet=w("planet", "planet"),
        married=st("reed"), wife=w("reed", "wife"), family=w("reed", "family"), never=w("reed", "never"),
        brother=st("sun"), torch=w("sun", "torch"), stood=w("sun", "stood"), once=w("sun", "once"), turned=w("sun", "turned"), sun=w("sun", "sun"), thing=w("sun", "thing's"), wall=w("sun", "wall"),
        cyclops=st("cyclops"), came=w("cyclops", "came"), phoenix=w("cyclops", "phoenix"), winning=w("cyclops", "winning"), about=w("cyclops", "about"), second=w("cyclops", "second"),
        even=st("strange"), strange=w("strange", "strange"), make=w("strange", "make"), side=w("strange", "side"),
        think=st("end"), supposed=w("end", "supposed"), avengers=w("end", "avengers"), honestly=w("end", "honestly"), nobody=w("end", "nobody"),
        end=round(L["end"]["end"] * FPS) + 8,
    )
