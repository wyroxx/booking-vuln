FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN useradd --system --create-home booking && mkdir instance && chown booking instance
COPY app.py schema.sql ./
COPY templates/ templates/
COPY static/ static/
USER booking
EXPOSE 8000
CMD ["sh", "-c", "flask --app app init-db && exec gunicorn --bind 0.0.0.0:8000 --workers 1 --threads 4 app:app"]
