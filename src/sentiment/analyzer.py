"""VADER-based sentiment scoring for headlines."""

from __future__ import annotations

from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

_analyzer: SentimentIntensityAnalyzer | None = None


def _get_analyzer() -> SentimentIntensityAnalyzer:
    global _analyzer
    if _analyzer is None:
        _analyzer = SentimentIntensityAnalyzer()
    return _analyzer


def score_text(text: str) -> tuple[float, str]:
    """Return (compound_score, label) where label is positive/neutral/negative."""
    if not text or not text.strip():
        return 0.0, "neutral"
    scores = _get_analyzer().polarity_scores(text)
    compound = float(scores["compound"])
    if compound >= 0.05:
        label = "positive"
    elif compound <= -0.05:
        label = "negative"
    else:
        label = "neutral"
    return compound, label
