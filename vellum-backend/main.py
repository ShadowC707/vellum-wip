import random
from typing import List, Optional
from pydantic import BaseModel
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

# Додай цей блок, якщо його ще немає:
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Дозволяє підключення з будь-якого IP
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class MusicSymbol(BaseModel):
    id: str
    type: str
    stepOffset: int
    duration: str
    lyric: Optional[str] = None
    accidental: Optional[str] = None

class Measure(BaseModel):
    id: str
    timeSignature: str
    symbols: List[MusicSymbol]

class Row(BaseModel):
    id: str
    measures: List[Measure]

class Score(BaseModel):
    title: str
    composer: Optional[str] = None
    date: Optional[str] = None
    rows: List[Row]

@app.post("/recognize")
async def recognize(data: dict):
    pitches = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"]
    durations = ["q", "h", "8"]
    return {
        "pitch": random.choice(pitches),
        "duration": random.choice(durations),
        "confidence": 0.95
    }

@app.post("/notes")
async def save_note(score: Score):
    # stub: return the score as if it was saved
    return {
        "status": "success",
        "note_id": "fake-uuid-123",
        "data": score
    }

if __name__ == "__main__":
    import uvicorn
    # Зміни "127.0.0.1" або "localhost" на "0.0.0.0"
    uvicorn.run(app, host="0.0.0.0", port=8000)