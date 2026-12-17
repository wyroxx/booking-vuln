# StayUnsafe

StayUnsafe is a hotel booking app built with Flask and SQLite. Choose a hotel and travel dates, then open **My bookings** to see your stays. Type part of a hotel name to filter your bookings as you type. Clear the search field to see them all again.

## Run with Docker

```sh
docker compose up --build --wait -d
```

Open [StayUnsafe](http://127.0.0.1:8080). Sign in with an existing account. On a fresh installation, create your first account and enter a password when prompted.

```sh
docker compose exec web flask --app app create-user yourname
```

The service initializes the database at startup. The named volume `booking-data` keeps accounts and bookings across container rebuilds. Run `docker compose down` to stop the service. To use another port, set `BOOKING_PORT` when starting Compose, for example `BOOKING_PORT=8081 docker compose up -d`.

## Run locally

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
flask --app app init-db
flask --app app create-user yourname
flask --app app run
```

Open [the local app](http://127.0.0.1:5000). Local development uses `instance/booking.sqlite`. Run `create-user` once per new account. To keep sessions valid across server restarts, set a persistent `BOOKING_SECRET_KEY` in the server environment.

## API

Send request bodies as JSON. After signing in, include the session cookie with booking requests. Use the hotel identifiers returned by `GET /api/hotels` when creating bookings.

| Method and path | Description |
| --- | --- |
| `POST /api/login` | Sign in with `username` and `password`. |
| `POST /api/logout` | End the current session. |
| `GET /api/hotels` | List available hotel identifiers. |
| `GET /api/bookings` | List the signed-in user's bookings. The optional `hotel` parameter matches any part of the English hotel name, ignoring case. Each booking includes its English display name in `hotel_name`. |
| `POST /api/bookings` | Create a booking with `hotel`, `check_in`, and `check_out`. Dates use YYYY-MM-DD. Check-out must be after check-in. |
