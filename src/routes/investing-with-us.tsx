import { createFileRoute } from "@tanstack/react-router";
import { cmsRoute } from "../components/cms-page";

export const Route = createFileRoute("/investing-with-us")(cmsRoute("/investing-with-us"));
