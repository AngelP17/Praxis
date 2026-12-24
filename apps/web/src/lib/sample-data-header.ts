// Set by the web API routes on every answer that did not come from a backend.
export const SAMPLE_DATA_HEADER = "x-praxis-data";
export const SAMPLE_DATA_VALUE = "sample";

export function isSampleResponse(response: Response) {
  return response.headers.get(SAMPLE_DATA_HEADER) === SAMPLE_DATA_VALUE;
}
