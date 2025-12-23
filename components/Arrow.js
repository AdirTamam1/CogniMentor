import React from 'react';
import { StyleSheet, View, Text } from 'react-native';

const Arrow = () => (
  <View style={styles.arrowContainer}>
    {/* שימוש בתו משולש אדום כפי שמופיע באפיון */}
    <Text style={styles.arrowText}>▶</Text> 
  </View>
);

const styles = StyleSheet.create({
  arrowContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 2, // רווח בין החץ ללוח
  },
  arrowText: {
    fontSize: 18,
    color: '#CC0000', // אדום חזק
    fontWeight: 'bold',
  }
});

export default Arrow;