import { StyleSheet, View, Text, ScrollView, SafeAreaView } from 'react-native';
import { Grid } from '../../components/Grid';
import Arrow  from '../../components/Arrow';
import { EXERCISE_DATA } from '../../constants/data';

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>תרגילי אימון מתווך</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.boardsRow}>
          {/* מציגים את הלוחות מימין לשמאל (RTL) */}
          <Grid locationNumber={4} allData={[]} /> {/* לוח 4 ריק להתחלה */}
          <Arrow />
          <Grid locationNumber={3} allData={EXERCISE_DATA} />
          <Arrow />
          <Grid locationNumber={2} allData={EXERCISE_DATA} />
          <Arrow />
          <Grid locationNumber={1} allData={EXERCISE_DATA} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { padding: 20, backgroundColor: '#ADD8E6', alignItems: 'center' },
  headerTitle: { fontSize: 24, fontWeight: 'bold' },
  content: { paddingVertical: 30 },
  boardsRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'center' }
});