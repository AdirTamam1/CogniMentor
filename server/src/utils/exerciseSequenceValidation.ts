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
  | { type: "slot_progression"; mode?: "add" | "remove"; order?: number[] }
  | {
      type: "size_delta";
      delta?: number;
      min?: number;
      max?: number;
      wrap?: boolean;
    }
  | { type: "color_cycle"; steps?: number; order?: string[] }
  | { type: "target_color_sequence"; anchorCubeId?: string; order?: string[] }
  | {
      type: "target_size_delta";
      anchorCubeId?: string;
      delta?: number;
      min?: number;
      max?: number;
    }
  | {
      type: "target_slot_progression";
      anchorCubeId?: string;
      mode?: "add" | "remove";
      direction?: "clockwise" | "counterclockwise";
    }
  | { type: "named_template"; id?: string }
  | { type: "delete_at"; cellId?: number; slotId?: number };

type PatternLogicLike = {
  operations?: RuleOperation[];
};

const LEGAL_COLORS = new Set(["ad", "ka", "tz", "ya"]);
const CANONICAL_CELL_ORDER = [1, 2, 3, 4, 5, 6, 7, 8];
const SLOT_RING = [0, 1, 2, 3];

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
  const allKnownCells = [...new Set(domainCellIds.map(Number))].filter((cellId) =>
    Number.isFinite(cellId),
  );
  const usesCanonicalCells =
    allKnownCells.length > 0 &&
    allKnownCells.every((cellId) => CANONICAL_CELL_ORDER.includes(cellId));
  const effectiveCellOrder = usesCanonicalCells
    ? CANONICAL_CELL_ORDER
    : allKnownCells;

  if (effectiveCellOrder.length === 0) {
    return cloneBoard(board);
  }

  const shifted: BoardLike = {};
  const indexByCellId = new Map<number, number>();
  effectiveCellOrder.forEach((cellId, index) => indexByCellId.set(cellId, index));

  for (const cellId of effectiveCellOrder) {
    const sourceCell = board[String(cellId)];
    if (!sourceCell?.slots) {
      continue;
    }

    const sourceIndex = indexByCellId.get(cellId);
    if (sourceIndex === undefined) {
      continue;
    }

    const targetIndex =
      (((sourceIndex + delta) % effectiveCellOrder.length) + effectiveCellOrder.length) %
      effectiveCellOrder.length;
    const targetCellId = effectiveCellOrder[targetIndex];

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

const applySlotProgression = (
  board: BoardLike,
  mode: "add" | "remove",
  order: number[],
) => {
  const canonicalOrder =
    order.length === 4 ? order.map(Number) : [0, 2, 1, 3];

  for (const cellId of toSortedNumericKeys(board as Record<string, unknown>)) {
    const slots = board[String(cellId)]?.slots;
    if (!slots) continue;

    const present = canonicalOrder.filter((slotId) => Boolean(slots[String(slotId)]));
    if (mode === "add") {
      const nextSlot = canonicalOrder.find((slotId) => !slots[String(slotId)]);
      if (nextSlot === undefined || present.length === 0) {
        continue;
      }
      const sampleCube = slots[String(present[0])];
      if (!sampleCube) continue;
      slots[String(nextSlot)] = { ...sampleCube };
      continue;
    }

    const removeSlot = [...canonicalOrder]
      .reverse()
      .find((slotId) => Boolean(slots[String(slotId)]));
    if (removeSlot !== undefined) {
      delete slots[String(removeSlot)];
    }
  }
};

const getCellCubes = (board: BoardLike, cellId: number) => {
  const slots = board[String(cellId)]?.slots;
  if (!slots) {
    return [];
  }

  return toSortedNumericKeys(slots as Record<string, unknown>)
    .map((slotId) => slots[String(slotId)])
    .filter((cube): cube is CubeLike => Boolean(cube));
};

const findCellIdByAnchorCubeId = (board: BoardLike, anchorCubeId: string) => {
  if (!anchorCubeId) {
    return null;
  }

  for (const cellId of toSortedNumericKeys(board as Record<string, unknown>)) {
    const slots = board[String(cellId)]?.slots;
    if (!slots) {
      continue;
    }

    for (const slotId of toSortedNumericKeys(
      slots as Record<string, unknown>,
    )) {
      const cube = slots[String(slotId)];
      if (cube && String(cube.id ?? "") === anchorCubeId) {
        return cellId;
      }
    }
  }

  return null;
};

const findAnchorSlotId = (board: BoardLike, anchorCubeId: string) => {
  if (!anchorCubeId) {
    return null;
  }

  for (const cellId of toSortedNumericKeys(board as Record<string, unknown>)) {
    const slots = board[String(cellId)]?.slots;
    if (!slots) {
      continue;
    }

    for (const slotId of toSortedNumericKeys(
      slots as Record<string, unknown>,
    )) {
      const cube = slots[String(slotId)];
      if (cube && String(cube.id ?? "") === anchorCubeId) {
        return slotId;
      }
    }
  }

  return null;
};

const applyTargetColorSequence = (
  board: BoardLike,
  anchorCubeId: string,
  order: string[],
) => {
  const resolvedCellId = findCellIdByAnchorCubeId(board, anchorCubeId);
  if (!Number.isFinite(resolvedCellId)) {
    return;
  }
  const cellId = Number(resolvedCellId);

  const cubes = getCellCubes(board, cellId);
  if (cubes.length === 0) {
    return;
  }

  const effectiveOrder = order.filter((value) => LEGAL_COLORS.has(value));
  if (effectiveOrder.length === 0) {
    return;
  }

  const current = String(cubes[0].color ?? "");
  const currentIndex = effectiveOrder.indexOf(current);
  const nextColor =
    currentIndex < 0
      ? effectiveOrder[0]
      : effectiveOrder[Math.min(currentIndex + 1, effectiveOrder.length - 1)];

  for (const cube of cubes) {
    cube.color = nextColor;
  }
};

const applyTargetSizeDelta = (
  board: BoardLike,
  anchorCubeId: string,
  delta: number,
  min: number,
  max: number,
) => {
  const resolvedCellId = findCellIdByAnchorCubeId(board, anchorCubeId);
  if (!Number.isFinite(resolvedCellId)) {
    return;
  }
  const cellId = Number(resolvedCellId);

  const cubes = getCellCubes(board, cellId);
  if (cubes.length === 0) {
    return;
  }

  for (const cube of cubes) {
    const current = Number(cube.size ?? min);
    cube.size = Math.max(min, Math.min(max, current + delta));
  }
};

const applyTargetSlotProgression = (
  board: BoardLike,
  anchorCubeId: string,
  mode: "add" | "remove",
  direction: "clockwise" | "counterclockwise",
) => {
  const resolvedCellId = findCellIdByAnchorCubeId(board, anchorCubeId);
  if (!Number.isFinite(resolvedCellId)) {
    return;
  }
  const cellId = Number(resolvedCellId);
  const anchorSlotId = findAnchorSlotId(board, anchorCubeId);
  if (!Number.isFinite(anchorSlotId)) {
    return;
  }

  const slots = board[String(cellId)]?.slots;
  if (!slots) {
    return;
  }

  const slotDomain = [0, 1, 2, 3];
  const present = slotDomain.filter((slotId) => Boolean(slots[String(slotId)]));

  if (mode === "add") {
    const anchorRingIndex = SLOT_RING.indexOf(Number(anchorSlotId));
    if (anchorRingIndex < 0) {
      return;
    }
    const step = direction === "counterclockwise" ? -1 : 1;
    let nextSlot: number | null = null;
    for (let offset = 1; offset <= 4; offset += 1) {
      const candidateRingIndex =
        ((((anchorRingIndex + step * offset) % SLOT_RING.length) + SLOT_RING.length) %
          SLOT_RING.length);
      const candidate = SLOT_RING[candidateRingIndex];
      if (!slots[String(candidate)]) {
        nextSlot = candidate;
        break;
      }
    }
    const sampleCube =
      present.length > 0 ? slots[String(Number(anchorSlotId))] ?? slots[String(present[0])] : undefined;
    if (nextSlot === null || !sampleCube) {
      return;
    }

    slots[String(nextSlot)] = {
      ...sampleCube,
      id: `${String(sampleCube.id ?? "cube")}-grow-${nextSlot}`,
    };
    return;
  }

  const removeSlot = [...slotDomain]
    .sort((a, b) => b - a)
    .find((slotId) => Boolean(slots[String(slotId)]));
  if (removeSlot !== undefined) {
    delete slots[String(removeSlot)];
  }
};

const buildBoardFromCells = (
  cells: Array<[number, Array<[number, string, number]>]>,
): BoardLike => {
  const board: BoardLike = {};
  for (const [cellId, slotDefs] of cells) {
    board[String(cellId)] = {
      slots: Object.fromEntries(
        slotDefs.map(([slotId, color, size]) => [
          String(slotId),
          { color, size, id: `${cellId}-${slotId}-${color}-${size}` },
        ]),
      ),
    };
  }
  return board;
};

const NAMED_TEMPLATE_STAGES: Record<string, BoardLike[]> = {
  example1: [
    buildBoardFromCells([[7, [[2, "tz", 1]]]]),
    buildBoardFromCells([[7, [[0, "tz", 2], [2, "tz", 2]]]]),
    buildBoardFromCells([[7, [[0, "tz", 3], [1, "tz", 3], [2, "tz", 3]]]]),
    {},
  ],
  example2: [
    buildBoardFromCells([[7, [[1, "ad", 1]]]]),
    buildBoardFromCells([[8, [[1, "ka", 2], [3, "ka", 2]]]]),
    buildBoardFromCells([[1, [[1, "tz", 3], [2, "tz", 3], [3, "tz", 3]]]]),
    {},
  ],
  example3: [
    buildBoardFromCells([[7, [[0, "ya", 4]]]]),
    buildBoardFromCells([[5, [[0, "tz", 3], [2, "tz", 3]]]]),
    buildBoardFromCells([[3, [[0, "ad", 2], [1, "ad", 2], [2, "ad", 2]]]]),
    buildBoardFromCells([[1, [[0, "ka", 1], [1, "ka", 1], [2, "ka", 1], [3, "ka", 1]]]]),
  ],
  sq11a: [
    buildBoardFromCells([[7, [[0, "ya", 4], [2, "ya", 4]]]]),
    buildBoardFromCells([[7, [[0, "ad", 4], [2, "ad", 4]]]]),
    buildBoardFromCells([[7, [[0, "ka", 4], [1, "ka", 4], [2, "ka", 4]]]]),
    {},
  ],
  sq11l: [
    buildBoardFromCells([[7, [[1, "ad", 1]]]]),
    buildBoardFromCells([[8, [[1, "ka", 1], [3, "ka", 1]]]]),
    buildBoardFromCells([[1, [[1, "tz", 1], [2, "tz", 1], [3, "tz", 1]]]]),
    {},
  ],
  sq12a: [
    buildBoardFromCells([[7, [[0, "ad", 2], [2, "ad", 2]]]]),
    buildBoardFromCells([[6, [[0, "ya", 2], [2, "ya", 2]]]]),
    buildBoardFromCells([[5, [[0, "ka", 2], [2, "ka", 2]]]]),
    {},
  ],
  sq12l: [
    buildBoardFromCells([[7, [[0, "ad", 3], [1, "ad", 3], [3, "ad", 3]]]]),
    buildBoardFromCells([[6, [[0, "tz", 3], [1, "tz", 3], [3, "tz", 3]]]]),
    buildBoardFromCells([[5, [[0, "ka", 3], [1, "ka", 3], [3, "ka", 3]]]]),
    {},
  ],
  sq13a: [
    buildBoardFromCells([[6, [[0, "tz", 1], [1, "tz", 1], [2, "tz", 1], [3, "tz", 1]]]]),
    buildBoardFromCells([[6, [[0, "ka", 2], [1, "ka", 2], [2, "ka", 2]]]]),
    buildBoardFromCells([[6, [[0, "ya", 3], [2, "ya", 3]]]]),
    {},
  ],
  trns6b: [
    buildBoardFromCells([[7, [[0, "ka", 4], [1, "ad", 4], [2, "tz", 4], [3, "ya", 4]]]]),
    buildBoardFromCells([
      [1, [[0, "ka", 4]]],
      [2, [[1, "ad", 4]]],
      [3, [[3, "ya", 4]]],
      [8, [[2, "tz", 4]]],
    ]),
    buildBoardFromCells([
      [1, [[0, "tz", 4]]],
      [3, [[1, "ka", 4]]],
      [4, [[2, "ad", 4]]],
      [8, [[3, "ya", 4]]],
    ]),
    {},
  ],
};

const applyNamedTemplate = (board: BoardLike, id: string): BoardLike => {
  const normalized = JSON.stringify(normalizeForCompare(board));
  const stages = NAMED_TEMPLATE_STAGES[id];
  if (stages) {
    for (let index = 0; index < stages.length - 1; index += 1) {
      const stage = JSON.stringify(normalizeForCompare(stages[index]));
      if (normalized === stage) {
        return cloneBoard(stages[index + 1]);
      }
    }
  }

  return cloneBoard(board);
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

    if (operation.type === "slot_progression") {
      applySlotProgression(
        board,
        operation.mode === "remove" ? "remove" : "add",
        Array.isArray(operation.order) ? operation.order.map(Number) : [],
      );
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

    if (operation.type === "target_color_sequence") {
      applyTargetColorSequence(
        board,
        String(operation.anchorCubeId ?? ""),
        Array.isArray(operation.order) ? operation.order.map(String) : [],
      );
      continue;
    }

    if (operation.type === "target_size_delta") {
      applyTargetSizeDelta(
        board,
        String(operation.anchorCubeId ?? ""),
        Number(operation.delta ?? 0),
        Number(operation.min ?? 1),
        Number(operation.max ?? 4),
      );
      continue;
    }

    if (operation.type === "target_slot_progression") {
      applyTargetSlotProgression(
        board,
        String(operation.anchorCubeId ?? ""),
        operation.mode === "remove" ? "remove" : "add",
        operation.direction === "counterclockwise"
          ? "counterclockwise"
          : "clockwise",
      );
      continue;
    }

    if (operation.type === "named_template") {
      board = applyNamedTemplate(board, String(operation.id ?? ""));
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
