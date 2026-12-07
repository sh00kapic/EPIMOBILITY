import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  LayoutAnimation,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStudent } from '../StudentSession';

const green = '#204e3d';

export default function WishlistScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const {
    choices,
    updateDraftWishes,
    isWishlistLocked,
    isSavingWishlist,
    saveWishlist,
    result,
    universityName,
  } = useStudent();
  const saveButtonDisabled = isWishlistLocked || choices.length !== 5;
  const [showScore, setShowScore] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => subscription.remove();
  }, []);

  function moveChoice(index: number, direction: number) {
    const target = index + direction;
    if (isWishlistLocked || target < 0 || target >= choices.length) return;
    if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const next = [...choices];
    [next[index], next[target]] = [next[target], next[index]];
    updateDraftWishes(next);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]}
    >
      <Text style={styles.title}>Wishlist and Results</Text>
      {result && (
        <>
          <View style={styles.resultCard}>
            <Text style={styles.check} accessibilityLabel="Published">
              ✓
            </Text>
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
          <View style={styles.explanation}>
            <Text style={styles.sectionTitle}>Understanding your result</Text>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Result')}>
              <Text style={styles.scoreButtonText}>View result details</Text>
            </Pressable>
            {result.explanation.length > 0 && (
              <Pressable
                style={styles.scoreButton}
                onPress={() => setShowScore(!showScore)}
                accessibilityRole="button"
                accessibilityState={{ expanded: showScore }}
              >
                <Text style={styles.scoreButtonText}>
                  {showScore ? 'Hide scores' : 'Show scores by choice'}
                </Text>
              </Pressable>
            )}
            {showScore &&
              result.explanation.map(item => (
                <Text key={item.rank} style={styles.detail}>
                  {universityName(item.university)}: {item.score}
                </Text>
              ))}
          </View>
        </>
      )}
      <Text style={styles.choicesTitle}>My five choices</Text>
      {choices.map((choice, index) => (
        <View key={choice} style={styles.choice}>
          <Text style={styles.number}>{index + 1}</Text>
          <Text style={styles.choiceName}>{universityName(choice)}</Text>
          <Pressable
            style={[styles.arrowButton, isWishlistLocked && styles.disabled]}
            disabled={isWishlistLocked}
            accessibilityRole="button"
            accessibilityState={{ disabled: isWishlistLocked }}
            accessibilityLabel={'Remove ' + universityName(choice)}
            onPress={() => updateDraftWishes(choices.filter(id => id !== choice))}
          >
            <Text style={styles.arrow}>×</Text>
          </Pressable>
          {([-1, 1] as const).map(direction => {
            const directionLabel = direction === -1 ? 'up' : 'down';
            const disabled = isWishlistLocked || index + direction < 0 || index + direction >= choices.length;
            return (
              <Pressable
                key={direction}
                style={[styles.arrowButton, disabled && styles.disabled]}
                disabled={disabled}
                onPress={() => moveChoice(index, direction)}
                accessibilityRole="button"
                accessibilityLabel={'Move ' + universityName(choice) + ' ' + directionLabel}
                accessibilityState={{ disabled }}
              >
                <Text style={styles.arrow}>{direction === -1 ? '↑' : '↓'}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      {choices.length < 5 && !isWishlistLocked && (
        <Pressable
          style={styles.emptyChoice}
          onPress={() => navigation.navigate('Explore')}
          accessibilityRole="button"
        >
          <Text style={styles.emptyNumber}>{choices.length + 1}</Text>
          <Text style={styles.emptyText}>Choice {choices.length + 1} is empty: explore</Text>
        </Pressable>
      )}
      {!result && (
        <Pressable
          style={[styles.scoreButton, saveButtonDisabled && styles.disabled]}
          disabled={saveButtonDisabled}
          onPress={saveWishlist}
          accessibilityRole="button"
          accessibilityLabel="Save five wishes"
          accessibilityState={{ disabled: saveButtonDisabled }}
        >
          <Text style={styles.scoreButtonText}>{isSavingWishlist ? 'Saving…' : 'Save five wishes'}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f2eb' },
  content: { paddingHorizontal: 24, paddingBottom: 24 },
  title: { color: '#191e29', fontSize: 30, marginLeft: 6, marginBottom: 16 },
  example: { color: '#51635b', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  resultCard: { flexDirection: 'row', padding: 16, borderWidth: 2, borderColor: green, borderRadius: 14, backgroundColor: '#e3eee8', gap: 12 },
  check: { width: 28, height: 28, borderRadius: 14, overflow: 'hidden', textAlign: 'center', color: '#fff', backgroundColor: green, fontSize: 19, fontWeight: '700' },
  resultText: { flex: 1 },
  resultLabel: { color: '#173d2e', fontSize: 15, fontWeight: '700' },
  university: { color: '#191e29', fontSize: 25, fontWeight: '700', fontFamily: 'serif', marginBottom: 4 },
  body: { color: '#191e29', fontSize: 16, lineHeight: 24 },
  explanation: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ded5c6', borderRadius: 14, padding: 16, marginTop: 12, gap: 8 },
  sectionTitle: { color: '#191e29', fontSize: 18, fontWeight: '700' },
  scoreButton: { alignSelf: 'flex-start', borderWidth: 2, borderColor: green, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
  scoreButtonText: { color: green, fontSize: 16, fontWeight: '700' },
  detail: { color: '#48544e', fontSize: 14 },
  choicesTitle: { color: '#191e29', fontSize: 18, fontWeight: '700', marginTop: 20, marginBottom: 10 },
  choice: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#ded5c6', borderRadius: 12, padding: 10, marginBottom: 8, gap: 8 },
  number: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', backgroundColor: green, color: '#fff', textAlign: 'center', lineHeight: 34, fontSize: 17, fontWeight: '700' },
  choiceName: { flex: 1, color: '#191e29', fontSize: 16, fontWeight: '600' },
  arrowButton: { width: 44, height: 44, borderWidth: 2, borderColor: '#191e29', borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  arrow: { color: '#191e29', fontSize: 25, lineHeight: 30 },
  emptyChoice: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderStyle: 'dashed', borderColor: '#989182', borderRadius: 12, padding: 12, gap: 10 },
  emptyNumber: { width: 36, height: 36, borderWidth: 2, borderColor: '#505969', borderRadius: 18, textAlign: 'center', lineHeight: 32, fontSize: 17, color: '#505969' },
  emptyText: { flex: 1, color: green, fontSize: 16, fontWeight: '700', textDecorationLine: 'underline' },
});
