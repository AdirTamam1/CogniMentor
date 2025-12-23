import React, { useState } from 'react';
import { StyleSheet, View, Text, SafeAreaView, ScrollView, TouchableOpacity } from 'react-native';
import { Grid } from '../../components/Grid';
import Arrow from '../../components/Arrow';
import { EXERCISE_DATA } from '../../constants/data';

export default function HomeScreen() {
  const [selectedFromBank, setSelectedFromBank] = useState(null); // צורה נבחרת
  const [userShapes, setUserShapes] = useState([]); // צורות בלוח 4

  const checkResult = () => {
    console.log("Button pressed - logic not implemented yet");
  };

  const handleSlotClick = (index1, index2) => {
    // 1. האם המקום תפוס? אם כן - נמחק (התחרטות/הסרה)
    const existingIndex = userShapes.findIndex(s => s.index1 === index1 && s.index2 === index2);
    
    if (existingIndex !== -1) {
      const updated = [...userShapes];
      updated.splice(existingIndex, 1);
      setUserShapes(updated);
      return;
    }

    // 2. המקום פנוי? אם יש משהו נבחר בבנק - נציב אותו
    if (selectedFromBank) {
      const newShape = {
        location: 4,
        index1: index1,
        index2: index2,
        color: selectedFromBank.color,
        size: selectedFromBank.size
      };
      setUserShapes([...userShapes, newShape]);
    }
  };

  const colors = ['green', 'yellow', 'blue', 'red'];
  const sizes = [1, 2, 3, 4];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        
        {/* הלוחות */}
        <View style={styles.boardsWrapper}>
          <Grid locationNumber={4} allData={userShapes} isInteractive={true} onSlotClick={handleSlotClick} />
          <Arrow />
          <Grid locationNumber={3} allData={EXERCISE_DATA} isInteractive={false} />
          <Arrow />
          <Grid locationNumber={2} allData={EXERCISE_DATA} isInteractive={false} />
          <Arrow />
          <Grid locationNumber={1} allData={EXERCISE_DATA} isInteractive={false} />
        </View>

        {/* בנק צורות */}
        <View style={styles.bankContainer}>
  <View style={styles.bankContentWrapper}>
    <Text style={styles.bankTitle}>בנק צורות</Text>
    <View style={styles.bankRow}>
      {colors.map(color => (
        <View key={color} style={styles.colorGroup}>
          {sizes.map(size => {
            const isSelected = selectedFromBank?.color === color && selectedFromBank?.size === size;
            return (
              <TouchableOpacity
                key={`${color}-${size}`}
                onPress={() => setSelectedFromBank({ color, size })}
                style={[
                  styles.bankItem,
                  { backgroundColor: color, width: size * 10 + 10, height: size * 10 + 10 },
                  isSelected && styles.selectedBankItem
                ]}
              >
                <Text style={styles.sizeText}>{size}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  </View>
</View>
       <View style={styles.bottomSection}>
          <TouchableOpacity 
            style={styles.finishButton} 
            onPress={checkResult}
          >
            <Text style={styles.finishButtonText}>סיימתי</Text>
          </TouchableOpacity>
        </View>

   
      </ScrollView>
      
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#fff' 
  },
  content: { 
    alignItems: 'center', 
    paddingVertical: 20 
  },
  boardsWrapper: { 
    flexDirection: 'row-reverse', 
    alignItems: 'center', 
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 10
  },
  bankContainer: { 
    marginTop: 40, 
    width: '100%', 
    alignItems: 'center', // ממרכז את כל אזור הבנק במסך
  },
  bankContentWrapper: {
    // עוטף שגורם לכותרת ולשורת הצורות להתיישר אחת לפי השנייה
    alignItems: 'flex-end', 
    maxWidth: '95%',
  },
  bankTitle: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    marginBottom: 10,
    color: '#000',
    textAlign: 'right',
    paddingRight: 10, // התאמה עדינה כדי לשבת מעל הריבועים הירוקים
  },
  bankRow: { 
    flexDirection: 'row-reverse', 
    flexWrap: 'wrap', 
    justifyContent: 'center', 
  },
  colorGroup: { 
    flexDirection: 'row-reverse', 
    margin: 8, 
    padding: 12, 
    backgroundColor: '#f5f5f5', 
    borderRadius: 12,
    alignItems: 'flex-end', // מיישר את הקוביות לבסיס אחד
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  bankItem: { 
    marginHorizontal: 4, 
    borderRadius: 6, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  selectedBankItem: { 
    borderWidth: 3, 
    borderColor: '#007AFF', 
    transform: [{ scale: 1.1 }] 
  },
  sizeText: { 
    color: 'white', 
    fontSize: 12, 
    fontWeight: 'bold' 
  },
  finishButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 50,
    paddingVertical: 15,
    borderRadius: 10,
    marginTop: 30,
    marginBottom: 50,
    alignSelf: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  finishButtonText: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  }
});