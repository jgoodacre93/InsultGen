# Insult Generator

A self-hosted insult generator with battle mode. No external API keys required.

## Quick Start (Self-Hosted)

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/)

### Setup

```bash
cp .env.example .env

docker compose up -d
```

Open http://localhost:3000

### Updating
```bash
docker compose pull && docker compose up -d
```

## Development

### Prerequisites
- [Bun](https://bun.sh/)

### Local Development

```bash
bun install

cd backend && bun run dev
```

The app will be available at http://localhost:3000

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/insults/random` | Get a random insult |
| POST | `/insults/generate` | Generate a custom insult |
| GET | `/insults/favorites` | List favorites |
| POST | `/insults/favorites` | Add to favorites |
| DELETE | `/insults/favorites` | Remove from favorites |
| POST | `/insults/battle/start` | Start a battle |
| POST | `/insults/battle/submit` | Submit insult |
| GET | `/insults/battle/:id` | Get battle status |
