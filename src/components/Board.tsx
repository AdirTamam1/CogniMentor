import React from "react";
import {
  ImageBackground,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { responsiveWidth } from "react-native-responsive-dimensions";
import { BoardState, CubeColor, SlotId } from "../../packages/types";
import { boardStyles } from '../styles/components/board';

// Helper for vw units
const vw = (percentage: number) => responsiveWidth(percentage);

const lightWood = require("../assets/images/light-wood.png");
const darkWood = require("../assets/images/dark-wood.png");

const getBoardSize = (width: number, height: number) => {
  if (Platform.OS === "android") {
    // Keep four boards + arrows visible while using as much space as possible on Android.
    const byWidth = (width - 150) / 4;
    const byHeight = height * 0.54;
    return Math.max(130, Math.min(byWidth, byHeight));
  }

  // Preserve existing web/iOS sizing behavior.
  return Math.min(vw(22), height - 288);
};

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: "#D70808",
  [CubeColor.Blue]: "#0A85EF",
  [CubeColor.Yellow]: "#DDBE00",
  [CubeColor.Green]: "#06A54F",
};

interface BoardProps {
  id: number;
  state: BoardState;
  readOnly?: boolean;
  isTarget?: boolean;
  onSlotPress?: (cellId: number, slotId: SlotId) => void;
  title?: string;
}

// Grid layout (3x3 with center empty):
// Row 0: cells 1, 2, 3 (left to right)
// Row 1: cells 8, X, 4
// Row 2: cells 7, 6, 5
const gridLayout = [
  [1, 2, 3],
  [8, -1, 4],
  [7, 6, 5],
];

const slotIds: SlotId[] = [0, 1, 2, 3];

export const Board: React.FC<BoardProps> = ({
  id,
  state,
  readOnly = true,
  isTarget = false,
  onSlotPress,
  title,
}) => {
  const { width, height } = useWindowDimensions();
  const boardSize = getBoardSize(width, height);
  const cellSize = (boardSize - 40) / 3; // board padding + gaps
  const slotSize = (cellSize - 4) / 2; // fill cell with minimal gap
  const bgImage = isTarget ? darkWood : lightWood;

  const renderSlot = (cellId: number, slotId: SlotId) => {
    const cube = state[cellId]?.slots?.[slotId];
    const SlotWrapper = onSlotPress && !readOnly ? TouchableOpacity : View;

    // Size mapping for cubes: 4=100%, 3=85%, 2=70%, 1=55%
    const sizePercent = cube
      ? { 4: 1, 3: 0.85, 2: 0.7, 1: 0.55 }[cube.size] || 1
      : 0;
    const cubeDisplaySize = slotSize * sizePercent * 0.85;

    // Determine which borders to show (thin gray lines between slots)
    // SlotIds: 0=top-left, 1=top-right, 2=bottom-left, 3=bottom-right
    const showRightBorder = slotId === 0 || slotId === 2; // left column slots
    const showBottomBorder = slotId === 0 || slotId === 1; // top row slots

    // Determine which corners should be rounded (only external corners)
    const borderRadii = {
      borderTopLeftRadius: slotId === 0 ? 8 : 0,
      borderTopRightRadius: slotId === 1 ? 8 : 0,
      borderBottomLeftRadius: slotId === 2 ? 8 : 0,
      borderBottomRightRadius: slotId === 3 ? 8 : 0,
    };

    const dividerWidth =
      Platform.OS === "android" ? 2 : StyleSheet.hairlineWidth || 1;

    return (
      <SlotWrapper
        key={`${cellId}-${slotId}`}
        style={[
          styles.slot,
          {
            width: slotSize,
            height: slotSize,
          },
          borderRadii,
        ]}
        onPress={
          onSlotPress && !readOnly
            ? () => onSlotPress(cellId, slotId)
            : undefined
        }
        activeOpacity={0.7}
      >
        {cube && (
          <View
            style={[
              styles.cubeInSlot,
              {
                width: cubeDisplaySize,
                height: cubeDisplaySize,
                backgroundColor: colorMap[cube.color],
              },
            ]}
          >
            <Text
              style={[
                styles.cubeLabel,
                { fontSize: Math.max(cubeDisplaySize * 0.4, 8) },
              ]}
            >
              {cube.size}
            </Text>
          </View>
        )}

        {/* Dividers: use positioned Views instead of fractional borders for consistent rendering on Android */}
        {showRightBorder && (
          <View
            style={[styles.vDivider, { width: dividerWidth }]}
            pointerEvents="none"
          />
        )}
        {showBottomBorder && (
          <View
            style={[styles.hDivider, { height: dividerWidth }]}
            pointerEvents="none"
          />
        )}
      </SlotWrapper>
    );
  };

  const renderCell = (cellId: number) => {
    if (cellId === -1) {
      // Center cell - show wood background
      return (
        <View
          key="center"
          style={[styles.centerCell, { width: cellSize, height: cellSize }]}
        />
      );
    }

    return (
      <View
        key={cellId}
        style={[styles.cell, { width: cellSize, height: cellSize }]}
      >
        <View style={styles.slotsGrid}>
          {slotIds.map((slotId) => renderSlot(cellId, slotId))}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <Text style={styles.title}>{title ?? `לוח ${id}`}</Text>
      <View style={[styles.frame, { width: boardSize, height: boardSize }]}>
        <ImageBackground
          source={bgImage}
          style={styles.bgImage}
          imageStyle={styles.bgImageStyle}
        >
          <View style={styles.grid}>
            {gridLayout.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.gridRow}>
                {row.map((cellId) => renderCell(cellId))}
              </View>
            ))}
          </View>
        </ImageBackground>
      </View>
    </View>
  );
};

const styles = boardStyles;

export default Board;
