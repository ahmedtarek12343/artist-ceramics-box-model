"""Cue frames and sound for "Could Spider-Man appear in Avengers: Doomsday?"."""


def cues(wf, st, L, FPS, x):
    return dict(end=round(x["total"] * FPS))
