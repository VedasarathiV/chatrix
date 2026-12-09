from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.db.session import get_pool

router = APIRouter(prefix="/memory", tags=["memory"])


class MemoryCreate(BaseModel):
    category: Literal["preferences", "weak_topic", "goal", "context"] = "context"
    key: str = Field(..., min_length=1, max_length=120)
    value: str = Field(..., min_length=1, max_length=1000)


class MemoryUpdate(BaseModel):
    value: str = Field(..., min_length=1, max_length=1000)


@router.get("")
async def list_memory(user: dict = Depends(get_current_user)):
    pool = get_pool()
    rows = await pool.fetch(
        """
        SELECT id::text AS id, category, key, value, updated_at
        FROM memory_records
        WHERE user_id = $1::uuid
        ORDER BY updated_at DESC
        """,
        user["id"],
    )
    return [dict(r) for r in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_memory(payload: MemoryCreate, user: dict = Depends(get_current_user)):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        INSERT INTO memory_records (user_id, category, key, value)
        VALUES ($1::uuid, $2, $3, $4)
        RETURNING id::text AS id, category, key, value, updated_at
        """,
        user["id"],
        payload.category,
        payload.key.strip(),
        payload.value.strip(),
    )
    return dict(row)


@router.patch("/{memory_id}")
async def update_memory(memory_id: str, payload: MemoryUpdate, user: dict = Depends(get_current_user)):
    pool = get_pool()
    row = await pool.fetchrow(
        """
        UPDATE memory_records
        SET value = $3, updated_at = NOW()
        WHERE id = $1::uuid AND user_id = $2::uuid
        RETURNING id::text AS id, category, key, value, updated_at
        """,
        memory_id,
        user["id"],
        payload.value.strip(),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Memory record not found.")
    return dict(row)


@router.delete("/{memory_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_memory(memory_id: str, user: dict = Depends(get_current_user)):
    pool = get_pool()
    res = await pool.execute(
        "DELETE FROM memory_records WHERE id = $1::uuid AND user_id = $2::uuid",
        memory_id,
        user["id"],
    )
    if res.endswith("0"):
        raise HTTPException(status_code=404, detail="Memory record not found.")

