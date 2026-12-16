"""Builds the JSON the public website reads. Only published content ever leaves this module,
except for a page draft opened with a valid preview token."""

from django.core import signing
from django.utils.html import strip_tags

from .blocks import BLOCKS, image_ids
from .models import (
    Article, Branch, Document, FaqGroup, Fund, Job, Media, MenuItem, Page, Service, SiteSettings,
    TeamMember, lines,
)  # fmt: skip

PREVIEW_SALT, PREVIEW_AGE = "page-preview", 60 * 60 * 12


def preview_token(page):
    return signing.dumps(page.pk, salt=PREVIEW_SALT)


def image(media):
    return media.as_dict() if media else None


def paragraphs(text):
    return [p.strip() for p in text.replace("\r", "").split("\n\n") if p.strip()]


def number(value):
    return None if value is None else format(value.normalize(), "f")


def service_dict(s):
    return {
        "title": s.title, "slug": s.slug, "subtitle": s.subtitle, "heading": s.heading,
        "paragraphs": paragraphs(s.description), "points": lines(s.points), "icon": s.icon,
        "image": image(s.image), "show_funds": s.show_funds,
    }  # fmt: skip


def fund_dict(fund):
    return {
        "name": fund.name, "slug": fund.slug, "icon": fund.icon, "summary": fund.summary,
        "paragraphs": paragraphs(fund.description), "minimum_amount": number(fund.minimum_amount),
        "minimum_period": fund.minimum_period, "risk_profile": fund.risk_profile,
        "management_fee": number(fund.management_fee), "initial_fee": number(fund.initial_fee),
        "withdrawal_fee": number(fund.withdrawal_fee),
        "early_withdrawal_fee": number(fund.early_withdrawal_fee), "valuation": fund.valuation,
        "income": fund.income, "fact_sheet": fund.fact_sheet.url if fund.fact_sheet else None,
    }  # fmt: skip


def article_card(a):
    return {
        "title": a.title, "slug": a.slug, "category": a.category, "excerpt": a.excerpt,
        "cover": image(a.cover), "author": a.author, "date": a.publish_at.isoformat(),
        "minutes": max(1, round(len(strip_tags(a.body).split()) / 200)),
    }  # fmt: skip


def services():
    return [service_dict(s) for s in Service.objects.filter(published=True).select_related("image")]


def funds():
    return [fund_dict(x) for x in Fund.objects.filter(published=True).select_related("fact_sheet")]


def faqs():
    groups = FaqGroup.objects.filter(published=True).prefetch_related("faqs")
    result = [
        {"name": g.name,
         "faqs": [{"question": q.question, "answer": q.answer} for q in g.faqs.all() if q.published]}
        for g in groups
    ]  # fmt: skip
    return [g for g in result if g["faqs"]]


def team():
    groups = {}
    for m in TeamMember.objects.filter(published=True).select_related("photo"):
        groups.setdefault(m.group, []).append(
            {"name": m.name, "designation": m.designation, "photo": image(m.photo), "bio": m.bio}
        )
    return [{"name": name, "people": people} for name, people in groups.items()]


def branches():
    fields = ("name", "address", "phone", "email", "hours", "map_url")
    return list(Branch.objects.filter(published=True).values(*fields))


def documents():
    rows = Document.objects.filter(published=True).select_related("media")
    return [
        {"title": d.title, "category": d.category, "description": d.description,
         "url": d.media.url, "size": d.media.size, "type": d.media.path.rsplit(".", 1)[-1].upper()[:5]}
        for d in rows
    ]  # fmt: skip


def articles():
    return [article_card(a) for a in Article.objects.live().select_related("cover")]


def job_card(j):
    return {
        "title": j.title, "slug": j.slug, "summary": j.summary, "department": j.department,
        "location": j.location, "kind": j.get_kind_display(), "pay": j.pay,
        "closes": j.closing_date.isoformat() if j.closing_date else None,
    }  # fmt: skip


def job_dict(j):
    return {**job_card(j), "description": j.description, "kind_code": j.kind,
            "posted": j.posted_at.isoformat(), "open": j.is_open}  # fmt: skip


def jobs():
    return [job_card(j) for j in Job.objects.open()]


SOURCES = {
    "services": services, "funds": funds, "team": team, "faqs": faqs,
    "branches": branches, "articles": articles, "documents": documents, "jobs": jobs,
}  # fmt: skip


def page_dict(page, content):
    pictures = {m.pk: m.as_dict() for m in Media.objects.filter(pk__in=image_ids(content))}
    blocks = []
    for block in content.get("blocks", []):
        spec = BLOCKS.get(block["type"])
        if not spec or block.get("hidden"):
            continue
        out = {k: v for k, v in block.items() if k != "hidden"}
        for s in spec["fields"]:
            if s["type"] == "image":
                out[s["name"]] = pictures.get(block.get(s["name"]))
            elif s["type"] == "items":
                names = [x["name"] for x in s["fields"] if x["type"] == "image"]
                out[s["name"]] = [
                    {**item, **{n: pictures.get(item.get(n)) for n in names}}
                    for item in block.get(s["name"]) or []
                ]
        if "source" in spec:
            out["data"] = SOURCES[spec["source"]]()
            if block["type"] == "articles" and block.get("limit") != "all":
                out["data"] = out["data"][: int(block.get("limit") or 3)]
        blocks.append(out)
    return {
        "path": page.path,
        "name": page.name,
        **{k: content.get(k) for k in ("show_intro", "eyebrow", "heading", "intro")},
        "seo_title": content.get("seo_title") or page.name,
        "seo_description": content.get("seo_description") or content.get("intro") or "",
        "share_image": pictures.get(content.get("share_image")),
        "blocks": blocks,
    }


def find_page(path, token=None):
    """Returns (page, content), or None when the visitor may not see it."""
    page = Page.objects.filter(path=path).first()
    if not page:
        return None
    if token:
        try:
            if signing.loads(token, salt=PREVIEW_SALT, max_age=PREVIEW_AGE) == page.pk:
                return page, page.working
        except signing.BadSignature:
            pass
    return (page, page.content) if page.content is not None else None


def menu(location):
    items = [i for i in MenuItem.objects.filter(location=location, published=True)]
    return [
        {"label": i.label, "link": i.link,
         "children": [{"label": c.label, "link": c.link} for c in items if c.parent_id == i.pk]}
        for i in items if i.parent_id is None
    ]  # fmt: skip


def site_dict():
    s = SiteSettings.load()
    plain = (
        "tagline", "phone", "email", "client_login_url", "header_button_label", "header_button_link",
        "footer_eyebrow", "footer_heading", "footer_button_label", "footer_button_link",
        "footer_about", "regulator_note", "risk_note", "facebook", "linkedin", "x", "whatsapp",
    )  # fmt: skip
    live = s.announcement_on and s.announcement_text
    return {
        **{name: getattr(s, name) for name in plain},
        "logo": image(s.logo),
        "announcement": {"text": s.announcement_text, "link": s.announcement_link,
                         "label": s.announcement_link_label} if live else None,
        "assistant": {"greeting": s.assistant_greeting, "intro": s.assistant_intro,
                      "suggestions": lines(s.assistant_suggestions)[:4]} if s.assistant_on else None,
        "header": menu("header"),
        "footer": menu("footer"),
        "funds": [{"name": n, "slug": slug}
                  for n, slug in Fund.objects.filter(published=True).values_list("name", "slug")],
    }  # fmt: skip


def public_paths():
    paths = list(Page.objects.filter(content__isnull=False).values_list("path", flat=True))
    paths += [f"/products/{s}" for s in Service.objects.filter(published=True).values_list("slug", flat=True)]
    paths += [f"/funds/{s}" for s in Fund.objects.filter(published=True).values_list("slug", flat=True)]
    paths += [f"/insights/{s}" for s in Article.objects.live().values_list("slug", flat=True)]
    paths += [f"/careers/{s}" for s in Job.objects.open().values_list("slug", flat=True)]
    return paths


def knowledge():
    """Plain-text facts for the chat assistant, always matching what the website shows."""
    s = SiteSettings.load()
    out = ["# Services"]
    for x in services():
        text = " ".join(x["paragraphs"])
        out.append(f"- {x['title']} (/products/{x['slug']}): {text} Includes: {'; '.join(x['points'])}.")
    out.append("# Unit Trust funds")
    for x in funds():
        terms = [
            (f"minimum investment K{x['minimum_amount']}", x["minimum_amount"]),
            (f"minimum period {x['minimum_period']}", x["minimum_period"]),
            (x["risk_profile"], x["risk_profile"]),
            (f"annual management fee {x['management_fee']}%", x["management_fee"]),
            (f"initial fee {x['initial_fee']}%", x["initial_fee"]),
            (f"withdrawal fee {x['withdrawal_fee']}%", x["withdrawal_fee"]),
            (f"early withdrawal fee {x['early_withdrawal_fee']}%", x["early_withdrawal_fee"]),
            (f"valued {x['valuation'].lower()}", x["valuation"]),
            (f"income {x['income'].lower()}", x["income"]),
        ]
        terms = "; ".join(t for t, present in terms if present)
        terms = terms or "not published on this site, so refer to the team"
        out.append(f"- {x['name']} (/funds/{x['slug']}): {x['summary']} Terms: {terms}.")
    out.append("# People")
    out += dict.fromkeys(f"- {p['name']}, {p['designation']}" for g in team() for p in g["people"])
    out.append("# Branches")
    for b in branches():
        address = ", ".join(lines(b["address"]))
        out.append(f"- {b['name']}: {address}. Phone {b['phone']} {b['hours']}".rstrip())
    out.append(f"Main phone: {s.phone}. Email: {s.email}. Client login: {s.client_login_url}")
    out.append("# Frequently asked questions")
    out += [f"Q: {q['question']}\nA: {q['answer']}" for g in faqs() for q in g["faqs"]]
    out.append("# Pages on this site")
    for page in Page.objects.filter(content__isnull=False):
        out.append(f"- {page.name}: {page.path}. {page.content.get('seo_description', '')}".strip())
    out.append("# Open jobs (people apply on the job's page)")
    for j in jobs():
        closes = f" Closes {j['closes']}." if j["closes"] else ""
        out.append(f"- {j['title']} (/careers/{j['slug']}): {j['department']}, {j['location']}, {j['kind']}.{closes}")
    if not jobs():
        out.append("No jobs are open at the moment.")
    for a in articles()[:20]:
        out.append(f"- Article, {a['title']}: /insights/{a['slug']}. {a['excerpt']}")
    if s.assistant_notes:
        out += ["# More facts", s.assistant_notes]
    return "\n".join(out)
