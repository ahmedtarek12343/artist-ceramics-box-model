# What Doom's own camera films: it is on every screen in the film (dset.FEED). Frames under their film numbers; the screens show the 4:3 piece in the middle.
#   SHOTS=dfeed python scripts/spider_cut_takes.py --fast        SHOTS=dfeed blender ... -P blender/spider/cut.py -- lair out/spidermandoom/feed 40 8 1
import dshots as D
from dshots import *  # noqa: F401,F403
from dshots import CLOSED, DOOM0, SETMOD, SHEEN, U, _finish, b, c, card_pose, feed, lair, put, two, window  # noqa: F401

FILM = "spidermandoom/feed"
BLUR = 0
SHOTS = [
    dict(n="feed1", set="lair", a=c["tv"] - 4, b=b.aside + 15, cards=[lair("doom", DOOM0), lair("fake", CLOSED)], cam=feed, look=(0.1, 0.5, 1.5), fh=(4.0, 4.0), lens=22, fstop=5.6, lamps="doom", hand=0),
    dict(n="feed2", set="lair", a=b.aside + 15, b=c["thinks"] + 4, cards=[lair("fake", CLOSED)], cam=feed, look=(1.7, 2.6, 1.3), fh=(4.4, 4.4), lens=33, fstop=5.6, hand=0),
]
for s in SHOTS:
    _finish(s)
