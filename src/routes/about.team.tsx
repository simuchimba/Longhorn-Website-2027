import { createFileRoute } from "@tanstack/react-router";
import { cmsRoute } from "../components/cms-page";

export const Route = createFileRoute("/about/team")(cmsRoute("/about/team"));
