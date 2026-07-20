"""MySQL INSERT ... ON DUPLICATE KEY UPDATE helpers."""

from __future__ import annotations

from typing import Any, Iterable, Sequence

from sqlalchemy.dialects.mysql import insert


def mysql_upsert(
    session,
    model: Any,
    records: Sequence[dict[str, Any]],
    update_cols: Iterable[str],
) -> None:
    """Bulk upsert rows; unique/primary key conflicts update update_cols."""
    if not records:
        return
    stmt = insert(model).values(list(records))
    stmt = stmt.on_duplicate_key_update(
        **{col: stmt.inserted[col] for col in update_cols}
    )
    session.execute(stmt)
