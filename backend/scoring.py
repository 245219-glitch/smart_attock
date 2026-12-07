# scoring.py - how much a place is "worth" to the visitor.
# This is the single hook where the trained model will plug in later:
# replace score_place() with a call to your model (it gets the place, the
# interests, and the context of the request) and nothing else has to change.

def score_place(place, interests, context=None):
    """Rule-based baseline: 1 point per place + 2 for every matching interest."""
    matches = [t for t in place["tags"] if t in interests]
    return 1 + 2 * len(matches)
