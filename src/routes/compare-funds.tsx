import { createFileRoute } from "@tanstack/react-router";
import { cmsRoute } from "../components/cms-page";

export const Route = createFileRoute("/compare-funds")(cmsRoute("/compare-funds"));
