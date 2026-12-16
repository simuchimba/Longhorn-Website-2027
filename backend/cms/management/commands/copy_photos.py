from urllib.request import Request, urlopen

from django.core.management.base import BaseCommand

from cms.models import Media
from cms.uploads import MAX_IMAGE, UploadError, save_upload


class Command(BaseCommand):
    help = "Copies pictures hosted on other websites into the media library."

    def handle(self, **options):
        done = failed = 0
        for media in Media.objects.filter(file="", kind=Media.IMAGE).exclude(external_url=""):
            url = media.external_url
            try:
                request = Request(url, headers={"User-Agent": "Mozilla/5.0 (Longhorn website setup)"})
                with urlopen(request, timeout=20) as response:
                    save_upload(response.read(MAX_IMAGE + 1), url.rsplit("/", 1)[-1], media=media)
                done += 1
            except (OSError, UploadError) as error:
                failed += 1
                self.stderr.write(f"Could not copy {media.title}: {error}")
        self.stdout.write(f"Copied {done} pictures." + (f" {failed} still load from their old address." if failed else ""))
