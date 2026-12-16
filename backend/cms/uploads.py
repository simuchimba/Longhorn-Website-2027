import io
import zipfile
from pathlib import Path

from django.core.files.base import ContentFile
from django.utils.text import slugify
from PIL import Image, ImageOps, UnidentifiedImageError

from .models import Media

MAX_IMAGE, MAX_DOCUMENT, MAX_SIDE = 12 * 1024 * 1024, 20 * 1024 * 1024, 2400
MAX_PIXELS = 60_000_000
OFFICE = {".docx": "word/", ".xlsx": "xl/", ".pptx": "ppt/"}


class UploadError(Exception):
    pass


def is_real_document(data, suffix):
    """True for a PDF or an Office file that really is one."""
    if suffix not in OFFICE:
        return data[:5] == b"%PDF-"
    try:
        names = zipfile.ZipFile(io.BytesIO(data)).namelist()
    except zipfile.BadZipFile:
        return False
    return any(n.startswith(OFFICE[suffix]) for n in names)


def save_upload(data, filename, title="", alt="", media=None):
    """Checks a file by its contents, not its name, then stores it in the library."""
    path = Path(filename)
    suffix = path.suffix.lower()
    name = slugify(path.stem)[:60] or "file"
    media = media or Media()
    if data[:5] == b"%PDF-" or suffix in OFFICE:
        if len(data) > MAX_DOCUMENT:
            raise UploadError("Documents can be up to 20 MB.")
        if data[:5] == b"%PDF-":
            suffix = ".pdf"
        elif not is_real_document(data, suffix):
            raise UploadError("This file is damaged or isn't a real Office document.")
        media.kind = Media.DOCUMENT
    else:
        if len(data) > MAX_IMAGE:
            raise UploadError("Pictures can be up to 12 MB.")
        try:
            picture = Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP", "GIF"])
            if picture.width * picture.height > MAX_PIXELS:
                raise UploadError("This picture is too large. Use one under 60 megapixels.")
            # Re-saving drops hidden data such as the location a photo was taken.
            picture = ImageOps.exif_transpose(picture)
            picture = picture.convert("RGBA" if picture.has_transparency_data else "RGB")
            picture.thumbnail((MAX_SIDE, MAX_SIDE))
        except UploadError:
            raise
        except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as error:
            raise UploadError("Use a JPG, PNG, WebP, GIF, PDF, Word, Excel or PowerPoint file.") from error
        out = io.BytesIO()
        picture.save(out, "WEBP", quality=86, method=4)
        data, suffix = out.getvalue(), ".webp"
        media.kind, media.width, media.height = Media.IMAGE, picture.width, picture.height
    media.title = (title or media.title or path.stem.replace("-", " ").replace("_", " "))[:200]
    media.alt = (alt or media.alt)[:300]
    media.size = len(data)
    media.file.save(f"{name}{suffix}", ContentFile(data), save=False)
    media.external_url = ""
    media.save()
    return media
