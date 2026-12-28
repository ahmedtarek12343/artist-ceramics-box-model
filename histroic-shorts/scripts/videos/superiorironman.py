"""Cue frames for "Superior Iron Man Is the Worst Tony Stark" (script/superiorironman.json). Every line's start is a cue; word cues are the beats."""
IDS = ["free", "bill", "who", "spell", "optout", "app", "abs", "daredevil", "sight", "trial", "pepper", "usb", "doomsday", "yes"]


def cues(w, st, L, FPS, x):
    C = {i: st(i) for i in IDS}
    C.update(whole=w("free", "whole"), city=w("free", "city"), gorgeous=w("free", "gorgeous"), charged=w("bill", "charged"), hundred=w("bill", "hundred"), day=w("bill", "day"), keep=w("bill", "keep"), face=w("bill", "face"),
             superior=w("who", "superior"), tony=w("who", "tony"), stark=w("who", "stark"), nice=w("who", "nice"), missing=w("who", "missing"), turned=w("spell", "turned"), heroes=w("spell", "heroes"), evil=w("spell", "evil"),
             everybody=w("optout", "everybody"), fixed=w("optout", "fixed"), opted=w("optout", "opted"), drops=w("app", "drops"), on=w("app", "on"), san=w("app", "san"), tap=w("abs", "tap"), your=w("abs", "your"), grandpa=w("abs", "grandpa"), abs_=w("abs", "abs"),
             stop=w("daredevil", "stop"), gives=w("sight", "gives"), sightw=w("sight", "sight"), back=w("sight", "back"), was=w("trial", "was"), trialw=w("trial", "trial"), too=w("trial", "too"),
             boots=w("pepper", "boots"), backup=w("pepper", "backup"), nicet=w("pepper", "nice"), deletes=w("usb", "deletes"), usbw=w("usb", "usb"), stick=w("usb", "stick"),
             says=w("doomsday", "says"), guy=w("doomsday", "guy"), end_=w("doomsday", "end"), doom=w("doomsday", "doomsday"), wrong=w("yes", "wrong"), because=w("yes", "because"), pressed=w("yes", "pressed"), yesw=w("yes", "yes"))
    C["out"] = round(L["yes"]["end"] * FPS) + 2  # hardly a tail: the last word runs into the first again
    return C
