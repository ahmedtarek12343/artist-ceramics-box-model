"""Put the Pompeii Short together: the same composer as the Hal film (scripts/hal_comp.py), with this film's takes.

    python scripts/pompeii_comp.py <frames dir> <out.mp4> [--sheet sheet.jpg] [--crf n]

<frames dir> holds day/, city/, dawn/ and night/ (####.png, from blender/arms/v4_stills.py)."""
import os, sys

sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "blender", "pompeii")]
import hal_comp as K
import shots

K.T, K.C = shots.T, shots.C
K.SHOTS = [(k, s, a, b) for k, (s, a, b) in shots.SHOTS.items()]
K.CH = K.chunks()
K.MIX = os.path.join(shots.ROOT, "public", "audio", "pompeii", "mix.wav")
if __name__ == "__main__":
    K.main()
