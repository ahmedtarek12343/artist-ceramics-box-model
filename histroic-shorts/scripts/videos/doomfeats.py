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
    The music is "Black Vortex" by Kevin MacLeod (incompetech.com, CC BY 4.0), this Short's own track ("The Builder", which Pompeii has,
    stood in for preview v1). The track's moments, measured: 22 to 25 a low bed, a breath of nothing, 25.43 a hit; 86 to 96 drums that
    thin out; 96 to 99.3 almost nothing; 99.30 everything comes in at once, the loudest thing in it."""
    s = lambda f: f / FPS
    hit, land = C["finished"], C["finished"] + 42
    crash, took, built = C["crashed"], C["took"], C["built"]
    s0, s1, wife = C["married"] - 16, C["wife"] - 6, C["wife"]
    j0, j1 = C["family"] - 40, C["family"] + 2
    torch, go, sun = C["torch"], C["turned"], C["sun"]
    wall, came, phx = C["wall"], C["came"], C["phoenix"]
    import os, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "blender", "doom"))
    import marks
    M = marks.marks(C)
    beam, push, hitc, shut, drop = phx + 8, M["PUSH"], M["HITC"], M["SHUT"], M["DROP"]  # (take_wall.py's own marks)
    win = C["winning"]
    make = C["make"]
    gone = make + 4
    w0, w1 = C["think"] + 6, C["honestly"] - 16
    wstep = (w1 - w0) / 6
    effects = [
        # the hook: Thanos steps in, the hand on his chest, he goes down
        ("tread", C["no"] - 15, .5, -.25), ("ward", C["no"] - 1, .8, 0), ("palm", hit, .9, -.1), ("down", land, .85, -.2),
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
        ("beam_off", push + 2, .6, 0), ("ward", hitc, .6, -.3), ("clench", shut + 1, .7, .25), ("drop", drop + 9, .5, -.3), ("sprawl", drop + 19, .6, -.3),
        # Strange
        ("hold", make - 6, .5, .1), ("gone", gone, .7, -.2), ("cloak", gone + 20, .6, -.2),
        # his walk back to where it began; the night
        *[(("boot_a", "boot_b")[k % 2], round(w0 + wstep * (k + 1)), .45, 0) for k in range(6)], ("boot_a", w1 + 8, .3, 0), ("relight", C["honestly"] - 6, .4, -.3),
    ]
    end = s(C["end"])
    # The owner on preview v3: "the music is not even suitable for this clip, it's some playful music, we should make it something more
    # serious", and "sometimes the music gets over my voice". So: Unholy Knight (Kevin MacLeod, incompetech.com, CC BY 4.0), which by
    # measurement is a low quiet bed for its first 27 seconds and then one big entry; and the music sits 17 dB under the voice.
    big = 27.45
    first = big - s(hit)   # the film starts this far before the track's big entry, so that the entry is the hand on Thanos's chest
    score = ("unholy-knight.mp3", [
        (0, first, 0, s(C["then"]) - .2, [(0, 0)], .005, .3),                                                      # the hook: the quiet bed, the entry on the hit, out while he falls
        (s(C["then"]), 2.0, s(C["then"]), s(go) + .03, [(s(C["then"]), 0)], .4, .03),                              # the quiet bed again, from its start: the two Earths, his planet, the family; the flick cuts it dead
        (s(sun), big, s(sun) - .05, s(hitc), [(s(sun), -2)], .05, .03),                                            # the sun is there: the entry again, through the wall and the fight; the burst on Cyclops cuts it dead
        (end, first, s(C["even"]), end, [(s(C["even"]), -4), (s(C["think"]) - .4, -4), (s(C["think"]), 0)], .3, .005),  # Strange, low; the walk; and into the film's first bar
    ])
    return dict(effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-17, drone=0, fx_lowpass=7000, fx_peak=.5, wind=lambda t: 0.0, fire=False)
