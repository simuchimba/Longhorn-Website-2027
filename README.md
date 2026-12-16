# Longhorn Associates Redesign

I want us to work on the Revamp of the official Longhorn Associates Website. you can check it out on https://longhorn-associates.com/.

The site isnt so professional. lets revamp it. should have a very unique user interface for to catch user attention and experience and should be responsive on all devices. make sure all the pages on the current website are also in the new website and feel free to add features that you feel will be necessary for the site to stand out. need it to look profressional and neat.

This project was built with [Lovable](https://lovable.dev).

## Website dashboard

The team edits the website at http://localhost:8000/admin/. It is a Django app in `backend/` with a PostgreSQL database.

1. Double-click `setup.bat` once. It asks for your PostgreSQL password, creates the database, adds the current website content and prints your login.
2. Double-click `start.bat` whenever you want to work. It opens the website and the dashboard.

Forgotten the administrator password? In `backend`, run `.venv\Scripts\python.exe manage.py make_admin --reset`.

See `backend/README.md` for going live, backups and how it all fits together.

## Publishing to Vercel

Double-click `publish.bat`. It saves everything published in the dashboard into the website, with its pictures, then sends the website to Vercel. The dashboard stays on your computer, so run it again after each round of changes.

Add `OPENAI_API_KEY` under Settings, Environment Variables in the Vercel project, then publish again. Until the dashboard has its own server, the contact and job forms ask people to email instead. Once it does, add `CMS_URL` and `CMS_KEY` there too and changes appear straight away.

## Chat assistant

The chat assistant uses your OpenAI API key, which stays on the server.

1. Put your key in `.env` as `OPENAI_API_KEY=...` (see `.env.example`). Never commit `.env`.
2. Run `npm run dev`.
3. Before publishing, add `OPENAI_API_KEY` to the host's secrets. `.env` is only read locally.

Its facts come from the dashboard, including anything added under Settings, Chat assistant. Its rules are in `src/lib/chat-knowledge.server.ts`.

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/bfe46102-f0d2-4a85-9672-b6db898d1b11).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
