import csv
import json
import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib import messages
from django.contrib.auth import login, logout, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import AuthenticationForm
from django.core.cache import cache
from django.core.exceptions import PermissionDenied
from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import ProtectedError, Q, Sum
from django.http import FileResponse, Http404, HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from cms.blocks import BLOCKS, ICONS, clean_content
from cms.content import preview_token
from cms.models import (
    Activity, Application, Article, Enquiry, Fund, Job, Media, Page, PageVersion, PageView, Service, SiteSettings,
    TeamMember, User,
)  # fmt: skip
from cms.uploads import UploadError, save_upload

from . import forms
from .access import RULES, allow, record
from .sections import SECTIONS

# Signing in -----------------------------------------------------------------------------------


def visitor_ip(request):
    if settings.BEHIND_PROXY:
        return request.headers.get("X-Forwarded-For", "").split(",")[-1].strip() or "unknown"
    return request.META.get("REMOTE_ADDR", "unknown")


@never_cache
def sign_in(request):
    if request.user.is_authenticated:
        return redirect("dashboard:home")
    form = AuthenticationForm(request, request.POST or None)
    blocked = False
    if request.method == "POST":
        name = request.POST.get("username", "").lower()[:150]
        keys = [f"login:{visitor_ip(request)}:{name}", f"login:{visitor_ip(request)}"]
        blocked = cache.get(keys[0], 0) >= 6 or cache.get(keys[1], 0) >= 30
        if not blocked and form.is_valid():
            cache.delete(keys[0])
            login(request, form.get_user())
            target = request.POST.get("next", "")
            safe = url_has_allowed_host_and_scheme(target, {request.get_host()}, request.is_secure())
            return redirect(target if safe else "dashboard:home")
        if not blocked:
            for key in keys:
                cache.set(key, cache.get(key, 0) + 1, 15 * 60)
    context = {"form": form, "blocked": blocked, "next": request.GET.get("next", "")}
    return render(request, "dashboard/login.html", context, status=429 if blocked else 200)


@require_POST
def sign_out(request):
    logout(request)
    return redirect("dashboard:login")


@login_required
def password(request):
    """Where someone with a temporary password must choose their own before anything else."""
    if not request.user.must_change_password:
        return redirect("dashboard:profile")
    form = forms.PasswordForm(request.user, request.POST or None)
    if request.method == "POST" and form.is_valid():
        update_session_auth_hash(request, form.save())
        messages.success(request, "Your password is changed.")
        return redirect("dashboard:home")
    return render(request, "dashboard/password.html", {"form": form})


def settings_tabs(user):
    tabs = [("profile", "My profile")]
    if user.is_site_admin:
        tabs += [(key, value[0]) for key, value in forms.SETTINGS_TABS.items()]
    return tabs


@allow("any")
def profile(request):
    # A separate copy, so a mistake in the form never changes the name shown in the menu.
    person = User.objects.get(pk=request.user.pk)
    sent = request.POST.get("form") if request.method == "POST" else ""
    details = forms.ProfileForm(request.POST if sent == "details" else None, instance=person)
    secret = forms.PasswordForm(request.user, request.POST if sent == "password" else None)
    if sent == "details" and details.is_valid():
        details.save()
        messages.success(request, "Your profile is saved.")
        return redirect("dashboard:profile")
    if sent == "password" and secret.is_valid():
        # Signs this person out everywhere else, and keeps them signed in here.
        update_session_auth_hash(request, secret.save())
        record(request, "changed", "their own password")
        messages.success(request, "Your password is changed. You are signed out on your other devices.")
        return redirect("dashboard:profile")
    return render(request, "dashboard/profile.html", {
        "details": details, "secret": secret, "tab": "profile", "tabs": settings_tabs(request.user),
    })  # fmt: skip


# Overview -------------------------------------------------------------------------------------


def visits(days=30):
    today = timezone.localdate()
    start = today - timedelta(days=days - 1)
    rows = PageView.objects.filter(date__gte=start)
    by_day = dict(rows.values_list("date").annotate(n=Sum("count")))
    points = [{"date": d, "count": by_day.get(d, 0)} for d in (start + timedelta(i) for i in range(days))]
    top = max((p["count"] for p in points), default=0)
    step = next((s for s in (1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 50000, 10**6)
                 if s * 4 >= top), top or 1)  # fmt: skip
    high, w, h = step * 4, 720, 200
    for i, p in enumerate(points):
        p["x"], p["y"] = round(i * w / (days - 1), 1), round(h - p["count"] * h / high, 1)
    line = " ".join(f"{p['x']},{p['y']}" for p in points)
    total = sum(p["count"] for p in points)
    before = PageView.objects.filter(date__gte=start - timedelta(days), date__lt=start)
    previous = before.aggregate(n=Sum("count"))["n"] or 0
    names = dict(Page.objects.values_list("path", "name"))
    names |= {f"/funds/{slug}": name for slug, name in Fund.objects.values_list("slug", "name")}
    names |= {f"/products/{slug}": name for slug, name in Service.objects.values_list("slug", "title")}
    names |= {f"/insights/{slug}": name for slug, name in Article.objects.values_list("slug", "title")}
    popular = [
        {"path": r["path"], "name": names.get(r["path"], r["path"]), "n": r["n"]}
        for r in rows.values("path").annotate(n=Sum("count")).order_by("-n")[:6]
    ]
    for r in popular:
        r["width"] = round(r["n"] * 100 / popular[0]["n"])
    return {
        "points": points, "line": line, "total": total, "popular": popular, "last": points[-1],
        "change": round((total - previous) * 100 / previous) if previous else None,
        "ticks": [{"label": step * i, "y": h - h * i / 4} for i in range(5)],
        "dates": [points[i] for i in (0, 10, 20, days - 1)],
    }  # fmt: skip


@allow("any")
def home(request):
    user, todo = request.user, []
    if user.can_answer:
        n = Enquiry.objects.filter(status="new").count()
        if n:
            todo.append((f"{n} new enquir{'y' if n == 1 else 'ies'}", "Reply to people who wrote in",
                         reverse("dashboard:enquiries"), "inbox"))  # fmt: skip
    if user.can_hire:
        n = Application.objects.filter(stage="new").count()
        if n:
            todo.append((f"{n} new job application{'' if n == 1 else 's'}", "Read them and choose a stage",
                         reverse("dashboard:applications"), "clipboard-list"))  # fmt: skip
        week = (timezone.now(), timezone.now() + timedelta(days=7))
        coming = Application.objects.filter(stage="interview", interview_at__range=week)
        for a in coming.select_related("job").order_by("interview_at")[:3]:
            when = timezone.localtime(a.interview_at)
            todo.append((f"Interview with {a.name}", f"{when:%a %d %b, %H:%M}, {a.job}",
                         reverse("dashboard:application", args=[a.pk]), "calendar"))  # fmt: skip
    if user.can_edit:
        for page in Page.objects.filter(draft__isnull=False)[:4]:
            todo.append((page.name, "Has changes you haven't published",
                         reverse("dashboard:page", args=[page.pk]), "file-pen-line"))  # fmt: skip
        n = TeamMember.objects.filter(published=True, photo=None).count()
        if n:
            todo.append((f"{n} team profile{'' if n == 1 else 's'} without a photo", "Add one in Team",
                         reverse("dashboard:list", args=["team"]), "users"))  # fmt: skip
        if not Article.objects.exists():
            todo.append(("Write your first article", "The Insights page is waiting for news",
                         reverse("dashboard:new", args=["articles"]), "newspaper"))  # fmt: skip
    hour = timezone.localtime().hour
    return render(request, "dashboard/home.html", {
        "greeting": "Good morning" if hour < 12 else "Good afternoon" if hour < 17 else "Good evening",
        "visits": visits(), "todo": todo[:6],
        "activity": Activity.objects.select_related("user")[:6] if user.can_edit else [],
        "home_page": Page.objects.filter(path="/").first(),
    })  # fmt: skip


@allow("admin")
def activity(request):
    items = Paginator(Activity.objects.select_related("user"), 50).get_page(request.GET.get("page"))
    return render(request, "dashboard/activity.html", {"items": items})


# Simple lists ---------------------------------------------------------------------------------


def section(request, key):
    found = SECTIONS.get(key)
    if not found:
        raise Http404
    if not RULES[found.rule](request.user):
        raise PermissionDenied
    return found


@allow("any")
def item_list(request, key):
    s = section(request, key)
    query = request.GET.get("q", "").strip()
    groups = s.groups(s.rows(query))
    return render(request, "dashboard/list.html", {
        "section": s, "key": key, "groups": groups, "query": query,
        "sortable": s.sortable and not query,
    })  # fmt: skip


@allow("any")
def item_edit(request, key, pk=None):
    s = section(request, key)
    item = get_object_or_404(s.model, pk=pk) if pk else None
    extra = {"user": request.user} if key == "people" else {}
    form = s.form(request.POST or None, instance=item, **extra)
    if request.method == "POST" and form.is_valid():
        saved = form.save()
        url = reverse("dashboard:edit", args=[key, saved.pk])
        record(request, "updated" if item else "added", saved, url)
        if key == "people" and not item:
            give_password(request, saved)
            return redirect(url)
        messages.success(request, f"{saved} is saved.")
        return redirect("dashboard:list", key)
    suggestions = []
    if s.suggest:
        suggestions = s.model.objects.order_by(s.suggest).values_list(s.suggest, flat=True).distinct()
    return render(request, "dashboard/form.html", {
        "section": s, "key": key, "form": form, "item": item, "suggestions": suggestions,
        "public": s.public(item) if item and s.public and getattr(item, "published", True) else "",
    })  # fmt: skip


@allow("any")
@require_POST
def item_delete(request, key, pk):
    s = section(request, key)
    if s.keep:
        raise Http404
    item = get_object_or_404(s.model, pk=pk)
    name = str(item)
    try:
        item.delete()
    except ProtectedError:
        messages.error(request, f"{name} still has items linked to it. Delete those first, or hide it.")
        return redirect("dashboard:edit", key, pk)
    record(request, "deleted", name)
    messages.success(request, f"{name} is deleted.")
    return redirect("dashboard:list", key)


@allow("any")
@require_POST
def item_order(request, key):
    s = section(request, key)
    if not s.sortable:
        raise Http404
    ids = payload(request).get("ids")
    if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
        return JsonResponse({"error": "invalid"}, status=400)
    with transaction.atomic():
        for position, pk in enumerate(ids, 1):
            s.model.objects.filter(pk=pk).update(order=position)
    return JsonResponse({"ok": True})


def give_password(request, person):
    """A one-time password, shown once to the administrator who asked for it."""
    temporary = "-".join(secrets.token_hex(3) for _ in range(3))
    person.set_password(temporary)
    person.must_change_password = True
    person.save()
    messages.info(
        request,
        f"Temporary password for {person.username}: {temporary} "
        "Share it privately. It won't be shown again, and they will choose their own when they sign in.",
        extra_tags="keep",
    )


@allow("admin")
@require_POST
def person_password(request, pk):
    person = get_object_or_404(User, pk=pk)
    if person == request.user:
        return redirect("dashboard:profile")
    give_password(request, person)
    record(request, "reset the password of", person, reverse("dashboard:edit", args=["people", pk]))
    return redirect("dashboard:edit", "people", pk)


@allow("admin")
def site_settings(request, tab):
    if tab not in forms.SETTINGS_TABS:
        raise Http404
    title, about, _ = forms.SETTINGS_TABS[tab]
    form = forms.settings_form(tab)(request.POST or None, instance=SiteSettings.load())
    if request.method == "POST" and form.is_valid():
        form.save()
        record(request, "updated", f"{title} settings", request.path)
        messages.success(request, "Settings are saved.")
        return redirect("dashboard:settings", tab)
    return render(request, "dashboard/settings.html", {
        "form": form, "tab": tab, "tabs": settings_tabs(request.user), "title": title, "about": about,
    })  # fmt: skip


# Enquiries ------------------------------------------------------------------------------------


def filtered_enquiries(request):
    status, query = request.GET.get("status", ""), request.GET.get("q", "").strip()
    items = Enquiry.objects.select_related("assigned_to")
    if status in Enquiry.Status.values:
        items = items.filter(status=status)
    if query:
        items = items.filter(
            Q(name__icontains=query) | Q(email__icontains=query) | Q(phone__icontains=query)
            | Q(message__icontains=query) | Q(topic__icontains=query)
        )  # fmt: skip
    return items, status, query


@allow("answer")
def enquiries(request):
    items, status, query = filtered_enquiries(request)
    return render(request, "dashboard/enquiries.html", {
        "items": Paginator(items, 30).get_page(request.GET.get("page")), "status": status, "query": query,
        "tabs": [("", "All"), *Enquiry.Status.choices],
    })  # fmt: skip


@allow("answer")
def enquiry(request, pk):
    item = get_object_or_404(Enquiry, pk=pk)
    form = forms.EnquiryForm(request.POST or None, instance=item)
    if request.method == "POST" and form.is_valid():
        form.save()
        record(request, "updated", "an enquiry")
        messages.success(request, "The enquiry is saved.")
        return redirect("dashboard:enquiries")
    return render(request, "dashboard/enquiry.html", {"item": item, "form": form})


@allow("admin")
@require_POST
def enquiry_delete(request, pk):
    item = get_object_or_404(Enquiry, pk=pk)
    item.delete()
    record(request, "deleted", "an enquiry")
    messages.success(request, "The enquiry is deleted.")
    return redirect("dashboard:enquiries")


@allow("answer")
@require_GET
def enquiry_export(request):
    rows = (
        [e.created_at, e.get_status_display(), e.name, e.email, e.phone, e.topic, e.message, e.notes]
        for e in filtered_enquiries(request)[0]
    )
    record(request, "exported", "enquiries")
    head = ["Received", "Status", "Name", "Email", "Phone", "Topic", "Message", "Notes"]
    return spreadsheet("enquiries", head, rows)


def spreadsheet(name, head, rows):
    """A file Excel opens cleanly. The first value of each row is when it arrived."""

    def safe(value):
        """Stops spreadsheet programs from running text that looks like a formula."""
        value = str("" if value is None else value)
        return f"'{value}" if re.match(r"\s*[=+\-@\t\r]", value) else value

    response = HttpResponse("﻿", content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{name}.csv"'
    writer = csv.writer(response)
    writer.writerow(head)
    for when, *row in rows:
        writer.writerow([timezone.localtime(when).strftime("%Y-%m-%d %H:%M"), *map(safe, row)])
    return response


# Recruitment ----------------------------------------------------------------------------------
# Activity entries never name applicants, because more people can read the activity list.


def filtered_applications(request):
    job, query = request.GET.get("job", ""), request.GET.get("q", "").strip()
    items = Application.objects.select_related("job")
    if re.fullmatch(r"[0-9]{1,9}", job):
        items = items.filter(job_id=int(job))
    if query:
        items = items.filter(
            Q(name__icontains=query) | Q(email__icontains=query) | Q(phone__icontains=query)
            | Q(current_role__icontains=query) | Q(town__icontains=query)
        )  # fmt: skip
    return items, job, query


@allow("hire")
def applications(request):
    items, job, query = filtered_applications(request)
    columns = []
    for value, label in Application.Stage.choices:
        found = items.filter(stage=value)
        columns.append({"value": value, "label": label, "count": found.count(), "items": found[:100]})
    return render(request, "dashboard/applications.html", {
        "columns": columns, "job": job, "query": query, "jobs": Job.objects.all(),
        "total": sum(c["count"] for c in columns), "any": Application.objects.exists(),
    })  # fmt: skip


@allow("hire")
@require_POST
def application_stage(request, pk):
    item = get_object_or_404(Application.objects.select_related("job"), pk=pk)
    stage = payload(request).get("stage")
    if stage not in Application.Stage.values:
        return JsonResponse({"error": "Choose a stage from the board."}, status=400)
    if stage != item.stage:
        item.stage = stage
        item.save(update_fields=["stage"])
        record(request, "moved", f"an application for {item.job} to {item.get_stage_display()}")
    return JsonResponse({"ok": True})


@allow("hire")
def application(request, pk):
    item = get_object_or_404(Application.objects.select_related("job"), pk=pk)
    form = forms.ApplicationForm(request.POST or None, instance=item)
    if request.method == "POST" and form.is_valid():
        form.save()
        record(request, "updated", f"an application for {item.job}")
        messages.success(request, f"{item.name}'s application is saved.")
        return redirect(f"{reverse('dashboard:applications')}?job={item.job_id}")
    others = Application.objects.filter(email__iexact=item.email).exclude(pk=pk).select_related("job")
    first, role, sender = item.name.split()[0], item.job.title, request.user.display_name
    sign_off = f"Kind regards,\r\n{sender}\r\nLonghorn Associates"
    emails = [
        ("Invite to interview", f"Interview for {role}",
         f"Dear {first},\r\n\r\nThank you for applying for the {role} role at Longhorn Associates. We "
         "enjoyed reading your application and would like to meet you for an interview.\r\n\r\n"
         f"Would [date and time] at [place] suit you?\r\n\r\n{sign_off}"),
        ("Tell them they weren't selected", f"Your application for {role}",
         f"Dear {first},\r\n\r\nThank you for the time you put into applying for the {role} role. We have "
         "chosen to go ahead with other applicants, so we won't be taking your application further this "
         f"time.\r\n\r\nWe wish you well in your search.\r\n\r\n{sign_off}"),
    ]  # fmt: skip
    return render(request, "dashboard/application.html", {
        "item": item, "form": form, "others": others, "emails": emails})  # fmt: skip


@allow("hire")
@require_GET
def application_cv(request, pk):
    item = get_object_or_404(Application, pk=pk)
    try:
        file = item.cv.open("rb")
    except (OSError, ValueError) as error:
        raise Http404 from error
    name = f"{item.name} CV.{item.cv_type.lower()}"
    return FileResponse(file, as_attachment=True, filename=name, content_type="application/octet-stream")


@allow("hire")
@require_POST
def application_delete(request, pk):
    item = get_object_or_404(Application.objects.select_related("job"), pk=pk)
    name, job = item.name, item.job
    item.delete()
    record(request, "deleted", f"an application for {job}")
    messages.success(request, f"{name}'s application and CV are deleted.")
    return redirect("dashboard:applications")


@allow("hire")
@require_GET
def application_export(request):
    rows = (
        [a.created_at, a.job, a.get_stage_display(), a.name, a.email, a.phone, a.town, a.current_role,
         a.rating, a.notes]
        for a in filtered_applications(request)[0]
    )  # fmt: skip
    record(request, "exported", "job applications")
    head = ["Received", "Job", "Stage", "Name", "Email", "Phone", "Town", "Current role", "Rating", "Notes"]
    return spreadsheet("applications", head, rows)


# Media ----------------------------------------------------------------------------------------


def media_json(m):
    return {"id": m.pk, "title": m.title, "alt": m.alt, "url": m.path, "kind": m.kind}


def media_query(request):
    items, query = Media.objects.all(), request.GET.get("q", "").strip()
    if request.GET.get("kind") in {Media.IMAGE, Media.DOCUMENT}:
        items = items.filter(kind=request.GET["kind"])
    if query:
        items = items.filter(Q(title__icontains=query) | Q(alt__icontains=query))
    return items, query


@allow("edit")
def media(request):
    items, query = media_query(request)
    page = Paginator(items, 48).get_page(request.GET.get("page"))
    return render(request, "dashboard/media.html", {
        "items": page, "query": query, "kind": request.GET.get("kind", ""),
        "kinds": [("", "Everything"), ("image", "Pictures"), ("document", "Documents")],
    })  # fmt: skip


@allow("edit")
@require_GET
def media_list(request):
    page = Paginator(media_query(request)[0], 36).get_page(request.GET.get("page"))
    return JsonResponse({"items": [media_json(m) for m in page], "more": page.has_next()})


@allow("edit")
@require_POST
def media_upload(request):
    file = request.FILES.get("file")
    if not file:
        return JsonResponse({"error": "Choose a file to upload."}, status=400)
    if file.size > 20 * 1024 * 1024:
        return JsonResponse({"error": "Files can be up to 20 MB."}, status=400)
    try:
        item = save_upload(file.read(), file.name)
    except UploadError as error:
        return JsonResponse({"error": str(error)}, status=400)
    record(request, "uploaded", item, reverse("dashboard:media-item", args=[item.pk]))
    return JsonResponse(media_json(item), status=201)


@allow("edit")
def media_item(request, pk):
    item = get_object_or_404(Media, pk=pk)
    form = forms.MediaForm(request.POST or None, instance=item)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, f"{item} is saved.")
        return redirect("dashboard:media")
    return render(request, "dashboard/media_item.html", {"item": item, "form": form, "usage": item.usage()})


@allow("edit")
@require_POST
def media_delete(request, pk):
    item = get_object_or_404(Media, pk=pk)
    usage = item.usage()
    if usage:
        messages.error(request, f"{item} is still used by {', '.join(usage[:3])}. Replace it there first.")
        return redirect("dashboard:media-item", pk)
    name, file = str(item), item.file
    item.delete()
    if file:
        file.delete(save=False)
    record(request, "deleted", name)
    messages.success(request, f"{name} is deleted.")
    return redirect("dashboard:media")


# Pages ----------------------------------------------------------------------------------------

RESERVED = {"api", "careers", "funds", "products", "insights", "sitemap.xml", "robots.txt", "assets", "admin", "media"}


def clean_path(text):
    parts = [re.sub(r"[^a-z0-9]+", "-", p.lower()).strip("-") for p in text.strip().split("/")]
    return "/" + "/".join(p for p in parts if p)


def path_problem(path, pk=None):
    parts = path.strip("/").split("/")
    if not parts[0]:
        return "Enter an address, such as /careers."
    if len(parts) > 3 or len(path) > 120:
        return "Use a shorter address, with at most three parts."
    if parts[0] in RESERVED:
        return f"Addresses starting with /{parts[0]} are used by the website itself. Choose another."
    if Page.objects.filter(path=path).exclude(pk=pk).exists():
        return "Another page already uses this address."
    return ""


@allow("edit")
def pages(request):
    items = list(Page.objects.select_related("updated_by"))
    order = ["/", "/about", "/products", "/compare-funds", "/investing-with-us", "/estimate-your-earnings",
             "/insights", "/documents", "/contact", "/portal"]  # fmt: skip

    def key(p):
        root = "/" + p.path.strip("/").split("/")[0]
        return (order.index(root) if root in order else 99, p.path)

    items.sort(key=key)
    paths = {p.path for p in items}
    for p in items:
        p.indent = p.path.count("/") > 1 and p.path.rsplit("/", 1)[0] in paths
    return render(request, "dashboard/pages.html", {"pages": items})


@allow("edit")
def page_new(request):
    name, path, error = "", "", ""
    if request.method == "POST":
        name = request.POST.get("name", "").strip()[:100]
        path = clean_path(request.POST.get("path", "") or name)
        error = "Enter a name for the page." if not name else path_problem(path)
        if not error:
            draft = clean_content({
                "show_intro": True, "eyebrow": "", "heading": name, "seo_title": name,
                "blocks": [{"type": "rich_text", "body": "<p>Start writing here.</p>"}],
            })  # fmt: skip
            page = Page.objects.create(name=name, path=path, draft=draft, updated_by=request.user)
            record(request, "added the page", page, reverse("dashboard:page", args=[page.pk]))
            return redirect("dashboard:page", page.pk)
    return render(request, "dashboard/page_new.html", {"name": name, "path": path, "error": error})


def stamp(page):
    return page.updated_at.isoformat()


def page_state(page):
    """What the page builder needs to show after any change."""
    pictures = {}
    from cms.blocks import image_ids

    for m in Media.objects.filter(pk__in=image_ids(page.working)):
        pictures[m.pk] = media_json(m)
    return {
        "name": page.name, "path": page.path, "system": page.is_system, "status": page.status,
        "stamp": stamp(page), "content": page.working, "pictures": pictures,
    }  # fmt: skip


@allow("edit")
def page_edit(request, pk):
    page = get_object_or_404(Page, pk=pk)
    token = preview_token(page)
    urls = {
        name: reverse(f"dashboard:page-{name}", args=[pk])
        for name in ("draft", "publish", "discard", "details", "versions", "unpublish", "delete")
    }
    return render(request, "dashboard/editor.html", {"page": page, "config": {
        "state": page_state(page), "blocks": BLOCKS, "icons": ICONS, "urls": urls,
        "site": settings.FRONTEND_URL, "preview": f"{settings.FRONTEND_URL}{page.path}?preview={token}",
        "back": reverse("dashboard:pages"),
        "paths": [[p.path, p.name] for p in Page.objects.filter(content__isnull=False)],
    }})  # fmt: skip


def payload(request):
    try:
        data = json.loads(request.body)
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def change_page(view):
    """Locks the page, and stops one person overwriting what another just saved."""

    @allow("edit")
    @require_POST
    def inner(request, pk):
        data = payload(request)
        with transaction.atomic():
            page = get_object_or_404(Page.objects.select_for_update(), pk=pk)
            if data.get("stamp") != stamp(page):
                who = page.updated_by.display_name if page.updated_by else "Someone"
                return JsonResponse(
                    {"error": f"{who} changed this page in another window. Reload to see the latest version."},
                    status=409,
                )
            error = view(request, page, data)
            if error:
                return JsonResponse({"error": error}, status=400)
            page.updated_at, page.updated_by = timezone.now(), request.user
            page.save()
        return JsonResponse(page_state(page))

    return inner


@change_page
def page_draft(request, page, data):
    content = clean_content(data.get("content"))
    page.draft = None if content == page.content else content


@change_page
def page_publish(request, page, data):
    if page.draft is None and page.content is not None:
        return "There are no changes to publish."
    page.content, page.draft = page.working, None
    page.published_at = timezone.now()
    PageVersion.objects.create(page=page, content=page.content, created_by=request.user)
    old = page.versions.values_list("pk", flat=True)[50:]
    PageVersion.objects.filter(pk__in=list(old)).delete()
    record(request, "published", page, reverse("dashboard:page", args=[page.pk]))
    return None


@change_page
def page_discard(request, page, data):
    if page.content is None:
        return "This page has never been published, so there is nothing to go back to."
    page.draft = None


@change_page
def page_unpublish(request, page, data):
    if page.is_system:
        return "The website needs this page, so it can't be taken offline."
    page.draft, page.content = page.working, None
    record(request, "took offline", page, reverse("dashboard:page", args=[page.pk]))
    return None


@change_page
def page_details(request, page, data):
    name = str(data.get("name", "")).strip()[:100]
    if not name:
        return "Enter a name for the page."
    page.name = name
    if not page.is_system:
        path = clean_path(str(data.get("path", "")))
        problem = path_problem(path, page.pk)
        if problem:
            return problem
        page.path = path
    return None


@allow("edit")
def page_versions(request, pk):
    page = get_object_or_404(Page, pk=pk)
    if request.method == "POST":
        version = get_object_or_404(page.versions, pk=payload(request).get("version") or 0)
        return restore(request, pk, version)
    rows = page.versions.select_related("created_by")
    return JsonResponse({"versions": [
        {"id": v.pk, "when": timezone.localtime(v.created_at).strftime("%d %b %Y, %H:%M"),
         "who": v.created_by.display_name if v.created_by else "First version"}
        for v in rows
    ]})  # fmt: skip


def restore(request, pk, version):
    @change_page
    def apply(request, page, data):
        content = clean_content(version.content)
        page.draft = None if content == page.content else content

    return apply(request, pk)


@allow("edit")
@require_POST
def page_delete(request, pk):
    page = get_object_or_404(Page, pk=pk)
    if page.is_system:
        messages.error(request, "The website needs this page, so it can't be deleted.")
        return redirect("dashboard:page", pk)
    name = page.name
    page.delete()
    record(request, "deleted the page", name)
    messages.success(request, f"{name} is deleted.")
    return redirect("dashboard:pages")


def denied(request, exception=None):
    return render(request, "dashboard/message.html", {
        "title": "You don't have access to this", "text": "Ask an administrator if you need it."},
        status=403)  # fmt: skip


def missing(request, exception=None):
    return render(request, "dashboard/message.html", {
        "title": "We couldn't find that", "text": "It may have been deleted or moved."},
        status=404)  # fmt: skip
