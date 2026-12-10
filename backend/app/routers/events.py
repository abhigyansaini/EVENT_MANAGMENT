"""Organizer-side event routes. Every route is scoped to the logged-in org."""

from typing import Annotated

from fastapi import APIRouter, File, UploadFile, status
from sqlalchemy import select

from app.deps import CurrentOrg, DbSession, OwnedEvent
from app.models import Event
from app.page_config import PageConfig, get_page_config
from app.schemas import EventCreate, EventOut
from app.slugs import unique_event_slug
from app.uploads import save_image

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("", response_model=list[EventOut])
def list_my_events(org: CurrentOrg, db: DbSession):
    return db.scalars(
        select(Event).where(Event.org_id == org.id).order_by(Event.event_date.desc())
    ).all()


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(body: EventCreate, org: CurrentOrg, db: DbSession):
    event = Event(
        **body.model_dump(),
        org_id=org.id,  # always taken from the token, never from the request body
        slug=unique_event_slug(db, body.name),
        page_config={},
        form_schema=[],
    )
    db.add(event)
    db.commit()
    return event


@router.get("/{event_id}", response_model=EventOut)
def get_event(event: OwnedEvent):
    return event


@router.get("/{event_id}/page", response_model=PageConfig)
def get_event_page(event: OwnedEvent):
    return get_page_config(event)


@router.put("/{event_id}/page", response_model=PageConfig)
def save_event_page(body: PageConfig, event: OwnedEvent, db: DbSession):
    event.page_config = body.model_dump()
    db.commit()
    return body


@router.post("/uploads/image")
def upload_image(org: CurrentOrg, file: Annotated[UploadFile, File()]):
    """Upload a banner/logo/section image; returns its URL to store on the event."""
    return {"url": save_image(file)}


# TODO next: PUT /{event_id}, form builder, ticket categories,
# publish/unpublish/close, participants list, CSV export, stats.
