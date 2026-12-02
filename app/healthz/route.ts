// Liveness probe for the Docker HEALTHCHECK and the reverse proxy. It never calls the backend, so the
// frontend container is not reported unhealthy just because the API is down.
export function GET() {
  return Response.json({ status: "ok" });
}
