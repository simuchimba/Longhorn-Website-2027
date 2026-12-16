from django import template
from django.utils.safestring import mark_safe

register = template.Library()


@register.filter
def commas(value):
    return f"{value:,}"


@register.filter
def unlocalize(value):
    """SVG coordinates need a plain decimal point in every language."""
    return mark_safe(f"{float(value):g}")
