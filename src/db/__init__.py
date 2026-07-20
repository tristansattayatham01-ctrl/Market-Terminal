"""Database engine, session factory, and schema bootstrap (MySQL)."""

from __future__ import annotations

from contextlib import contextmanager
from typing import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from src.config import get_settings

Base = declarative_base()

_engine = None
_SessionLocal = None


def get_engine():
    global _engine, _SessionLocal
    if _engine is None:
        settings = get_settings()
        _engine = create_engine(
            settings["database_url"],
            pool_pre_ping=True,
            future=True,
        )
        _SessionLocal = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
    return _engine


def get_session_factory() -> sessionmaker:
    get_engine()
    assert _SessionLocal is not None
    return _SessionLocal


@contextmanager
def session_scope() -> Iterator[Session]:
    factory = get_session_factory()
    session = factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def init_db() -> None:
    """Create all ORM tables and helpful indexes."""
    from src.db import models  # noqa: F401

    engine = get_engine()
    Base.metadata.create_all(bind=engine)

    # MySQL has no CREATE INDEX IF NOT EXISTS — check information_schema first
    index_defs = (
        ("ix_prices_ticker_date", "stock_prices", "(ticker, trade_date)"),
        ("ix_news_ticker_published", "news_articles", "(ticker, published_at)"),
    )
    with engine.begin() as conn:
        for name, table, cols in index_defs:
            exists = conn.execute(
                text(
                    """
                    SELECT 1 FROM information_schema.statistics
                    WHERE table_schema = DATABASE()
                      AND table_name = :table
                      AND index_name = :name
                    LIMIT 1
                    """
                ),
                {"table": table, "name": name},
            ).scalar()
            if not exists:
                conn.execute(text(f"CREATE INDEX {name} ON {table} {cols}"))
