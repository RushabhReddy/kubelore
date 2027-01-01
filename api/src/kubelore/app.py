import json
import logging
from contextlib import asynccontextmanager
from typing import Literal
from uuid import UUID

from fastapi import FastAPI, HTTPException, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from kubelore import db
from kubelore.assistant import respond
from kubelore.embeddings import model

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.pool.open(wait=True, timeout=60)
    db.prepare()
    model()
    yield
    db.pool.close()


app = FastAPI(title="Kubelore", lifespan=lifespan)


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=8000)
    thread_id: str = Field(min_length=1, max_length=64)


class Feedback(BaseModel):
    answer_id: UUID
    score: Literal[0, 1] | None = None
    comment: str = Field(default="", max_length=2000)


@app.get("/health")
def health():
    """Is the process running? Kubernetes restarts the container if not."""
    return {"status": "ok"}


@app.get("/ready")
def ready(response: Response):
    """Can it answer questions? Kubernetes sends no visitors here until it can."""
    if db.is_ready():
        return {"status": "ready"}
    response.status_code = 503
    return {"status": "not ready"}


@app.post("/chat")
def chat(body: Question):
    def events():
        try:
            for event in respond(body.question, body.thread_id):
                yield f"data: {json.dumps(event)}\n\n"
        except Exception as error:  # noqa: BLE001 (people must always get a reply)
            # Only the kind of error: details could hold what someone pasted.
            logger.error("Couldn't answer: %s", type(error).__name__)
            yield f"data: {json.dumps({'type': 'error'})}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream")


@app.post("/feedback", status_code=204)
def feedback(body: Feedback):
    if not db.rate(str(body.answer_id), body.score, body.comment.strip()):
        raise HTTPException(404)
