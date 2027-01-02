import json
import logging
from contextlib import asynccontextmanager
from typing import Annotated, Literal
from uuid import UUID

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import StreamingResponse
from pydantic import AfterValidator, BaseModel, Field

from kubelore import db, practice
from kubelore.assistant import respond
from kubelore.embeddings import model
from kubelore.secrets import hide_secrets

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


@app.exception_handler(RequestValidationError)
async def refuse(_: Request, __: RequestValidationError):
    """FastAPI would send the whole message back, and fails at that when it holds half an emoji."""
    return Response(status_code=422)


# Whose chats these are. The website fills this in after checking who someone is, and only the website can reach
# this API. It's "local" when there's no login.
Owner = Annotated[str, Header(alias="X-Owner", pattern=r"^(local|github:[0-9]{1,20})$")]


# Postgres can't store this character, which can slip in when someone copies from a terminal
Text = Annotated[str, AfterValidator(lambda text: text.replace("\0", ""))]


class Question(BaseModel):
    question: Text = Field(min_length=1, max_length=8000)
    thread_id: str = Field(min_length=1, max_length=64)


class Feedback(BaseModel):
    answer_id: UUID
    score: Literal[0, 1] | None = None
    comment: Text = Field(default="", max_length=2000)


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
def chat(body: Question, owner: Owner):
    def events():
        try:
            for event in respond(body.question, body.thread_id, owner):
                yield f"data: {json.dumps(event)}\n\n"
        except Exception as error:  # noqa: BLE001 (people must always get a reply)
            # Only the kind of error: details could hold what someone pasted.
            logger.error("Couldn't answer: %s", type(error).__name__)
            yield f"data: {json.dumps({'type': 'error'})}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream")


@app.post("/feedback", status_code=204)
def feedback(body: Feedback, owner: Owner):
    if not db.rate(str(body.answer_id), body.score, hide_secrets(body.comment.strip())[0], owner):
        raise HTTPException(404)


@app.get("/chats")
def list_chats(owner: Owner, words: Annotated[Text, Query(max_length=100)] = ""):
    return db.chats(owner, words.strip())


@app.get("/chats/{chat_id}")
def read_chat(chat_id: str, owner: Owner):
    turns = db.turns(chat_id, owner)
    if turns is None:
        raise HTTPException(404)
    return turns


@app.delete("/chats/{chat_id}", status_code=204)
def delete_chat(chat_id: str, owner: Owner):
    if not db.delete_chat(chat_id, owner):
        raise HTTPException(404)


@app.delete("/account", status_code=204)
def delete_account(owner: Owner):
    """An account is only what someone saved here, so nothing is left of it after this."""
    db.delete_everything(owner)


class Attempt(BaseModel):
    answer: Text = Field(min_length=1, max_length=6000)


def find_task(task_id: str) -> dict:
    if task_id not in practice.TASKS:
        raise HTTPException(404)
    return practice.TASKS[task_id]


Task = Annotated[dict, Depends(find_task)]


@app.get("/practice")
def practice_overview(owner: Owner):
    return practice.overview(db.progress(owner))


@app.get("/practice/{task_id}")
def read_task(task: Task, owner: Owner):
    shown = {key: task.get(key, "") for key in ("id", "domain", "title", "minutes", "docs", "task", "starter")}
    return {**shown, "answer": db.last_attempt(task["id"], owner)}


@app.post("/practice/{task_id}")
def mark_task(task: Task, body: Attempt, owner: Owner):
    result = practice.mark(task, body.answer)
    db.save_attempt(task["id"], body.answer, result["passed"], owner)
    return {**result, "next": practice.overview(db.progress(owner))["next"]}


@app.get("/practice/{task_id}/solution")
def read_solution(task: Task, _: Owner):
    return {"solution": task["solution"]}
