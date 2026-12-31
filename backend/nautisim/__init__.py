"""nautiSIM preliminary Flask backend."""

import re
import threading

from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException

from .api import InvalidInput, bp
from .sim import World

# Browser pages served from this machine (any port) may call the API.
LOCAL_ORIGIN = re.compile(r"https?://(localhost|127\.0\.0\.1)(:\d+)?")


def create_app(config=None):
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 64 * 1024
    app.config.update(config or {})

    # One world per app, held in memory and lost on restart.
    app.extensions["world"] = World()
    app.extensions["world_lock"] = threading.Lock()
    app.register_blueprint(bp)

    @app.errorhandler(InvalidInput)
    def invalid_input(error):
        return jsonify(error=str(error)), 400

    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify(error=error.description), error.code

    @app.after_request
    def allow_local_origins(response):
        origin = request.headers.get("Origin", "")
        if LOCAL_ORIGIN.fullmatch(origin):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Headers"] = "Content-Type"
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
            response.vary.add("Origin")
        return response

    return app
