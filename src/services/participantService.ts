import { API_BASE_URL, ApiError, normalizeFetchedAvatars, normalizeParticipantFromApi } from "../router/appShared";
import { Exercise as ExerciseType } from "../../packages/types";
import { sendJsonRequest } from "./apiClient";

export const fetchAvatars = async (
  fallbackAvatars: Array<{ id: string; src: string }>,
) => {
  const result = await sendJsonRequest("/avatars", { method: "GET" });
  if (!result.response.ok) {
    console.warn("avatars fetch failed, using fallback");
    return fallbackAvatars;
  }
  const list = Array.isArray(result.payload?.avatars)
    ? result.payload.avatars
    : fallbackAvatars;
  return normalizeFetchedAvatars(list, fallbackAvatars);
};

export const fetchParticipantsWithToken = async (token: string) => {
  const result = await sendJsonRequest("/participants", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `participants fetch failed (${result.response.status})`,
    );
  }

  const list = Array.isArray(result.payload?.participants)
    ? result.payload.participants
    : [];
  return list.map((item: any) => normalizeParticipantFromApi(item));
};

export const fetchExerciseBySessionStep = async (session: number, step: number) => {
  const response = await fetch(
    `${API_BASE_URL}/exercises/session/${session}/step/${step}`,
    { method: "GET" },
  );

  if (!response.ok) {
    const error = new Error("exercise fetch failed") as ApiError;
    error.status = response.status;
    throw error;
  }

  const payload = await response.json();
  if (!payload?.exercise) {
    throw new Error("missing exercise in response");
  }
  return payload.exercise as ExerciseType;
};

export const updateParticipantAvatar = async (
  participantId: string,
  avatarId: string,
) => {
  const result = await sendJsonRequest("/participants/avatar", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ participantId, avatarId }),
  });

  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `participant avatar update failed (${result.response.status})`,
    );
  }

  return result.payload?.participant;
};

export const advanceParticipantWithToken = async (
  token: string,
  participantId: string,
) => {
  const response = await fetch(
    `${API_BASE_URL}/participants/${participantId}/advance`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    },
  );
  if (!response.ok) throw new Error("participant advance failed");
  const payload = await response.json();
  if (!payload?.participant) throw new Error("missing participant in advance response");
  return payload.participant as {
    participantId?: string;
    currentSession?: number;
    currentStep?: number;
  };
};

export const activateParticipantWithToken = async (
  token: string,
  participantId: string,
) => {
  const response = await fetch(
    `${API_BASE_URL}/participants/${participantId}/activate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    },
  );
  if (!response.ok) throw new Error("participant activate failed");
  const payload = await response.json();
  if (!payload?.participant) throw new Error("missing participant in activate response");
  return normalizeParticipantFromApi(payload.participant);
};

export const deactivateParticipantWithToken = async (
  token: string,
  participantId: string,
) => {
  const response = await fetch(
    `${API_BASE_URL}/participants/${participantId}/deactivate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    },
  );
  if (!response.ok) throw new Error("participant deactivate failed");
  const payload = await response.json();
  if (!payload?.participant) throw new Error("missing participant in deactivate response");
  return normalizeParticipantFromApi(payload.participant);
};

export const updateParticipantWithToken = async (
  token: string,
  pathParticipantId: string,
  body: Record<string, unknown>,
) => {
  const result = await sendJsonRequest(`/participants/${pathParticipantId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!result.response.ok) {
    const fallbackMessage =
      result.rawText && result.rawText.trim().length > 0
        ? `participant update failed (${result.response.status})`
        : "participant update failed";
    throw new Error(result.payload?.error || fallbackMessage);
  }
  if (!result.payload?.participant) {
    throw new Error("invalid update response from server");
  }
  return normalizeParticipantFromApi(result.payload.participant);
};

export const createParticipantWithToken = async (
  token: string,
  body: Record<string, unknown>,
) => {
  const result = await sendJsonRequest("/participants", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `participant create failed (${result.response.status})`,
    );
  }
  if (!result.payload?.participant) {
    throw new Error("invalid create response from server");
  }
  return normalizeParticipantFromApi(result.payload.participant);
};

export const deleteParticipantWithToken = async (
  token: string,
  pathParticipantId: string,
) => {
  const result = await sendJsonRequest(
    `/participants/${encodeURIComponent(pathParticipantId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `participant delete failed (${result.response.status})`,
    );
  }
};
