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


def audio(C, FPS):
    """One recorded sound per thing that is seen to happen (earshot, script/doomfeats-sfx.json; the frames are the takes' own marks in
    blender/doom/hook.py and take_*.py), and the music cut so that its own big moments are the story's. A thing made of light sounds when
    it is made and when it goes out, and nothing in between. No hum, no wind, no whoosh.
    The music is "The Builder" by Kevin MacLeod (CC BY 4.0), which the Pompeii Short already has: it stands in until the owner picks this
    Short's own track. The track's moments: 7.59 the theme comes in, 35.17 a last stab and then nothing, 70.28 the theme again."""
    s = lambda f: f / FPS
    hit, land = C["finished"], C["finished"] + 42
    crash, took, built = C["crashed"], C["took"], C["built"]
    s0, s1, wife = C["married"] - 16, C["wife"] - 6, C["wife"]
    j0, j1 = C["family"] - 40, C["family"] + 2
    torch, go, sun = C["torch"], C["turned"], C["sun"]
    wall, came, phx = C["wall"], C["came"], C["phoenix"]
    beam, shut, drop = phx + 8, C["second"], C["second"] + 4
    win = C["winning"]
    make = C["make"]
    gone = make + 4
    w0, w1 = C["think"] + 6, C["honestly"] - 16
    wstep = (w1 - w0) / 6
    effects = [
        # the hook: Thanos steps in, the hand on his chest, he goes down
        ("tread", C["no"] - 15, .5, -.25), ("palm", hit, .9, -.1), ("down", land, .85, -.2),
        # two worlds, and what he does with what is left
        ("crash", crash - 3, .9, 0), ("hold", took, .55, .1), ("slab_a", built, .5, -.1), ("slab_b", built + 6, .55, .1), ("slab_a", built + 12, .6, 0),
        # the family
        ("step_s", s0 + 24, .25, .3), ("step_t", s0 + 36, .28, .25), ("step_s", s1, .3, .2), ("touch", wife, .3, .1),
        ("step_t", j0 + 21, .3, 0), ("step_s", j0 + 31, .32, 0), ("step_t", j1, .35, 0), ("kneel", j1 + 16, .55, 0),
        # the Torch
        ("ignite", torch - 4, .8, 0), ("burn", torch + 8, .4, 0), ("hold", C["once"] + 10, .5, -.2), ("launch", go - 1, .85, 0),
        # the wall, and Cyclops
        ("grind", wall - 6, .65, 0), ("wings", C["cyclops"] + 2, .4, -.3), ("wings", phx - 14, .75, -.3), ("beam_on", beam, .8, -.2), ("ward", beam + 4, .7, .25),
        ("scrape_a", win - 21, .4, .25), ("scrape_b", win - 12, .4, .3), ("scrape_a", win - 2, .4, .3), ("scrape_b", win + 7, .4, .35),
        ("clench", shut + 1, .7, .25), ("beam_off", shut + 2, .6, 0), ("drop", drop + 7, .5, -.3), ("sprawl", drop + 16, .6, -.3),
        # Strange
        ("hold", make - 6, .5, .1), ("gone", gone, .7, -.2), ("cloak", gone + 20, .6, -.2),
        # his walk back to where it began; the night
        *[(("boot_a", "boot_b")[k % 2], round(w0 + wstep * (k + 1)), .45, 0) for k in range(6)], ("boot_a", w1 + 8, .3, 0), ("relight", C["honestly"] - 6, .4, -.3),
    ]
    end = s(C["end"])
    first = 35.17 - s(hit)   # the film starts on this moment of the track, so that the track's last stab is the hand on Thanos's chest
    score = ("the-builder.mp3", [
        (0, first, 0, s(C["then"]) - .2, [(0, 0)], .005, .3),                                                      # the hook; the stab; nothing while he falls
        (s(took), 7.59, s(C["then"]), s(go) + .03, [(s(C["then"]), 6), (s(took) - .3, 6), (s(took), 0)], .4, .03),     # the quiet beginning under the crash; "took": the theme; the flick cuts it dead
        (s(sun), 70.28, s(sun) - .05, s(shut), [(s(sun), 0)], .1, .03),                                            # the sun is there: the theme again, through the wall and the fight; his fist cuts it dead
        (end, first, s(C["even"]), end, [(s(C["even"]), -4), (s(C["think"]) - .4, -4), (s(C["think"]), 0)], .3, .005),  # Strange, low; the walk; and round into the first bar
    ])
    return dict(effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-10, drone=0, fx_lowpass=7000, fx_peak=.62, wind=lambda t: 0.0, fire=False)
