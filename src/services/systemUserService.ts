import { API_BASE_URL, normalizeUserFromApi } from "../router/appShared";
import { sendJsonRequest } from "./apiClient";

export const fetchSystemUsersWithToken = async (token: string) => {
  const response = await fetch(`${API_BASE_URL}/systemUsers`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("systemUsers fetch failed");
  const payload = await response.json();
  const list = Array.isArray(payload?.systemUsers) ? payload.systemUsers : [];
  return list.map((item: any) => normalizeUserFromApi(item));
};

export const updateSystemUserWithToken = async (
  token: string,
  pathUserId: string,
  body: Record<string, unknown>,
) => {
  const result = await sendJsonRequest(`/systemUsers/${pathUserId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `system user update failed (${result.response.status})`,
    );
  }
  if (!result.payload?.systemUser) {
    throw new Error("invalid system user update response");
  }
  return normalizeUserFromApi(result.payload.systemUser);
};

export const createSystemUserWithToken = async (
  token: string,
  body: Record<string, unknown>,
) => {
  const result = await sendJsonRequest("/systemUsers", {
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
        `system user create failed (${result.response.status})`,
    );
  }
  if (!result.payload?.systemUser) {
    throw new Error("invalid system user create response");
  }
  return normalizeUserFromApi(result.payload.systemUser);
};

export const deleteSystemUserWithToken = async (
  token: string,
  pathUserId: string,
) => {
  const result = await sendJsonRequest(
    `/systemUsers/${encodeURIComponent(pathUserId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `system user delete failed (${result.response.status})`,
    );
  }
};
