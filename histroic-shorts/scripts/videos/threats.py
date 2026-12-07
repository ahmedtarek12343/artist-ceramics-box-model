"""Cue frames and sound for "Which Avengers could actually hurt Doctor Doom?"."""


def cues(wf, st, L, FPS, x):
    return dict(
        anyone=wf("hook", "anyone"), hurt=wf("hook", "hurt"), doom=wf("hook", "doom"), three=wf("hook", "three"),
        thor=st("thor") - 3, thorW=wf("thor", "thor"), last=wf("thor", "last"), throw=wf("thor", "throw"), axe=wf("thor", "axe"), ended=wf("thor", "ended"),
        sentry=st("sentry") - 3, strongest=wf("sentry", "strongest"), thunderbolts=wf("sentry", "thunderbolts"), sentryW=wf("sentry", "sentry"), whole=wf("sentry", "whole"), himself=wf("sentry", "himself"),
        void=st("void") - 3, dark=wf("void", "dark"), swallowed=wf("void", "swallowed"), york=wf("void", "york"), shadow=wf("void", "shadow"),
        shang=st("shang") - 3, wild=wf("shang", "wild"), shangW=wf("shang", "shangchi"), rings=wf("shang", "rings"), signal=wf("shang", "signal"),
        endL=st("end") - 3, taking=wf("end", "taking"), thorE=wf("end", "thor"), sentryE=wf("end", "sentry"), ringsE=wf("end", "rings"),
        end=round(x["total"] * FPS),
    )


def audio(C, FPS):
    S = {k: v / FPS for k, v in C.items()}
    effects = [  # one sound per big story beat, no whooshes
        ("blast", 0, .55, 0.0),
        ("thunder", C["three"], .45, 0.0),
        ("thunder", C["thorW"], .55, -0.3),
        ("clash", C["ended"], .6, 0.0),
        ("burst", C["himself"], .6, 0.0),
        ("swell", C["swallowed"] - 20, .45, 0.0, dict(dur=.7)),
        ("ping", C["shangW"], .35, 0.3),
        ("laser", C["signal"], .4, 0.0, dict(dur=.9)),
        ("stamp", C["thorE"], .35, -0.4),
        ("stamp", C["sentryE"], .35, 0.0),
        ("stamp", C["ringsE"], .4, 0.4),
    ]

    def section(t):
        if t < S["thor"]: return (0.75, "drive", 0.5)
        if t < S["sentry"]: return (0.9, "drive", 0.45)
        if t < S["void"]: return (1.0, "drive", 0.4)
        if t < S["shang"]: return (0.3, None, 0.7)
        if t < S["endL"]: return (0.8, "drive", 0.45)
        return (0.6, None, 0.6)

    pads = [
        ([38, 45, 50], 0, S["thor"], 800, .1, .3),
        ([41, 48, 53], S["thor"], S["sentry"] - S["thor"], 1000, .2, .26),
        ([43, 50, 55], S["sentry"], S["void"] - S["sentry"], 1100, .2, .26),
        ([34, 41, 46], S["void"], S["shang"] - S["void"], 600, .3, .32),
        ([36, 43, 48], S["shang"], S["endL"] - S["shang"], 900, .2, .28),
        ([38, 45, 50, 53], S["endL"], S["end"] - S["endL"], 700, .3, .3),
    ]
    return dict(effects=effects, section=section, pads=pads, growls=[(C["dark"], C["shang"])], bpm=104, fx_lowpass=6500, fx_peak=.6)
