"""Cue frames for "Superman, Thor or Hulk: Who Drops the Mountain First?" (script/mountain.json).
One line of the script is one scene, so every line's start is a cue; word cues are the beats a scene acts on."""
IDS = ["hook", "shield", "soap", "share", "tons", "webs", "stretch", "thor", "swing", "split", "halves", "day", "dark", "annoy", "comic", "tonnes", "insult", "think", "end"]


def cues(w, st, L, FPS, x):
    """w(line, word) = the frame a word is spoken, st(line) = the frame a line starts."""
    C = {i: st(i) for i in IDS}
    C.update(five=w("hook", "five"), cap=w("hook", "captain"), lets=w("hook", "lets"), under=w("shield", "under"), shoots=w("soap", "shoots"), bar=w("soap", "bar"), stuck=w("tons", "stuck"), hangs=w("webs", "hangs"), cracks=w("webs", "cracks"),
             down=w("stretch", "down"), smash=w("thor", "smash"), without=w("swing", "without"), letsgo=w("split", "lets"), swings=w("split", "swings"), two=w("split", "two"), hulkhalf=w("halves", "hulk"), other=w("day", "other"),
             sun=w("dark", "sunlight"), black=w("dark", "black"), stronger=w("annoy", "stronger"), did=w("comic", "did"), billion=w("tonnes", "billion"), insulting=w("insult", "insulting"), drops=w("think", "drops"), still=w("end", "still"))
    C["out"] = round(L["end"]["end"] * FPS) + 8  # a short tail after the last word for the loop
    return C


def audio(C, FPS):
    """Recorded sounds only (earshot, script/mountain-sfx.json): one for each thing the picture shows, on the frame it happens (the beats of
    blender/mountain/mshots.py, by way of src/data/mountain.rock.json). The rock is the villain, so it is the loudest thing in here: every time
    it gives way it is heard, never the same way twice, and between those it only trickles. No whoosh, hum or computed tone.
    Music: "Movement Proposition", Kevin MacLeod, incompetech.com, CC BY 4.0: its driving part from frame 0 with a bar on the landing, its
    stabs with the holes between them while the shield flies and the webs hold, full again on the hammer, gone in the dark, back on the Hulk;
    and the last second runs into the first."""
    import json, os
    b = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "data", "mountain.rock.json")))["b"]
    s = lambda f: f / FPS
    w0, w1, w2 = b["web"]
    effects = [
        # five men and a mountain; the prop; Captain America's hands
        ("coming", 0, .55, 0), ("mountain_down", b["land"], 1.0, 0), ("timber", b["post"], .75, -.4), ("trickle_a", b["post"] + 22, .3, .3),
        ("slip", b["slip"] - 3, .5, -.2), ("sink_a", b["slip"] + 4, .6, 0), ("knee", b["slip"] + 10, .5, -.2),
        # the shield: rammed in, admired, and out of there
        ("pick_shield", b["ram"] + 12, .4, -.2), ("shield_jam", b["wedge"], .9, -.3), ("trickle_b", b["wedge"] + 6, .3, -.3), ("pat", b["wedge"] + 13, .35, -.2), ("pat", b["wedge"] + 20, .28, -.2),
        ("strain_metal", b["shoots"] - 22, .4, -.3),
        ("shield_out", b["shoots"], .9, -.3), ("sink_b", b["shoots"] + 4, .45, 0), ("ping_a", b["shoots"] + 9, .7, .6), ("ping_b", b["shoots"] + 16, .65, -.6), ("ping_c", b["shoots"] + 25, .6, .1), ("shield_rattle", b["shoots"] + 31, .4, .2),
        # his share
        ("drop_big", b["share"] + 3, .75, 0), ("trickle_a", b["share"] + 40, .25, -.3),
        # the machine, long ago
        ("machine", b["press"] - 6, .55, 0), ("drip_a", b["press"] + 14, .3, .4), ("drip_b", b["press"] + 25, .25, -.4), ("machine_up", b["pressend"] - 22, .7, 0), ("drip_a", b["pressend"] - 4, .2, -.3),
        # the webs
        ("sink_a", b["hangs"], .5, .1), ("web_a", w0 - 4, .6, .2), ("web_b", w1 - 4, .55, .2), ("web_c", w2 - 4, .6, .2),
        ("web_pull_a", b["stretch"] + 5, .5, .1), ("web_pull_b", b["stretch"] + 22, .55, .1), ("web_pops", b["snap"] - 13, .5, .1),
        ("web_break", b["snap"], .7, .1), ("drop_big", b["snap"] + 3, .85, 0), ("trickle_b", b["snap"] + 26, .28, .3),
        # Thor: the hammer hops, twice; a hand goes for it; the rock says no
        ("hop_a", C["smash"] + 10, .45, -.2), ("hop_b", C["smash"] + 24, .6, -.2), ("hop_c", b["back"] + 24, .5, -.2), ("sink_b", b["reach"] + 8, .55, -.1), ("hand_back", b["back"] + 2, .55, -.3),
        ("drop_big", b["go"] + 5, .65, 0), ("take_hammer", b["go"] + 5, .5, -.2), ("step_a", b["step"], .4, -.2), ("step_a", b["step"] + 6, .35, -.1),
        ("hammer_hit", b["hit"] - 1, 1.0, 0), ("trickle_a", b["hit"] + 16, .3, .2),
        ("crack_run", b["split"], .7, 0), ("split", b["two"], .95, 0),
        ("half_a", b["r1"], .85, .3), ("half_b", b["l1"], .95, -.3),
        # the sun, and then none
        ("cape", b["day"] - 4, .4, 0), ("cape", b["day"] + 24, .35, .2), ("sink_a", b["dark"], .4, .3), ("trickle_b", b["sun"], .25, .3),
        ("lamp_dying", b["out"] - 15, .4, -.4), ("lamp_out", b["out"], .5, -.4),
        # the Hulk
        ("flick", b["poke"] - 3, .35, 0), ("bonk", b["poke"] + 1, .6, -.2), ("pebble_floor", b["poke"] + 12, .3, -.1),
        ("growl", b["grow"] - 22, .4, -.3), ("roar", b["grow"] - 1, .6, -.3), ("heave", b["grow"] + 3, .9, -.3), ("trickle_a", b["grow"] + 28, .3, 0),
        # Secret Wars
        ("sink_b", b["war"] + 3, .4, 0), ("trickle_b", b["war"] + 30, .25, .3), ("sink_a", C["did"], .4, 0), ("range", C["tonnes"] - 3, .55, 0), ("ground", b["sink"] + 4, .8, 0),
        ("stretch", b["reed"] + 3, .4, -.3), ("growl", b["ins"] - 2, .35, 0), ("roar", b["heave"] - 4, .65, 0), ("heave", b["heave"] + 1, .95, 0), ("snapback", b["heave"] + 2, .3, -.4),
        # what I think
        ("sink_a", b["think"] + 17, .55, .3), ("trickle_a", b["think"] + 20, .28, .3), ("dive", b["drop"] + 4, .5, .3), ("tumble", b["drop"] + 16, .45, .2), ("slam", b["floor"], 1.0, .2),
        ("brush", b["end"] + 6, .3, .1), ("brush", b["end"] + 16, .25, .1), ("cape", b["sky"] + 4, .3, 0),
    ]
    S = {k: s(v) for k, v in b.items() if not isinstance(v, list)}
    end = s(C["out"])
    m = "movement-proposition.mp3"
    score = [(m, [
        (S["land"], 19.05, 0, S["shoots"], [(0, 1), (S["ram"], 0), (S["wedge"], -3), (S["shoots"], -3)], .02, .06),
        (S["share"] + .13, 40.0, S["shoots"], S["tons"], [(0, 1)], .05, .15),
        (S["hangs"], 43.81, S["tons"], S["snap"] - .02, [(0, 4), (S["hangs"] - .1, 4), (S["hangs"], 1), (S["stretch"], 5), (S["snap"] - .2, 5)], .1, .06),
        (S["snap"], 47.62, S["snap"] - .02, s(C["split"]), [(0, 1)], .02, .1),
        (S["hit"], 60.96, s(C["split"]), S["dark"] - .05, [(s(C["split"]), -2), (S["hit"], 2), (S["r1"], 1), (S["dark"], 0)], .1, .08),
        (S["grow"], 116.2, S["dark"] - .05, S["reed"], [(0, 5), (S["poke"], 8), (S["grow"] - .15, 8), (S["grow"], 2)], .02, .3),
        (S["heave"], 127.62, S["reed"] - .1, S["think"] + .1, [(S["reed"], -7), (S["heave"] - .3, -4), (S["heave"], 2)], .3, .35),
        (S["floor"], 104.76, S["think"], S["floor"] - .02, [(0, 9)], .3, .05),  # (almost nothing, until it lands)
        (end, 17.583, S["end"] + .2, end, [(S["end"], -14), (S["sky"], -5), (end, 1)], .4, .01),
    ])]
    return dict(length=C["out"], effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-14, drone=0, fx_lowpass=9500, fx_peak=.52, beds=[], wind=lambda t: 0.0, fire=False)
