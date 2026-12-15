# Model test: Morbius alone on the shore, his head and body swept through the turns the fights use, the intersection
# check on every frame (hair and head against the collar, hands against the body).
#   blender -b -P blender/arms/shore.py -- shore out/arms/v4/capture.json out/arms/t3d/mattes out/arms/mt/shore low 0 48 --ph --cast=blender/arms/shots/model_test.py --norender
import math, os, sys
import bpy
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import cast_arms as A
from cast3d import arm, fingers, HANDS, stand, Animator
from v4common import clash, HANDS_RE, BODY_RE

mb = A.Morbius()
LIM = 14  # how far his head may turn or tip from his chest (degrees)


def pose(f):
    P = stand(mb, (0, 1.5), -90)
    u = f / 48 * 2 * math.pi
    P["spine"] = (14 * math.sin(u * 2), 0, 20 * math.sin(u))
    P["chest"] = (8 * math.sin(u * 3), 0, 0)
    P["neck"] = (LIM * 0.4 * math.sin(u * 3), LIM * 0.4 * math.cos(u * 2), 0)
    P["head"] = (LIM * 0.6 * math.sin(u * 3), LIM * 0.6 * math.cos(u * 2), 6 * math.sin(u))
    for side in "LR":
        P.update(arm(side, 60 + 50 * math.sin(u + (side == "L")), 20, 0, 40 + 50 * math.cos(u), 0))
        P.update(fingers(side, **HANDS["claw"]))
    return P


Animator(mb).bake(0, 48, pose, lambda f: mb.act(f, mood="angry"))
clash([mb], range(0, 49, 2), [(mb, HANDS_RE, BODY_RE), (mb, r"^(hair\d+[ab]|lock-?\d+[ab]|top\d+|hair|head|eartip-?\d+|ear-?\d+)$", r"^(collar|lining)$")], "MODEL")
