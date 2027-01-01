import { forwardToBackend } from "@/app/api/_lib/praxis-server";

// Every backend route without a handler of its own. More specific routes win over this one,
// so a handler there has to export each method its path takes.
export {
  forwardToBackend as GET,
  forwardToBackend as POST,
  forwardToBackend as PUT,
  forwardToBackend as PATCH,
  forwardToBackend as DELETE,
};
