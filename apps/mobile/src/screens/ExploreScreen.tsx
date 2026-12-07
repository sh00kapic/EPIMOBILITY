import { useEffect, useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Collapse, Expand } from 'iconoir-react-native';
import MapView from 'react-native-maps';
import SearchBar from '../components/SearchBar';

import { useStudent } from '../StudentSession';

// Centered on Europe, zoomed out as far as the map allows (the map clamps oversized deltas).
const HOME_REGION = { latitude: 50, longitude: 10, latitudeDelta: 160, longitudeDelta: 360 };

function MapListToggle({
  value,
  onChange,
}: {
  value: 'map' | 'list';
  onChange: (v: 'map' | 'list') => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: '#c6c1c1',
        borderRadius: 12,
        padding: 4,
        marginHorizontal: 16,
        marginTop: 8,
      }}
    >
      {(['map', 'list'] as const).map(v => (
        <Pressable
          key={v}
          onPress={() => onChange(v)}
          accessibilityRole="button"
          accessibilityLabel={v === 'map' ? 'Map' : 'List'}
          accessibilityState={{ selected: value === v }}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 9,
            alignItems: 'center',
            backgroundColor: value === v ? '#fff' : 'transparent',
          }}
        >
          <Text style={{ fontWeight: value === v ? '600' : '400' }}>{v === 'map' ? 'Map' : 'List'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function DisplayMap({
  expanded,
  onToggle,
  topInset,
}: {
  expanded: boolean;
  onToggle: () => void;
  topInset: number;
}) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <View
        style={
          expanded
            ? { width: '100%', flex: 1 }
            : {
                flex: 1,
                width: '90%',
                borderRadius: 16,
                overflow: 'hidden',
                marginTop: 10,
                marginBottom: 10,
              }
        }
      >
        <MapView style={{ flex: 1 }} initialRegion={HOME_REGION} />
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse map' : 'Expand map'}
          style={{
            position: 'absolute',
            top: expanded ? topInset + 8 : 8,
            right: 8,
            width: 36,
            height: 36,
            borderRadius: 8,
            backgroundColor: 'rgba(255,255,255,0.9)',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {expanded ? (
            <Collapse width={20} height={20} color="#000" />
          ) : (
            <Expand width={20} height={20} color="#000" />
          )}
        </Pressable>
      </View>
    </View>
  );
}

export default function ExploreScreen() {
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState<'map' | 'list'>('map');
  const [query, setQuery] = useState('');
  const { universities, choices, updateDraftWishes, isWishlistLocked } = useStudent();
  const search = query.trim().toLowerCase();
  const visible = universities.filter(u => (u.name + ' ' + u.continent).toLowerCase().includes(search));
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  // Hide the tab bar while the map is fullscreen.
  useEffect(() => {
    navigation.setOptions({ tabBarStyle: { display: expanded ? 'none' : 'flex' } });
  }, [expanded, navigation]);

  return (
    <View style={{ flex: 1, paddingTop: expanded ? 0 : insets.top }}>
      {!expanded && <SearchBar value={query} onChangeText={setQuery} />}
      {!expanded && <MapListToggle value={view} onChange={setView} />}
      {view === 'map' && !expanded && (
        <Text>University locations are unavailable. Use List to explore universities.</Text>
      )}
      {view === 'map' ? (
        <DisplayMap
          topInset={insets.top}
          expanded={expanded}
          onToggle={() => {
            Keyboard.dismiss();
            setExpanded(e => !e);
          }}
        />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={p => p.id}
          contentContainerStyle={{ padding: 16 }}
          renderItem={({ item }) => {
            const added = choices.includes(item.id);
            const disabled = isWishlistLocked || added || choices.length >= 5;
            return (
              <View style={styles.universityRow}>
                <Text style={styles.universityName}>{item.name}</Text>
                <Text>{item.continent}</Text>
                <Pressable
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ disabled }}
                  accessibilityLabel={'Add ' + item.name}
                  onPress={() => updateDraftWishes([...choices, item.id])}
                >
                  <Text style={[styles.addWish, disabled && styles.disabled]}>
                    {added ? 'In wishlist' : choices.length >= 5 ? 'Wishlist full' : 'Add to wishlist'}
                  </Text>
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={() => (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 32 }}>
              <Text style={{ fontSize: 16, color: '#888' }}>No results found</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  universityRow: { paddingVertical: 12 },
  universityName: { fontSize: 16 },
  addWish: { color: '#204e3d', paddingVertical: 10 },
  disabled: { color: '#51635b' },
});
