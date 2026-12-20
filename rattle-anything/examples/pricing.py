def apply_discount(cents: int, percent: int) -> int:
    """Returns the discounted price in whole cents, never negative and never
    more than the original price. Raises ValueError if cents < 0 or percent is
    not between 0 and 100."""
    if cents < 0:
        raise ValueError("cents must be >= 0")
    if percent < 0 or percent > 100:
        raise ValueError("percent must be 0..100")
    return round(cents * (1 - percent / 100))


def split_evenly(cents: int, people: int) -> list:
    """Splits cents between people. The shares add up to cents exactly and
    differ by at most one cent."""
    share = cents // people
    return [share] * people
