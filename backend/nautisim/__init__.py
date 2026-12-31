"""nautiSIM preliminary Flask backend."""

from flask import Flask

from .api import bp


def create_app(config=None):
    app = Flask(__name__)
    app.config.update(config or {})
    app.register_blueprint(bp)
    return app
