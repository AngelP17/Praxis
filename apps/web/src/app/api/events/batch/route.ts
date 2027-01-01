// Without this file the path would match events/[eventId], which only reads.
export { forwardToBackend as POST } from "@/app/api/_lib/praxis-server";
