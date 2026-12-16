import io
import json
import shutil
import tempfile
from pathlib import Path

from django.conf import settings
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from PIL import Image

from .blocks import clean_content, clean_html, clean_link
from .content import preview_token
from .models import (
    Activity, Application, Article, Enquiry, Fund, Job, Media, MenuItem, Page, PageView, SiteSettings, TeamMember, User,
)  # fmt: skip

KEY = {"HTTP_X_SITE_KEY": settings.SITE_API_KEY}


def picture(kind="PNG"):
    out = io.BytesIO()
    Image.new("RGB", (40, 30), "red").save(out, kind)
    return out.getvalue()


class SiteCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_site", stdout=io.StringIO())
        for role in ("admin", "editor", "support", "recruiter"):
            user = User.objects.create_user(role, password="a-long-password-1", role=role)
            setattr(cls, role, user)

    def setUp(self):
        cache.clear()

    def post(self, url, data, **extra):
        return self.client.post(url, json.dumps(data), content_type="application/json", **extra)

    def page(self, path):
        return self.client.get("/api/page/", {"path": path})


class CleaningTests(TestCase):
    def test_html_keeps_formatting_and_drops_scripts(self):
        html = clean_html('<p onclick="x()">Hi <strong>you</strong><script>x()</script></p><a href="javascript:x()">a</a>')
        self.assertIn("<strong>you</strong>", html)
        for bad in ("script", "onclick", "javascript"):
            self.assertNotIn(bad, html)

    def test_links_are_tidied_or_dropped(self):
        cases = {
            "about": "/about", "www.x.com": "https://www.x.com", "a@b.com": "mailto:a@b.com",
            "/contact": "/contact", "javascript:alert(1)": "", "//evil.com": "", "/\\evil.com": "",
            " JaVaScRiPt:x": "", "data:text/html,x": "", "https://x.com": "https://x.com",
        }  # fmt: skip
        for typed, expected in cases.items():
            self.assertEqual(clean_link(typed), expected, typed)

    def test_unknown_or_malformed_blocks_are_dropped(self):
        content = clean_content({"blocks": [
            None, {"type": "nope"}, {"type": "quote", "quote": 5, "image": "x", "extra": 1},
            {"type": "cards", "items": "no"}, {"type": "trust_strip", "items": [{}] * 9},
        ]})  # fmt: skip
        quote, cards, strip = content["blocks"]
        self.assertEqual((quote["quote"], quote["image"], "extra" in quote), ("5", None, False))
        self.assertEqual((cards["items"], len(strip["items"])), ([], 4))


class PublicApiTests(SiteCase):
    def test_every_page_is_served(self):
        paths = self.client.get("/api/paths/").json()["paths"]
        self.assertGreater(len(paths), 25)
        for path in paths:
            if path.startswith("/funds/"):
                url = f"/api{path}/"
            elif path.startswith("/products/"):
                url = path.replace("/products/", "/api/services/") + "/"
            elif path.startswith("/careers/"):
                url = path.replace("/careers/", "/api/jobs/") + "/"
            else:
                url = f"/api/page/?path={path}"
            self.assertEqual(self.client.get(url).status_code, 200, path)

    def test_drafts_stay_private_without_a_token(self):
        page = Page.objects.get(path="/about")
        page.draft = {**page.content, "heading": "Secret"}
        page.save()
        new = Page.objects.create(name="New", path="/new", draft=clean_content({"heading": "Hidden"}))
        self.assertNotIn("Secret", self.page("/about").content.decode())
        self.assertEqual(self.page("/new").status_code, 404)
        other = {"path": "/about", "preview": preview_token(new)}
        self.assertNotIn("Secret", self.client.get("/api/page/", other).content.decode())
        right = {"path": "/about", "preview": preview_token(page)}
        self.assertIn("Secret", self.client.get("/api/page/", right).content.decode())

    def test_hidden_people_and_future_articles_are_not_sent(self):
        TeamMember.objects.filter(name="Brian Chintu").update(published=False)
        later = timezone.now() + timezone.timedelta(days=1)
        Article.objects.create(title="Later", excerpt="x", body="x", published=True, publish_at=later)
        self.assertNotIn("Brian Chintu", self.page("/about/team").content.decode())
        self.assertEqual(self.client.get("/api/articles/later/").status_code, 404)
        self.assertNotIn("Later", self.client.get("/api/knowledge/").json()["text"])

    def test_assistant_knows_changed_fund_terms(self):
        Fund.objects.filter(slug="education").update(minimum_amount=250)
        self.assertIn("minimum investment K250", self.client.get("/api/knowledge/").json()["text"])

    def test_enquiries_need_the_site_key_and_real_details(self):
        good = {"name": "Mutale", "email": "m@example.com", "message": "Hello there", "visitor": "1"}
        self.assertEqual(self.post("/api/enquiries/", good).status_code, 403)
        self.assertEqual(self.post("/api/enquiries/", good, **KEY).status_code, 201)
        bad = self.post("/api/enquiries/", {**good, "email": "nope"}, **KEY)
        self.assertIn("email", bad.json()["errors"])
        self.post("/api/enquiries/", {**good, "website": "spam"}, **KEY)
        self.assertEqual(Enquiry.objects.count(), 1)
        codes = [self.post("/api/enquiries/", good, **KEY).status_code for _ in range(6)]
        self.assertEqual(codes[-1], 429)

    def test_visits_count_known_pages_only(self):
        for path in ("/about", "/about", "/wp-login.php"):
            self.post("/api/visits/", {"path": path}, **KEY)
        self.assertEqual(list(PageView.objects.values_list("path", "count")), [("/about", 2)])


class AccessTests(SiteCase):
    def test_everything_needs_signing_in(self):
        from dashboard.urls import urlpatterns

        for p in urlpatterns:
            if p.name == "login":
                continue
            args = {"key": "team", "tab": "general", "pk": 1}
            url = reverse(f"dashboard:{p.name}", kwargs={k: args[k] for k in p.pattern.converters})
            for response in (self.client.get(url), self.client.post(url)):
                self.assertIn(response.status_code, (302, 405), p.name)
                if response.status_code == 302:
                    self.assertIn("/admin/login/", response.url, p.name)

    def test_roles(self):
        allowed = {
            "admin": {"pages", "enquiries", "media", "activity"}, "editor": {"pages", "media"},
            "support": {"enquiries"}, "recruiter": set(),
        }  # fmt: skip
        for role, names in allowed.items():
            self.client.force_login(getattr(self, role))
            self.assertEqual(self.client.get(reverse("dashboard:home")).status_code, 200)
            for name in ("pages", "enquiries", "media", "activity"):
                code = self.client.get(reverse(f"dashboard:{name}")).status_code
                self.assertEqual(code, 200 if name in names else 403, f"{role} {name}")
            people = self.client.get(reverse("dashboard:list", args=["people"])).status_code
            self.assertEqual(people, 200 if role == "admin" else 403)
            team = self.client.get(reverse("dashboard:list", args=["team"])).status_code
            self.assertEqual(team, 403 if role in ("support", "recruiter") else 200)

    def test_temporary_password_must_be_replaced(self):
        self.admin.must_change_password = True
        self.admin.save()
        self.client.force_login(self.admin)
        self.assertRedirects(self.client.get("/admin/pages/"), "/admin/password/")
        same = {"new_password1": "a-long-password-1", "new_password2": "a-long-password-1"}
        self.assertEqual(self.client.post("/admin/password/", same).status_code, 200)
        new = {"new_password1": "river-copper-91-x", "new_password2": "river-copper-91-x"}
        self.assertRedirects(self.client.post("/admin/password/", new), "/admin/")

    def test_everyone_can_edit_their_own_profile(self):
        self.client.force_login(self.support)
        page = self.client.get("/admin/settings/profile/")
        self.assertNotContains(page, "/admin/settings/footer/")
        self.assertEqual(self.client.get("/admin/settings/footer/").status_code, 403)
        data = {"form": "details", "first_name": "Mutale", "username": "mutale", "role": "admin"}
        self.client.post("/admin/settings/profile/", data)
        self.support.refresh_from_db()
        self.assertEqual((self.support.first_name, self.support.username), ("Mutale", "mutale"))
        self.assertEqual(self.support.role, "support")
        taken = self.client.post("/admin/settings/profile/", {**data, "username": "admin"})
        self.assertContains(taken, "already exists")

    def test_changing_a_password_needs_the_current_one(self):
        other = self.client_class()
        for c in (self.client, other):
            c.force_login(self.editor)
        data = {"form": "password", "current": "wrong", "new_password1": "river-copper-91-x",
                "new_password2": "river-copper-91-x"}  # fmt: skip
        self.assertContains(self.client.post("/admin/settings/profile/", data), "password isn&#x27;t right")
        data["current"] = "a-long-password-1"
        self.assertRedirects(self.client.post("/admin/settings/profile/", data), "/admin/settings/profile/")
        self.assertEqual(other.get("/admin/").status_code, 302, "other devices are signed out")

    def test_guessing_passwords_is_stopped(self):
        for _ in range(6):
            self.client.post("/admin/login/", {"username": "admin", "password": "x"})
        right = self.client.post("/admin/login/", {"username": "admin", "password": "a-long-password-1"})
        self.assertEqual(right.status_code, 429)

    def test_sign_in_never_redirects_to_another_site(self):
        data = {"username": "admin", "password": "a-long-password-1", "next": "https://evil.com"}
        self.assertRedirects(self.client.post("/admin/login/", data), "/admin/")

    def test_admins_cannot_lock_themselves_out(self):
        self.client.force_login(self.admin)
        data = {"username": "admin", "role": "editor", "is_active": "on"}
        self.client.post(reverse("dashboard:edit", args=["people", self.admin.pk]), data)
        self.admin.refresh_from_db()
        self.assertEqual(self.admin.role, "admin")


class EditingTests(SiteCase):
    def setUp(self):
        super().setUp()
        self.client.force_login(self.editor)

    def act(self, page, name, **data):
        page.refresh_from_db()
        url = reverse(f"dashboard:page-{name}", args=[page.pk])
        return self.post(url, {"stamp": page.updated_at.isoformat(), **data})

    def test_every_screen_opens(self):
        from dashboard.sections import SECTIONS

        self.client.force_login(self.admin)
        for key, section in SECTIONS.items():
            self.assertEqual(self.client.get(f"/admin/content/{key}/").status_code, 200, key)
            self.assertEqual(self.client.get(f"/admin/content/{key}/new/").status_code, 200, key)
            item = section.model.objects.first()
            if item:
                self.assertEqual(self.client.get(f"/admin/content/{key}/{item.pk}/").status_code, 200, key)
        for tab in ("general", "announcement", "footer", "assistant"):
            self.assertEqual(self.client.get(f"/admin/settings/{tab}/").status_code, 200)

    def test_draft_publish_restore(self):
        page = Page.objects.get(path="/about")
        first = page.content
        self.act(page, "draft", content={**first, "heading": "Changed"})
        self.assertNotIn("Changed", self.page("/about").content.decode())
        self.assertEqual(self.act(page, "publish").json()["status"], "live")
        self.assertIn("Changed", self.page("/about").content.decode())
        oldest = page.versions.last()
        self.assertEqual(self.act(page, "versions", version=oldest.pk).json()["status"], "changed")
        self.act(page, "publish")
        self.assertEqual(self.page("/about").json()["heading"], first["heading"])

    def test_two_people_cannot_overwrite_each_other(self):
        page = Page.objects.get(path="/about")
        old = page.updated_at.isoformat()
        self.act(page, "draft", content={**page.content, "heading": "Mine"})
        late = self.post(reverse("dashboard:page-draft", args=[page.pk]), {"stamp": old, "content": {}})
        self.assertEqual(late.status_code, 409)
        page.refresh_from_db()
        self.assertEqual(page.draft["heading"], "Mine")

    def test_pages_the_website_needs_are_protected(self):
        page = Page.objects.get(path="/contact")
        self.assertEqual(self.act(page, "unpublish").status_code, 400)
        self.client.post(reverse("dashboard:page-delete", args=[page.pk]))
        self.assertTrue(Page.objects.filter(path="/contact").exists())

    def test_new_page_addresses(self):
        for path in ("/api/x", "/funds/x", "/contact", "a/b/c/d", "/assets"):
            response = self.client.post("/admin/pages/new/", {"name": "X", "path": path})
            self.assertEqual(response.status_code, 200, path)
        self.client.post("/admin/pages/new/", {"name": "Our Careers!"})
        page = Page.objects.get(path="/our-careers")
        self.act(page, "publish")
        self.assertEqual(self.page("/our-careers").status_code, 200)
        self.act(page, "unpublish")
        self.assertEqual(self.page("/our-careers").status_code, 404)

    def test_team_order_and_contact_details_reach_the_website(self):
        ids = list(TeamMember.objects.values_list("pk", flat=True))[::-1]
        self.assertEqual(self.post("/admin/content/team/order/", {"ids": ids}).status_code, 200)
        block = self.page("/about/team").json()["blocks"][0]
        self.assertEqual(block["data"][0]["people"][0]["name"], "Patrick Edward Zulu")
        SiteSettings.objects.update(phone="+260 999", announcement_on=True, announcement_text="Hi")
        site = self.client.get("/api/site/").json()
        self.assertEqual((site["phone"], site["announcement"]["text"]), ("+260 999", "Hi"))

    def test_menu_links_cannot_be_unsafe(self):
        url, data = "/admin/content/menus/new/", {"label": "X", "location": "header", "link": "javascript:x"}
        self.assertContains(self.client.post(url, data), "full web address")
        self.client.post(url, {**data, "link": "careers"})
        self.assertEqual(MenuItem.objects.get(label="X").link, "/careers")

    def test_article_text_is_cleaned(self):
        data = {"title": "T", "excerpt": "e", "body": "<p>ok<script>x</script></p>", "category": "News",
                "published": "on", "publish_at": "2026-01-01T10:00"}  # fmt: skip
        self.client.post("/admin/content/articles/new/", data)
        self.assertEqual(self.client.get("/api/articles/t/").json()["body"], "<p>ok</p>")

    def test_export_is_safe_to_open_in_excel(self):
        Enquiry.objects.create(name="=1+1", message="hello")
        self.client.force_login(self.support)
        self.assertIn("'=1+1", self.client.get("/admin/enquiries/export/").content.decode("utf-8-sig"))


class MediaTests(SiteCase):
    def setUp(self):
        super().setUp()
        folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, folder, ignore_errors=True)
        override = override_settings(MEDIA_ROOT=folder)
        override.enable()
        self.addCleanup(override.disable)
        self.client.force_login(self.editor)

    def upload(self, name, data):
        return self.client.post("/admin/media/upload/", {"file": SimpleUploadedFile(name, data)})

    def test_pictures_are_converted_and_served(self):
        item = self.upload("My photo.PNG", picture()).json()
        response = self.client.get(item["url"])
        self.assertEqual((response.status_code, response["Content-Type"]), (200, "image/webp"))
        self.assertTrue(item["url"].endswith(".webp"))

    def test_exported_pictures_travel_with_the_website(self):
        person = TeamMember.objects.first()
        person.photo_id = self.upload("me.png", picture()).json()["id"]
        person.save()
        with tempfile.TemporaryDirectory() as folder:
            to, files = Path(folder) / "copy.json", Path(folder) / "files"
            call_command("export_snapshot", to=str(to), files=str(files), stdout=io.StringIO())
            text = to.read_text(encoding="utf-8")
            self.assertNotIn(settings.BACKEND_URL, text)
            [saved] = files.iterdir()
            self.assertIn(f"/cms-media/{saved.name}", text)

    def test_disguised_files_are_refused(self):
        bad = {"x.png": b"<script>", "x.svg": b"<svg onload=x>", "x.html": b"<html>", "x.docx": b"PK nope",
               "x.exe": b"MZ"}  # fmt: skip
        for name, data in bad.items():
            self.assertEqual(self.upload(name, data).status_code, 400, name)

    def test_files_outside_the_library_are_not_served(self):
        for name in ("../manage.py", "..%2fmanage.py", "nothing.webp"):
            self.assertEqual(self.client.get(f"/media/{name}").status_code, 404)

    def test_pictures_in_use_cannot_be_deleted(self):
        page = Page.objects.get(path="/")
        item = Media.objects.get(pk=self.upload("a.png", picture()).json()["id"])
        page.content["blocks"][0]["image"] = item.pk
        page.save()
        url = reverse("dashboard:media-delete", args=[item.pk])
        self.client.post(url)
        self.assertTrue(Media.objects.filter(pk=item.pk).exists())
        self.assertEqual(self.page("/").json()["blocks"][0]["image"]["url"], item.url)
        page.content["blocks"][0]["image"] = None
        page.save()
        self.client.post(url)
        self.assertFalse(Media.objects.filter(pk=item.pk).exists())
        person = TeamMember.objects.first()
        self.client.post(reverse("dashboard:media-delete", args=[person.photo_id]))
        self.assertTrue(Media.objects.filter(pk=person.photo_id).exists())


class RecruitmentTests(SiteCase):
    def setUp(self):
        super().setUp()
        self.folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.folder, ignore_errors=True)
        override = override_settings(PRIVATE_ROOT=self.folder)
        override.enable()
        self.addCleanup(override.disable)
        # The storage reads its folder when it is first used, so point it at this test's folder.
        storage = Application._meta.get_field("cv").storage
        storage._location = self.folder
        for name in ("base_location", "location"):
            storage.__dict__.pop(name, None)
        self.job = Job.objects.create(
            title="Analyst", summary="s", description="<p>d</p>", department="Investments"
        )

    def apply(self, **changes):
        cv = SimpleUploadedFile("My CV.pdf", b"%PDF-1.7 test")
        data = {"job": "analyst", "name": "Mutale Banda", "email": "m@example.com", "phone": "0977 000 000",
                "consent": "yes", "visitor": "1", "cv": cv, **changes}  # fmt: skip
        return self.client.post("/api/applications/", data, **KEY)

    def test_applying_saves_a_private_cv(self):
        self.assertEqual(self.apply().status_code, 201)
        item = Application.objects.get()
        self.assertTrue(item.cv.path.startswith(self.folder))
        self.assertEqual(self.client.get(f"/media/{item.cv.name}").status_code, 404)
        url = reverse("dashboard:application-cv", args=[item.pk])
        self.assertIn("/admin/login/", self.client.get(url).url)
        for user, code in ((self.editor, 403), (self.support, 403), (self.recruiter, 200), (self.admin, 200)):
            self.client.force_login(user)
            self.assertEqual(self.client.get(url).status_code, code, user)
        self.assertIn("attachment", self.client.get(url)["Content-Disposition"])

    def test_mistakes_are_explained_and_bad_files_refused(self):
        response = self.client.post("/api/applications/", {"job": "analyst"}, **KEY)
        self.assertEqual(set(response.json()["errors"]), {"name", "email", "phone", "consent", "cv"})
        for name, data in {"cv.pdf": b"<script>", "cv.docx": b"PK no", "cv.exe": b"%PDF-"}.items():
            self.assertEqual(self.apply(cv=SimpleUploadedFile(name, data)).status_code, 400, name)
        big = SimpleUploadedFile("cv.pdf", b"%PDF-" + b"x" * (5 * 1024 * 1024))
        self.assertIn("cv", self.apply(cv=big).json()["errors"])
        self.assertEqual(Application.objects.count(), 0)

    def test_the_site_key_is_needed(self):
        self.assertEqual(self.client.post("/api/applications/", {"job": "analyst"}).status_code, 403)

    def test_jobs_close_after_their_last_day(self):
        today = timezone.localdate()
        self.job.closing_date = today
        self.job.save()
        self.assertContains(self.page("/careers"), "Analyst")
        self.job.closing_date = today - timezone.timedelta(days=1)
        self.job.save()
        self.assertNotContains(self.page("/careers"), "Analyst")
        self.assertFalse(self.client.get("/api/jobs/analyst/").json()["open"])
        self.assertEqual(self.apply().status_code, 410)
        self.job.published = False
        self.job.save()
        self.assertEqual(self.client.get("/api/jobs/analyst/").status_code, 404)

    def test_recruiters_manage_applicants_and_nothing_else(self):
        self.apply()
        item = Application.objects.get()
        self.client.force_login(self.recruiter)
        for url in ("/admin/", "/admin/content/jobs/", "/admin/applications/", f"/admin/applications/{item.pk}/"):
            self.assertEqual(self.client.get(url).status_code, 200, url)
        for url in ("/admin/pages/", "/admin/enquiries/", "/admin/content/team/", "/admin/content/people/"):
            self.assertEqual(self.client.get(url).status_code, 403, url)
        stage = reverse("dashboard:application-stage", args=[item.pk])
        self.assertEqual(self.post(stage, {"stage": "nonsense"}).status_code, 400)
        self.assertEqual(self.post(stage, {"stage": "interview"}).status_code, 200)
        item.refresh_from_db()
        self.assertEqual(item.stage, "interview")
        self.assertFalse(Activity.objects.filter(subject__icontains="Mutale").exists())

    def test_deleting_an_application_removes_the_cv(self):
        self.apply()
        item = Application.objects.get()
        path = Path(item.cv.path)
        self.client.force_login(self.recruiter)
        self.client.post(reverse("dashboard:delete", args=["jobs", self.job.pk]))
        self.assertTrue(Job.objects.exists(), "a job with applicants must not be deleted")
        self.client.post(reverse("dashboard:application-delete", args=[item.pk]))
        self.assertFalse(path.exists() or Application.objects.exists())

    def test_adding_new_pages_leaves_existing_content_alone(self):
        Page.objects.filter(path="/careers").delete()
        Page.objects.filter(path="/about").update(name="Mine")
        call_command("seed_site", stdout=io.StringIO())
        self.assertTrue(Page.objects.filter(path="/careers").exists())
        self.assertEqual(Page.objects.get(path="/about").name, "Mine")
