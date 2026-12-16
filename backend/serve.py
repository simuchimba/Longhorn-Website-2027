"""Runs the dashboard for a live server: python serve.py"""

import os

from waitress import serve

from config.wsgi import application

if __name__ == "__main__":
    serve(application, host=os.getenv("HOST", "127.0.0.1"), port=int(os.getenv("PORT", "8000")), threads=8)
