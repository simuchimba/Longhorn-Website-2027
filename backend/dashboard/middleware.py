from django.conf import settings


class ContentSecurityPolicy:
    """Only this dashboard's own code may run here, and only the website may be framed."""

    def __init__(self, get_response):
        self.get_response = get_response
        self.policy = "; ".join([
            "default-src 'self'", "script-src 'self'", "style-src 'self'",
            "img-src 'self' data: blob: https:", f"frame-src {settings.FRONTEND_URL}",
            "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
        ])  # fmt: skip

    def __call__(self, request):
        response = self.get_response(request)
        if not request.path.startswith("/media/"):
            response.headers.setdefault("Content-Security-Policy", self.policy)
        if request.path.startswith("/admin/"):
            response.headers["Cache-Control"] = "no-store"
        return response
