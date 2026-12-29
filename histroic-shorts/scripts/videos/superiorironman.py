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


def audio(C, FPS):
    """Recorded sounds only: the effects are parts of public-domain recordings (earshot, script/superiorironman-sfx.json), the people are real people without words
    (assets/sfx-library, script/superiorironman-lib.json, cut by scripts/lib_sfx.py and never re-pitched). Each one is on the frame its thing happens in the picture (the beats
    of blender/ironman/ishots.py, by way of src/data/superiorironman.rock.json), and no two are alike. No hum, no computed tone, nothing held under a scene.
    Music for the preview: "Black Vortex", Kevin MacLeod, incompetech.com, CC BY 4.0. Its big hit is frame 0; it thins out when the bill comes, drives under the armour, drops
    for the light off his palm and comes back when the city lights up, is loudest in the fight, falls away when the stick is caught, runs down with the old suit, and its last
    second is the one before the hit, so the end runs into the start. It never stops in the middle (the owner heard that as the video stopping)."""
    import json, os
    b = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "data", "superiorironman.rock.json")))["b"]
    s = lambda f: f / FPS
    ram = C["bill"] - 6  # the cable car reaches the camera
    effects = [
        # one tap: the jaw, Tony, the whole street, the cable car
        ("thumb_yes", 0, .5, 0), ("walt_gasps", 2, .5, 0), ("jaw_snap", b["snap"], .6, .05), ("tony_lands", b["land"] - 1, .65, .25), ("tony_heh", b["land"] + 7, .45, .25),
        ("walt_laughs", b["pops"] - 3, .5, -.1), ("crowd_ooh", b["pops"] + 4, .5, .1), ("car_bell", ram - 17, .5, 0), ("car_rolls", ram - 30, .5, 0),
        # the bill
        ("buzz_a", b["buzz"], .5, -.2), ("buzz_b", b["buzz"] + 12, .35, .35), ("crowd_groans", b["buzz"] + 9, .45, .1), ("buzz_road", b["price"] + 4, .4, 0), ("till", b["price"] - 5, .5, .1),
        ("jaw_slides", b["melt"], .5, 0), ("walt_ugh", b["melt"] + 4, .5, 0), ("jaw_caught", b["melt"] + 8, .5, 0), ("wax_a", b["melt"] + 15, .3, .05), ("wax_b", b["melt"] + 24, .25, -.08), ("palm_out", b["palm"] - 3, .45, .35),
        # the armour, from the boots up
        ("boot_down", b["up"] + 2, .5, 0), ("lamp_1", b["lamps"] - 4, .35, -.2), ("lamp_2", b["lamps"] + 3, .35, .2), ("lamp_3", b["lamps"] + 10, .4, 0),
        ("mask_pours", b["pour"] - 4, .5, 0), ("tony_chuckles", b["smirk"] + 4, .55, 0), ("flower_up", b["flower"] + 2, .4, -.25), ("petals", b["wilt"] - 4, .45, -.1),
        # the field
        ("shield_up", b["turn"], .5, -.1), ("cap_chuckles", b["turn"] + 9, .55, 0), ("thor_roars", b["evil"] + 1, .4, .1), ("far_thunder", b["evil"] - 8, .5, .3), ("hammer_turns", b["evil"] + 8, .4, .15),
        ("cure_rolls", b["soft"] - 24, .5, -.1), ("cap_wakes", b["soft"] + 2, .45, -.3), ("hammer_drops", b["soft"] + 8, .45, .05), ("thor_wakes", b["hands"] + 3, .45, .1), ("cure_parts", b["split"] - 2, .45, -.15),
        # the roof: one drop of light, five blocks of windows
        ("light_falls", b["tip"] + 1, .45, -.1), ("block_a", b["lit"] - 5, .5, 0), ("block_b", b["lit"] + 3, .4, -.4), ("block_c", b["lit"] + 8, .4, .4), ("block_d", b["lit"] + 12, .42, -.2), ("block_e", b["lit"] + 17, .38, .3),
        # grandpa
        ("poke", b["poke"], .6, 0), ("button_a", b["abs"], .5, -.1), ("button_b", b["abs"] + 3, .45, .3), ("button_c", b["abs"] + 6, .45, -.3), ("gran_laughs", b["abs"] + 16, .55, -.05),
        ("lupe_gasps", b["drop"] - 4, .5, .3), ("bag_drops", b["drop"] + 1, .5, .3),
        # the fight
        ("cape_falls", b["fall"], .45, -.2), ("dd_lands", b["floor"] - 1, .65, -.2), ("dd_lands_oof", b["floor"], .4, -.2), ("stick_misses", b["swing"] - 3, .5, 0), ("dd_swings", b["swing"] - 2, .5, -.1),
        ("dd_kicks", b["kick"] - 2, .45, -.1), ("kick_blocked", b["kick"] - 2, .7, .05), ("dd_comes_down", b["catch"] - 3, .5, -.1), ("stick_caught", b["catch"], .7, .05),
        ("heels", b["catch"] + 5, .4, -.25), ("dd_pulls", b["catch"] + 4, .5, -.15), ("stick_goes", b["yank"] - 4, .5, .1), ("dd_gasps", b["yank"] + 2, .5, -.1), ("stick_lands", b["yank"] + 18, .35, .6),
        ("two_fingers", b["touch"] - 1, .5, 0), ("dd_oh", b["touch"] + 5, .5, -.1), ("sight_in", b["clear"] - 3, .4, 0), ("dd_laughs", b["clear"] + 8, .55, 0),
        ("no_watch", b["watch"] + 4, .45, .1), ("snap_off", b["click"], .7, .2), ("city_off", b["click"] + 2, .5, 0), ("dd_groans", b["click"] + 5, .5, -.15), ("belly_back", b["belly"], .55, 0), ("gran_groans", b["belly"] + 3, .5, 0),
        # the workshop
        ("lever_sticks", b["lever"] - 10, .45, -.1), ("pep_heaves", b["lever"] - 5, .5, -.1), ("lever_goes", b["lever"] + 3, .6, 0), ("lever_sparks", b["lever"] + 5, .35, .15), ("hoop_runs", b["lever"] + 8, .35, .2),
        ("eyes_on", b["eyes"], .45, 0), ("suit_sits_up", b["eyes"] + 3, .45, .05), ("hello_a", b["hi"] + 6, .4, .1), ("hello_b", b["hi"] + 11, .4, .1), ("pep_gasps", b["hi"] + 17, .5, -.15),
        ("chrome_step_a", b["usb"] - 1, .28, .35), ("chrome_step_b", b["stop"] - 1, .28, .2), ("usb_out", b["wrong"] - 17, .35, .1), ("usb_wrong", b["wrong"], .55, 0), ("usb_in", b["plug"] - 1, .6, 0),
        ("runs_down", b["dead"] - 3, .5, 0), ("suit_slumps", b["slump"] + 5, .5, 0),
        # the last night
        ("nick_laughs", b["slump"] + 30, .45, .2), ("dez_gasps", b["hush"] + 2, .45, -.2), ("sleeve", b["tug"], .4, -.1), ("jaw_again", b["jaw"], .5, .1), ("thumb_down", b["press"], .45, 0),
    ]
    S = {k: s(v) for k, v in b.items() if not isinstance(v, list)}
    end, bill, who, turned, app, tap, dare, pep, doom = (s(C[k]) for k in ("out", "bill", "who", "turned", "app", "abs", "daredevil", "pepper", "doomsday"))
    m = "black-vortex.mp3"
    score = [(m, [
        (0.0, 99.30, 0, bill - .02, [(0, 1)], .01, .08),
        (S["price"], 114.0, bill - .04, who - .02, [(bill, 7)], .05, .05),
        (who, 51.0, who - .03, turned - .4, [(who, 1), (S["flower"], -3)], .03, .1),
        (S["evil"], 44.0, turned - .5, S["soft"] - .02, [(turned, 0), (S["wave"], -2)], .1, .1),
        (S["soft"], 129.0, S["soft"] - .1, app + .02, [(0, 3)], .15, .1),
        (S["lit"], 99.30, app - .05, S["lit"] - .01, [(app, 11), (S["lit"] - .2, 13)], .05, .02),
        (S["lit"], 99.30, S["lit"] - .02, tap + .05, [(0, 0), (tap - .4, -1)], .01, .1),
        (tap, 135.0, tap - .05, dare - .02, [(0, 1)], .06, .05),
        (S["floor"], 110.0, dare - .04, S["catch"] - .01, [(0, -1), (S["swing"], 1)], .03, .03),
        (S["catch"], 112.0, S["catch"] - .02, S["yank"] - .02, [(0, 5)], .02, .05),
        (S["yank"], 100.0, S["yank"] - .04, S["touch"] - .02, [(0, 0)], .02, .06),
        (S["touch"], 129.0, S["touch"] - .06, S["click"] - .01, [(0, 3)], .06, .02),
        (S["click"], 118.0, S["click"] - .02, pep + .1, [(0, 6)], .02, .1),
        (S["lever"], 56.0, pep, S["dead"] + .02, [(pep, -5), (S["lever"], 1), (S["stop"], -2)], .1, .1),
        (S["dead"], 95.2, S["dead"] - .05, doom + .1, [(0, 8)], .05, .2),
        (doom, 17.0, doom - .1, end - .95, [(doom, 1), (S["turns"], 3)], .2, .15),
        (end, 99.30, end - 1.05, end, [(end - 1.05, 9), (end - .2, 12)], .12, .01),
    ])]
    return dict(length=C["out"], effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-14, drone=0, fx_lowpass=9500, fx_peak=.44, fx_duck=.35, beds=[], wind=lambda t: 0.0, fire=False)
