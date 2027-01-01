"""Cue frames for "Which Spider-Man Could Beat Doctor Doom?" (script/spidervsdoom.json). Every line's start is a cue; word cues are the beats."""
IDS = ["hook", "unfair", "regular", "field", "black", "ko", "loud", "yell", "cosmic", "hulk", "finally", "stolen", "except", "blew", "end"]
WORDS = dict(  # cue name: (line, word, which one of them)
    versus=("hook", "versus"), doctor=("hook", "doctor"), doomw=("hook", "doom"),
    unfairw=("unfair", "unfair"), depends=("unfair", "depends"), which=("unfair", "which"), spiderman=("unfair", "spiderman"),
    beat=("regular", "beat"), guy=("regular", "guy"), worked=("regular", "worked"), galactus=("regular", "galactus"),
    cant=("field", "can't"), through=("field", "through"), dooms=("field", "doom's"), force=("field", "force"),
    puts=("black", "puts"), blackw=("black", "black"), suit=("black", "suit"),
    knocks=("ko", "knocks"), outw=("ko", "out"), suit2=("ko", "suit"), gets=("ko", "gets"), without=("ko", "without"),
    hates=("loud", "hates"), loudw=("loud", "loud"), noise=("loud", "noise"),
    just=("yell", "just"), yells=("yell", "yells"), own=("yell", "own"), name=("yell", "name"), shout=("yell", "doom", 1),
    goes=("cosmic", "goes"), cosmicw=("cosmic", "cosmic"),
    time=("hulk", "time"), punch=("hulk", "punch"), put=("hulk", "put"), hulkw=("hulk", "hulk"), orbit=("hulk", "orbit"),
    like=("finally", "like"), fin=("finally", "finally"),
    stole=("stolen", "stolen"), power=("stolen", "power"), before=("stolen", "before"), silver=("stolen", "silver"), surfer=("stolen", "surfer"), andfrom=("stolen", "and"), galactus2=("stolen", "galactus"),
    tried=("except", "tried"), onsp=("except", "spiderman"), once=("except", "once"),
    machine=("blew", "machine"), blewup=("blew", "blew"), facew=("blew", "face"),
    wins=("end", "wins"), its=("end", "it's"), even=("end", "even"), close=("end", "close"))


def cues(w, st, L, FPS, x):
    C = {i: st(i) for i in IDS}
    C.update({k: w(*v) for k, v in WORDS.items()})
    C["out"] = round(L["end"]["end"] * FPS) + 2  # the last word runs into the first again
    return C


def audio(C, FPS):
    """Recorded sounds only: every effect is built from parts of public-domain recordings (earshot, script/spidervsdoom-sfx.json), one for each thing that happens in the picture, on the frame
    it happens (the beats of blender/doomspidey/vshots.py by way of src/data/spidervsdoom.rock.json), and no two alike. A sound whose loudest moment comes late starts that much before its beat.
    The car's alarm honks with its lamps and stops dead on the shout. Space has no sound at all.
    Music: one groove from the first frame to the last (Kevin MacLeod, incompetech.com, CC BY 4.0), cut only where the track itself starts a bar. The bars are counted back from the last frame,
    so the film's last bar is the one that leads into the bar at frame 0 in the track itself. The full band on the hook, the thin part where everything stops and the facts come, the band back in
    as the fight gets worse. MUSIC=implosion (the default: the owner picked it, December 31, 2026) or MUSIC=aces in front of scripts/make_audio.py."""
    import json, os
    R = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "data", "spidervsdoom.rock.json")))
    b, cut_ = R["b"], {k: v[0] for k, v in R["cuts"].items()}
    s = lambda f: f / FPS
    effects = [
        # the fight in the snow
        ("beam_street", 0, .75, -.2), ("web_a", 12, .5, .1), ("snow_land", cut_["h2"] + 1, .4, -.2), ("web_b", b["jab"] - 2, .5, -.1), ("web_c", b["jab"] + 5, .5, -.1), ("web_d", b["jab"] + 12, .55, -.1), ("web_pull", b["jab"] + 15, .4, -.2),
        ("circle_on", b["palm"] - 4, .45, .2), ("palm_blast", b["palm"] + 2, .7, 0), ("snow_slide", b["slide"] - 1, .6, -.2),
        # which Spider-Man
        ("three_a", b["which"] + 1, .3, -.3), ("three_b", b["which"] + 11, .3, 0), ("three_c", b["which"] + 24, .3, .3),
        # the guy who worked for Galactus
        ("staff_swings", b["staff"] - 6, .45, .2), ("punch_a", b["beatup"] - 2, .6, .1), ("staff_drops", b["beatup"] + 4, .32, .2), ("punch_b", b["beatup"] + 8, .6, .1), ("punch_c", b["beatup"] + 15, .75, .1),
        ("fire_out", b["gone"] - 3, .4, .2), ("firelord_falls", b["gone"] + 7, .5, .3), ("giant_leans", b["looks"] - 12, .5, 0),
        # the force field
        *[(f"ham_{i + 1}", b["hammer"] + 6 * i - 1, .44 + .05 * i, (.22, -.04)[i % 2]) for i in range(5)], ("flick", b["flick"], .6, 0),
        # the black suit
        ("ooze", b["ooze"] - 5, .45, -.2), ("field_breaks", b["smash"], .85, .1), ("trap_shuts", b["catch"] - 5, .55, -.1), ("blast_close", b["blast"] - 1, .8, 0), ("column_up", b["blast"], .5, -.1), ("flat_snow", b["flat"], .6, -.3),
        ("iron_step_a", cut_["k2"] + 6, .4, -.2), ("iron_step_b", cut_["k2"] + 17, .42, 0), ("suit_rises", b["rise"] - 3, .45, -.2), ("suit_stretch", b["swing"] - 5, .45, -.1), ("mask_punch", b["swing"], .85, .1), ("car_crash", b["crash"] - 1, .85, .3),
        *[(f"honk_{i}", R["on"] + 10 * i - 1, (.36, .36, .26, .24, .22, .22, .24, .24, .26, .28)[i], .4) for i in range(10) if R["on"] + 10 * i + 5 <= R["dark"]],
        ("suit_squirms", cut_["l2"] + 3, .4, -.2), ("shout_wave", b["yell"], .9, 0), ("lamps_burst", R["dark"] - 2, .6, .4), ("suit_off", b["off"] - 2, .5, -.1),
        # cosmic
        ("cosmic_on", b["stars"] - 5, .5, 0), ("hulk_roars", cut_["hk1"] + 2, .55, .2), ("uppercut", b["upper"], .95, .1), ("twinkle", cut_["hk3"] - 3, .3, .2), ("light_on_doom", b["flare"] - 5, .35, 0), ("circle_big", cut_["fn2"], .45, 0),
        # what he stole before
        ("pound_1", cut_["s1"] + 2, .4, .2), ("pound_2", cut_["s1"] + 7, .42, .2), ("machine_on", C["stole"] + 5, .5, 0), ("drain_surfer", b["drain"] - 19, .5, .1), ("cape_board", b["board"] - 4, .35, 0),
        ("drain_big", b["eaten"] - 16, .6, 0),
        # once on Spider-Man
        ("knuckle_a", b["tap"], .4, .2), ("knuckle_b", b["tap"] + 6, .42, .2), ("lever", b["pull"] - 4, .6, -.2), ("glass_cracks", b["crack"] - 4, .5, .2), ("glass_cracks_more", b["crack"] + 2, .45, .2),
        ("machine_blows", b["bang"], 1.0, .1), ("doom_lands", b["bang"] + 14, .5, -.2), ("pipe_clank", b["clank"], .6, -.1),
        # and it starts again
        ("two_beams", cut_["z1"] + 7, .6, 0), ("fists_meet", b["meet"], .8, 0),
        # the words that act (scripts/live_words.py): only where a word hits something, and quiet. The other acting words fall on a sound that is there already (BEAT UP, PUNCH, LOUD NOISE), and in space there is none
        ("t_plate", C["doomw"] + 1, .4, 0), ("t_tip", C["unfairw"] + 3, .34, .1), ("t_count_1", cut_["r1"] + 1, .3, 0), ("t_count_2", cut_["b1"] + 1, .3, 0), ("t_count_3", cut_["c1"] + 1, .3, 0), ("t_drip", C["blackw"] - 3, .32, 0),
        ("t_out", C["outw"] + 7, .34, .1), ("t_doom", C["shout"] + 1, .7, 0), ("t_skate", C["silver"] - 2, .32, -.2), ("t_giant", C["galactus2"] + 2, .5, 0), ("t_letters", C["blewup"] + 19, .4, 0), ("t_wins", C["wins"] + 2, .5, 0),
    ]
    if os.environ.get("SHOTS") == "wshots":  # (the fourth version, blender/doomspidey/wshots.py: other places, other blows, so other sounds; script/spidervsdoom4-sfx.json. So far its opening.)
        b = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "data", "spidervsdoom4.rock.json")))["b"]
        effects = [
            ("w_kick_mask", b["kick"] - 1, .85, 0), ("w_sign_hit", b["sign"] - 1, .75, .15), ("w_letter_1", b["o1"] - 1, .45, .1), ("w_letter_2", b["o2"] - 1, .48, .2), ("w_letter_3", b["m"] - 1, .5, .1), ("w_roof_land", b["land"], .7, .1),
            ("w_soles", b["lands"] - 1, .28, -.25), ("w_bolt_creaks", b["bonk"] - 19, .32, .1), ("w_letter_bonk", b["bonk"] - 1, .8, .1),
            ("w_field_up", b["burst"], .6, .15), ("circle_on", b["burst"] + 2, .4, .1), ("w_blast", b["blast"] - 1, .8, 0),
            ("w_cloth_falls", 119, .34, 0), ("w_glint_a", b["black"] - 1, .3, -.15), ("w_glint_b", b["cosmic"] - 1, .3, -.15), ("web_a", b["thwip"] - 1, .55, .1),
            ("w_fire_ray", b["fire"] - 3, .55, .1), ("w_push_off", b["leap"] - 4, .3, -.2), ("w_kick_chest", b["beat"] - 1, .85, .1), ("w_wall", b["wall"], .9, .05), ("w_bricks", b["wall"] + 16, .32, .05), ("giant_leans", b["looks"] - 12, .5, 0),
            ("w_ball_land", b["ring"] - 1, .7, 0), ("w_palms_squeak", b["stuck"] - 2, .26, -.1), ("w_flick", b["flick"], .65, 0), ("w_tank", b["tank"], .85, -.25)]
        if "c3" in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "data", "spidervsdoom4.rock.json")))["cuts"]:  # (the pictures after the opening: UPTO in wshots.py)
            effects += [("ooze", b["ooze"], .5, -.1), ("suit_stretch", b["wake"] - 1, .55, -.1), ("w_jumps_out", b["jump"] - 1, .6, -.1), ("w_smash", b["smash"] - 1, .85, .05), ("circle_on", b["smash"] + 4, .35, .1), ("w_blast", b["punch"] - 1, .75, .1),
                        ("w_skylight", b["sky"] - 1, .85, -.2), ("doom_lands", b["sky"] + 12, .35, .15), ("suit_rises", b["rise"], .5, -.2), ("w_drop", b["drip"] - 1, .5, .1)]
    end = s(C["out"])
    # A track is (file, seconds a bar, where bar 0 starts in the file, dB, [(film second, the bar of the track that starts there), ...]); a part runs until the next one starts.
    # Measured in the tracks themselves (lessons.md, "Music: one groove"): "Aces High" is thin from bar 28 to 38, fullest from 40 to 47, 47 is a big fill and 48 starts the groove again;
    # "Basic Implosion" has phrases of eight bars, the last bar of each drops, and it is thin from 40 to 47.
    aces, impl = 240 / 102, 240 / 95
    # Each runs in ONE piece from frame 0 to the end (the owner on the first mix with the voice, December 31, 2026: "the bg music is so off". It was three pieces with a stop, and its thin bars lay from second 4 to 17, 21 to 30 dB under the voice:
    # no music for 13 seconds). With this voice "Aces High" is 16 bars to the hundredth, so it loops without a seam, and its fill (47) leads into "DOOM!"; "Basic Implosion" is 14.9, its drop (55) lies under "just yells his own name" and the band is back on "cosmic".
    MUSIC = {"aces": ("../spidermandoom/aces-high.mp3", aces, .021, 40), "implosion": ("../spidermandoom/basic-implosion.mp3", impl, .022, 48)}
    f_, bar, first, q = MUSIC[os.environ.get("MUSIC", "implosion")]
    score = [(f_, [(0, first + q * bar - .004, 0, end, [(0, 0)], .004, .008)])]
    return dict(length=C["out"], effects=effects, section=lambda t: (0, None, 0), score=score, music_db=-15.5, music_duck=0, score_af="highpass=f=70,lowshelf=f=260:g=-7:width_type=q:width=0.6,highshelf=f=5000:g=2", drone=0, fx_lowpass=9500,
                fx_peak=.44, fx_duck=.35, beds=[], wind=lambda t: 0.0, fire=False)
