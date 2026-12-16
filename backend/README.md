# Longhorn website dashboard

Django and PostgreSQL. The public website (the TanStack app one folder up) reads published content from this server's `/api/`. Visitors never talk to it directly, except to load pictures and documents.

| Folder | What it holds |
| --- | --- |
| `cms/` | Content models, the sections pages are built from (`blocks.py`), the public API, uploads, starting content |
| `dashboard/` | The screens the team uses. Page builder source is in `dashboard/src`; run `npm install` and `npm run build` there after changing it |
| `media/` | Uploaded pictures and documents. Back this up with the database |
| `private/` | CVs. They can only be downloaded by a signed-in administrator or recruiter. Back this up too, and keep it private |

## Everyday commands

Run these in this folder, with `.venv\Scripts\python.exe` in place of `python`:

- `python manage.py test` runs the tests
- `python manage.py export_snapshot` refreshes the copy the website shows if this server is down. Do this before each website release
- `python manage.py copy_photos` copies pictures that still load from another website
- `python manage.py make_admin --reset` gives `admin` a new temporary password

## Roles

- Administrator: everything, including people, settings and activity
- Editor: pages, menus, media and content
- Client support: enquiries only
- Recruiter: job openings and applications only. Editors and client support can never open CVs

## Going live

1. Put this folder on a server with PostgreSQL and its own address, such as `https://cms.longhorn-associates.com`. Cloudflare Workers can run the website but not this.
2. Create `backend/.env` from `.env.example` with `DEBUG=0`, a new `SECRET_KEY` and `SITE_API_KEY`, your `ALLOWED_HOSTS`, and the real `FRONTEND_URL` and `BACKEND_URL`, both `https`.
3. Run `python manage.py migrate`, `python manage.py collectstatic --no-input`, then `python serve.py`.
4. Put a web server with HTTPS in front of it, passing requests to port 8000 and overwriting `X-Forwarded-For` and `X-Forwarded-Proto`. Then set `BEHIND_PROXY=1`.
5. In the website's hosting secrets, set `CMS_URL` to the same address and `CMS_KEY` to the same value as `SITE_API_KEY`.
6. Back up the database and the `media` and `private` folders every day.

Enquiries and job applications hold personal details. Decide how long to keep them, and delete old ones. Deleting an application also deletes its CV.
