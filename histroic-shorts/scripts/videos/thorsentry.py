"""Cue frames for "How Thor Beats the Sentry With One Move" (script/thorsentry.json). Every line's start is a cue; word cues are the beats."""
IDS = ["hook", "catch", "throw", "lightning", "rain", "down", "suns", "bridge", "worthy", "likes", "end"]


def cues(w, st, L, FPS, x):
    C = {i: st(i) for i in IDS}
    C.update(leaving=w("hook", "leaving"), hammer=w("hook", "hammer"), chest=w("hook", "chest"), punching=w("catch", "punching"), sentry=w("catch", "sentry"), catches=w("catch", "catches"),
             throws=w("throw", "throws"), two=w("throw", "two"), pillars=w("throw", "pillars"), half=w("throw", "half"), brk=w("throw", "bridge"), drops=w("lightning", "drops"), light=w("lightning", "lightning"),
             walks=w("rain", "walks"), raining=w("rain", "raining"), quits=w("down", "quits"), trips=w("down", "trips"), sets=w("down", "sets"), dwn=w("down", "down"), million=w("suns", "million"), sunw=w("suns", "suns"),
             only=w("bridge", "only"), moves=w("bridge", "moves"), rest=w("bridge", "rest"), wont=w("worthy", "won't"), word=w("worthy", "worthy"), find=w("likes", "find"), him=w("likes", "him"), think=w("end", "think"), lying=w("end", "lying"))
    C["out"] = round(L["end"]["end"] * FPS) + 8  # a short tail after the last word for the loop
    return C


def audio(C, FPS):
    """Recorded sounds only (earshot, script/thorsentry-sfx.json), each on the frame its thing happens in the picture (the beats of
    blender/bridge/bshots.py, by way of src/data/thorsentry.rock.json), and no two alike: five bolts are five sounds, two pillars are two. The
    hammer has one iron note, heard when it is set on his chest. No whoosh, hum or computed tone, and nothing held under a scene.
    Music: "Movement Proposition", Kevin MacLeod, incompetech.com, CC BY 4.0: it drives from frame 0, stops dead when the fist is caught, comes
    back on the throw, is loudest on the last bolt, steps back for the walk in the rain, stops again under the hammer, builds to the suns and
    goes down with the bridge; almost nothing while he asks nicely; its last bar runs into its first."""
    import json, os
    b = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "data", "thorsentry.rock.json")))["b"]
    s = lambda f: f / FPS
    z, p = b["bolts"], b["palm"]
    effects = [
        # the hook: he strains, the floor gives, Thor walks off
        ("strain_a", 0, .55, -.3), ("floor_gives", 7, .45, -.2), ("thor_step_a", 10, .28, .3), ("strain_b", 24, .5, -.3), ("thor_step_b", 30, .28, .2), ("thor_step_a", b["leave"] + 4, .38, 0), ("thor_step_b", b["ham"] + 2, .38, 0),
        ("strain_c", b["ham"] + 13, .45, 0), ("floor_gives", b["chest"] - 1, .55, 0), ("flop", b["chest"] + 11, .5, 0),
        # punching first
        ("coming_down", b["catch"] - 4, .5, .3), ("landing", b["land"], .95, .1), ("hammer_down", b["land"] + 9, .5, -.1), ("run_a", b["go"] + 8, .45, .3), ("run_b", b["go"] + 17, .45, .2), ("first_miss", b["miss"] - 3, .5, .1), ("steps_back", b["miss"] + 6, .4, .2), ("caught", b["hit"], 1.0, 0),
        ("eyes_light", b["look"] + 1, .5, -.1), ("tug", b["face"] + 5, .45, .1),
        # through two pillars and half the bridge
        ("heave_him", b["rel"] - 4, .6, -.1), ("pillar_a", b["p1"], .95, 0), ("pillar_b", b["p2"], .9, .1), ("plough", b["down"], .8, .1), ("half_falls", b["half"] + 4, .8, .2), ("grabs_edge", b["grab"], .55, -.1),
        # all his lightning
        ("hammer_flies", b["up"] + 2, .55, -.4), ("in_hand", b["got"], .7, .1), ("lands_b", b["top"], .6, 0), ("call", b["sky"] - 8, .8, .1),
        ("bolt_a", z[0], .6, .5), ("bolt_b", z[1], .65, .3), ("bolt_c", z[2], .7, .1), ("bolt_d", z[3], .75, -.1), ("bolt_him", z[4], 1.0, -.2),
        ("sen_step_a", b["rain"] + 8, .3, -.1), ("palm_a", p[0], .55, .1), ("sen_step_b", p[0] + 6, .28, 0), ("palm_b", p[1], .5, .1), ("sen_step_a", p[1] + 7, .28, 0), ("arm_drops", b["fade"] + 4, .4, 0),
        # quits swinging, trips him
        ("swing_stops", b["quits"] - 6, .4, -.1), ("sen_step_b", b["duel"] + 3, .3, -.3), ("sen_step_a", b["duel"] + 11, .32, -.2), ("jab_misses", b["jab"] - 3, .5, -.1), ("trip", b["sweep"] - 1, .7, 0), ("on_his_back", b["flat"], 1.0, -.1),
        ("lift", b["lift"], .45, .1), ("set_down", b["set"], 1.0, 0), ("lets_go", b["off"], .3, .1),
        # a million suns
        ("push_one", b["push"] - 2, .5, 0), ("strain_b", b["push"] + 9, .4, 0), ("power", b["million"], .95, 0), ("sun_a", b["million"] + 14, .4, -.5), ("sun_b", b["million"] + 22, .42, .5), ("sun_c", b["burst"], .6, -.2), ("sun_a", b["burst"] + 12, .42, .4), ("sun_b", b["burst"] + 19, .4, -.4), ("sun_c", b["burst"] + 27, .45, .3),
        # only the bridge moves
        ("strain_a", b["bridge"] + 3, .5, 0), ("floor_gives", b["bridge"] + 14, .4, 0), ("bridge_goes", b["moves"] + 1, 1.0, 0), ("slab_goes", b["hop"] - 1, .55, .3), ("hops", b["hop"] + 8, .5, .1),
        # worthy, and nicely
        ("yank", b["worthy"] + 14, .55, 0), ("thor_step_b", b["sit"] - 1, .35, .1), ("armour_a", b["sit"] + 8, .3, .1), ("armour_a", b["word"], .28, .1),
        ("pat_a", b["likes"] + 7, .4, 0), ("pat_b", b["likes"] + 17, .38, 0), ("finger", b["finger"] + 6, .35, 0), ("shrug", b["him"] + 2, .4, .1), ("flop", b["finger"] + 24, .35, -.1),
        ("thor_step_a", b["end"] + 12, .35, .3), ("thor_step_b", b["end"] + 26, .35, .2), ("strain_a", b["last"] - 25, .5, -.3), ("floor_gives", b["last"] - 18, .4, -.2),
    ]
    S = {k: s(v) for k, v in b.items() if not isinstance(v, list)}
    end, last = s(C["out"]), s(z[4])
    m = "movement-proposition.mp3"
    score = [(m, [
        (0.0, 47.62, 0, S["land"] - .04, [(0, 1), (S["catch"], -2)], .01, .05),
        (S["land"], 19.05, S["land"] - .04, S["hit"] - .02, [(0, 1)], .02, .03),  # (and nothing at all while he looks at his fist)
        (S["rel"], 60.96, S["rel"] - .06, last - .05, [(0, 1), (S["grab"], -3), (S["got"], 0)], .04, .05),
        (last, 127.62, last - .05, S["rain"] + .75, [(0, 2), (S["rain"] + .2, -5)], .02, .5),
        (S["quits"], 104.76, S["rain"] + .3, S["sweep"] - .02, [(0, 8)], .5, .05),
        (S["flat"], 40.0, S["sweep"] - .02, S["set"] - .03, [(0, 1)], .03, .03),
        (S["million"], 47.62, S["off"] + .1, S["bridge"] - .02, [(S["suns"], -6), (S["million"] - .2, 1), (S["million"], 2), (S["burst"], 1)], .3, .08),
        (S["bridge"] + .3, 104.76, S["bridge"] - .02, S["moves"] - .03, [(0, 8)], .05, .05),
        (S["moves"], 116.2, S["moves"] - .03, S["worthy"] + .3, [(0, 2), (S["hop"], 0)], .02, .5),
        (S["likes"], 104.76, S["worthy"], S["end"] + .5, [(0, 8)], .4, .5),
        (end, 47.62, S["end"] + .1, end, [(S["end"] + .1, -14), (end - .3, 0), (end, 1)], .5, .01),
    ])]
    return dict(length=C["out"], effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-14, drone=0, fx_lowpass=9500, fx_peak=.50, beds=[], wind=lambda t: 0.0, fire=False)
