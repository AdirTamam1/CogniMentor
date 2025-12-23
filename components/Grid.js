import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';

const Slot = ({ shapes, isCenter, index1, onSlotClick, isInteractive }) => {
  if (isCenter) return <View style={[styles.slot, styles.centerSlot]} />;

  const innerPositions = [1, 2, 3, 4];

  return (
    <View style={styles.slot}>
      {innerPositions.map((pIndex) => {
        const shapeInPos = shapes.find(s => s.index2 === pIndex);
        
        return (
          <TouchableOpacity 
            key={pIndex} 
            style={styles.innerQuadrant}
            disabled={!isInteractive} // רק לוח 4 לחיץ
            onPress={() => onSlotClick(index1, pIndex)}
          >
            {shapeInPos && (
              <View style={[
                styles.shape, 
                { 
                  backgroundColor: shapeInPos.color, 
                  width: `${shapeInPos.size * 20 + 15}%`, 
                  height: `${shapeInPos.size * 20 + 15}%` 
                }
              ]} />
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export const Grid = ({ locationNumber, allData, onSlotClick, isInteractive }) => {
  const boardData = allData.filter(item => item.location === locationNumber);
  const gridLayout = [1, 2, 3, 8, 'center', 4, 7, 6, 5];

  return (
    <View style={styles.boardContainer}>
      <Text style={styles.boardTitle}>לוח {locationNumber}</Text>
      <View style={[styles.grid, locationNumber === 4 ? styles.targetBoard : styles.regularBoard]}>
        {gridLayout.map((id, i) => (
          <Slot 
            key={i} 
            index1={id}
            isCenter={id === 'center'} 
            shapes={boardData.filter(d => d.index1 === id)} 
            isInteractive={isInteractive}
            onSlotClick={onSlotClick}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  boardContainer: { margin: 5, alignItems: 'center' },
  boardTitle: { fontWeight: 'bold', marginBottom: 5 },
  grid: { 
    width: 180, height: 180, flexDirection: 'row', flexWrap: 'wrap', 
    borderWidth: 6, borderRadius: 10, overflow: 'hidden' 
  },
  regularBoard: { borderColor: '#E5C4A1' },
  targetBoard: { borderColor: '#8B4513' },
  slot: { width: '33.33%', height: '33.33%', borderWidth: 0.5, borderColor: '#ddd', flexDirection: 'row', flexWrap: 'wrap', backgroundColor: 'white' },
  innerQuadrant: { width: '50%', height: '50%', justifyContent: 'center', alignItems: 'center', borderWidth: 0.2, borderColor: '#eee' },
  centerSlot: { backgroundColor: '#A0522D' },
  shape: { borderRadius: 4 },
});