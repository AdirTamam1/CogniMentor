import {
  normalizeUserFromApi,
} from "../router/appShared";
import { API_BASE_URL } from "../router/appShared";
import { sendJsonRequest } from "./apiClient";

export const verifyTokenAndLoadUser = async (token: string) => {
  const meResponse = await fetch(`${API_BASE_URL}/auth/me`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!meResponse.ok) {
    throw new Error("token verification failed");
  }

  const meData = await meResponse.json();
  if (!meData?.user) {
    throw new Error("missing user in verification response");
  }

  return normalizeUserFromApi(meData.user);
};

export const updateLastSubgroupWithToken = async (
  token: string,
  participantId: string,
) => {
  const result = await sendJsonRequest("/auth/last-subgroup", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ participantId }),
  });

  if (!result.response.ok) {
    throw new Error(
      result.payload?.error || "last subgroup participant list update failed",
    );
  }
  if (!result.payload?.user) {
    throw new Error("invalid user payload after last subgroup update");
  }
  return normalizeUserFromApi(result.payload.user);
};

export const clearLastSubgroupWithToken = async (token: string) => {
  const result = await sendJsonRequest("/auth/last-subgroup", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ lastSubgroup: [] }),
  });

  if (!result.response.ok) {
    throw new Error(result.payload?.error || "last subgroup reset failed");
  }
  if (!result.payload?.user) {
    throw new Error("invalid user payload after last subgroup reset");
  }
  return normalizeUserFromApi(result.payload.user);
};
