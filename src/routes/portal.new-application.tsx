import { createFileRoute } from "@tanstack/react-router";
import { cmsRoute } from "../components/cms-page";

export const Route = createFileRoute("/portal/new-application")(
  cmsRoute("/portal/new-application"),
);
