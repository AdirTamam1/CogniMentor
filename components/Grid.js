import React from 'react';
import { StyleSheet, View, Text } from 'react-native';

const Slot = ({ shapes, isCenter }) => {
  if (isCenter) return <View style={[styles.slot, styles.centerSlot]} />;

  // יצירת מערך קבוע של 4 מיקומים פנימיים (הצלב)
  const innerPositions = [1, 2, 3, 4];

  return (
    <View style={styles.slot}>
      {innerPositions.map((posIndex) => {
        // מחפש אם יש צורה שה-index2 שלה מתאים למיקום הזה בריבוע
        const shapeInPos = shapes.find(s => s.index2 === posIndex);
        
        return (
          <View key={posIndex} style={styles.innerQuadrant}>
            {shapeInPos && (
              <View style={[
                styles.shape, 
                { 
                  backgroundColor: shapeInPos.color, 
                  // הגודל מחושב יחסית לרבע שבו הוא נמצא
                  width: `${shapeInPos.size * 20 + 15}%`, 
                  height: `${shapeInPos.size * 20 + 15}%` 
                }
              ]} />
            )}
          </View>
        );
      })}
    </View>
  );
};
export const Grid = ({ locationNumber, allData }) => {
  // סינון הנתונים השייכים ללוח הספציפי הזה
  const boardData = allData.filter(item => item.location === locationNumber);
  
  // סדר המשבצות בלוח 3x3 (5 הוא המרכז החסום)
  const gridLayout = [1, 2, 3, 8, 'center', 4, 7, 6, 5];

  return (
    <View style={styles.boardContainer}>
      <Text style={styles.boardTitle}>לוח {locationNumber}</Text>
      <View style={[styles.grid, locationNumber === 4 && styles.targetBoard]}>
        {gridLayout.map((id, i) => (
          <Slot 
            key={i} 
            isCenter={id === 'center'} 
            shapes={boardData.filter(d => d.index1 === id)} 
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  boardContainer: { margin: 10, alignItems: 'center' },
  boardTitle: { fontWeight: 'bold', marginBottom: 5 },
  grid: { width: 160, height: 160, flexDirection: 'row', flexWrap: 'wrap', borderWidth: 2, borderColor: '#C4A484' },
  targetBoard: { borderColor: '#8b4513', borderWidth: 3 }, // לוח 4 מודגש יותר
 slot: { 
    width: '33.33%', 
    height: '33.33%', 
    borderWidth: 0.5, 
    borderColor: '#ccc', 
    backgroundColor: 'white',
    flexDirection: 'row', // מאפשר סידור לרוחב
    flexWrap: 'wrap',    // גורם לחלקים 3 ו-4 לרדת שורה
  },
  innerQuadrant: { 
    width: '50%',         // חצי מרוחב המשבצת
    height: '50%',        // חצי מגובה המשבצת
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 0.2,     // יוצר את קווי ה"צלב" העדינים שביקשת
    borderColor: '#e0e0e0'
  },
  centerSlot: { backgroundColor: '#A0522D' },
  shape: { position: 'absolute', borderRadius: 2 },
  dividerH: { position: 'absolute', width: '100%', height: 1, backgroundColor: '#f0f0f0' },
  dividerV: { position: 'absolute', height: '100%', width: 1, backgroundColor: '#f0f0f0' }
});