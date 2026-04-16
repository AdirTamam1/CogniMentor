import { API_BASE_URL } from "../router/appShared";

export const parseJsonText = (rawText: string) => {
  try {
    return rawText ? JSON.parse(rawText) : null;
  } catch {
    return null;
  }
};

export const shouldRetryOnLocalhost = (response: Response, payload: any) => {
  const contentType = response.headers.get("content-type") || "";
  return (
    response.status === 404 &&
    API_BASE_URL !== "http://localhost:4000" &&
    (!payload || contentType.toLowerCase().includes("text/html"))
  );
};

export const sendJsonRequest = async (path: string, options: RequestInit) => {
  const send = async (baseUrl: string) => {
    const response = await fetch(`${baseUrl}${path}`, options);
    const rawText = await response.text();
    const payload = parseJsonText(rawText);
    return { response, payload, rawText };
  };

  let result = await send(API_BASE_URL);
  if (shouldRetryOnLocalhost(result.response, result.payload)) {
    result = await send("http://localhost:4000");
  }
  return result;
};
