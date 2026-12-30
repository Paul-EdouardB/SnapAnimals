import os
import uuid
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import create_engine, Column, Integer, String, DateTime, func
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from google import genai
import google.genai.types as types

load_dotenv()

# --- Dossier uploads ---
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

# --- Base de données SQLite ---
engine = create_engine("sqlite:///animals.db")
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


class Animal(Base):
    __tablename__ = "animals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, default="")
    location = Column(String, default="")
    image_path = Column(String)
    summary = Column(String)
    created_at = Column(DateTime, server_default=func.now())


Base.metadata.create_all(engine)

# --- App FastAPI ---
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], vertexai=False)


# --- Routes ---

@app.post("/animals")
async def upload_animal(
    image: UploadFile = File(...),
    name: str = Form(""),
    location: str = Form(""),
):
    # Sauvegarde de l'image
    ext = image.filename.rsplit(".", 1)[-1] if "." in image.filename else "jpg"
    filename = f"{uuid.uuid4()}.{ext}"
    image_bytes = await image.read()
    (UPLOAD_DIR / filename).write_bytes(image_bytes)

    # Prompt Gemini Vision
    context = ""
    if name:
        context += f"Nom donné : {name}. "
    if location:
        context += f"Lieu : {location}. "

    prompt = (
        f"{context}\n\n"
        "Reply in two parts:\n"
        "Line 1: only the short common name of the animal in English (e.g. Labrador, Red Fox, Blue Tit)\n\n"
        "Then, a fact sheet with exactly this format (each title on its own line, followed by content on the next line):\n\n"
        "Species and scientific name:\n[content]\n\n"
        "Lifestyle and habitat:\n[content]\n\n"
        "Diet:\n[content]\n\n"
        "Behavior:\n[content]\n\n"
        "Estimated population:\n[content]\n\n"
        "No markdown symbols (* # -). Do not hallucinate: if you are not sure about something, leave it out."
    )

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=image.content_type),
            prompt,
        ],
    )

    lines = response.text.strip().split("\n", 1)
    gemini_name = lines[0].strip()
    summary = lines[1].strip() if len(lines) > 1 else ""

    # Si l'utilisateur n'a pas renseigné le nom, on utilise celui de Gemini
    final_name = name if name else gemini_name

    # Sauvegarde en base
    db = SessionLocal()
    animal = Animal(name=final_name, location=location, image_path=filename, summary=summary)
    db.add(animal)
    db.commit()
    db.refresh(animal)
    db.close()

    return {
        "id": animal.id,
        "name": animal.name,
        "location": animal.location,
        "image_path": animal.image_path,
        "summary": animal.summary,
    }


@app.get("/animals")
def get_animals():
    db = SessionLocal()
    animals = db.query(Animal).order_by(Animal.created_at.desc()).all()
    db.close()
    return [
        {
            "id": a.id,
            "name": a.name,
            "location": a.location,
            "image_path": a.image_path,
        }
        for a in animals
    ]


@app.delete("/animals/{animal_id}")
def delete_animal(animal_id: int):
    db = SessionLocal()
    animal = db.query(Animal).filter(Animal.id == animal_id).first()
    if not animal:
        db.close()
        raise HTTPException(status_code=404, detail="Animal non trouvé")
    # Supprime le fichier image
    image_file = UPLOAD_DIR / animal.image_path
    if image_file.exists():
        image_file.unlink()
    db.delete(animal)
    db.commit()
    db.close()
    return {"ok": True}


@app.get("/animals/{animal_id}")
def get_animal(animal_id: int):
    db = SessionLocal()
    animal = db.query(Animal).filter(Animal.id == animal_id).first()
    db.close()
    if not animal:
        raise HTTPException(status_code=404, detail="Animal non trouvé")
    return {
        "id": animal.id,
        "name": animal.name,
        "location": animal.location,
        "image_path": animal.image_path,
        "summary": animal.summary,
    }
