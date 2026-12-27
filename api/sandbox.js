import { serve } from "../sandbox/http.mjs"

export default function sandbox(request, response) {
  return serve(request, response, "https://docs.zommalabs.com")
}
