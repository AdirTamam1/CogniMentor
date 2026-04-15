import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { BoardState, CubeColor, Exercise, SlotId } from "../../packages/types";
import { Board } from "./Board";

// helper types
interface PiecePlacement {
  slotKey: string | null;
  color: CubeColor;
  size: 1 | 2 | 3 | 4;
}

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: "#D32F2F",
  [CubeColor.Blue]: "#1976D2",
  [CubeColor.Yellow]: "#FBC02D",
  [CubeColor.Green]: "#388E3C",
};

const bankOrder: CubeColor[] = [
  CubeColor.Red,
  CubeColor.Blue,
  CubeColor.Yellow,
  CubeColor.Green,
];
const bankSizes: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
const slotSize = 44;

const buildBoardStateFromPlacements = (
  placements: Record<string, PiecePlacement>,
): BoardState => {
  const state: BoardState = {};
  Object.entries(placements).forEach(([pieceId, placement]) => {
    if (!placement.slotKey) return;
    const [cellIdStr, slotIdStr] = placement.slotKey.split("-");
    const cellId = Number(cellIdStr);
    const slotId = Number(slotIdStr) as SlotId;
    state[cellId] = state[cellId] || { slots: {} };
    state[cellId].slots[slotId] = {
      id: pieceId,
      color: placement.color,
      size: placement.size,
    };
  });
  return state;
};

type SolverOperation =
  | { type: "rotate_clockwise"; steps: 1 | 2 | 3 }
  | { type: "rotate_slots_clockwise"; steps: 1 | 2 | 3 }
  | { type: "move_cells"; delta: -3 | -2 | -1 | 1 | 2 | 3 }
  | { type: "size_delta"; delta: -1 | 1 }
  | {
      type: "target_size_delta";
      anchorCubeId: string;
      delta: -1 | 1;
    }
  | {
      type: "target_color_sequence";
      anchorCubeId: string;
      order: CubeColor[];
    }
  | {
      type: "target_slot_progression";
      anchorCubeId: string;
      mode: "add" | "remove";
      direction: "clockwise" | "counterclockwise";
    }
  | { type: "color_cycle"; steps: -1 | 1; order: CubeColor[] }
  | { type: "slot_progression"; mode: "add" | "remove"; order: SlotId[] }
  | {
      type: "named_template";
      id:
        | "example1"
        | "example2"
        | "example3"
        | "sq11a"
        | "sq11l"
        | "sq12a"
        | "sq12l"
        | "sq13a"
        | "trns6b";
    };

const allCells = [1, 2, 3, 4, 5, 6, 7, 8];
const defaultSlotOrder: SlotId[] = [0, 1, 2, 3];
const slotRing: SlotId[] = [0, 1, 2, 3];
const sampleColorOrders: CubeColor[][] = [
  [CubeColor.Red, CubeColor.Blue, CubeColor.Yellow, CubeColor.Green],
  [CubeColor.Green, CubeColor.Yellow, CubeColor.Red, CubeColor.Blue],
  [CubeColor.Green, CubeColor.Red, CubeColor.Blue, CubeColor.Yellow],
  [CubeColor.Red, CubeColor.Green, CubeColor.Blue, CubeColor.Yellow],
  [CubeColor.Red, CubeColor.Yellow, CubeColor.Blue, CubeColor.Green],
  [CubeColor.Yellow, CubeColor.Blue, CubeColor.Green, CubeColor.Red],
];
const colorSteps: Array<-1 | 1> = [-1, 1];

const cloneBoardState = (board: BoardState): BoardState => {
  const next: BoardState = {};
  Object.entries(board || {}).forEach(([cellKey, cellValue]) => {
    if (!cellValue?.slots) return;
    const clonedSlots: Record<number, any> = {};
    Object.entries(cellValue.slots).forEach(([slotKey, cube]) => {
      if (!cube) return;
      clonedSlots[Number(slotKey)] = { ...cube };
    });
    if (Object.keys(clonedSlots).length > 0) {
      next[Number(cellKey)] = { slots: clonedSlots };
    }
  });
  return next;
};

const applyRotateCells = (board: BoardState, steps: 1 | 2 | 3): BoardState => {
  const rotated: BoardState = {};

  Object.entries(board || {}).forEach(([cellKey, cellValue]) => {
    if (!cellValue?.slots || Object.keys(cellValue.slots).length === 0) return;

    const cellId = Number(cellKey);
    const index = allCells.indexOf(cellId);
    if (index < 0) {
      rotated[cellId] = { slots: { ...cellValue.slots } };
      return;
    }

    const targetIndex =
      (((index - steps) % allCells.length) + allCells.length) % allCells.length;
    const targetCell = allCells[targetIndex];
    rotated[targetCell] = { slots: { ...cellValue.slots } };
  });

  return rotated;
};

const applyRotateInsideCell = (
  board: BoardState,
  steps: 1 | 2 | 3,
): BoardState => {
  const next = cloneBoardState(board);

  Object.entries(next).forEach(([cellKey, cellValue]) => {
    if (!cellValue?.slots) return;

    const rotatedSlots: Record<number, any> = {};
    Object.entries(cellValue.slots).forEach(([slotKey, cube]) => {
      if (!cube) return;
      const slotId = Number(slotKey);
      const targetSlot = (((slotId - steps) % 4) + 4) % 4;
      rotatedSlots[targetSlot] = cube;
    });

    next[Number(cellKey)] = { slots: rotatedSlots };
  });

  return next;
};

const applyMoveCells = (
  board: BoardState,
  delta: -3 | -2 | -1 | 1 | 2 | 3,
): BoardState => {
  const moved: BoardState = {};

  Object.entries(board || {}).forEach(([cellKey, cellValue]) => {
    if (!cellValue?.slots || Object.keys(cellValue.slots).length === 0) return;

    const cellId = Number(cellKey);
    const index = allCells.indexOf(cellId);
    if (index < 0) {
      moved[cellId] = { slots: { ...cellValue.slots } };
      return;
    }

    const targetIndex =
      (((index + delta) % allCells.length) + allCells.length) % allCells.length;
    const targetCell = allCells[targetIndex];
    moved[targetCell] = { slots: { ...cellValue.slots } };
  });

  return moved;
};

const applySizeDelta = (board: BoardState, delta: -1 | 1): BoardState => {
  const next = cloneBoardState(board);

  Object.values(next).forEach((cellValue) => {
    if (!cellValue?.slots) return;

    Object.entries(cellValue.slots).forEach(([slotKey, cube]) => {
      if (!cube) return;
      const size = Math.max(1, Math.min(4, cube.size + delta)) as 1 | 2 | 3 | 4;
      cellValue.slots[Number(slotKey)] = { ...cube, size };
    });
  });

  return next;
};

const applyColorCycle = (
  board: BoardState,
  steps: -1 | 1,
  order: CubeColor[],
): BoardState => {
  const effectiveOrder =
    order.length > 0
      ? order
      : [CubeColor.Red, CubeColor.Blue, CubeColor.Yellow, CubeColor.Green];
  const next = cloneBoardState(board);

  Object.values(next).forEach((cellValue) => {
    if (!cellValue?.slots) return;

    Object.entries(cellValue.slots).forEach(([slotKey, cube]) => {
      if (!cube) return;
      const index = effectiveOrder.indexOf(cube.color);
      if (index < 0) return;
      const nextIndex =
        (((index + steps) % effectiveOrder.length) + effectiveOrder.length) %
        effectiveOrder.length;
      cellValue.slots[Number(slotKey)] = {
        ...cube,
        color: effectiveOrder[nextIndex],
      };
    });
  });

  return next;
};

const applySlotProgression = (
  board: BoardState,
  mode: "add" | "remove",
  order: SlotId[],
): BoardState => {
  const next = cloneBoardState(board);
  const effectiveOrder = order.length === 4 ? order : defaultSlotOrder;

  Object.values(next).forEach((cellValue) => {
    if (!cellValue?.slots) return;

    const slots = cellValue.slots;
    const present = effectiveOrder.filter((slotId) => Boolean(slots[slotId]));

    if (mode === "add") {
      const nextSlot = effectiveOrder.find((slotId) => !slots[slotId]);
      const sampleCube = present.length > 0 ? slots[present[0]] : undefined;
      if (nextSlot === undefined || !sampleCube) return;
      slots[nextSlot] = {
        ...sampleCube,
        id: `${sampleCube.id || "cube"}-grow-${nextSlot}`,
      };
      return;
    }

    const removeSlot = [...effectiveOrder]
      .reverse()
      .find((slotId) => Boolean(slots[slotId]));
    if (removeSlot !== undefined) {
      delete slots[removeSlot];
    }
  });

  return next;
};

const findCellIdByAnchorCubeId = (
  board: BoardState,
  anchorCubeId: string,
): number | null => {
  for (const [cellKey, cellValue] of Object.entries(board || {})) {
    const slots = cellValue?.slots || {};
    for (const cube of Object.values(slots)) {
      if (cube?.id === anchorCubeId) {
        return Number(cellKey);
      }
    }
  }

  return null;
};

const findAnchorSlotId = (
  board: BoardState,
  anchorCubeId: string,
): SlotId | null => {
  for (const cellValue of Object.values(board || {})) {
    for (const [slotKey, cube] of Object.entries(cellValue?.slots || {})) {
      if (cube?.id === anchorCubeId) {
        return Number(slotKey) as SlotId;
      }
    }
  }

  return null;
};

const applyTargetSizeDelta = (
  board: BoardState,
  anchorCubeId: string,
  delta: -1 | 1,
): BoardState => {
  const next = cloneBoardState(board);
  const cellId = findCellIdByAnchorCubeId(next, anchorCubeId);
  if (cellId === null) {
    return next;
  }

  const slots = next[cellId]?.slots;
  if (!slots) {
    return next;
  }

  Object.entries(slots).forEach(([slotKey, cube]) => {
    if (!cube) return;
    const size = Math.max(1, Math.min(4, cube.size + delta)) as 1 | 2 | 3 | 4;
    slots[Number(slotKey)] = { ...cube, size };
  });

  return next;
};

const applyTargetColorSequence = (
  board: BoardState,
  anchorCubeId: string,
  order: CubeColor[],
): BoardState => {
  const next = cloneBoardState(board);
  const cellId = findCellIdByAnchorCubeId(next, anchorCubeId);
  if (cellId === null) {
    return next;
  }

  const slots = next[cellId]?.slots;
  if (!slots) {
    return next;
  }

  const effectiveOrder =
    order.length > 0
      ? order
      : [CubeColor.Red, CubeColor.Blue, CubeColor.Yellow, CubeColor.Green];
  const firstCube = Object.values(slots).find(Boolean);
  const current = firstCube?.color;
  const currentIndex =
    current === undefined ? -1 : effectiveOrder.indexOf(current as CubeColor);
  const nextColor =
    currentIndex < 0
      ? effectiveOrder[0]
      : effectiveOrder[Math.min(currentIndex + 1, effectiveOrder.length - 1)];

  Object.entries(slots).forEach(([slotKey, cube]) => {
    if (!cube) return;
    slots[Number(slotKey)] = {
      ...cube,
      color: nextColor,
    };
  });

  return next;
};

const applyTargetSlotProgression = (
  board: BoardState,
  anchorCubeId: string,
  mode: "add" | "remove",
  direction: "clockwise" | "counterclockwise",
): BoardState => {
  const next = cloneBoardState(board);
  const cellId = findCellIdByAnchorCubeId(next, anchorCubeId);
  const anchorSlotId = findAnchorSlotId(next, anchorCubeId);
  if (cellId === null) {
    return next;
  }
  if (anchorSlotId === null) {
    return next;
  }

  const slots = next[cellId]?.slots;
  if (!slots) {
    return next;
  }

  const present = defaultSlotOrder.filter((slotId) => Boolean(slots[slotId]));

  if (mode === "add") {
    const anchorRingIndex = slotRing.indexOf(anchorSlotId);
    if (anchorRingIndex < 0) {
      return next;
    }
    const step = direction === "counterclockwise" ? -1 : 1;
    let nextSlot: SlotId | null = null;
    for (let offset = 1; offset <= 4; offset += 1) {
      const candidateRingIndex =
        ((((anchorRingIndex + step * offset) % slotRing.length) + slotRing.length) %
          slotRing.length);
      const candidate = slotRing[candidateRingIndex];
      if (!slots[candidate]) {
        nextSlot = candidate;
        break;
      }
    }
    const sampleCube = slots[anchorSlotId] || (present.length > 0 ? slots[present[0]] : undefined);
    if (nextSlot === null || !sampleCube) {
      return next;
    }

    slots[nextSlot] = {
      ...sampleCube,
      id: `${sampleCube.id || "cube"}-grow-${nextSlot}`,
    };
    return next;
  }

  const removeSlot = [...defaultSlotOrder]
    .reverse()
    .find((slotId) => Boolean(slots[slotId]));
  if (removeSlot !== undefined) {
    delete slots[removeSlot];
  }

  return next;
};

const buildBoardFromCells = (
  cells: Array<[number, Array<[SlotId, CubeColor, 1 | 2 | 3 | 4]>]>,
): BoardState => {
  const board: BoardState = {};

  cells.forEach(([cellId, slotDefs]) => {
    board[cellId] = {
      slots: Object.fromEntries(
        slotDefs.map(([slotId, color, size]) => [
          slotId,
          {
            id: `${cellId}-${slotId}-${color}-${size}`,
            color,
            size,
          },
        ]),
      ) as Record<number, any>,
    };
  });

  return board;
};

const namedTemplateStages: Record<
  Extract<SolverOperation, { type: "named_template" }>["id"],
  BoardState[]
> = {
  example1: [
    buildBoardFromCells([[7, [[2, CubeColor.Yellow, 1]]]]),
    buildBoardFromCells([[7, [[0, CubeColor.Yellow, 2], [2, CubeColor.Yellow, 2]]]]),
    buildBoardFromCells([
      [7, [[0, CubeColor.Yellow, 3], [1, CubeColor.Yellow, 3], [2, CubeColor.Yellow, 3]]],
    ]),
    {},
  ],
  example2: [
    buildBoardFromCells([[7, [[1, CubeColor.Red, 1]]]]),
    buildBoardFromCells([[8, [[1, CubeColor.Blue, 2], [3, CubeColor.Blue, 2]]]]),
    buildBoardFromCells([
      [1, [[1, CubeColor.Yellow, 3], [2, CubeColor.Yellow, 3], [3, CubeColor.Yellow, 3]]],
    ]),
    {},
  ],
  example3: [
    buildBoardFromCells([[7, [[0, CubeColor.Green, 4]]]]),
    buildBoardFromCells([[5, [[0, CubeColor.Yellow, 3], [2, CubeColor.Yellow, 3]]]]),
    buildBoardFromCells([
      [3, [[0, CubeColor.Red, 2], [1, CubeColor.Red, 2], [2, CubeColor.Red, 2]]],
    ]),
    buildBoardFromCells([
      [
        1,
        [
          [0, CubeColor.Blue, 1],
          [1, CubeColor.Blue, 1],
          [2, CubeColor.Blue, 1],
          [3, CubeColor.Blue, 1],
        ],
      ],
    ]),
  ],
  sq11a: [
    buildBoardFromCells([[7, [[0, CubeColor.Green, 4], [2, CubeColor.Green, 4]]]]),
    buildBoardFromCells([[7, [[0, CubeColor.Red, 4], [2, CubeColor.Red, 4]]]]),
    buildBoardFromCells([
      [7, [[0, CubeColor.Blue, 4], [1, CubeColor.Blue, 4], [2, CubeColor.Blue, 4]]],
    ]),
    {},
  ],
  sq11l: [
    buildBoardFromCells([[7, [[1, CubeColor.Red, 1]]]]),
    buildBoardFromCells([[8, [[1, CubeColor.Blue, 1], [3, CubeColor.Blue, 1]]]]),
    buildBoardFromCells([
      [1, [[1, CubeColor.Yellow, 1], [2, CubeColor.Yellow, 1], [3, CubeColor.Yellow, 1]]],
    ]),
    {},
  ],
  sq12a: [
    buildBoardFromCells([[7, [[0, CubeColor.Red, 2], [2, CubeColor.Red, 2]]]]),
    buildBoardFromCells([[6, [[0, CubeColor.Green, 2], [2, CubeColor.Green, 2]]]]),
    buildBoardFromCells([[5, [[0, CubeColor.Blue, 2], [2, CubeColor.Blue, 2]]]]),
    {},
  ],
  sq12l: [
    buildBoardFromCells([
      [7, [[0, CubeColor.Red, 3], [1, CubeColor.Red, 3], [3, CubeColor.Red, 3]]],
    ]),
    buildBoardFromCells([
      [6, [[0, CubeColor.Yellow, 3], [1, CubeColor.Yellow, 3], [3, CubeColor.Yellow, 3]]],
    ]),
    buildBoardFromCells([
      [5, [[0, CubeColor.Blue, 3], [1, CubeColor.Blue, 3], [3, CubeColor.Blue, 3]]],
    ]),
    {},
  ],
  sq13a: [
    buildBoardFromCells([
      [6, [[0, CubeColor.Yellow, 1], [1, CubeColor.Yellow, 1], [2, CubeColor.Yellow, 1], [3, CubeColor.Yellow, 1]]],
    ]),
    buildBoardFromCells([
      [6, [[0, CubeColor.Blue, 2], [1, CubeColor.Blue, 2], [2, CubeColor.Blue, 2]]],
    ]),
    buildBoardFromCells([[6, [[0, CubeColor.Green, 3], [2, CubeColor.Green, 3]]]]),
    {},
  ],
  trns6b: [
    buildBoardFromCells([
      [7, [[0, CubeColor.Blue, 4], [1, CubeColor.Red, 4], [2, CubeColor.Yellow, 4], [3, CubeColor.Green, 4]]],
    ]),
    buildBoardFromCells([
      [1, [[0, CubeColor.Blue, 4]]],
      [2, [[1, CubeColor.Red, 4]]],
      [3, [[3, CubeColor.Green, 4]]],
      [8, [[2, CubeColor.Yellow, 4]]],
    ]),
    buildBoardFromCells([
      [1, [[0, CubeColor.Yellow, 4]]],
      [3, [[1, CubeColor.Blue, 4]]],
      [4, [[2, CubeColor.Red, 4]]],
      [8, [[3, CubeColor.Green, 4]]],
    ]),
    {},
  ],
};

const applyNamedTemplate = (
  board: BoardState,
  id: Extract<SolverOperation, { type: "named_template" }>["id"],
): BoardState => {
  const stages = namedTemplateStages[id];
  if (!stages) {
    return cloneBoardState(board);
  }

  const signature = boardSignature(board);
  for (let index = 0; index < stages.length - 1; index += 1) {
    if (boardSignature(stages[index]) === signature) {
      return cloneBoardState(stages[index + 1]);
    }
  }

  return cloneBoardState(board);
};

const applyOperations = (
  board: BoardState,
  operations: SolverOperation[],
): BoardState => {
  let next = cloneBoardState(board);

  operations.forEach((operation) => {
    if (operation.type === "rotate_clockwise") {
      next = applyRotateCells(next, operation.steps);
      return;
    }
    if (operation.type === "rotate_slots_clockwise") {
      next = applyRotateInsideCell(next, operation.steps);
      return;
    }
    if (operation.type === "move_cells") {
      next = applyMoveCells(next, operation.delta);
      return;
    }
    if (operation.type === "size_delta") {
      next = applySizeDelta(next, operation.delta);
      return;
    }
    if (operation.type === "target_size_delta") {
      next = applyTargetSizeDelta(next, operation.anchorCubeId, operation.delta);
      return;
    }
    if (operation.type === "target_color_sequence") {
      next = applyTargetColorSequence(next, operation.anchorCubeId, operation.order);
      return;
    }
    if (operation.type === "target_slot_progression") {
      next = applyTargetSlotProgression(
        next,
        operation.anchorCubeId,
        operation.mode,
        operation.direction,
      );
      return;
    }
    if (operation.type === "color_cycle") {
      next = applyColorCycle(next, operation.steps, operation.order);
      return;
    }
    if (operation.type === "slot_progression") {
      next = applySlotProgression(next, operation.mode, operation.order);
      return;
    }
    next = applyNamedTemplate(next, operation.id);
  });

  return next;
};

const boardSignature = (board: BoardState): string => {
  const cells = Object.entries(board || {})
    .map(([cellKey, cellValue]) => {
      const slots = Object.entries(cellValue?.slots || {})
        .filter(([, cube]) => Boolean(cube))
        .map(([slotKey, cube]) => [Number(slotKey), cube.color, cube.size])
        .sort((a, b) => Number(a[0]) - Number(b[0]));

      return [Number(cellKey), slots] as const;
    })
    .filter(([, slots]) => slots.length > 0)
    .sort((a, b) => Number(a[0]) - Number(b[0]));

  return JSON.stringify(cells);
};

const boardsMatch = (left: BoardState, right: BoardState) =>
  boardSignature(left) === boardSignature(right);

const countCubes = (board: BoardState) =>
  Object.values(board || {}).reduce(
    (sum, cell) => sum + Object.keys(cell?.slots || {}).length,
    0,
  );

const getAnchorCubeIds = (board: BoardState): string[] => {
  const anchorIds: string[] = [];
  Object.values(board || {}).forEach((cellValue) => {
    Object.values(cellValue?.slots || {}).forEach((cube) => {
      if (cube?.id) {
        anchorIds.push(String(cube.id));
      }
    });
  });
  return anchorIds;
};

const buildCandidateOperationSets = (board1: BoardState): SolverOperation[][] => {
  const steps: Array<1 | 2 | 3> = [1, 2, 3];
  const moveDeltas: Array<-3 | -2 | -1 | 1 | 2 | 3> = [-3, -2, -1, 1, 2, 3];
  const sizeDeltas: Array<-1 | 1> = [-1, 1];
  const slotOrders: SlotId[][] = [
    [0, 1, 2, 3],
  ];
  const slotDirections: Array<"clockwise" | "counterclockwise"> = [
    "clockwise",
    "counterclockwise",
  ];
  const candidates: SolverOperation[][] = [];
  const seen = new Set<string>();
  const anchorCubeIds = getAnchorCubeIds(board1);

  const addCandidate = (operations: SolverOperation[]) => {
    const key = JSON.stringify(operations);
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(operations);
  };

  const addPermutations = (operations: SolverOperation[]) => {
    const walk = (
      prefix: SolverOperation[],
      remaining: SolverOperation[],
    ) => {
      if (remaining.length === 0) {
        addCandidate(prefix);
        return;
      }

      remaining.forEach((operation, index) => {
        const nextRemaining = remaining.filter((_, current) => current !== index);
        walk([...prefix, operation], nextRemaining);
      });
    };

    walk([], operations);
  };

  steps.forEach((step) => {
    addCandidate([{ type: "rotate_clockwise", steps: step }]);
    addCandidate([{ type: "rotate_slots_clockwise", steps: step }]);
  });

  anchorCubeIds.forEach((anchorCubeId) => {
    addCandidate([{ type: "target_size_delta", anchorCubeId, delta: -1 }]);

    slotDirections.forEach((direction) => {
      sampleColorOrders.forEach((colorOrder) => {
        addCandidate([
          { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
          { type: "target_color_sequence", anchorCubeId, order: colorOrder },
          { type: "target_size_delta", anchorCubeId, delta: -1 },
        ]);

        steps.forEach((step) => {
          addCandidate([
            { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
            { type: "rotate_clockwise", steps: step },
            { type: "target_color_sequence", anchorCubeId, order: colorOrder },
            { type: "target_size_delta", anchorCubeId, delta: -1 },
          ]);
          addCandidate([
            { type: "rotate_clockwise", steps: step },
            { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
            { type: "target_color_sequence", anchorCubeId, order: colorOrder },
            { type: "target_size_delta", anchorCubeId, delta: -1 },
          ]);
          addCandidate([
            { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
            { type: "rotate_slots_clockwise", steps: step },
            { type: "target_color_sequence", anchorCubeId, order: colorOrder },
            { type: "target_size_delta", anchorCubeId, delta: -1 },
          ]);
          addCandidate([
            { type: "rotate_slots_clockwise", steps: step },
            { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
            { type: "target_color_sequence", anchorCubeId, order: colorOrder },
            { type: "target_size_delta", anchorCubeId, delta: -1 },
          ]);
        });
      });

      addCandidate([
        { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
      ]);
      addCandidate([
        { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
        { type: "target_size_delta", anchorCubeId, delta: -1 },
      ]);

      steps.forEach((step) => {
        addCandidate([
          { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
          { type: "rotate_clockwise", steps: step },
        ]);
        addCandidate([
          { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
          { type: "rotate_slots_clockwise", steps: step },
        ]);
        addCandidate([
          { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
          { type: "rotate_clockwise", steps: step },
          { type: "target_size_delta", anchorCubeId, delta: -1 },
        ]);
        addCandidate([
          { type: "target_slot_progression", anchorCubeId, mode: "add", direction },
          { type: "rotate_slots_clockwise", steps: step },
          { type: "target_size_delta", anchorCubeId, delta: -1 },
        ]);
      });
    });
  });

  steps.forEach((outerStep) => {
    steps.forEach((innerStep) => {
      addCandidate([
        { type: "rotate_clockwise", steps: outerStep },
        { type: "rotate_slots_clockwise", steps: innerStep },
      ]);
      addCandidate([
        { type: "rotate_slots_clockwise", steps: innerStep },
        { type: "rotate_clockwise", steps: outerStep },
      ]);
    });
  });

  moveDeltas.forEach((delta) => {
    addCandidate([{ type: "move_cells", delta }]);

    sizeDeltas.forEach((sizeDelta) => {
      addCandidate([
        { type: "move_cells", delta },
        { type: "size_delta", delta: sizeDelta },
      ]);
    });

    sampleColorOrders.forEach((order) => {
      colorSteps.forEach((colorStep) => {
        addCandidate([
          { type: "move_cells", delta },
          { type: "color_cycle", steps: colorStep, order },
        ]);
        addPermutations([
          { type: "move_cells", delta },
          { type: "color_cycle", steps: colorStep, order },
          { type: "size_delta", delta: 1 },
        ]);

        slotOrders.forEach((slotOrder) => {
          addCandidate([
            { type: "move_cells", delta },
            { type: "color_cycle", steps: colorStep, order },
            { type: "slot_progression", mode: "add", order: slotOrder },
          ]);
          addCandidate([
            { type: "move_cells", delta },
            { type: "color_cycle", steps: colorStep, order },
            { type: "slot_progression", mode: "remove", order: slotOrder },
          ]);
          addPermutations([
            { type: "move_cells", delta },
            { type: "color_cycle", steps: colorStep, order },
            { type: "slot_progression", mode: "add", order: slotOrder },
            { type: "size_delta", delta: 1 },
          ]);
          addPermutations([
            { type: "move_cells", delta },
            { type: "color_cycle", steps: colorStep, order },
            { type: "slot_progression", mode: "remove", order: slotOrder },
            { type: "size_delta", delta: 1 },
          ]);
        });
      });
    });
  });

  sampleColorOrders.forEach((order) => {
    colorSteps.forEach((colorStep) => {
      sizeDeltas.forEach((sizeDelta) => {
        addCandidate([
          { type: "color_cycle", steps: colorStep, order },
          { type: "size_delta", delta: sizeDelta },
        ]);

        slotOrders.forEach((slotOrder) => {
          addPermutations([
            { type: "color_cycle", steps: colorStep, order },
            { type: "slot_progression", mode: "add", order: slotOrder },
            { type: "size_delta", delta: sizeDelta },
          ]);
          addPermutations([
            { type: "color_cycle", steps: colorStep, order },
            { type: "slot_progression", mode: "remove", order: slotOrder },
            { type: "size_delta", delta: sizeDelta },
          ]);
        });
      });
    });
  });

  slotOrders.forEach((order) => {
    sizeDeltas.forEach((sizeDelta) => {
      addCandidate([
        { type: "slot_progression", mode: "add", order },
        { type: "size_delta", delta: sizeDelta },
      ]);
      addCandidate([
        { type: "slot_progression", mode: "remove", order },
        { type: "size_delta", delta: sizeDelta },
      ]);
    });
  });

  (
    Object.keys(namedTemplateStages) as Array<
      Extract<SolverOperation, { type: "named_template" }>["id"]
    >
  ).forEach((id) => {
    addCandidate([{ type: "named_template", id }]);
  });

  return candidates;
};

const operationLabel = (operation: SolverOperation) => {
  if (operation.type === "rotate_clockwise") {
    return `Cell rotation by ${operation.steps}`;
  }
  if (operation.type === "rotate_slots_clockwise") {
    return `Slot rotation by ${operation.steps}`;
  }
  if (operation.type === "move_cells") {
    return operation.delta > 0
      ? `Move between cells by +${operation.delta}`
      : `Move between cells by ${operation.delta}`;
  }
  if (operation.type === "size_delta") {
    return operation.delta > 0 ? "Increase size by 1" : "Decrease size by 1";
  }
  if (operation.type === "target_size_delta") {
    return operation.delta > 0
      ? "Increase size in tracked cell by 1"
      : "Decrease size in tracked cell by 1";
  }
  if (operation.type === "target_color_sequence") {
    return "Change color in tracked cell";
  }
  if (operation.type === "target_slot_progression") {
    return operation.mode === "add"
      ? "Add block in tracked cell"
      : "Remove block in tracked cell";
  }
  if (operation.type === "color_cycle") {
    return "Cycle colors";
  }
  if (operation.type === "slot_progression") {
    return operation.mode === "add" ? "Add block in cell" : "Remove block in cell";
  }
  return `Template ${operation.id.toUpperCase()}`;
};

type ImageUploadResult = {
  exercise: Exercise;
  lowConfidence: boolean;
  uncertain?: boolean;
  error?: string | null;
  warnings?: string[];
};

type ParserIssuePopup = {
  rank: number;
  title: string;
  message: string;
};

const SOLVE_EXERCISE_TIMEOUT_MS = 30_000;
const SOLVE_BATCH_SIZE = 150;

type ExpoDocumentPickerModule = typeof import("expo-document-picker");

const loadExpoDocumentPicker = async (): Promise<ExpoDocumentPickerModule | null> => {
  try {
    return await import("expo-document-picker");
  } catch (error) {
    console.warn("expo-document-picker is unavailable in this build", error);
    return null;
  }
};

const classifyParserMessage = (rawMessage: string): ParserIssuePopup => {
  const message = rawMessage.trim();
  const normalized = message.toLowerCase();

  if (
    normalized.includes("timed out") ||
    normalized.includes("timeout") ||
    normalized.includes("aborterror")
  ) {
    return {
      rank: 7,
      title: "סריקת התמונה נכשלה, הכנס תמונה ידנית",
      message:
        "סריקת התמונה נכשלה, הכנס תמונה ידנית",
    };
  }

  if (
    normalized.includes("uploaded file must be a png image") ||
    normalized.includes("cannot load image") ||
    normalized.includes("no image file uploaded") ||
    normalized.includes("not a png")
  ) {
    return {
      rank: 6,
      title: "קובץ לא תקין",
      message: `הקובץ שנבחר אינו תמונת PNG תקינה לעיבוד.\n\nפירוט: ${message}`,
    };
  }

  if (
    normalized.includes("expected 4 boards") ||
    normalized.includes("python parser returned empty output") ||
    normalized.includes("failed to parse parser output") ||
    normalized.includes("failed to spawn python process") ||
    normalized.includes("python parser exited with code") ||
    normalized.includes("unsupported size_recognition_strategy")
  ) {
    return {
      rank: 5,
      title: "תמונה לא זוהתה כשלב תקין",
      message: `האלגוריתם לא הצליח לזהות מהתמונה מבנה תקין של שלב CogniMentor.\n\nפירוט: ${message}`,
    };
  }

  if (
    normalized.includes("uncertain cube detection") ||
    normalized.includes("color mask has no component") ||
    normalized.includes("component too small")
  ) {
    return {
      rank: 4,
      title: "שגיאת זיהוי קוביה",
      message: `האלגוריתם לא הצליח לזהות בוודאות האם קיימת קוביה באחד התאים.\n\nפירוט: ${message}`,
    };
  }

  if (
    normalized.includes("weak color confidence") ||
    normalized.includes("no color match") ||
    normalized.includes("uncertain cube/color detection")
  ) {
    return {
      rank: 3,
      title: "שגיאת זיהוי צבע",
      message: `האלגוריתם זיהה קוביה אך לא הצליח לזהות את הצבע שלה בוודאות.\n\nפירוט: ${message}`,
    };
  }

  if (
    normalized.includes("uncertain size detection") ||
    normalized.includes("uncertain size ocr") ||
    normalized.includes("digit found")
  ) {
    return {
      rank: 2,
      title: "שגיאת זיהוי גודל",
      message: `האלגוריתם זיהה קוביה וצבע אך לא הצליח לזהות את הגודל בוודאות.\n\nפירוט: ${message}`,
    };
  }

  return {
    rank: 1,
    title: "זיהוי בביטחון חלקי",
    message: `השלב נטען, אבל רמת הביטחון של הזיהוי נמוכה ודורשת בדיקה ידנית.\n\nפירוט: ${message}`,
  };
};

const getMostSevereParserIssue = (params: {
  error?: string | null;
  warnings?: string[];
  uncertain?: boolean;
  fallbackMessage?: string;
}): ParserIssuePopup | null => {
  const candidates: ParserIssuePopup[] = [];

  if (params.error) {
    candidates.push(classifyParserMessage(params.error));
  }

  (params.warnings || [])
    .filter((warning) => Boolean(String(warning).trim()))
    .forEach((warning) => {
      candidates.push(classifyParserMessage(warning));
    });

  if (candidates.length === 0 && params.uncertain) {
    candidates.push(
      classifyParserMessage(
        params.fallbackMessage || "Uncertain detection without explicit details.",
      ),
    );
  }

  if (!candidates.length) {
    return null;
  }

  return candidates.sort((left, right) => right.rank - left.rank)[0];
};

const findMatchingOperationsWithTimeout = async (
  candidates: SolverOperation[][],
  board1: BoardState,
  board2: BoardState,
  board3: BoardState,
  timeoutMs: number,
): Promise<SolverOperation[] | null> => {
  const deadline = Date.now() + timeoutMs;

  for (let index = 0; index < candidates.length; index += 1) {
    if (Date.now() > deadline) {
      throw new Error(`Solve exercise timed out after ${timeoutMs}ms.`);
    }

    const operations = candidates[index];
    const computedBoard2 = applyOperations(board1, operations);
    if (!boardsMatch(computedBoard2, board2)) {
      if ((index + 1) % SOLVE_BATCH_SIZE === 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      continue;
    }

    const computedBoard3 = applyOperations(board2, operations);
    if (boardsMatch(computedBoard3, board3)) {
      return operations;
    }

    if ((index + 1) % SOLVE_BATCH_SIZE === 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  return null;
};

interface AddExerciseProps {
  onSave: (exercise: Exercise, action: "create" | "update") => void;
  onCancel: () => void;
  onGenerateWithAI: (session: number, step: number) => Promise<Exercise>;
  onGenerateFromImage: (
    file: Blob | { uri: string; name: string; type: string },
    fileName: string,
    session: number,
    step: number,
  ) => Promise<ImageUploadResult>;
  onLoadSessionStepPairs: () => Promise<
    Array<{ session: number; step: number }>
  >;
  onLoadExerciseBySessionStep: (
    session: number,
    step: number,
  ) => Promise<Exercise>;
}

const getNextPair = (pairs: Array<{ session: number; step: number }>) => {
  if (!pairs.length) {
    return { session: 1, step: 1 };
  }

  const maxSession = pairs.reduce(
    (acc, pair) => Math.max(acc, pair.session),
    1,
  );
  const maxStepInSession = pairs
    .filter((pair) => pair.session === maxSession)
    .reduce((acc, pair) => Math.max(acc, pair.step), 0);

  if (maxStepInSession >= 5) {
    return { session: maxSession + 1, step: 1 };
  }

  return { session: maxSession, step: maxStepInSession + 1 };
};

const toPlacementsForBoard = (
  boardState: BoardState,
  boardId: number,
): Record<string, PiecePlacement> => {
  const boardPlacements: Record<string, PiecePlacement> = {};

  Object.entries(boardState || {}).forEach(([cellIdStr, cell]) => {
    const cellId = Number(cellIdStr);
    if (!cell?.slots) return;

    Object.entries(cell.slots).forEach(([slotIdStr, cube]) => {
      if (!cube) return;
      const slotId = Number(slotIdStr);
      const fallbackId = `loaded-${boardId}-${cellId}-${slotId}-${cube.color}-${cube.size}`;
      boardPlacements[cube.id || fallbackId] = {
        slotKey: `${cellId}-${slotId}`,
        color: cube.color,
        size: cube.size,
      };
    });
  });

  return boardPlacements;
};

export const AddExercise: React.FC<AddExerciseProps> = ({
  onSave,
  onCancel,
  onGenerateWithAI,
  onGenerateFromImage,
  onLoadSessionStepPairs,
  onLoadExerciseBySessionStep,
}) => {
  const [editorMode, setEditorMode] = useState<"new" | "edit">("new");
  const [availablePairs, setAvailablePairs] = useState<
    Array<{ session: number; step: number }>
  >([]);
  const [pairsLoading, setPairsLoading] = useState(true);
  const [pairsError, setPairsError] = useState("");

  const [selectedEditSession, setSelectedEditSession] = useState<number | null>(
    null,
  );
  const [selectedEditStep, setSelectedEditStep] = useState<number | null>(null);

  const [activeSession, setActiveSession] = useState(1);
  const [activeStep, setActiveStep] = useState(1);
  const [loadedExerciseId, setLoadedExerciseId] = useState<string>("");
  const [instructionsText, setInstructionsText] = useState("");
  const [loadError, setLoadError] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [imageGenerating, setImageGenerating] = useState(false);
  const [solvingExercise, setSolvingExercise] = useState(false);
  const [imageDragActive, setImageDragActive] = useState(false);
  const [canEditBoards, setCanEditBoards] = useState(true);

  const [selectedTemplate, setSelectedTemplate] = useState<{
    color: CubeColor;
    size: 1 | 2 | 3 | 4;
  } | null>(null);
  const [placements, setPlacements] = useState<
    Record<number, Record<string, PiecePlacement>>
  >({});
  const idCounter = useRef(0);

  type UploadImageInput = Blob | { uri: string; name: string; type: string };

  const resetBoards = () => {
    setPlacements({});
    setSelectedTemplate(null);
    idCounter.current = 0;
  };

  const applyExerciseToBoards = (exercise: Exercise) => {
    const boards = Array.isArray(exercise.boards) ? exercise.boards : [];
    const board1 = (boards[0] || {}) as BoardState;
    const board2 = (boards[1] || {}) as BoardState;
    const board3 = (boards[2] || {}) as BoardState;
    const board4 = (exercise.targetBoard || {}) as BoardState;

    setPlacements({
      1: toPlacementsForBoard(board1, 1),
      2: toPlacementsForBoard(board2, 2),
      3: toPlacementsForBoard(board3, 3),
      4: toPlacementsForBoard(board4, 4),
    });
    setSelectedTemplate(null);
    setLoadedExerciseId(exercise.id || "");
    setInstructionsText(
      typeof exercise.rules === "string" ? exercise.rules : "",
    );
    setActiveSession(Number(exercise.session || activeSession));
    setActiveStep(Number(exercise.step || activeStep));
    setCanEditBoards(true);
    idCounter.current = 0;
  };

  useEffect(() => {
    const loadPairs = async () => {
      setPairsLoading(true);
      setPairsError("");

      try {
        const pairs = await onLoadSessionStepPairs();
        const sortedPairs = [...pairs].sort((a, b) =>
          a.session === b.session ? a.step - b.step : a.session - b.session,
        );

        setAvailablePairs(sortedPairs);

        const suggested = getNextPair(sortedPairs);
        setActiveSession(suggested.session);
        setActiveStep(suggested.step);

        if (sortedPairs.length > 0) {
          setSelectedEditSession(sortedPairs[0].session);
          setSelectedEditStep(sortedPairs[0].step);
        }
      } catch (error) {
        console.warn("Failed to load session-step pairs", error);
        setPairsError("טעינת רשימת תרגילים נכשלה");
      } finally {
        setPairsLoading(false);
      }
    };

    void loadPairs();
  }, [onLoadSessionStepPairs]);

  // memoized states for rendering
  const board1 = useMemo(
    () => buildBoardStateFromPlacements(placements[1] || {}),
    [placements],
  );
  const board2 = useMemo(
    () => buildBoardStateFromPlacements(placements[2] || {}),
    [placements],
  );
  const board3 = useMemo(
    () => buildBoardStateFromPlacements(placements[3] || {}),
    [placements],
  );
  const board4 = useMemo(
    () => buildBoardStateFromPlacements(placements[4] || {}),
    [placements],
  );

  const handleBankPress = (color: CubeColor, size: 1 | 2 | 3 | 4) => {
    if (!canEditBoards) {
      return;
    }
    setSelectedTemplate({ color, size });
  };

  const findPieceBySlot = (boardId: number, slotKey: string) =>
    Object.entries(placements[boardId] || {}).find(
      ([, placement]) => placement.slotKey === slotKey,
    );

  const handleSlotPress = (boardId: 1 | 2 | 3 | 4, slotKey: string) => {
    const hit = findPieceBySlot(boardId, slotKey);
    if (hit) {
      const [pieceId] = hit;
      setPlacements((prev) => {
        const board = { ...(prev[boardId] || {}) } as Record<
          string,
          PiecePlacement
        >;
        delete board[pieceId];
        return { ...prev, [boardId]: board };
      });
      return;
    }

    if (selectedTemplate) {
      const { color, size } = selectedTemplate;
      setPlacements((prev) => {
        const board = { ...(prev[boardId] || {}) } as Record<
          string,
          PiecePlacement
        >;
        const newId = `inst-${boardId}-${color}-${size}-${idCounter.current++}`;
        board[newId] = { slotKey, color, size };
        return { ...prev, [boardId]: board };
      });
    }
  };

  const handleSave = () => {
    if (editorMode === "edit" && !canEditBoards) {
      setLoadError("יש לטעון תרגיל לפני שמירה");
      return;
    }

    const exerciseId =
      loadedExerciseId.trim() || `s${activeSession}-st${activeStep}`;
    const newExercise: Exercise = {
      id: exerciseId,
      boards: [board1, board2, board3],
      targetBoard: board4,
      rules: instructionsText,
      session: activeSession,
      step: activeStep,
    };
    onSave(newExercise, editorMode === "edit" ? "update" : "create");
  };

  const sessionOptions = useMemo(
    () =>
      Array.from(new Set(availablePairs.map((pair) => pair.session))).sort(
        (a, b) => a - b,
      ),
    [availablePairs],
  );

  const stepOptions = useMemo(() => {
    if (selectedEditSession === null) return [] as number[];
    return availablePairs
      .filter((pair) => pair.session === selectedEditSession)
      .map((pair) => pair.step)
      .sort((a, b) => a - b);
  }, [availablePairs, selectedEditSession]);

  const selectedSessionIndex = useMemo(() => {
    if (selectedEditSession === null) return -1;
    return sessionOptions.findIndex(
      (session) => session === selectedEditSession,
    );
  }, [sessionOptions, selectedEditSession]);

  const selectedStepIndex = useMemo(() => {
    if (selectedEditStep === null) return -1;
    return stepOptions.findIndex((step) => step === selectedEditStep);
  }, [stepOptions, selectedEditStep]);

  const switchToNewMode = () => {
    const suggested = getNextPair(availablePairs);
    setEditorMode("new");
    setActiveSession(suggested.session);
    setActiveStep(suggested.step);
    setLoadedExerciseId("");
    setInstructionsText("");
    setLoadError("");
    setCanEditBoards(true);
    resetBoards();
  };

  const switchToEditMode = () => {
    setEditorMode("edit");
    setLoadError("");
    setCanEditBoards(false);
    setSelectedTemplate(null);
  };

  const handleGenerateWithAI = async () => {
    if (aiGenerating) {
      return;
    }

    setAiGenerating(true);
    setLoadError("");
    try {
      const generated = await onGenerateWithAI(activeSession, activeStep);
      applyExerciseToBoards(generated);
      setCanEditBoards(true);
      Alert.alert("נוצר בהצלחה", "התרגיל נוצר והוצג בלוחות");
    } catch (error) {
      console.warn("AI generation failed", error);
      const rawMessage =
        error instanceof Error ? error.message.toLowerCase() : "";
      const message =
        rawMessage.includes("rate limit") || rawMessage.includes("429")
          ? "השרת עמוס כרגע, נסה שוב בעוד כמה דקות"
          : "יצירה נכשלה, נסה שוב";
      Alert.alert("יצירה בעזרת AI נכשלה", message);
    } finally {
      setAiGenerating(false);
    }
  };

  const processSelectedImageFile = async (file: UploadImageInput) => {
    const maybeNativeFile =
      typeof file === "object" && file !== null && "uri" in file
        ? (file as { uri: string; name: string; type: string })
        : null;

    const fileName = String(
      maybeNativeFile?.name || (file as { name?: string })?.name || "",
    ).trim();
    const lowerName = fileName.toLowerCase();
    const fileType = String(
      maybeNativeFile?.type || (file as { type?: string })?.type || "",
    ).toLowerCase();
    const isPng =
      fileType === "image/png" ||
      fileType === "image/apng" ||
      lowerName.endsWith(".png") ||
      lowerName.endsWith(".apng");

    if (!isPng) {
      setLoadError("קובץ לא תקין: יש לבחור קובץ PNG בלבד");
      Alert.alert("קובץ לא נתמך", "יש לבחור קובץ PNG בלבד");
      return;
    }

    if (imageGenerating) {
      return;
    }

    setImageGenerating(true);
    setLoadError("");
    try {
      const generated = await onGenerateFromImage(
        file,
        fileName || "stage.png",
        activeSession,
        activeStep,
      );

      applyExerciseToBoards(generated.exercise);
      setCanEditBoards(true);

      const mostSevereIssue = getMostSevereParserIssue({
        error: generated.error,
        warnings: generated.warnings,
        uncertain: generated.uncertain || generated.lowConfidence,
        fallbackMessage: "Uncertain detection without explicit details.",
      });

      if (mostSevereIssue) {
        setLoadError(`${mostSevereIssue.title}: ${mostSevereIssue.message}`);
        Alert.alert(mostSevereIssue.title, mostSevereIssue.message);
      } else {
        setLoadError("");
        Alert.alert("נוצר בהצלחה", "התרגיל זוהה ונטען ללוחות");
      }
    } catch (error) {
      console.warn("Image generation failed", error);
      const fallbackIssue = getMostSevereParserIssue({
        error: error instanceof Error ? error.message : "לא ניתן היה לעבד את קובץ ה-PNG",
      });
      setLoadError(
        fallbackIssue
          ? `${fallbackIssue.title}: ${fallbackIssue.message}`
          : "לא ניתן היה לעבד את קובץ ה-PNG",
      );
      Alert.alert(
        fallbackIssue?.title || "יצירה מתמונה נכשלה",
        fallbackIssue?.message || "לא ניתן היה לעבד את קובץ ה-PNG",
      );
    } finally {
      setImageGenerating(false);
    }
  };

  const processImageFileRef = useRef<(file: UploadImageInput) => Promise<void>>(
    processSelectedImageFile,
  );
  useEffect(() => {
    processImageFileRef.current = processSelectedImageFile;
  });

  const isWeb =
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    typeof document !== "undefined";

  const webDropZoneHandlers = isWeb
    ? {
        onDragOver: (event: any) => {
          event.preventDefault();
          event.stopPropagation();
          setImageDragActive(true);
        },
        onDragEnter: (event: any) => {
          event.preventDefault();
          event.stopPropagation();
          setImageDragActive(true);
        },
        onDragLeave: (event: any) => {
          event.preventDefault();
          event.stopPropagation();
          setImageDragActive(false);
        },
        onDrop: (event: any) => {
          event.preventDefault();
          event.stopPropagation();
          setImageDragActive(false);
          const file = event?.dataTransfer?.files?.[0] as File | undefined;
          if (!file) return;
          void processImageFileRef.current(file);
        },
      }
    : {};

  // Native capture-phase listeners ensure the browser does not navigate to dropped files.
  useEffect(() => {
    if (!isWeb) return;

    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      setImageDragActive(true);
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      const nextTarget = e.relatedTarget as Node | null;
      if (nextTarget === null || !document.documentElement.contains(nextTarget)) {
        setImageDragActive(false);
      }
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      setImageDragActive(false);
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      void processImageFileRef.current(file);
    };

    window.addEventListener("dragover", onDragOver, true);
    window.addEventListener("dragleave", onDragLeave, true);
    window.addEventListener("drop", onDrop, true);
    document.addEventListener("dragover", onDragOver, true);
    document.addEventListener("dragleave", onDragLeave, true);
    document.addEventListener("drop", onDrop, true);

    return () => {
      window.removeEventListener("dragover", onDragOver, true);
      window.removeEventListener("dragleave", onDragLeave, true);
      window.removeEventListener("drop", onDrop, true);
      document.removeEventListener("dragover", onDragOver, true);
      document.removeEventListener("dragleave", onDragLeave, true);
      document.removeEventListener("drop", onDrop, true);
    };
  }, [isWeb]);

  const openImagePicker = () => {
    if (isWeb) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".png,.apng,image/png,image/apng";
      input.style.position = "fixed";
      input.style.left = "-9999px";
      input.style.top = "-9999px";
      input.style.opacity = "0";
      input.multiple = false;
      document.body.appendChild(input);
      input.addEventListener("change", () => {
        const file = input.files?.[0];
        document.body.removeChild(input);
        if (!file) return;
        void processSelectedImageFile(file);
      });
      input.click();
      return;
    }

    void (async () => {
      try {
        const picker = await loadExpoDocumentPicker();
        if (!picker) {
          Alert.alert(
            "שגיאה",
            "מודול בחירת קבצים לא זמין בבנייה הנוכחית. יש לעדכן את גרסת האפליקציה.",
          );
          return;
        }

        const result = await picker.getDocumentAsync({
          type: ["image/png", "image/apng"],
          copyToCacheDirectory: true,
          multiple: false,
        });

        if (result.canceled) {
          return;
        }

        const asset = result.assets?.[0];
        if (!asset?.uri) {
          Alert.alert("שגיאה", "לא נבחר קובץ תמונה תקין");
          return;
        }

        const nativeFile = {
          uri: asset.uri,
          name: asset.name || "stage.png",
          type: asset.mimeType || "image/png",
        };

        await processSelectedImageFile(nativeFile);
      } catch (error) {
        console.warn("Image picker failed", error);
        Alert.alert("שגיאה", "בחירת קובץ נכשלה");
      }
    })();
  };

  const handleSolveExercise = async () => {
    if (editorMode !== "new") {
      return;
    }

    if (solvingExercise) {
      return;
    }

    setSolvingExercise(true);

    try {
      const cubesInBoard1 = countCubes(board1);
      const cubesInBoard2 = countCubes(board2);
      const cubesInBoard3 = countCubes(board3);
      const cubesInBoard4 = countCubes(board4);

      if (cubesInBoard1 === 0 || cubesInBoard2 === 0 || cubesInBoard3 === 0) {
        setLoadError("יש למלא את לוחות 1-3 לפני פתרון");
        Alert.alert("פתרון נכשל", "יש למלא את לוחות 1-3 לפני פתרון");
        return;
      }

      if (cubesInBoard4 > 0) {
        setLoadError("יש להשאיר את לוח 4 ריק לפני פתרון");
        Alert.alert("פתרון נכשל", "יש להשאיר את לוח 4 ריק לפני פתרון");
        return;
      }

      setLoadError("");
      const candidates = buildCandidateOperationSets(board1);
      const matched = await findMatchingOperationsWithTimeout(
        candidates,
        board1,
        board2,
        board3,
        SOLVE_EXERCISE_TIMEOUT_MS,
      );

      if (!matched) {
        setLoadError("לא נמצא פתרון חוקי עבור לוחות 1-3");
        Alert.alert(
          "לא נמצא פתרון חוקי",
          "לא נמצאה התאמה לחוקי הסיבוב עבור לוחות 1-3",
        );
        return;
      }

      const solvedBoard4 = applyOperations(board3, matched);

      setPlacements((prev) => ({
        ...prev,
        4: toPlacementsForBoard(solvedBoard4, 4),
      }));

      const rulesLabel = matched
        .map((operation) => operationLabel(operation))
        .join(" + ");
      setInstructionsText(`חוקים: ${rulesLabel}`);
      setLoadError("");
      Alert.alert("נמצא פתרון", "לוח 4 חושב אוטומטית לפי חוקי הסיבוב");
    } catch (error) {
      const normalized =
        error instanceof Error ? error.message.toLowerCase() : "";

      if (normalized.includes("timed out") || normalized.includes("timeout")) {
        const timeoutMessage =
          "פתרון התרגיל נמשך מעל 30 שניות והופסק אוטומטית";
        setLoadError(timeoutMessage);
        Alert.alert("פתרון נכשל בגלל חריגת זמן", timeoutMessage);
        return;
      }

      console.warn("Solve exercise failed", error);
      setLoadError("פתרון התרגיל נכשל. נסה שוב");
      Alert.alert("פתרון נכשל", "פתרון התרגיל נכשל. נסה שוב");
    } finally {
      setSolvingExercise(false);
    }
  };

  const canSolveExerciseInNewMode =
    editorMode === "new" &&
    countCubes(board1) > 0 &&
    countCubes(board2) > 0 &&
    countCubes(board3) > 0 &&
    countCubes(board4) === 0;

  const handleLoadExisting = async () => {
    if (selectedEditSession === null || selectedEditStep === null) {
      setLoadError("בחר מפגש ותרגיל");
      return;
    }

    setLoadError("");
    setCanEditBoards(false);
    try {
      const exercise = await onLoadExerciseBySessionStep(
        selectedEditSession,
        selectedEditStep,
      );
      applyExerciseToBoards(exercise);
    } catch (error) {
      console.warn("Failed to load selected exercise", error);
      setLoadError("לא ניתן לטעון את התרגיל שנבחר");
      setCanEditBoards(false);
    }
  };

  const handleEditCancel = () => {
    switchToNewMode();
  };

  const moveSessionSelection = (direction: -1 | 1) => {
    if (!sessionOptions.length) return;
    const currentIndex = selectedSessionIndex >= 0 ? selectedSessionIndex : 0;
    const nextIndex =
      (currentIndex + direction + sessionOptions.length) %
      sessionOptions.length;
    setSelectedEditSession(sessionOptions[nextIndex]);
  };

  const moveStepSelection = (direction: -1 | 1) => {
    if (!stepOptions.length) return;
    const currentIndex = selectedStepIndex >= 0 ? selectedStepIndex : 0;
    const nextIndex =
      (currentIndex + direction + stepOptions.length) % stepOptions.length;
    setSelectedEditStep(stepOptions[nextIndex]);
  };

  useEffect(() => {
    if (selectedEditSession === null) {
      setSelectedEditStep(null);
      return;
    }

    const options = availablePairs
      .filter((pair) => pair.session === selectedEditSession)
      .map((pair) => pair.step)
      .sort((a, b) => a - b);

    if (!options.length) {
      setSelectedEditStep(null);
      return;
    }

    if (selectedEditStep === null || !options.includes(selectedEditStep)) {
      setSelectedEditStep(options[0]);
    }
  }, [availablePairs, selectedEditSession, selectedEditStep]);

  return (
    <View
      style={[styles.root, imageDragActive ? styles.rootDragActive : null]}
      {...webDropZoneHandlers}
    >
      <View style={styles.topModeRow}>
        <TouchableOpacity
          style={[
            styles.modeButton,
            editorMode === "new"
              ? styles.modeButtonActive
              : styles.modeButtonInactive,
          ]}
          onPress={switchToNewMode}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.modeButtonText,
              editorMode === "new"
                ? styles.modeButtonTextActive
                : styles.modeButtonTextInactive,
            ]}
          >
            חדש
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.modeButton,
            editorMode === "edit"
              ? styles.modeButtonActive
              : styles.modeButtonInactive,
          ]}
          onPress={switchToEditMode}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.modeButtonText,
              editorMode === "edit"
                ? styles.modeButtonTextActive
                : styles.modeButtonTextInactive,
            ]}
          >
            ערוך קיים
          </Text>
        </TouchableOpacity>

        <View style={styles.metaInputsRow}>
          <TextInput
            value={loadedExerciseId}
            onChangeText={setLoadedExerciseId}
            placeholder="מזהה תרגיל"
            placeholderTextColor="#9ca3af"
            style={[styles.metaInput, styles.idInput]}
          />
          <TextInput
            value={instructionsText}
            onChangeText={setInstructionsText}
            placeholder="הוראות"
            placeholderTextColor="#9ca3af"
            style={[styles.metaInput, styles.instructionsInput]}
          />
        </View>
      </View>

      <View style={styles.sequenceRowContainer}>
        <Board
          id={4}
          state={board4}
          title="לוח 4"
          isTarget
          readOnly={!canEditBoards}
          onSlotPress={(cellId, slotId) =>
            handleSlotPress(4, `${cellId}-${slotId}`)
          }
        />
        <View style={styles.arrowLeft} />
        <Board
          id={3}
          state={board3}
          title="לוח 3"
          readOnly={!canEditBoards}
          onSlotPress={(cellId, slotId) =>
            handleSlotPress(3, `${cellId}-${slotId}`)
          }
        />
        <View style={styles.arrowLeft} />
        <Board
          id={2}
          state={board2}
          title="לוח 2"
          readOnly={!canEditBoards}
          onSlotPress={(cellId, slotId) =>
            handleSlotPress(2, `${cellId}-${slotId}`)
          }
        />
        <View style={styles.arrowLeft} />
        <Board
          id={1}
          state={board1}
          title="לוח 1"
          readOnly={!canEditBoards}
          onSlotPress={(cellId, slotId) =>
            handleSlotPress(1, `${cellId}-${slotId}`)
          }
        />
      </View>

      <View style={styles.gameArea}>
        <View style={styles.bankHeaderRow}>
          <Text style={styles.bankTitle}>בנק צורות</Text>
        </View>

        <View style={styles.bankRow}>
          <View style={styles.inlineControls}>
            <TouchableOpacity
              style={[styles.completeButton, styles.completeButtonRaised]}
              onPress={handleSave}
              activeOpacity={0.85}
            >
              <Text style={styles.completeButtonText}>שמור</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.completeButton,
                styles.completeButtonRaised,
                styles.cancelPrimaryButton,
              ]}
              onPress={onCancel}
              activeOpacity={0.85}
            >
              <Text style={styles.completeButtonText}>ביטול</Text>
            </TouchableOpacity>
            {editorMode === "new" && (
              <View style={styles.currentExerciseActions}>
                <View style={styles.currentExerciseTag}>
                  <Text style={styles.currentExerciseTagText}>
                    מפגש {activeSession} · תרגיל {activeStep}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.imageGenerateButton,
                    imageDragActive ? styles.imageGenerateButtonDragActive : null,
                  ]}
                  onPress={openImagePicker}
                  disabled={imageGenerating}
                  activeOpacity={0.85}
                >
                  <Text style={styles.aiGenerateButtonText}>
                    {imageGenerating
                      ? "מעבד תמונה..."
                      : "בחר תמונה (png)"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.aiGenerateButton}
                  onPress={() => void handleGenerateWithAI()}
                  disabled={aiGenerating}
                  activeOpacity={0.85}
                >
                  <Text style={styles.aiGenerateButtonText}>
                    {aiGenerating ? "מייצר..." : "צור באקראי"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.solveButton,
                    canSolveExerciseInNewMode
                      ? styles.solveButtonEnabled
                      : styles.solveButtonDisabled,
                  ]}
                  onPress={() => void handleSolveExercise()}
                  disabled={!canSolveExerciseInNewMode || solvingExercise}
                  activeOpacity={0.85}
                >
                  <Text style={styles.solveButtonText}>
                    {solvingExercise ? "פותר..." : "פתור תרגיל"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {editorMode === "new" && !!loadError && (
              <Text style={styles.errorTextInline}>{loadError}</Text>
            )}
          </View>

          {editorMode === "edit" && (
            <View style={styles.inlineEditSelector}>
              {pairsLoading ? (
                <Text style={styles.editHintInline}>טוען רשימת תרגילים...</Text>
              ) : sessionOptions.length === 0 ? (
                <Text style={styles.editHintInline}>
                  אין תרגילים קיימים לעריכה
                </Text>
              ) : (
                <>
                  <View style={styles.compactEditRow}>
                    <Text style={styles.inlineSelectionLabel}>מפגש</Text>
                    <TouchableOpacity
                      style={styles.navButton}
                      onPress={() => moveSessionSelection(1)}
                    >
                      <Text style={styles.navButtonText}>▶</Text>
                    </TouchableOpacity>
                    <View style={styles.valueChip}>
                      <Text style={styles.valueChipText}>
                        {selectedEditSession ?? "-"}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.navButton}
                      onPress={() => moveSessionSelection(-1)}
                    >
                      <Text style={styles.navButtonText}>◀</Text>
                    </TouchableOpacity>

                    <Text
                      style={[styles.inlineSelectionLabel, { marginRight: 8 }]}
                    >
                      תרגיל
                    </Text>
                    <TouchableOpacity
                      style={styles.navButton}
                      onPress={() => moveStepSelection(1)}
                    >
                      <Text style={styles.navButtonText}>▶</Text>
                    </TouchableOpacity>
                    <View style={styles.valueChip}>
                      <Text style={styles.valueChipText}>
                        {selectedEditStep ?? "-"}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.navButton}
                      onPress={() => moveStepSelection(-1)}
                    >
                      <Text style={styles.navButtonText}>◀</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.editActionsRowInline}>
                    <TouchableOpacity
                      style={styles.loadButton}
                      onPress={handleLoadExisting}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.loadButtonText}>טען</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.cancelButton}
                      onPress={handleEditCancel}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.cancelButtonText}>ביטול</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
              {!!pairsError && (
                <Text style={styles.errorTextInline}>{pairsError}</Text>
              )}
              {!!loadError && (
                <Text style={styles.errorTextInline}>{loadError}</Text>
              )}
            </View>
          )}

          {bankOrder.map((color) =>
            [...bankSizes].reverse().map((size) => {
              const sizePx = slotSize - (4 - size) * 6;
              const isSelected =
                selectedTemplate?.color === color &&
                selectedTemplate?.size === size;
              return (
                <TouchableOpacity
                  key={`${color}-${size}`}
                  onPress={() => handleBankPress(color, size)}
                  style={styles.bankItemWrapper}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.draggable,
                      {
                        width: sizePx,
                        height: sizePx,
                        backgroundColor: colorMap[color],
                        borderWidth: isSelected ? 3 : 0,
                        borderColor: isSelected ? "#111827" : "transparent",
                      },
                    ]}
                  >
                    <Text style={styles.draggableLabel}>{size}</Text>
                  </View>
                </TouchableOpacity>
              );
            }),
          )}
        </View>

        <View style={[styles.feedbackRow, styles.feedbackInfo]}>
          <Text style={styles.feedbackText}>
            בחר קוביה מהבנק ואז לחץ על תא בלוח כדי להציב. לחיצה על קוביה בתא
            מסירה אותה.
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff", padding: 12 },
  rootDragActive: {
    backgroundColor: "#f0f9ff",
  },
  topModeRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
    marginBottom: 8,
  },
  modeButton: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  modeButtonActive: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  modeButtonInactive: {
    backgroundColor: "#f3f4f6",
    borderColor: "#d1d5db",
  },
  modeButtonText: {
    fontWeight: "700",
    fontSize: 14,
  },
  modeButtonTextActive: { color: "#ffffff" },
  modeButtonTextInactive: { color: "#111827" },
  aiGenerateButton: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#16a34a",
    backgroundColor: "#16a34a",
  },
  aiGenerateButtonText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
  imageGenerateButton: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#0284c7",
    backgroundColor: "#0284c7",
  },
  imageGenerateButtonDragActive: {
    borderColor: "#0ea5e9",
    backgroundColor: "#0369a1",
  },
  currentExerciseActions: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  metaInputsRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginRight: 8,
  },
  metaInput: {
    height: 38,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    backgroundColor: "#ffffff",
    paddingHorizontal: 10,
    textAlign: "right",
    color: "#111827",
    fontWeight: "600",
  },
  idInput: {
    width: 180,
  },
  instructionsInput: {
    width: 280,
  },
  optionChip: {
    minWidth: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  optionChipActive: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  optionChipInactive: {
    backgroundColor: "#ffffff",
    borderColor: "#d1d5db",
  },
  optionChipText: {
    fontWeight: "700",
  },
  optionChipTextActive: { color: "#ffffff" },
  optionChipTextInactive: { color: "#111827" },
  editActionsRowInline: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  loadButton: {
    backgroundColor: "#2563EB",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  loadButtonText: {
    color: "#ffffff",
    fontWeight: "700",
  },
  solveButton: {
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  solveButtonEnabled: {
    backgroundColor: "#DC2626",
  },
  solveButtonDisabled: {
    backgroundColor: "#9ca3af",
  },
  solveButtonText: {
    color: "#ffffff",
    fontWeight: "700",
  },
  cancelButton: {
    backgroundColor: "#f3f4f6",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d1d5db",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cancelButtonTight: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  cancelButtonText: {
    color: "#111827",
    fontWeight: "700",
  },
  currentExerciseTag: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d1d5db",
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: "#ffffff",
  },
  currentExerciseTagText: {
    color: "#111827",
    fontWeight: "700",
    fontSize: 13,
  },
  errorTextInline: {
    color: "#b91c1c",
    fontWeight: "700",
    marginTop: 4,
    textAlign: "right",
    fontSize: 12,
  },
  sequenceRowContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    marginBottom: 8,
  },
  arrowLeft: {
    width: 22,
    height: 22,
    borderTopWidth: 11,
    borderBottomWidth: 11,
    borderRightWidth: 18,
    borderColor: "transparent",
    borderRightColor: "#B51818",
    marginHorizontal: 4,
  },
  gameArea: {
    position: "relative",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    padding: 12,
    minHeight: 420,
    overflow: "visible",
  },
  bankHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-end",
    paddingLeft: 12,
    paddingRight: 32,
    marginBottom: 2,
  },
  bankTitle: { fontWeight: "700", color: "#111827", fontSize: 15 },
  bankRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 32,
    alignItems: "flex-end",
    position: "relative",
  },
  inlineEditSelector: {
    position: "absolute",
    left: 12,
    top: 6,
    zIndex: 10,
    minWidth: 250,
    maxWidth: 300,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginHorizontal: 0,
    marginVertical: 0,
    backgroundColor: "#f8fafc",
    alignSelf: "auto",
  },
  compactEditRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    flexWrap: "nowrap",
    gap: 4,
  },
  inlineSelectionLabel: {
    color: "#111827",
    fontWeight: "700",
    marginBottom: 0,
    textAlign: "right",
    fontSize: 12,
  },
  navButton: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d1d5db",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  navButtonText: {
    color: "#374151",
    fontWeight: "700",
    fontSize: 10,
  },
  valueChip: {
    minWidth: 30,
    height: 24,
    borderRadius: 8,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  valueChipText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 12,
  },
  editHintInline: {
    color: "#6b7280",
    fontWeight: "600",
    textAlign: "right",
    fontSize: 12,
  },
  bankItemWrapper: {
    height: slotSize,
    alignItems: "center",
    justifyContent: "flex-end",
    marginHorizontal: 6,
    marginVertical: 6,
  },
  inlineControls: {
    flexDirection: "row-reverse",
    alignItems: "flex-end",
    gap: 8,
    marginRight: 12,
    marginBottom: 4,
  },
  completeButton: {
    backgroundColor: "#2E7D32",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  completeButtonRaised: {
    transform: [{ translateY: -2 }],
  },
  completeButtonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  cancelPrimaryButton: {
    backgroundColor: "#DC2626",
  },
  draggable: {
    position: "relative",
    borderRadius: 8,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  draggableLabel: { color: "#fff", fontWeight: "700" },
  feedbackRow: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "transparent",
    alignSelf: "stretch",
    minHeight: 38,
    justifyContent: "center",
  },
  feedbackInfo: { backgroundColor: "#f8fafc", borderColor: "#e5e7eb" },
  feedbackText: { color: "#111827", fontWeight: "600" },
});

