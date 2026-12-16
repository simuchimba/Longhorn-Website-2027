import json
from pathlib import Path

from django import template
from django.utils.html import format_html
from django.utils.safestring import mark_safe

register = template.Library()
ICONS = json.loads((Path(__file__).parent.parent / "icons.json").read_text(encoding="utf-8"))


@register.simple_tag
def icon(name, size=20):
    body = mark_safe(ICONS.get(name, ICONS["layers"]))  # Our own file, never user input.
    return format_html(
        '<svg width="{0}" height="{0}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
        'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{1}</svg>',
        size, body,
    )  # fmt: skip


@register.simple_tag(takes_context=True)
def query(context, page):
    """Keeps the current search and filter when moving between result pages."""
    params = context["request"].GET.copy()
    params["page"] = page
    return params.urlencode()
