import {
  ApiError,
  MediationStatusPayload,
  MediationWindowPayload,
} from "../router/appShared";
import { sendJsonRequest } from "./apiClient";

export const sendMediationRequestWithToken = async (
  token: string,
  path: string,
  method: "GET" | "POST",
  body?: Record<string, unknown>,
) => {
  const result = await sendJsonRequest(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!result.response.ok) {
    const error = new Error(
      result.payload?.error ||
        `mediation request failed (${result.response.status})`,
    ) as ApiError;
    error.status = result.response.status;
    throw error;
  }
  return result.payload;
};

export const createMediationEntryWithToken = async (
  token: string,
  participantId: string,
) => sendMediationRequestWithToken(token, "/mediations/entry", "POST", { participantId });

export const leaveMediationEntryWithToken = async (
  token: string,
  participantId: string,
) => sendMediationRequestWithToken(token, "/mediations/leave", "POST", { participantId });

export const unlinkMediationEntryWithToken = async (
  token: string,
  participantId: string,
) => sendMediationRequestWithToken(token, "/mediations/unlink", "POST", { participantId });

export const startMediationWithToken = async (
  token: string,
  participantId: string,
) => sendMediationRequestWithToken(token, "/mediations/start", "POST", { participantId });

export const stopMediationWithToken = async (token: string, participantId: string) =>
  sendMediationRequestWithToken(token, "/mediations/stop", "POST", { participantId });

export const startAllMediationsWithToken = async (token: string) =>
  sendMediationRequestWithToken(token, "/mediations/start-all", "POST");

export const stopAllMediationsWithToken = async (token: string) =>
  sendMediationRequestWithToken(token, "/mediations/stop-all", "POST");

export const fetchMyMediationStatusWithToken = async (token: string) =>
  (await sendMediationRequestWithToken(token, "/mediations/status-mine", "GET")) as MediationStatusPayload;

export const fetchMediationStatusWithToken = async (
  token: string,
  participantId: string,
) =>
  (await sendMediationRequestWithToken(
    token,
    `/mediations/status/${encodeURIComponent(participantId)}`,
    "GET",
  )) as MediationStatusPayload;

export const fetchMediationWindowWithToken = async (
  token: string,
  participantId: string,
  fromMs: number,
  toMs: number,
) =>
  (await sendMediationRequestWithToken(
    token,
    `/mediations/participant/${encodeURIComponent(participantId)}?fromMs=${fromMs}&toMs=${toMs}`,
    "GET",
  )) as MediationWindowPayload;
