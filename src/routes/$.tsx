import { createFileRoute } from "@tanstack/react-router";
import { cmsRoute } from "../components/cms-page";

// Pages added in the dashboard, at whatever address was chosen there.
export const Route = createFileRoute("/$")(
  cmsRoute((splat) => `/${splat.replace(/\/+$/, "")}`.slice(0, 200)),
);
