# Asistente local

Proceso Python que conversa con un modelo gratis de Ollama. Los libros salen de la API. El hilo de la conversacion se guarda en MySQL y el proceso no arranca sin `DB_HOST`.

## Archivos

| Archivo | Para que mirarlo |
| --- | --- |
| `app/main.py` | Entrada HTTP, `POST /v1/chat` |
| `app/orchestrator.py` | Bucle: el modelo habla o llama a una herramienta |
| `app/prompt.py` | Instrucciones y las dos herramientas |
| `app/ollama_model.py` | Cliente del modelo local |
| `app/catalog.py` | Llamadas a NestJS con el JWT del usuario |
| `app/conversation.py` | Ultimos turnos de cada conversacion |
| `app/grounding.py` | Marca una fecha que no vino de la API |

## Arranque en local

1. Instala [Ollama](https://ollama.com) y descarga el modelo, una sola vez:

```bash
ollama pull qwen2.5:3b
```

2. En esta carpeta, con la misma base que la API (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`):

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

3. Arranca la API con `ASSISTANT_URL=http://127.0.0.1:8000`.

Con Docker, `docker compose up` levanta `ollama` y `assistant`. La primera vez, en otra terminal:

```bash
docker compose run --rm ollama-pull
```

Eso descarga Qwen2.5 3B, unos 2 GB. No pide clave ni de pago.
