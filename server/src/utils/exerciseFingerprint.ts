type CubeLike = {
  shape?: string;
  color?: string;
  size?: number;
};

type CellLike = {
  slots?: Record<string, CubeLike | undefined>;
};

type BoardLike = Record<string, CellLike | undefined>;

export type ExerciseFingerprintInput = {
  boards?: BoardLike[];
  targetBoard?: BoardLike;
};

const toSortedNumericKeys = (value: Record<string, unknown> | undefined) =>
  Object.keys(value || {})
    .map((key) => Number(key))
    .filter((key) => Number.isFinite(key))
    .sort((a, b) => a - b);

const normalizeBoard = (board?: BoardLike) => {
  const normalizedCells: Array<{
    cellId: number;
    slots: Array<{
      slotId: number;
      shape: string;
      color: string;
      size: number;
    }>;
  }> = [];

  for (const cellId of toSortedNumericKeys(board as Record<string, unknown>)) {
    const cell = board?.[String(cellId)];
    const slots = cell?.slots || {};
    const normalizedSlots: Array<{
      slotId: number;
      shape: string;
      color: string;
      size: number;
    }> = [];

    for (const slotId of toSortedNumericKeys(
      slots as Record<string, unknown>,
    )) {
      const cube = slots[String(slotId)];
      if (!cube) continue;

      normalizedSlots.push({
        slotId,
        shape: String(cube.shape ?? ""),
        color: String(cube.color ?? ""),
        size: Number(cube.size ?? 0),
      });
    }

    if (normalizedSlots.length > 0) {
      normalizedCells.push({ cellId, slots: normalizedSlots });
    }
  }

  return normalizedCells;
};

const fnv1a32 = (text: string) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

export const getExerciseFingerprint = (input: ExerciseFingerprintInput) => {
  const normalized = {
    boards: Array.isArray(input.boards)
      ? input.boards.map((board) => normalizeBoard(board))
      : [],
    targetBoard: normalizeBoard(input.targetBoard),
  };

  const canonical = JSON.stringify(normalized);
  return fnv1a32(canonical);
};
