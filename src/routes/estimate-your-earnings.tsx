import { createFileRoute } from "@tanstack/react-router";
import { cmsRoute } from "../components/cms-page";

export const Route = createFileRoute("/estimate-your-earnings")(
  cmsRoute("/estimate-your-earnings"),
);
