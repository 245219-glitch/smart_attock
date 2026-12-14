"""timeutil.py - clock helpers (minutes since midnight <-> text)."""


def to_minutes(text):
    """'09:30' -> 570. Raises ValueError for anything else."""
    if not isinstance(text, str) or ":" not in text:
        raise ValueError("bad time")
    h, m = text.strip().split(":")[:2]
    h, m = int(h), int(m)
    if not (0 <= h <= 23 and 0 <= m <= 59):
        raise ValueError("bad time")
    return h * 60 + m


def to_clock(minutes):
    """570 -> '9:30 AM'; values past midnight get '(+1 day)'."""
    minutes = int(round(minutes))
    day, rest = divmod(minutes, 1440)
    h, m = divmod(rest, 60)
    text = f"{h % 12 or 12}:{m:02d} {'AM' if h < 12 else 'PM'}"
    return text + (" (+1 day)" if day >= 1 else "")


def plural(n, word):
    return f"{n} {word}{'' if n == 1 else 's'}"
