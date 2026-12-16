import json
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from cms.blocks import clean_content
from cms.models import (
    Branch, Faq, FaqGroup, Fund, Media, MenuItem, Page, PageVersion, Service, SiteSettings,
    TeamMember,
)  # fmt: skip
from cms.seed import pages as seed

DATA = Path(seed.__file__).parent / "content.json"


class Command(BaseCommand):
    help = "Fills an empty database with the current website. Does nothing if pages already exist."

    @transaction.atomic
    def handle(self, **options):
        data = json.loads(DATA.read_text(encoding="utf-8"))
        if Page.objects.exists():
            added = self.add_pages(data)
            self.stdout.write(f"Your content is untouched. New pages added: {added}.")
            return
        pictures = {}

        def picture(url, title):
            if url not in pictures:
                pictures[url] = Media.objects.create(
                    kind=Media.IMAGE, title=title, alt=title, external_url=url
                )
            return pictures[url]

        settings = SiteSettings.load()
        for name, value in seed.SETTINGS.items():
            setattr(settings, name, value)
        settings.save()

        for icon, s in zip(seed.SERVICE_ICONS, data["services"], strict=True):
            Service.objects.create(
                title=s["title"], slug=s["slug"], subtitle=s["subtitle"], description=s["description"],
                points="\n".join(s["points"]), icon=icon, image=picture(s["image_url"], s["title"]),
                show_funds=s["slug"] == "unit-trust-fund-management",
            )  # fmt: skip
        for name, slug, icon, summary in seed.FUNDS:
            fact = next((x for x in data["facts"] if name.lower() in x["name"].lower()), None)
            terms = {}
            if fact:
                terms = {
                    "minimum_amount": fact["min"], "minimum_period": fact["period"],
                    "risk_profile": fact["risk"], "income": fact["income"], "valuation": fact["valuation"],
                    **{k: fact[k] for k in ("management_fee", "initial_fee", "withdrawal_fee",
                                            "early_withdrawal_fee")},
                }  # fmt: skip
            Fund.objects.create(name=name, slug=slug, icon=icon, summary=summary, **terms)
        for t in data["team"]:
            TeamMember.objects.create(
                name=t["name"], designation=t["designation"], group=t["group"], bio=t["bio"],
                photo=picture(t["photo_url"], t["name"]),
            )  # fmt: skip
        for g in data["faqs"]:
            group = FaqGroup.objects.create(name=g["name"])
            for q in g["faqs"]:
                Faq.objects.create(group=group, question=q["q"], answer=q["a"])
        for name, address, phone in seed.BRANCHES:
            Branch.objects.create(name=name, address=address, phone=phone)

        for location, items in seed.MENUS.items():
            for label, link, children in items:
                parent = MenuItem.objects.create(location=location, label=label, link=link)
                if children == "services":
                    children = [(s["title"], f"/products/{s['slug']}") for s in data["services"]]
                for text, target in children:
                    MenuItem.objects.create(location=location, parent=parent, label=text, link=target)

        self.add_pages(data)
        self.stdout.write(self.style.SUCCESS(f"Added {Page.objects.count()} pages and their content."))

    def add_pages(self, data):
        """Adds the pages the website relies on, skipping any that exist. Returns how many are new."""
        now, added = timezone.now(), 0
        for p in seed.pages(data["about"], data["points"]):
            if Page.objects.filter(path=p["path"]).exists():
                continue
            added += 1
            page = Page.objects.create(
                name=p["name"], path=p["path"], is_system=True, published_at=now,
                content=clean_content(p["content"]),
            )  # fmt: skip
            PageVersion.objects.create(page=page, content=page.content)
        return added
