# Where the letters of the hotel's sign are (the shot list and the set both ask): five of them, one over the other, metres.
WORD = "ROOMS"  # from the top down
SIGN = dict(x=0.95, y=4.60, z0=0.86, step=1.16, h=1.02)  # the middle of the letters, and the foot of the lowest
LZ = [SIGN["z0"] + SIGN["h"] / 2 + SIGN["step"] * (len(WORD) - 1 - i) for i in range(len(WORD))]  # how high the middle of each letter is
