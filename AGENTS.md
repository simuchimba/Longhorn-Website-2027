<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Website structure
- Use real file routes for every original company, product, fund and client-service page so each is directly reachable and shareable.
- Website content lives in PostgreSQL and is edited in the Django dashboard (backend/). Do not hardcode copy in routes. Pages are lists of sections: describe a section in backend/cms/blocks.py and draw it in src/components/blocks.tsx.
- src/lib/cms.server.ts reads the content. src/lib/cms-snapshot.json is the copy shown if the backend is unreachable; refresh it with `python manage.py export_snapshot`, never by hand.
- Keep application, recovery and sign-in actions linked to the official existing website/client system until an authorised integration is supplied; never collect credentials or simulate successful submissions.
- Use semantic ivory, ink and Longhorn-red tokens in src/styles.css for a consistent editorial visual identity.
- Validate calculator inputs with the shared projection schema at both the form and calculation boundary; calculations stay browser-local and official rates must never be invented.
- The site assistant (src/routes/api.chat.ts) deliberately calls OpenAI with the owner's own OPENAI_API_KEY, not Lovable's gateway. Keep the key server-side and never prefix it with VITE_.
- The assistant answers only from the published content in the dashboard. It must not quote returns, give personal advice or collect credentials.
