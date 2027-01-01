"""Every gateway route has to be reachable through the web app, which is all that self-hosting publishes."""

import re
from pathlib import Path

from apps.api_gateway.main import app

WEB_API = Path(__file__).parents[2] / "apps/web/src/app/api"
METHOD = re.compile(r"(?:function|const|as)\s+(GET|POST|PUT|PATCH|DELETE)\b")


def _web_routes() -> dict[tuple[str, ...], set[str]]:
    return {
        file.parent.relative_to(WEB_API).parts: set(METHOD.findall(file.read_text()))
        for file in WEB_API.rglob("route.ts")
    }


def _rank(web: tuple[str, ...], path: tuple[str, ...]) -> tuple[int, ...] | None:
    """How Next ranks a handler for a path: exact segments first, [param] next, [...path] last."""
    rank = []
    for index, segment in enumerate(web):
        if segment.startswith("[..."):
            return (*rank, 2)
        if index >= len(path):
            return None
        if segment == path[index]:
            rank.append(0)
        elif segment.startswith("["):
            rank.append(1)
        else:
            return None
    return tuple(rank) if len(web) == len(path) else None


def test_every_gateway_route_has_a_web_handler_for_its_method():
    web_routes = _web_routes()
    missing = []
    for path, methods in app.openapi()["paths"].items():
        if not path.startswith("/api/"):
            continue
        segments = tuple(path.removeprefix("/api/").split("/"))
        ranked = {web: rank for web in web_routes if (rank := _rank(web, segments)) is not None}
        handler = min(ranked, key=ranked.__getitem__, default=None)
        for method in map(str.upper, methods):
            if handler is None or method not in web_routes[handler]:
                missing.append(f"{method} {path}")

    assert missing == []
