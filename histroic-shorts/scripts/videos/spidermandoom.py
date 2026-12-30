"""Cue frames for "Why Doctor Doom Once Kidnapped the Wrong Spider-Man" (script/spidermandoom.json). Every line's start is a cue; word cues are the beats."""
IDS = ["hook", "flash", "tv", "couch", "leave", "santa", "howout", "laser", "floor", "blind", "four", "brag", "end"]


def cues(w, st, L, FPS, x):
    C = {i: st(i) for i in IDS}
    C.update(knocked=w("hook", "knocked"), spider=w("hook", "spiderman"), wrong=w("hook", "wrong"), guy=w("hook", "guy"),
             peter=w("flash", "peter"), bully=w("flash", "bully"), dressed=w("flash", "dressed"), scare=w("flash", "scare"),
             every=w("tv", "every"), surrender=w("tv", "surrender"), or_=w("tv", "or"), finished=w("tv", "finished"),
             couchw=w("couch", "couch"), watching=w("couch", "watching"), kidnapped=w("couch", "kidnapped"),
             second=w("leave", "second"), thinks=w("leave", "thinks"), leaving=w("leave", "leaving"),
             comes=w("santa", "comes"), chimney=w("santa", "chimney"), santaw=w("santa", "santa"), goes=w("howout", "goes"), how=w("howout", "how'd"), get=w("howout", "get"),
             fingers=w("laser", "fingers"), dodges=w("laser", "dodges"), drops=w("floor", "drops"), floorw=w("floor", "floor"), swings=w("floor", "swings"),
             blinds=w("blind", "blinds"), now=w("blind", "now"), losing=w("blind", "losing"), fantastic=w("four", "fantastic"), show=w("four", "show"), doomw=w("four", "doom"), leaves=w("four", "leaves"),
             everybody=w("brag", "everybody"), did=w("brag", "did"), ran=w("end", "ran"), say=w("end", "say"), won=w("end", "won"))
    C["out"] = round(L["end"]["end"] * FPS) + 2  # the last word runs into the first again
    return C


def audio(C, FPS):
    """Recorded sounds only: the effects are parts of public-domain recordings (earshot, script/spidermandoom-sfx.json), the people are real people without words (assets/sfx-library,
    script/spidermandoom-lib.json, cut by scripts/lib_sfx.py). Each one lies on the frame its thing happens in the picture (the beats of blender/doomspidey/dbeats.py, by way of
    src/data/spidermandoom.rock.json), and no two are alike. A beam is a burst when it is let go and what it burns, never a hum held under a scene.
    A sound starts a little before its beat when its loudest moment comes late in it (the number behind the minus).
    Music: one groove from the first frame to the last (MUSIC below), Kevin MacLeod, incompetech.com, CC BY 4.0: the full band on the fight, only the rhythm on the couch, the full band again from the
    mask on, and its last bar is the one that leads into frame 0 in the track itself."""
    import json, os
    R = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "data", "spidermandoom.rock.json")))
    b, cut_ = R["b"], {k: v[0] for k, v in R["cuts"].items()}
    s = lambda f: f / FPS
    effects = [
        # the street, by night
        ("beam_hook", 0, .7, -.1), ("arc_hook", 0, .4, .1), ("snowman_goes", b["smash"], .7, .1), ("flash_down", b["land"], .5, .15), ("doom_boots", b["land"] + 21, .5, -.15), ("mask_peels", b["lift"] - 1, .5, 0),
        # the bully
        ("flash_laughs", C["flash"] - 1, .5, 0), ("sleeve_throws", b["throw"] - 6, .4, .1), ("snowball", b["splat"], .65, 0), ("books_fall", b["splat"] + 11, .4, .1),
        ("mask_down", b["down"] + 3, .4, 0), ("snow_steps", b["boo"] + 4, .45, .1), ("doom_behind", b["rise"] - 1, .5, -.1),
        # on every screen
        ("screens_on", b["on"], .5, 0), ("gauntlet", b["point"], .45, .1), ("cape_aside", b["aside"] - 6, .4, -.2), ("pound_a", b["aside"] + 10, .35, .2), ("pound_b", b["aside"] + 19, .4, .2), ("pound_c", b["aside"] + 28, .35, .2),
        # the couch
        ("munch_a", C["couch"] + 9, .3, 0), ("munch_b", C["couch"] + 31, .3, 0), ("chest_pat", b["chest"] + 5, .4, 0), ("web_switch", b["click"] - 2, .5, .1), ("screen_off", b["click"] + 1, .45, -.2),
        ("peter_groans", b["fall"] + 5, .5, 0), ("mask_grabbed", b["grab"] - 1, .5, 0),
        # down the chimney
        ("suit_flaps", C["santa"] + 1, .4, -.1), ("rim_snow", b["dive"] + 1, .45, 0), ("hearth_lands", b["out"], .65, 0), ("feet_tada", b["out"] + 7, .4, .1), ("doom_turns", b["turn"], .45, 0),
        # the fight
        *[(f"tip_{i + 1}", b["tip"] + 3 * i - 1, .3 + .03 * i, .15 - .05 * i) for i in range(5)],
        ("five_beams", cut_["g2"] + 6, .65, 0), ("arc_five", cut_["g2"] + 8, .35, .25), ("beams_again", cut_["g3"] + 2, .6, 0), ("wall_burns", b["jump"] + 6, .35, .35),
        ("lever_over", b["lever"] - 5, .6, -.2), ("floor_opens", b["plates"], .65, 0), ("web_up", b["web"], .5, .15), ("kick_iron", b["kick"] - 2, .85, -.1), ("doom_crates", cut_["n1"] - 2, .55, -.25),
        ("palm_lights", b["palm"] - 5, .5, 0), ("blind", cut_["n2"], .65, 0), ("plate_up", C["now"] + 1, .45, .2), ("beam_on_steel", b["beam"], .75, 0), ("arc_plate", b["beam"] + 11, .4, .1),
        # the Four
        ("doors_in", b["door"] - 2, .85, .1), ("door_lies", b["door"] + 8, .5, -.1), ("rock_step", b["door"] + 11, .4, .1), ("fire_meets", b["torch"] + 1, .7, .1), ("doom_goes", b["go"], .65, -.1), ("skylight", b["go"] + 13, .6, .1),
        # who says he did it, and who did
        ("friends_cheer", C["brag"] + 4, .4, 0), ("peter_sighs", b["sigh"] - 7, .5, 0), ("far_flame", C["end"] + 1, .35, .35), ("hands_hips", C["say"] + 6, .35, 0), ("green_comes", C["out"] - 11, .55, -.4),
    ]
    end = s(C["out"])
    # A track is (file, seconds a bar, where bar 0 starts in the file, dB, the bar at frame 0, the last bar of the thin part, the cue the full band comes back on). The bars are counted back from the
    # last frame, so the end always runs into the start; the thin part comes in on a beat (or half a beat) of that same count, as near as it gets to the cut to the couch.
    MUSIC = {
        "aces": ("aces-high.mp3", 240 / 102, .021, -12, 48, 30, "leaving"),
        "implosion": ("basic-implosion.mp3", 240 / 95, .022, -12, 64, 43, "santa"),
    }
    f_, bar, first, loud, start, thin, full = MUSIC[os.environ.get("MUSIC", "aces")]
    n = round((end - s(C[full])) / bar); back = end - n * bar
    couch = back - round((back - s(C["couch"])) / (bar / 8)) * bar / 8
    parts = [(0, start), (couch, thin - (back - couch) / bar), (back, start - n)]
    cut = lambda t: t - .006 if t else 0  # a hair before the beat, so the whole attack is on the new side
    score = [(f_, [(t, first + m * bar - (0 if t else .004), cut(t), cut(u) + .004 if u < end else end, [(0, 0)], .004, .008) for (t, m), (u, _) in zip(parts, parts[1:] + [(end, 0)])])]
    return dict(length=C["out"], effects=effects, section=lambda t: (0, None, 0), score=score, music_db=loud, score_af="highpass=f=70,lowshelf=f=260:g=-7:width_type=q:width=0.6,highshelf=f=5000:g=2", drone=0, fx_lowpass=9500,
                fx_peak=.44, fx_duck=.35, beds=[], wind=lambda t: 0.0, fire=False)
