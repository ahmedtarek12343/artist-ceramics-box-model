# The Doom Short's marks that more than one script needs (the takes, the composer, the sound): where one take hands over to the next, and
# the beats of the fight. Every one is counted from a cue of the owner's recording, so a new recording moves them all. No bpy here.
JOIN = 4       # frames a take runs past each of its ends, for the mix into the next take
FRAC_AB = 0.20  # the moon and the Earth it turns into: the radius of both, as a part of the picture's width
FRAC_CD = 0.17  # the sun and the Thing's eye it turns into
HALF = 6.75    # half the width of the camera's film, mm (24 mm high, nine by sixteen)


def marks(C):
    push = C["winning"] + 14  # "he was actually winning ..." and then Doom shoves his shield up the beam
    return dict(J_AB=C["then"] + 12, J_BC=C["married"], J_CD=C["thing"], J_DE=C["even"] + 10,
                PUSH=push, HITC=push + 9, SHUT=push + 13, DROP=push + 15)  # ... it lands on Cyclops; Doom's hand shuts; Cyclops falls


def lens(frac, radius, dist):
    """The lens that shows a ball of this radius, this far off, as wide as frac of the picture's width (its radius)."""
    return frac * 2 * HALF * dist / radius
