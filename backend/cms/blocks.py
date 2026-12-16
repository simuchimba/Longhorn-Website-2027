"""The sections a page can be built from.

Each entry describes the form shown in the page builder. The website draws each type in
src/components/blocks.tsx. Adding a type needs an entry in both places.
"""

import re
import uuid

import nh3

ICONS = [
    "shield-check", "layers", "briefcase", "trending-up", "landmark", "building-2",
    "graduation-cap", "heart-pulse", "globe", "circle-check", "chart-column", "compass", "users",
    "phone", "mail", "map-pin", "file-text", "coins", "sprout", "calendar", "handshake", "star",
]  # fmt: skip


def f(name, label, type="text", **extra):
    return {"name": name, "label": label, "type": type, **extra}


EYEBROW = f("eyebrow", "Small text above the heading")
HEADING = f("heading", "Heading", "textarea", rows=2)
TEXT = f("text", "Text", "textarea")
BUTTON = [f("button_label", "Button text"), f("button_link", "Button link", "link")]

BLOCKS = {
    "home_hero": {
        "name": "Home banner", "icon": "star", "group": "Banners",
        "about": "Large heading beside a picture",
        "fields": [
            EYEBROW, HEADING, f("highlight", "Last word, in red"), TEXT, *BUTTON,
            f("link_label", "Second link text"), f("link", "Second link", "link"),
            f("image", "Picture", "image", help="Leave empty for the standard city picture."),
            f("caption", "Label on the picture"),
            f("card_line", "Card, first line"), f("card_strong", "Card, second line"),
            f("card_note", "Card, small note"), f("image_note", "Text at the foot of the picture"),
            f("proof_title", "Reassurance heading"), f("proof_text", "Reassurance text"),
        ],
    },
    "cta": {
        "name": "Call to action", "icon": "compass", "group": "Banners",
        "about": "A red band with one clear next step",
        "fields": [HEADING, TEXT, *BUTTON],
    },
    "text_panel": {
        "name": "Text with side panel", "icon": "file-text", "group": "Text",
        "about": "Your main text, with a highlighted panel beside it",
        "fields": [
            f("heading", "Heading", "textarea", rows=2), f("body", "Text", "rich"),
            f("checks", "Ticked list", "lines"), *BUTTON,
            f("new_tab", "Open the button in a new tab", "toggle"), f("note", "Note", "textarea"),
            f("panel_heading", "Panel heading", "textarea", rows=2), f("panel_body", "Panel text", "rich"),
            f("panel_checks", "Panel ticked list", "lines"),
            f("panel_link_label", "Panel link text"), f("panel_link", "Panel link", "link"),
        ],
    },
    "rich_text": {
        "name": "Text", "icon": "file-text", "group": "Text", "about": "Headings, paragraphs and lists",
        "fields": [f("body", "Text", "rich")],
    },
    "quote": {
        "name": "Quote", "icon": "handshake", "group": "Text",
        "about": "Words from a client or leader",
        "fields": [f("quote", "Quote", "textarea"), f("name", "Name"), f("role", "Role"),
                   f("image", "Photo", "image")],
    },
    "image": {
        "name": "Picture", "icon": "layers", "group": "Pictures", "about": "One wide picture",
        "fields": [f("image", "Picture", "image"), f("caption", "Caption")],
    },
    "image_text": {
        "name": "Picture and text", "icon": "layers", "group": "Pictures",
        "about": "A picture on one side, text on the other",
        "fields": [f("image", "Picture", "image"),
                   f("side", "Picture position", "select", options=[["left", "Left"], ["right", "Right"]]),
                   HEADING, f("body", "Text", "rich"), *BUTTON],
    },
    "gallery": {
        "name": "Gallery", "icon": "layers", "group": "Pictures", "about": "A grid of pictures",
        "fields": [f("heading", "Heading"),
                   f("items", "Pictures", "items", item="Picture",
                     fields=[f("image", "Picture", "image"), f("caption", "Caption")])],
    },
    "video": {
        "name": "YouTube video", "icon": "globe", "group": "Pictures", "about": "Plays on the page",
        "fields": [f("heading", "Heading"), f("url", "YouTube address"), f("caption", "Caption")],
    },
    "trust_strip": {
        "name": "Highlights strip", "icon": "shield-check", "group": "Lists",
        "about": "Up to four short facts in a row",
        "fields": [f("items", "Highlights", "items", item="Highlight", max=4,
                     fields=[f("icon", "Icon", "icon"), f("line", "First line"), f("strong", "Second line")])],
    },
    "stats_band": {
        "name": "Numbers", "icon": "chart-column", "group": "Lists", "about": "A message with key figures",
        "fields": [EYEBROW, HEADING, TEXT, f("link_label", "Link text"), f("link", "Link", "link"),
                   f("items", "Numbers", "items", item="Number", max=3,
                     fields=[f("value", "Number"), f("suffix", "Sign after it, such as +"), f("label", "Label")])],
    },
    "cards": {
        "name": "Cards", "icon": "layers", "group": "Lists", "about": "Short points in a grid",
        "fields": [EYEBROW, HEADING,
                   f("items", "Cards", "items", item="Card",
                     fields=[f("icon", "Icon", "icon"), f("title", "Title"), TEXT,
                             f("link_label", "Link text"), f("link", "Link", "link")])],
    },
    "steps": {
        "name": "Steps", "icon": "compass", "group": "Lists", "about": "Numbered steps in order",
        "fields": [f("items", "Steps", "items", item="Step", fields=[f("title", "Title"), TEXT])],
    },
    "guide": {
        "name": "Message with steps card", "icon": "compass", "group": "Lists",
        "about": "An invitation beside a short list of steps",
        "fields": [EYEBROW, HEADING, TEXT, *BUTTON, f("card_heading", "Card heading", "textarea", rows=2),
                   f("steps", "Steps", "lines"), f("link_label", "Card link text"), f("link", "Card link", "link")],
    },
    "portal_cards": {
        "name": "Choice panels", "icon": "users", "group": "Lists", "about": "Panels that each lead somewhere",
        "fields": [f("items", "Panels", "items", item="Panel",
                     fields=[EYEBROW, f("title", "Title"), TEXT, *BUTTON]), f("note", "Note", "textarea")],
    },
    "solutions": {
        "name": "Services", "icon": "briefcase", "group": "From your content", "source": "services",
        "about": "Every service, kept up to date",
        "fields": [EYEBROW, HEADING, TEXT, f("link_label", "Link text"), f("link", "Link", "link"),
                   f("compact", "Show short lines only", "toggle")],
    },
    "funds": {
        "name": "Funds", "icon": "landmark", "group": "From your content", "source": "funds",
        "about": "Every Unit Trust fund", "fields": [EYEBROW, HEADING],
    },
    "fund_compare": {
        "name": "Fund comparison", "icon": "chart-column", "group": "From your content", "source": "funds",
        "about": "Visitors compare published fund terms side by side",
        "fields": [HEADING, f("note", "Note", "textarea")],
    },
    "team": {
        "name": "Team", "icon": "users", "group": "From your content", "source": "team",
        "about": "Your people, by group", "fields": [],
    },
    "faqs": {
        "name": "Questions and answers", "icon": "circle-check", "group": "From your content",
        "source": "faqs", "about": "Your FAQs, with search", "fields": [EYEBROW, HEADING],
    },
    "branches": {
        "name": "Branches", "icon": "map-pin", "group": "From your content", "source": "branches",
        "about": "Addresses, beside a contact panel",
        "fields": [HEADING, f("panel_heading", "Panel heading", "textarea", rows=2),
                   f("panel_text", "Panel text", "textarea")],
    },
    "jobs": {
        "name": "Job openings", "icon": "briefcase", "group": "From your content", "source": "jobs",
        "about": "Every role that is open now",
        "fields": [EYEBROW, HEADING, f("empty_heading", "Heading when there are none"),
                   f("empty_text", "Text when there are none", "textarea")],
    },
    "articles": {
        "name": "Articles", "icon": "file-text", "group": "From your content", "source": "articles",
        "about": "Your latest insights",
        "fields": [EYEBROW, HEADING,
                   f("limit", "How many", "select", options=[["3", "3"], ["6", "6"], ["all", "All"]]),
                   f("empty_heading", "Heading when there are none"),
                   f("empty_text", "Text when there are none", "textarea")],
    },
    "documents": {
        "name": "Documents", "icon": "file-text", "group": "From your content", "source": "documents",
        "about": "Files to download",
        "fields": [HEADING, f("empty_text", "Text when there are none", "textarea")],
    },
    "enquiry_form": {
        "name": "Enquiry form", "icon": "mail", "group": "Tools", "about": "Messages arrive in Enquiries",
        "fields": [HEADING, TEXT, f("topics", "Topics to choose from", "lines")],
    },
    "calculator": {
        "name": "Earnings calculator", "icon": "coins", "group": "Tools",
        "about": "The investment calculator", "fields": [],
    },
}  # fmt: skip

PAGE_FIELDS = {
    "show_intro": "toggle",
    "eyebrow": "text",
    "heading": "text",
    "intro": "textarea",
    "seo_title": "text",
    "seo_description": "textarea",
    "share_image": "image",
}
MAX_BLOCKS, MAX_ITEMS = 60, 60


def clean_html(html):
    return nh3.clean(
        str(html or "")[:100_000],
        tags={"p", "br", "strong", "em", "a", "ul", "ol", "li", "h2", "h3", "blockquote"},
        attributes={"a": {"href"}},
        url_schemes={"http", "https", "mailto", "tel"},
    )


def clean_link(value):
    """Tidies what people type ("about", "www.x.com", "me@x.com") and drops unsafe addresses."""
    value = str(value or "").strip()[:500]
    if not value or re.match(r"(https?://|mailto:|tel:|#)", value, re.I):
        return value
    if value.startswith("/"):
        return value if not re.match(r"/[/\\]", value) else ""
    if ":" in value or "\\" in value:
        return ""
    if re.fullmatch(r"[^\s@/]+@[^\s@/]+\.\w+", value):
        return f"mailto:{value}"
    if re.match(r"(www\.|[\w-]+\.(com|co|org|net|gov|zm))", value, re.I):
        return f"https://{value}"
    return f"/{value}"


def clean_value(field, value):
    kind = field["type"]
    if kind == "rich":
        return clean_html(value)
    if kind == "link":
        return clean_link(value)
    if kind == "toggle":
        return value is True
    if kind == "image":
        return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else None
    if kind == "icon":
        return value if value in ICONS else ICONS[0]
    if kind == "select":
        options = [o[0] for o in field["options"]]
        return value if value in options else options[0]
    if kind == "lines":
        values = value if isinstance(value, list) else []
        return [str(v).strip()[:400] for v in values[:MAX_ITEMS] if str(v).strip()]
    if kind == "items":
        values = value if isinstance(value, list) else []
        limit = field.get("max", MAX_ITEMS)
        return [
            {s["name"]: clean_value(s, v.get(s["name"])) for s in field["fields"]}
            for v in values[:limit]
            if isinstance(v, dict)
        ]
    return str(value if value is not None else "")[: 4000 if kind == "textarea" else 400]


def clean_content(data):
    data = data if isinstance(data, dict) else {}
    result = {name: clean_value({"type": t}, data.get(name)) for name, t in PAGE_FIELDS.items()}
    result["blocks"], seen = [], set()
    blocks = data.get("blocks")
    for raw in (blocks if isinstance(blocks, list) else [])[:MAX_BLOCKS]:
        if not isinstance(raw, dict) or raw.get("type") not in BLOCKS:
            continue
        key = str(raw.get("id") or "")
        if not re.fullmatch(r"[\w-]{4,40}", key) or key in seen:
            key = uuid.uuid4().hex[:10]
        seen.add(key)
        spec = BLOCKS[raw["type"]]
        values = {s["name"]: clean_value(s, raw.get(s["name"])) for s in spec["fields"]}
        result["blocks"].append(
            {"id": key, "type": raw["type"], "hidden": raw.get("hidden") is True, **values}
        )
    return result


def image_ids(content):
    """Every media id used in a page, including inside lists."""
    found = set()
    if not content:
        return found
    if content.get("share_image"):
        found.add(content["share_image"])
    for block in content.get("blocks", []):
        for spec in BLOCKS.get(block.get("type"), {"fields": []})["fields"]:
            value = block.get(spec["name"])
            if spec["type"] == "image" and value:
                found.add(value)
            elif spec["type"] == "items":
                names = [s["name"] for s in spec["fields"] if s["type"] == "image"]
                found |= {i[n] for i in value or [] for n in names if i.get(n)}
    return found
