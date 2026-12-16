"""Prepares the dashboard on this computer. Safe to run again: it never overwrites your content."""

import getpass
import os
import secrets
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ENV, SITE_ENV = HERE / ".env", HERE.parent / ".env"


def read_env(path):
    from dotenv import dotenv_values

    return dict(dotenv_values(path)) if path.exists() else {}


def add_missing(path, values):
    """Adds lines that are not there yet and leaves everything else untouched."""
    have = read_env(path)
    missing = {k: v for k, v in values.items() if not have.get(k)}
    if missing:
        old = path.read_text(encoding="utf-8") if path.exists() else ""
        old = old + "\n" if old and not old.endswith("\n") else old
        path.write_text(old + "".join(f"{k}={v}\n" for k, v in missing.items()), encoding="utf-8")


def quote(value):
    return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"


def connect(env, database):
    import psycopg

    return psycopg.connect(
        host=env["DB_HOST"], port=env["DB_PORT"], user=env["DB_USER"], password=env["DB_PASSWORD"],
        dbname=database, autocommit=True, connect_timeout=8,
    )  # fmt: skip


def ask(text, default):
    return input(f"{text} [{default}]: ").strip() or default


def configure():
    import psycopg

    env = read_env(ENV)
    while True:
        if "DB_PASSWORD" not in env:
            print("\nPostgreSQL details. Press Enter to accept the value in brackets.")
            env.update(
                DB_HOST=ask("Server", "localhost"), DB_PORT=ask("Port", "5432"),
                DB_USER=ask("Username", "postgres"), DB_NAME=ask("Database to create", "longhorn_cms"),
                DB_PASSWORD=getpass.getpass("Password (hidden while you type): "),
            )  # fmt: skip
        try:
            connect(env, "postgres").close()
            break
        except psycopg.OperationalError as error:
            print(f"\nCould not connect to PostgreSQL: {str(error).strip()}")
            if ENV.exists() and read_env(ENV).get("DB_PASSWORD") is not None:
                sys.exit("Check the DB_ lines in backend/.env, then run this again.")
            env.pop("DB_PASSWORD")
    from psycopg import sql

    with connect(env, "postgres") as db:
        name = env["DB_NAME"]
        if not db.execute("SELECT 1 FROM pg_database WHERE datname = %s", [name]).fetchone():
            db.execute(sql.SQL("CREATE DATABASE {} ENCODING 'UTF8' TEMPLATE template0").format(sql.Identifier(name)))
            print(f"Created the database {name}.")

    key = env.get("SITE_API_KEY") or secrets.token_urlsafe(32)
    add_missing(ENV, {
        "DEBUG": "1", "SECRET_KEY": secrets.token_urlsafe(50), "SITE_API_KEY": key,
        "DB_HOST": env["DB_HOST"], "DB_PORT": env["DB_PORT"], "DB_USER": env["DB_USER"],
        "DB_NAME": env["DB_NAME"], "DB_PASSWORD": quote(env["DB_PASSWORD"]),
        "FRONTEND_URL": "http://localhost:5173", "BACKEND_URL": "http://localhost:8000",
    })  # fmt: skip
    add_missing(SITE_ENV, {"CMS_URL": "http://127.0.0.1:8000", "CMS_KEY": key})
    if read_env(SITE_ENV).get("CMS_KEY") != key:
        sys.exit("CMS_KEY in the website's .env must match SITE_API_KEY in backend/.env. Fix it and run again.")


def manage(*args):
    subprocess.run([sys.executable, "manage.py", *args], cwd=HERE, check=True)


if __name__ == "__main__":
    os.chdir(HERE)
    (HERE / "staticfiles").mkdir(exist_ok=True)
    configure()
    manage("migrate", "--no-input")
    manage("seed_site")
    print("Copying team and service photos into your media library...")
    manage("copy_photos")
    manage("make_admin")
    print("Setup is finished. Run start.bat in the project folder to open everything.")
