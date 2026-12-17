import os
import secrets
import sqlite3
from datetime import date
from pathlib import Path

import click
from flask import Flask, g, render_template, request, session
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__)
app.config.update(
    DATABASE=Path(app.instance_path) / "booking.sqlite",
    SECRET_KEY=os.environ.get("BOOKING_SECRET_KEY") or secrets.token_hex(32),
    SESSION_COOKIE_SAMESITE="Lax",
)

HOTEL_DETAILS = {
    "Wave": ("Wave", "volna", "Island", "Lagoon bungalows"),
    "Lighthouse": ("Lighthouse", "mayak", "Seaside", "Coastal hotel"),
    "North": ("North", "sever", "Forest", "Cabin in the pines"),
}


@app.get("/")
@app.get("/trips")
def frontend():
    username = None
    if "user_id" in session:
        user = db().execute("SELECT username FROM Users WHERE id = ?", (session["user_id"],)).fetchone()
        if user:
            username = user["username"]
        else:
            session.clear()
    return render_template("index.html", page=request.path, username=username, hotels=HOTEL_DETAILS)


def db():
    if "db" not in g:
        g.db = sqlite3.connect(app.config["DATABASE"])
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")

        g.db.create_function(
            "verify_password", 2, check_password_hash
        )

    return g.db


@app.teardown_appcontext
def close_db(error):
    connection = g.pop("db", None)
    if connection is not None:
        connection.close()


@app.cli.command("init-db")
def init_db():
    """Create the database tables."""
    Path(app.config["DATABASE"]).parent.mkdir(parents=True, exist_ok=True)
    db().executescript(Path(__file__).with_name("schema.sql").read_text())
    click.echo("Database ready.")


@app.cli.command("create-user")
@click.argument("username")
@click.password_option()
def create_user(username, password):
    """Create an account for the booking service."""
    username = username.strip()
    if not username or not password:
        raise click.ClickException("Enter a username and password.")
    connection = db()
    with connection:
        cursor = connection.execute(
            "INSERT INTO Users (username, password_hash) VALUES (?, ?) ON CONFLICT(username) DO NOTHING",
            (username, generate_password_hash(password)),
        )
        if not cursor.rowcount:
            raise click.ClickException("That username is already in use.")
    click.echo("Account created.")


def json_fields():
    body = request.get_json(silent=True)
    return body if isinstance(body, dict) else {}


@app.post("/api/login")
def login():
    fields = json_fields()
    username = fields.get("username")
    password = fields.get("password")

    if not isinstance(username, str) or not isinstance(password, str):
        return {"error": "Enter your username and password."}, 400

    sql = """
        SELECT * FROM Users
        WHERE verify_password(password_hash, ?)
        AND username = ?
    """

    user = db().execute(sql, (password, username)).fetchone()

    if user is None:
        return {"error": "Incorrect username or password."}, 401

    session.clear()
    session["user_id"] = user["id"]

    return {"username": user["username"]}


@app.post("/api/logout")
def logout():
    session.clear()
    return "", 204


@app.get("/api/hotels")
def hotels():
    return {"hotels": list(HOTEL_DETAILS)}


@app.route("/api/bookings", methods=["GET", "POST"])
def bookings():
    user_id = session.get("user_id")
    if user_id is None:
        return {"error": "Please sign in."}, 401

    if request.method == "POST":
        return create_booking(user_id)

    sql = """
        SELECT id, hotel, hotel AS hotel_name, check_in, check_out
        FROM Bookings WHERE user_id = ?
    """
    params = [user_id]

    hotel = request.args.get("hotel")
    if hotel:
        sql += " AND hotel LIKE ?"
        params.append(f"%{hotel}%")

    rows = db().execute(sql + " ORDER BY id", params)
    return {"bookings": [dict(row) for row in rows]}


def create_booking(user_id):
    fields = json_fields()
    hotel = fields.get("hotel")
    if not isinstance(hotel, str) or hotel not in HOTEL_DETAILS:
        return {"error": "Choose a hotel from the list."}, 400
    try:
        check_in = date.fromisoformat(fields["check_in"])
        check_out = date.fromisoformat(fields["check_out"])
    except (KeyError, TypeError, ValueError):
        return {"error": "Enter check-in and check-out dates in YYYY-MM-DD format."}, 400
    if check_out <= check_in:
        return {"error": "Check-out must be after check-in."}, 400
    connection = db()
    with connection:
        cursor = connection.execute(
            "INSERT INTO Bookings (user_id, hotel, check_in, check_out) VALUES (?, ?, ?, ?)",
            (user_id, hotel, check_in.isoformat(), check_out.isoformat()),
        )
    return {"id": cursor.lastrowid}, 201
