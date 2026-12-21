"""Cue frames and sound for Nathan Drake at the first emperor's tomb (script/drake.json)."""


def cues(wf, st, L, FPS, x):
    """One named frame per story beat. wf(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    w = wf
    return dict(
        stepped=w("hook", "stepped"), clicked=w("hook", "clicked"), crossbow=w("hook", "crossbow"), pointing=w("hook", "pointing"), head=w("hook", "head"),
        broke=w("whatif", "broke"), tomb=w("whatif", "tomb"), emperor=w("whatif", "emperor"), real=w("whatif", "real"), nobody=w("whatif", "nobody's"), years=w("whatif", "years"),
        stories=w("rigged", "stories"), rigged=w("rigged", "rigged"), shoot=w("rigged", "shoot"), gets=w("rigged", "gets"),
        bows=st("bows"), dug=w("bows", "dug"), rotted=w("bows", "rotted"), falls=w("bows", "falls"), fine=w("bows", "fine"),
        right=st("river"), runs=w("river", "runs"), treasure=w("river", "treasure"), nearly=w("river", "nearly"), river=w("river", "river"), mercury=w("river", "mercury"),
        might=st("real"), dirt=w("real", "dirt"), tests=w("real", "tests"), high=w("real", "high"),
        pulls=w("shirt", "pulls"), face=w("shirt", "face"), nothing=w("shirt", "nothing"), jumps=w("shirt", "jumps"),
        reaches=st("treasure"), chest=w("treasure", "treasure"), air=w("treasure", "air"), paint=w("treasure", "paint"), curls=w("treasure", "curls"), clay=w("treasure", "clay"),
        roof=w("roof", "roof"), goes=w("roof", "goes"), guy=w("roof", "guy"), shambhala=w("roof", "shambhala"), down=w("roof", "down"),
        think=st("end"), alive=w("end", "alive"), hands=w("end", "hands"), traps=w("end", "traps"), tell=w("end", "tell"), one=w("end", "one", 1),
        end=round(L["end"]["end"] * FPS) + 14,
    )


def audio(C, FPS):
    """One recorded sound per thing that is seen to happen (earshot, script/drake-sfx.json), and two tracks cut to the story
    (Kevin MacLeod, CC BY 4.0): "Sneaky Adventure" while he creeps about and shows off, "Movement Proposition" while things
    fly at him or he runs. The music stops dead on the click, on the ledge, when the air gets in and under the pebble.
    The frames are the shot scripts' own marks (blender/drake/act_tomb.py, shot_*.py). No hum, no wind, no whoosh."""
    s = lambda f: f / FPS
    click, back = C["clicked"] - 2, C["head"] - 4
    let, land, turn = C["broke"] + 9, C["broke"] + 16, C["broke"] + 29
    crack = C["nobody"] - 3
    lamps = crack + 21
    ports, shot, wall, now = C["rigged"] - 2, (C["shoot"] - 1, C["shoot"] + 10), C["shoot"] + 21, C["bows"] - 1
    snap, drop, go = C["rotted"] - 1, C["falls"] - 1, C["runs"] - 24
    kick, plop = C["river"] - 13, C["river"] + 2
    hook, pull = C["pulls"] - 3, C["pulls"] + 6
    cough, up, down = C["nothing"] + 8, C["jumps"] - 3, C["jumps"] + 14
    slide, lid, air, curl = down + 10, down + 20, C["air"] - 2, C["paint"] - 9
    run, stops, peb, bury = C["roof"] + 2, C["roof"] + 48, C["shambhala"] - 2, C["down"] - 3
    out = C["think"] - 2
    hands, gone, light = C["hands"], C["traps"] - 1, C["tell"]
    end = C["end"]
    # where his boots land (blender/drake/steps.py on the built sets), counted from the marks: (frame, how loud, running)
    steps = [(land + k, .3, 0) for k in (20, 27, 33)] + [(C["stories"] + k, .3, 0) for k in (-4, 13)] + [(go + k, .35, 0) for k in (5, 9)] + [(go + 13 + k, .5, 1) for k in (0, 11, 17, 23, 29, 35)] \
        + [(C["nearly"] + k, .5, 1) for k in (-5, 1)] + [(up + k, .5, 1) for k in (-16, -13, -5, -2)] + [(run + k, .5, 1) for k in (8, 13, 19, 25, 30, 36, 42)] + [(hands + 33, .25, 0)]
    effects = [
        # the hook: a stone sinks, a slab drops, a crossbow comes out of the wall and locks on his head
        ("grind", 2, .55, .1), ("slab", 25, .7, -.35), ("arm", 33, .55, -.35), ("ratchet", 48, .5, -.3), ("lock", click, .9, -.25),
        ("creak_s", click + 24, .4, -.25), ("ratchet", click + 45, .3, -.25), ("creak_s", back - 11, .4, -.25), ("snapback", back, .8, -.25),
        # how he got in
        ("trickle", back + 14, .3, 0), ("rope_long", let - 22, .5, -.15), ("land", land, .75, -.1), ("trickle", land + 8, .28, 0), ("flare", turn + 18, .45, .1),
        # the hill opens
        ("crack", crack, .7, 0), ("part", crack + 7, .8, 0), ("lamp_a", lamps, .55, -.3), ("lamp_b", lamps + 5, .6, .2), ("lamp_a", lamps + 10, .5, .1), ("lamp_b", lamps + 15, .55, -.3),
        # the old story: shot at from both sides
        ("ports", ports, .6, 0), ("shot", shot[0], .75, -.4), ("cloth", shot[0] + 2, .3, 0), ("shot", shot[1], .75, .4), ("land", shot[1] + 12, .4, 0),
        *[(("thunk_a", "thunk_b")[k % 2], wall + 1 + 3 * k, (.8, .6, .7, .55, .65, .75)[k], -.2 + .08 * k) for k in range(6)],
        # what really happens
        ("lock", now + 17, .65, -.25), ("creak", now + 26, .4, -.25), ("ratchet", now + 46, .2, -.25), ("snap", snap, .8, -.25), ("creak_s", snap + 16, .35, -.25), ("snap2", drop - 3, .5, -.2), ("collapse", drop, .85, -.25),
        ("bolt", drop + 12, .45, -.1), ("pat", drop + 48, .35, 0),
        # he runs, and there is the edge
        ("skid", C["nearly"] + 7, .7, 0), ("bolt", kick, .25, .1), ("plop", plop, .8, .1), ("trickle", plop + 6, .2, 0), ("cloth", C["might"] - 2, .25, 0),
        # the dirt over it
        ("spade", C["dirt"] - 8, .7, 0), ("spade", C["dirt"], .8, 0), ("ticks", C["high"] - 14, .4, .1), ("slam", C["high"], .75, .1),
        # the shirt, the breath, the leap
        ("cloth", hook, .35, 0), ("pull", pull + 4, .7, 0), ("pat", pull + 26, .3, 0),
        ("cough_a", cough, .6, 0), ("cough_b", cough + 8, .55, 0),
        ("grind", up - 1, .25, -.2), ("land", down, .85, .1), ("skid", down + 5, .45, .1), ("lid_open", lid - 9, .8, .1), ("coins", lid + 6, .6, .15),
        ("peel", air + 12, .3, .1), ("curl", curl, 1.0, .1), ("peel", curl + 16, .5, 0), ("curl", curl + 36, .8, 0), ("peel", C["clay"] - 26, .5, 0), ("curl", C["clay"] - 6, .75, 0),
        # the roof
        ("trickle", C["roof"] - 12, .35, 0), ("roof", run - 14, .9, 0), ("clay_a", run + 9, .6, -.3), ("clay_b", run + 17, .6, .3), ("clay_c", run + 25, .55, -.2), ("clay_a", run + 33, .6, .3), ("roof2", run + 24, .7, 0),
        ("skid", stops, .5, 0), ("clay_c", stops + 6, .35, .1), ("tock", peb, .7, 0), ("bury", bury, 1.0, 0), ("trickle", bury + 28, .35, 0),
        # out, alive, empty-handed
        ("burst", out, .85, -.15), ("grass_land", out + 19, .6, 0), ("cloth", out + 30, .3, 0), ("cough_d", out + 24, .4, 0), ("pat", hands - 4, .3, 0), ("cloth", hands + 24, .3, 0),
        ("cave", gone, .9, -.1), ("grass_land", gone + 16, .5, 0), ("strike", light, .85, .1), ("cloth", end - 20, .25, 0),
        *[(("run_a", "run_b")[k % 2] if fast else ("step_a", "step_b")[k % 2], f, g, 0) for k, (f, g, fast) in enumerate(steps)],
    ]
    sneak, move = "sneaky-adventure.mp3", "movement-proposition.mp3"
    S, M = 5.0, 0.0   # dB: the first track is about 6 dB quieter than the second
    flat = lambda a, b, d: [(a, d), (b, d)]
    seq = lambda film, track, a, b, d, fi=.02, fo=.03: (film, track, s(a), s(b), flat(s(a), s(b), d), fi, fo)
    score = [(sneak, [
        seq(0, 62.25, 0, click + 1, S),                                             # stops dead on the click
        seq(s(land), 17.86, C["broke"] - 18, crack + 1, S, .25),                       # he lets himself in
        seq(s(crack + 7), 20.06, crack + 7, ports - 14, S - 1, .02, .25),             # and there is the way
        seq(s(C["fine"]), 44.47, drop + 26, go + 8, S + 1, .02, .05),                 # so pleased with himself
        seq(s(hook), 13.40, hook - 8, cough + 6, S - 1, .15, .2),                     # the shirt
        seq(s(end), 62.25, out + 4, end, S, .1, .02),                                # out; and round into the first bar
    ]), (move, [
        seq(s(shot[0]), 5.29, ports - 14, now, M, .05),                             # the old story
        seq(s(go + 11), 66.25, go + 9, C["nearly"] + 7, M, .02),                    # he runs, right up to the edge
        seq(s(C["dirt"]), 101.0, plop + 14, hook - 8, M + 17, .5, .15),               # the quiet middle of it: what is down there
        seq(s(up), 64.34, cough + 26, air, M, .1),                                   # the leap, the chest; the air stops it
        seq(s(C["clay"]), 105.0, curl - 4, C["roof"] - 12, M + 17, .5, .2),           # the paint goes
        seq(s(run), 68.15, run - 14, stops + 3, M + 1, .05),                         # the roof, and him in front of it
    ])]
    return dict(effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-10, drone=0, fx_lowpass=7000, fx_peak=.62, wind=lambda t: 0.0, fire=False)
