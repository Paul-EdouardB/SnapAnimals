# Animals Gallery

A web app to upload photos of animals and automatically generate a fact sheet using AI (species, lifestyle, diet, behavior, population).

## Stack

- **Frontend**: React + Vite
- **Backend**: FastAPI (Python)
- **AI**: Google Gemini Vision (`google-genai`)
- **Database**: SQLite via SQLAlchemy
- **Image storage**: local (`uploads/`)

## Installation

### Prerequisites

- Python 3.11+
- Node.js 18+
- [uv](https://docs.astral.sh/uv/) (Python package manager)
- A Google Gemini API key → [aistudio.google.com](https://aistudio.google.com)

### 1. Clone the repo

```bash
git clone <repo-url>
cd animals
```

### 2. Set up the API key

```bash
cp .env.example .env
```

Open `.env` and fill in your key:

```
GEMINI_API_KEY=your_api_key
```

### 3. Start the backend

```bash
uv sync
uv run uvicorn src.animals.main:app --reload
```

The backend runs on `http://localhost:8000`.
The `animals.db` database and `uploads/` folder are created automatically.

### 4. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`.

## Usage

- **Add a photo**: `+` button at the bottom right → pick an image, optionally fill in the name and location
- **View fact sheet**: click any photo in the gallery
- **Zoom**: pinch/spread on trackpad (or scroll) to resize the grid — zooming in past the maximum on a photo opens its fact sheet directly
- **Delete**: trash icon on each photo
