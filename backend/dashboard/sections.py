"""Every simple list in the dashboard (team, funds, menus...) is described here and shares one set
of views and templates."""

from dataclasses import dataclass, field
from itertools import groupby

from django.conf import settings
from django.urls import reverse
from django.utils import timezone

from cms import models

from . import forms


@dataclass
class Section:
    model: type
    form: type
    title: str
    one: str
    about: str
    rule: str = "edit"
    search: tuple = ()
    sortable: bool = True
    related: tuple = ()
    row: callable = None
    group: callable = None
    suggest: str = ""
    parts: list = field(default_factory=list)
    public: callable = None
    keep: bool = False  # True when items are switched off rather than deleted.

    def rows(self, query=""):
        from django.db.models import Q

        items = self.model.objects.select_related(*self.related)
        if query:
            match = Q()
            for name in self.search:
                match |= Q(**{f"{name}__icontains": query})
            items = items.filter(match)
        return items

    def groups(self, items):
        rows = [{"item": i, "shown": getattr(i, "published", True), **self.row(i)} for i in items]
        if not self.group:
            return [("", rows)] if rows else []
        order = list(dict.fromkeys(self.group(r["item"]) for r in rows))
        rows.sort(key=lambda r: order.index(self.group(r["item"])))
        return [(name, list(g)) for name, g in groupby(rows, key=lambda r: self.group(r["item"]))]


def fund_line(f):
    terms = [f.risk_profile, f.minimum_amount and f"From K{f.minimum_amount:,.0f}", f.minimum_period]
    return ", ".join(t for t in terms if t) or "Terms not added yet"


def job_row(j):
    if not j.published:
        badge = ("Draft", "quiet")
    else:
        badge = ("Open", "good") if j.is_open else ("Closed", "wait")
    closes = f", closes {j.closing_date:%d %b %Y}" if j.closing_date else ""
    people = j.applications.count()
    return {"title": j.title, "line": f"{j.department}, {j.location}{closes}", "badge": badge, "shown": True,
            "link": (f"{reverse('dashboard:applications')}?job={j.pk}",
                     f"{people} applicant{'' if people == 1 else 's'}")}  # fmt: skip


def article_row(a):
    when = timezone.localtime(a.publish_at)
    if not a.published:
        badge = ("Draft", "quiet")
    elif a.publish_at > timezone.now():
        badge = ("Scheduled", "wait")
    else:
        badge = ("Live", "good")
    return {"title": a.title, "line": f"{a.category}, {when:%d %b %Y}", "image": a.cover, "badge": badge,
            "shown": True}  # fmt: skip


class MenuSection(Section):
    def groups(self, items):
        items = list(items)
        tops = [i for i in items if not i.parent_id]
        known = {t.pk for t in tops}
        ordered = []
        for top in sorted(tops, key=lambda i: i.location != "header"):
            ordered += [top, *(i for i in items if i.parent_id == top.pk)]
        ordered += [i for i in items if i.parent_id and i.parent_id not in known]
        return super().groups(ordered)


SITE = settings.FRONTEND_URL
SECTIONS = {
    "team": Section(
        models.TeamMember, forms.TeamForm, "Team", "person", "The people shown on the Our team page.",
        search=("name", "designation"), related=("photo",), group=lambda m: m.group, suggest="group",
        row=lambda m: {"title": m.name, "line": m.designation, "image": m.photo, "person": True},
        public=lambda m: f"{SITE}/about/team",
    ),
    "funds": Section(
        models.Fund, forms.FundForm, "Funds", "fund",
        "Unit Trust funds and their published terms. The chat assistant and fund comparison use these too.",
        search=("name", "summary"), row=lambda x: {"title": x.name, "line": fund_line(x), "icon": x.icon},
        public=lambda x: f"{SITE}/funds/{x.slug}",
    ),
    "services": Section(
        models.Service, forms.ServiceForm, "Services", "service", "What Longhorn offers.",
        search=("title", "subtitle"), related=("image",),
        row=lambda s: {"title": s.title, "line": s.subtitle, "image": s.image},
        public=lambda s: f"{SITE}/products/{s.slug}",
    ),
    "articles": Section(
        models.Article, forms.ArticleForm, "Insights", "article",
        "News and articles. Schedule one by giving it a future date.", sortable=False,
        search=("title", "excerpt"), related=("cover",), row=article_row, suggest="category",
        public=lambda a: f"{SITE}/insights/{a.slug}",
    ),
    "faqs": Section(
        models.Faq, forms.FaqForm, "Questions", "question",
        "Answers shown on the website and used by the chat assistant.", search=("question", "answer"),
        related=("group",), group=lambda q: q.group.name,
        row=lambda q: {"title": q.question, "line": q.answer}, parts=[("faq-groups", "Edit topics")],
        public=lambda q: f"{SITE}/insights",
    ),
    "faq-groups": Section(
        models.FaqGroup, forms.FaqGroupForm, "Question topics", "topic",
        "Topics group your questions. A topic without questions stays hidden on the website.",
        row=lambda g: {"title": g.name, "line": f"{g.faqs.count()} questions"},
        parts=[("faqs", "Back to questions")],
    ),
    "branches": Section(
        models.Branch, forms.BranchForm, "Branches", "branch", "Offices shown on the Contact page.",
        row=lambda b: {"title": b.name, "line": f"{b.phone}", "icon": "map-pin"},
        public=lambda b: f"{SITE}/contact",
    ),
    "documents": Section(
        models.Document, forms.DocumentForm, "Documents", "document",
        "Fact sheets and forms for visitors to download.", search=("title",), related=("media",),
        group=lambda d: d.category, suggest="category",
        row=lambda d: {"title": d.title, "line": d.description or d.media.title, "icon": "file-text"},
        public=lambda d: f"{SITE}/documents",
    ),
    "menus": MenuSection(
        models.MenuItem, forms.MenuForm, "Menus", "link", "The links at the top and bottom of every page.",
        related=("parent",), group=lambda i: i.get_location_display(),
        row=lambda i: {"title": i.label, "line": i.link or "Heading only", "indent": bool(i.parent_id)},
        public=lambda i: SITE,
    ),
    "jobs": Section(
        models.Job, forms.JobForm, "Job openings", "job",
        "Roles shown on the Careers page. They close by themselves after the closing date.", rule="hire",
        search=("title", "department", "location"), row=job_row, suggest="department",
        public=lambda j: f"{SITE}/careers/{j.slug}",
    ),
    "people": Section(
        models.User, forms.PersonForm, "People", "person", "Who can sign in to this dashboard.",
        rule="admin", sortable=False, keep=True,
        row=lambda u: {"title": u.display_name, "line": u.username, "person": True, "shown": True,
                       "badge": (u.get_role_display() if u.is_active else "Blocked",
                                 "quiet" if u.is_active else "bad")},
    ),
}  # fmt: skip
