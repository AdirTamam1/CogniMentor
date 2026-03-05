type CubeLike = {
  id?: string;
  shape?: string;
  color?: string;
  size?: number;
};

type CellLike = {
  slots?: Record<string, CubeLike | undefined>;
};

export type BoardLike = Record<string, CellLike | undefined>;

type RuleOperation =
  | { type: "rotate_clockwise"; steps?: number }
  | { type: "rotate_slots_clockwise"; steps?: number }
  | { type: "move_cells"; delta?: number }
  | {
      type: "size_delta";
      delta?: number;
      min?: number;
      max?: number;
      wrap?: boolean;
    }
  | { type: "color_cycle"; steps?: number; order?: string[] }
  | { type: "delete_at"; cellId?: number; slotId?: number };

type PatternLogicLike = {
  operations?: RuleOperation[];
};

const LEGAL_COLORS = new Set(["ad", "ka", "tz", "ya"]);

const toSortedNumericKeys = (value: Record<string, unknown> | undefined) =>
  Object.keys(value || {})
    .map((key) => Number(key))
    .filter((key) => Number.isFinite(key))
    .sort((a, b) => a - b);

const cloneBoard = (board: BoardLike): BoardLike =>
  JSON.parse(JSON.stringify(board || {})) as BoardLike;

const normalizeForCompare = (board: BoardLike, domainCellIds?: number[]) => {
  const cells =
    domainCellIds ?? toSortedNumericKeys(board as Record<string, unknown>);
  const normalized: Array<{
    cellId: number;
    slots: Array<{
      slotId: number;
      shape: string;
      color: string;
      size: number;
    }>;
  }> = [];

  for (const cellId of cells) {
    const slots = board?.[String(cellId)]?.slots;
    if (!slots) {
      continue;
    }

    const normalizedSlots = toSortedNumericKeys(
      slots as Record<string, unknown>,
    )
      .map((slotId) => {
        const cube = slots[String(slotId)];
        if (!cube) {
          return null;
        }

        return {
          slotId,
          shape: String(cube.shape ?? ""),
          color: String(cube.color ?? ""),
          size: Number(cube.size ?? 0),
        };
      })
      .filter(
        (
          slot,
        ): slot is {
          slotId: number;
          shape: string;
          color: string;
          size: number;
        } => Boolean(slot),
      );

    if (normalizedSlots.length > 0) {
      normalized.push({ cellId, slots: normalizedSlots });
    }
  }

  return normalized;
};

const boardsEqual = (a: BoardLike, b: BoardLike, domainCellIds: number[]) =>
  JSON.stringify(normalizeForCompare(a, domainCellIds)) ===
  JSON.stringify(normalizeForCompare(b, domainCellIds));

const withCellShift = (
  board: BoardLike,
  delta: number,
  domainCellIds: number[],
): BoardLike => {
  if (domainCellIds.length === 0) {
    return cloneBoard(board);
  }

  const shifted: BoardLike = {};
  const indexByCellId = new Map<number, number>();
  domainCellIds.forEach((cellId, index) => indexByCellId.set(cellId, index));

  for (const cellId of domainCellIds) {
    const sourceCell = board[String(cellId)];
    if (!sourceCell?.slots) {
      continue;
    }

    const sourceIndex = indexByCellId.get(cellId);
    if (sourceIndex === undefined) {
      continue;
    }

    const targetIndex =
      (((sourceIndex + delta) % domainCellIds.length) + domainCellIds.length) %
      domainCellIds.length;
    const targetCellId = domainCellIds[targetIndex];

    shifted[String(targetCellId)] = {
      slots: JSON.parse(JSON.stringify(sourceCell.slots)),
    };
  }

  return shifted;
};

const applySizeDelta = (
  board: BoardLike,
  delta: number,
  min: number,
  max: number,
  wrap: boolean,
) => {
  for (const cellId of toSortedNumericKeys(board as Record<string, unknown>)) {
    const slots = board[String(cellId)]?.slots;
    if (!slots) continue;

    for (const slotId of toSortedNumericKeys(
      slots as Record<string, unknown>,
    )) {
      const cube = slots[String(slotId)];
      if (!cube) continue;

      const current = Number(cube.size ?? min);
      let next = current + delta;

      if (wrap) {
        const span = max - min + 1;
        next = ((((next - min) % span) + span) % span) + min;
      } else {
        next = Math.max(min, Math.min(max, next));
      }

      cube.size = next;
    }
  }
};

const applyColorCycle = (board: BoardLike, steps: number, order: string[]) => {
  const colorOrder = order.filter((value) => LEGAL_COLORS.has(value));
  const effectiveOrder =
    colorOrder.length > 0 ? colorOrder : ["ad", "ka", "tz", "ya"];

  for (const cellId of toSortedNumericKeys(board as Record<string, unknown>)) {
    const slots = board[String(cellId)]?.slots;
    if (!slots) continue;

    for (const slotId of toSortedNumericKeys(
      slots as Record<string, unknown>,
    )) {
      const cube = slots[String(slotId)];
      if (!cube) continue;

      const current = String(cube.color ?? "");
      const index = effectiveOrder.indexOf(current);
      if (index < 0) continue;

      const nextIndex =
        (((index + steps) % effectiveOrder.length) + effectiveOrder.length) %
        effectiveOrder.length;
      cube.color = effectiveOrder[nextIndex];
    }
  }
};

const rotateSlotsClockwise = (board: BoardLike, steps: number) => {
  for (const cellId of toSortedNumericKeys(board as Record<string, unknown>)) {
    const slots = board[String(cellId)]?.slots;
    if (!slots) continue;

    const slotIds = toSortedNumericKeys(slots as Record<string, unknown>);
    const usesZeroBased = slotIds.some((slotId) => slotId === 0);
    const slotDomain = usesZeroBased ? [0, 1, 2, 3] : [1, 2, 3, 4];
    const slotIndex = new Map<number, number>();
    slotDomain.forEach((slotId, index) => slotIndex.set(slotId, index));

    const rotated: Record<string, CubeLike | undefined> = {};
    for (const slotId of slotIds) {
      const cube = slots[String(slotId)];
      if (!cube) continue;

      const fromIndex = slotIndex.get(slotId);
      if (fromIndex === undefined) {
        rotated[String(slotId)] = cube;
        continue;
      }

      const toIndex =
        (((fromIndex + steps) % slotDomain.length) + slotDomain.length) %
        slotDomain.length;
      const toSlotId = slotDomain[toIndex];
      rotated[String(toSlotId)] = cube;
    }

    board[String(cellId)] = { slots: rotated };
  }
};

export const validateBoardContent = (board: BoardLike) => {
  for (const cellId of toSortedNumericKeys(board as Record<string, unknown>)) {
    const slots = board[String(cellId)]?.slots;
    if (!slots) continue;

    for (const slotId of toSortedNumericKeys(
      slots as Record<string, unknown>,
    )) {
      const cube = slots[String(slotId)];
      if (!cube) continue;

      if (!LEGAL_COLORS.has(String(cube.color ?? ""))) {
        return `illegal color at cell ${cellId}, slot ${slotId}`;
      }

      const size = Number(cube.size);
      if (!Number.isInteger(size) || size < 1 || size > 4) {
        return `illegal size at cell ${cellId}, slot ${slotId}`;
      }
    }
  }

  return null;
};

export const applyOperations = (
  inputBoard: BoardLike,
  operations: RuleOperation[],
  domainCellIds: number[],
): BoardLike => {
  let board = cloneBoard(inputBoard);

  for (const operation of operations) {
    if (operation.type === "rotate_clockwise") {
      const steps = Number(operation.steps ?? 1);
      if (![1, 2, 3].includes(steps)) {
        throw new Error("rotate_clockwise supports steps 1|2|3 only");
      }
      board = withCellShift(board, steps, domainCellIds);
      continue;
    }

    if (operation.type === "rotate_slots_clockwise") {
      const steps = Number(operation.steps ?? 1);
      if (![1, 2, 3].includes(steps)) {
        throw new Error("rotate_slots_clockwise supports steps 1|2|3 only");
      }
      rotateSlotsClockwise(board, steps);
      continue;
    }

    if (operation.type === "move_cells") {
      const delta = Number(operation.delta ?? 0);
      board = withCellShift(board, delta, domainCellIds);
      continue;
    }

    if (operation.type === "size_delta") {
      applySizeDelta(
        board,
        Number(operation.delta ?? 0),
        Number(operation.min ?? 1),
        Number(operation.max ?? 4),
        Boolean(operation.wrap ?? true),
      );
      continue;
    }

    if (operation.type === "color_cycle") {
      applyColorCycle(
        board,
        Number(operation.steps ?? 1),
        Array.isArray(operation.order) ? operation.order.map(String) : [],
      );
      continue;
    }

    if (operation.type === "delete_at") {
      const cellId = Number(operation.cellId);
      const slotId = Number(operation.slotId);
      if (Number.isFinite(cellId) && Number.isFinite(slotId)) {
        const slots = board[String(cellId)]?.slots;
        if (slots) {
          delete slots[String(slotId)];
        }
      }
    }
  }

  return board;
};

export const validateSequenceFromPattern = (input: {
  boards: BoardLike[];
  targetBoard: BoardLike;
  patternLogic?: PatternLogicLike;
}) => {
  if (!Array.isArray(input.boards) || input.boards.length !== 3) {
    return {
      ok: false,
      reason: "boards must contain exactly 3 boards" as const,
    };
  }

  for (let i = 0; i < input.boards.length; i += 1) {
    const error = validateBoardContent(input.boards[i]);
    if (error) {
      return { ok: false, reason: `board ${i + 1}: ${error}` as const };
    }
  }

  const targetError = validateBoardContent(input.targetBoard);
  if (targetError) {
    return { ok: false, reason: `target board: ${targetError}` as const };
  }

  const operations = input.patternLogic?.operations;
  if (!Array.isArray(operations) || operations.length === 0) {
    return {
      ok: false,
      reason: "patternLogic.operations is required" as const,
    };
  }

  const domainCellIdSet = new Set<number>();
  const allBoards = [...input.boards, input.targetBoard];
  for (const board of allBoards) {
    for (const cellId of toSortedNumericKeys(
      board as Record<string, unknown>,
    )) {
      domainCellIdSet.add(cellId);
    }
  }

  const domainCellIds = Array.from(domainCellIdSet).sort((a, b) => a - b);

  try {
    const b2 = applyOperations(input.boards[0], operations, domainCellIds);
    if (!boardsEqual(b2, input.boards[1], domainCellIds)) {
      return { ok: false, reason: "board2 != Rule(board1)" as const };
    }

    const b3 = applyOperations(input.boards[1], operations, domainCellIds);
    if (!boardsEqual(b3, input.boards[2], domainCellIds)) {
      return { ok: false, reason: "board3 != Rule(board2)" as const };
    }

    const target = applyOperations(input.boards[2], operations, domainCellIds);
    if (!boardsEqual(target, input.targetBoard, domainCellIds)) {
      return { ok: false, reason: "targetBoard != Rule(board3)" as const };
    }

    return { ok: true as const };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "invalid operations",
    };
  }
};
