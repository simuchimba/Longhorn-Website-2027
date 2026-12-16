import { createFileRoute } from "@tanstack/react-router";
import { cmsRoute } from "../components/cms-page";

export const Route = createFileRoute("/portal/account-help")(cmsRoute("/portal/account-help"));
