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
    Music: one groove that runs through (MUSIC below), Kevin MacLeod, incompetech.com, CC BY 4.0. It is cut only on its own bar lines where the story turns, thins out at the finger snap, and its last
    bar leads into frame 0. It never stops in the middle (the owner heard that as the video stopping). Why, and the level: "Music: one groove" in lessons.md."""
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
        ("cape_falls", b["fall"], .45, -.2), ("dd_lands", b["floor"] - 1, .65, -.2), ("dd_lands_oof", b["floor"], .4, -.2),
        ("dd_comes_down", b["catch"] - 3, .5, -.1), ("stick_caught", b["catch"], .7, .05),
        ("heels", b["catch"] + 5, .4, -.25), ("dd_pulls", b["catch"] + 4, .5, -.15), ("stick_goes", b["yank"] - 4, .5, .1), ("dd_gasps", b["yank"] + 2, .5, -.1), ("stick_lands", b["yank"] + 25, .35, -.6),
        ("two_fingers", b["touch"] - 1, .5, 0), ("dd_oh", b["touch"] + 5, .5, -.1), ("sight_in", b["clear"] - 3, .4, 0), ("dd_laughs", b["clear"] + 8, .55, 0),
        ("no_watch", b["click"] - 11, .45, .1), ("snap_off", b["click"], .7, .2), ("city_off", b["click"] + 2, .5, 0), ("eyes_cost", b["click"] + 5, .55, -.1), ("dd_groans", b["click"] + 13, .5, -.15),
        # the workshop
        ("lever_sticks", b["lever"] - 10, .45, -.1), ("pep_heaves", b["lever"] - 5, .5, -.1), ("lever_goes", b["lever"] + 3, .6, 0), ("lever_sparks", b["lever"] + 5, .35, .15), ("hoop_runs", b["lever"] + 8, .35, .2),
        ("eyes_on", b["eyes"], .45, 0), ("suit_sits_up", b["eyes"] + 3, .45, .05), ("hello_a", b["hi"] + 6, .4, .1), ("hello_b", b["hi"] + 11, .4, .1), ("pep_gasps", b["hi"] + 17, .5, -.15),
        ("chrome_step_a", b["usb"] - 1, .28, .35), ("chrome_step_b", b["stop"] - 1, .28, .2), ("usb_out", b["wrong"] - 17, .35, .1), ("usb_wrong", b["wrong"], .55, 0), ("usb_in", b["plug"] - 1, .6, 0),
        ("runs_down", b["dead"] - 3, .5, 0), ("suit_slumps", b["slump"] + 5, .5, 0),
        # the last night
        ("nick_laughs", b["slump"] + 30, .45, .2), ("dez_gasps", b["hush"] + 2, .45, -.2), ("sleeve", b["tug"], .4, -.1), ("jaw_again", b["jaw"], .5, .1), ("thumb_down", b["press"], .45, 0),
    ]
    S = {k: s(v) for k, v in b.items() if not isinstance(v, list)}
    end, click = s(C["out"]), S["click"]
    # The music (the owner, December 29, 2026, on 17 short cuts of one horror track: "the music is not fitting at all ... it doesn't match with the video"): ONE groove with a tune, a bar's first beat on
    # frame 0, cut only where the track itself starts a bar. Daredevil's finger snap cuts the full band off; the last bar of the film is the one that leads into frame 0 in the track itself. A track is
    # (file, seconds a bar, where bar 0 starts in the file, dB, [(film second, bar of the track that starts there), ...]); a part runs until the next one starts.
    aces, impl, dist = 240 / 102, 240 / 95, 240 / 176
    MUSIC = {
        "district": ("district-four.mp3", dist, .027, -11.5, [(0, 128), (10 * dist, 104), (click, 80 - (end - 2 * dist - click) / dist), (end - 2 * dist, 126)]),
        "implosion": ("basic-implosion.mp3", impl, .022, -12, [(0, 0), (4 * impl, 32), (6 * impl, 16), (click, 48 - (end - click) / impl)]),
        "aces": ("aces-high.mp3", aces, .021, -12, [(0, 0), (2 * aces, 4), (4 * aces, 20), (6 * aces, 16), (click, 32 - (end - 4 * aces - click) / aces), (end - 4 * aces, 56)]),
    }
    f_, bar, first, loud, parts = MUSIC[os.environ.get("MUSIC", "district")]
    cut = lambda t: t - .006 if t else 0  # a hair before the beat, so the whole attack is on the new side
    score = [(f_, [(t, first + n * bar - (0 if t else .004), cut(t), cut(u) + .004 if u < end else end, [(0, 0)], .004, .008) for (t, n), (u, _) in zip(parts, parts[1:] + [(end, 0)])])]
    return dict(length=C["out"], effects=effects, section=lambda t: (0, None, 0), score=score, music_db=loud, score_af="highpass=f=70,lowshelf=f=260:g=-7:width_type=q:width=0.6,highshelf=f=5000:g=2", drone=0, fx_lowpass=9500, fx_peak=.44, fx_duck=.35, beds=[], wind=lambda t: 0.0, fire=False)
