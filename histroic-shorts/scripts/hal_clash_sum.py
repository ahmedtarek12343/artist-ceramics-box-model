# Sum up clash_check logs by pair of parts: python scripts/hal_clash_sum.py <log> [<log> ...]
import re, collections, sys
for n in sys.argv[1:]:
    d = collections.defaultdict(list)
    for l in open(n):
        if "total" in l or "TELEPORT" in l:
            print(n, l.strip())
        m = re.match(r"(SET)?CLASH (\d+): (.*)", l)
        for pr in re.findall(r"(\S+/\S+?):(\d+)", m.group(3)) if m else ():
            d[pr[0]].append((int(m.group(2)), int(pr[1])))
    for k, v in sorted(d.items(), key=lambda t: -len(t[1]))[:24]:
        print(f"{len(v):4d} {k}  {min(x[0] for x in v)}-{max(x[0] for x in v)}  deepest {max(x[1] for x in v)}")
