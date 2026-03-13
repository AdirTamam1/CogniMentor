export type AvatarRecord = {
  id: string;
  src: string;
};

const stringifyMongoId = (value: unknown) => {
  if (value && typeof value === "object" && "toString" in (value as object)) {
    try {
      return String((value as { toString: () => string }).toString()).trim();
    } catch {
      return "";
    }
  }

  return String(value ?? "").trim();
};

export const normalizeAvatarId = (value: unknown) => {
  const raw = stringifyMongoId(value);
  if (!raw) return "";

  if (/^\d+$/.test(raw)) {
    return String(Number(raw));
  }

  return raw;
};

export const normalizeAvatarRecord = (raw: any): AvatarRecord | null => {
  const id = normalizeAvatarId(raw?.id ?? raw?._id ?? raw?.avatarId ?? raw?.avatar);
  const src = String(raw?.src ?? raw?.url ?? raw?.image ?? "").trim();

  if (!id || !src) {
    return null;
  }

  return { id, src };
};

export const normalizeAvatarRecords = (rawList: any[]): AvatarRecord[] =>
  rawList
    .map(normalizeAvatarRecord)
    .filter((item): item is AvatarRecord => Boolean(item));

export const getAvatarImageUriFromSource = (source?: string | null) => {
  const normalizedSource = String(source ?? "").trim();
  if (!normalizedSource) return null;

  return normalizedSource.replace(/\/svg(\?|$)/, "/png$1");
};

export const findAvatarById = (
  avatars: AvatarRecord[] | undefined,
  avatarId: unknown,
) => {
  const normalizedAvatarId = normalizeAvatarId(avatarId);
  if (!normalizedAvatarId) return undefined;

  return avatars?.find(
    (avatar) => normalizeAvatarId(avatar.id) === normalizedAvatarId,
  );
};
