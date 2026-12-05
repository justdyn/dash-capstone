"""Semester label → sort key. Unparsable labels return 0."""

import re

_LABEL = re.compile(r"^(Ganjil|Genap)\s+(\d{4})/\d{4}$")


def semester_key(label: str | None) -> int:
    if not label:
        return 0
    match = _LABEL.match(label.strip())
    if not match:
        return 0
    term = 1 if match.group(1) == "Ganjil" else 2
    return int(match.group(2)) * 10 + term


def semesters_after(label: str, count: int) -> list[str]:
    key = semester_key(label)
    if not key:
        return []
    year, term = divmod(key, 10)
    result = []
    for _ in range(count):
        if term == 2:
            year, term = year + 1, 1
        else:
            term = 2
        name = "Ganjil" if term == 1 else "Genap"
        result.append(f"{name} {year:04d}/{year + 1:04d}")
    return result


def study_semester(label: str | None, angkatan: int | None) -> int | None:
    if angkatan is None or label is None:
        return None
    m = _LABEL.match(str(label).strip())
    if not m:
        return None
    start_year = int(m.group(2))
    term = 1 if m.group(1) == "Ganjil" else 2
    n = 2 * (start_year - angkatan) + term
    # ponytail: leave / Genap start is wrong; replace when prodi stores semester ke-n.
    return n if n >= 1 else None


def angkatan_if_valid(nim: str | None) -> int | None:
    """2000 + NIM[2:4] only when the NIM is 8 digits and the year is 2015–2035."""
    if not nim or len(nim) != 8 or not nim.isdigit():
        return None
    year = 2000 + int(nim[2:4])
    if 2015 <= year <= 2035:
        return year
    return None
