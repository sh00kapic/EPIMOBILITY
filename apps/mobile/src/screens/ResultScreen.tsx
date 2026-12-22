import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MobilityResult } from '../api';
import { useStudent } from '../StudentSession';

// Show the publication state and, when available, the outcome for each ranked wish.
export function ResultContent({
  result,
  universityName,
}: {
  result: MobilityResult | null | undefined;
  universityName: (id: string) => string;
}) {
  const insets = useSafeAreaInsets();

  // The overall score card uses the score of the wish the student actually received.
  const assignedWish = result?.explanation.find(wish => wish.status === 'assigned');
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]}
    >
      <Text style={styles.title}>Your result</Text>
      {result === undefined ? (
        <View style={styles.card}>
          <Text style={styles.body}>Publication status is unavailable.</Text>
        </View>
      ) : result ? (
        <>
          <View style={styles.resultCard}>
            <View style={styles.check}>
              <Text style={styles.checkText}>✓</Text>
            </View>
            <View style={styles.resultText}>
              <Text style={styles.resultLabel}>RESULTS PUBLISHED</Text>
              <Text style={styles.university}>
                {result.university_id ? universityName(result.university_id) : 'No university assigned'}
              </Text>
              {result.rank !== null && (
                <Text style={styles.body}>
                  Your choice {result.rank} of {result.explanation.length}
                </Text>
              )}
            </View>
          </View>

          {assignedWish && (
            <>
              <Text style={styles.heading}>Your score</Text>
              <View style={styles.card}>
                <Text style={styles.caption}>YOUR SCORE</Text>
                <Text style={styles.score}>{assignedWish.score}</Text>
                <Text style={styles.body}>Score used for your allocation</Text>
              </View>
            </>
          )}
          <Text style={styles.heading}>Understanding your result</Text>
          {result.explanation.map(wish => (
            <View style={styles.card} key={wish.rank}>
              <Text style={styles.cardTitle}>
                {wish.rank}. {universityName(wish.university)}
              </Text>
              <Text style={styles.body}>
                {wish.status.replace(/_/g, ' ')} · Score {wish.score}
              </Text>
              {wish.cutoff != null && (
                <Text style={styles.body}>Last accepted score: {wish.cutoff}</Text>
              )}
              {wish.failed?.map((rule, index) => (
                <Text key={index} style={styles.body}>
                  {rule.key}: {String(rule.value)} (required {rule.op} {String(rule.threshold)})
                </Text>
              ))}
            </View>
          ))}
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No result available</Text>
          <Text style={styles.body}>Your result will appear here when it is available.</Text>
        </View>
      )}
    </ScrollView>
  );
}

// Read the result shared by the student tabs so a publication check also updates this screen.
export default function ResultScreen() {
  // The result contains university IDs. The catalogue supplies their display names.
  const { result, universityName } = useStudent();
  return <ResultContent result={result} universityName={universityName} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f2eb' },
  content: { paddingHorizontal: 24, paddingBottom: 32 },
  title: { color: '#191e29', fontSize: 30, marginLeft: 6, marginBottom: 16 },
  example: { color: '#51635b', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  resultCard: { flexDirection: 'row', padding: 16, borderWidth: 2, borderColor: '#204e3d', borderRadius: 14, backgroundColor: '#e3eee8', gap: 12 },
  check: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#204e3d', alignItems: 'center', justifyContent: 'center' },
  checkText: { color: '#fff', fontSize: 19, fontWeight: '700' },
  resultText: { flex: 1 },
  resultLabel: { color: '#173d2e', fontSize: 15, fontWeight: '700' },
  university: { color: '#191e29', fontSize: 25, fontWeight: '700', fontFamily: 'serif', marginBottom: 4 },
  body: { color: '#191e29', fontSize: 16, lineHeight: 24 },
  heading: { color: '#191e29', fontSize: 18, fontWeight: '700', marginTop: 24, marginBottom: 10 },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ded5c6', borderRadius: 14, padding: 16, gap: 8 },
  caption: { color: '#51635b', fontSize: 12, fontWeight: '700', letterSpacing: 0.7 },
  score: { color: '#204e3d', fontSize: 36, fontWeight: '700' },
  cardTitle: { color: '#191e29', fontSize: 18, fontWeight: '700' },
});
