import json
import shutil
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from cms import content
from cms.models import Article, Fund, Job, Page, Service


class Command(BaseCommand):
    help = (
        "Saves the published content, with its pictures and documents, inside the website. The website "
        "shows this copy when it runs without this server, or if this server is unreachable."
    )

    def add_arguments(self, parser):
        default = settings.BASE_DIR.parent / "src" / "lib" / "cms-snapshot.json"
        parser.add_argument("--to", default=str(default))
        parser.add_argument("--files", default=str(settings.BASE_DIR.parent / "public" / "cms-media"))

    def handle(self, to, files, **options):
        funds = content.funds()
        services = [
            {**content.service_dict(s), "funds": funds if s.show_funds else []}
            for s in Service.objects.filter(published=True)
        ]
        cards = content.articles()
        articles = {
            a.slug: {**content.article_card(a), "body": a.body, "more": [c for c in cards if c["slug"] != a.slug][:3]}
            for a in Article.objects.live()
        }
        data = {
            "site": content.site_dict(),
            "pages": {p.path: content.page_dict(p, p.content) for p in Page.objects.filter(content__isnull=False)},
            "services": {s["slug"]: s for s in services},
            "funds": {f.slug: content.fund_dict(f) for f in Fund.objects.filter(published=True)},
            "articles": articles,
            "jobs": {j.slug: content.job_dict(j) for j in Job.objects.open()},
            "knowledge": content.knowledge(),
            "paths": content.public_paths(),
        }
        folder, media = Path(files), f"{settings.BACKEND_URL}{settings.MEDIA_URL}"
        copied = {}

        def localise(value):
            """Swaps addresses on this server for copies that travel with the website."""
            if isinstance(value, dict):
                return {k: localise(v) for k, v in value.items()}
            if isinstance(value, list):
                return [localise(v) for v in value]
            if isinstance(value, str) and value.startswith(media):
                name = value[len(media):]
                copied[name] = name.replace("/", "-")
                return f"/cms-media/{copied[name]}"
            return value

        data = localise(data)
        # Everything in this folder comes from here, so it is rebuilt each time.
        shutil.rmtree(folder, ignore_errors=True)
        if copied:
            folder.mkdir(parents=True)
        for name, short in copied.items():
            shutil.copyfile(Path(settings.MEDIA_ROOT) / name, folder / short)
        Path(to).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        self.stdout.write(self.style.SUCCESS(f"Saved {to} and {len(copied)} files"))
