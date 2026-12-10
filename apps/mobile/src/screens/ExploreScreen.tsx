import { useEffect, useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Collapse, Expand } from 'iconoir-react-native';
import MapView from 'react-native-maps';
import SearchBar from '../components/SearchBar';

import { useStudent } from '../StudentSession';

// Centered on Europe, zoomed out as far as the map allows (the map clamps oversized deltas).
const INITIAL_MAP_REGION = { latitude: 50, longitude: 10, latitudeDelta: 160, longitudeDelta: 360 };

// Let the student switch views and tell screen readers which view is selected.
function MapListToggle({
  selectedView,
  onViewChange,
}: {
  selectedView: 'map' | 'list';
  onViewChange: (viewOption: 'map' | 'list') => void;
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
      {(['map', 'list'] as const).map(viewOption => (
        <Pressable
          key={viewOption}
          onPress={() => onViewChange(viewOption)}
          accessibilityRole="button"
          accessibilityLabel={viewOption === 'map' ? 'Map' : 'List'}
          accessibilityState={{ selected: selectedView === viewOption }}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 9,
            alignItems: 'center',
            backgroundColor: selectedView === viewOption ? '#fff' : 'transparent',
          }}
        >
          <Text style={{ fontWeight: selectedView === viewOption ? '600' : '400' }}>{viewOption === 'map' ? 'Map' : 'List'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// Show the map without pins because the catalogue has no university coordinates.
function UniversityMap({
  isMapExpanded,
  onToggleMapSize,
  topInset,
}: {
  isMapExpanded: boolean;
  onToggleMapSize: () => void;
  topInset: number;
}) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <View
        style={
          isMapExpanded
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
        <MapView style={{ flex: 1 }} initialRegion={INITIAL_MAP_REGION} />
        <Pressable
          onPress={onToggleMapSize}
          accessibilityRole="button"
          accessibilityLabel={isMapExpanded ? 'Collapse map' : 'Expand map'}
          style={{
            position: 'absolute',
            top: isMapExpanded ? topInset + 8 : 8,
            right: 8,
            width: 36,
            height: 36,
            borderRadius: 8,
            backgroundColor: 'rgba(255,255,255,0.9)',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {isMapExpanded ? (
            <Collapse width={20} height={20} color="#000" />
          ) : (
            <Expand width={20} height={20} color="#000" />
          )}
        </Pressable>
      </View>
    </View>
  );
}

// Browse the catalogue and add university IDs to the shared wishlist draft.
export default function ExploreScreen() {
  // Keep the map size, selected view, and search text while the student browses.
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [selectedView, setSelectedView] = useState<'map' | 'list'>('map');
  const [searchText, setSearchText] = useState('');
  const { universities, choices, updateDraftWishes, isWishlistLocked } = useStudent();
  // Match university names and continents regardless of letter case.
  const normalizedSearchText = searchText.trim().toLowerCase();
  const filteredUniversities = universities.filter(university => {
    const searchableText = (university.name + ' ' + university.continent).toLowerCase();
    return searchableText.includes(normalizedSearchText);
  });
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  // Hide the tab bar while the map is fullscreen.
  useEffect(() => {
    navigation.setOptions({ tabBarStyle: { display: isMapExpanded ? 'none' : 'flex' } });
  }, [isMapExpanded, navigation]);

  return (
    <View style={{ flex: 1, paddingTop: isMapExpanded ? 0 : insets.top }}>
      {!isMapExpanded && <SearchBar value={searchText} onChangeText={setSearchText} />}
      {!isMapExpanded && <MapListToggle selectedView={selectedView} onViewChange={setSelectedView} />}
      {selectedView === 'map' && !isMapExpanded && (
        <Text>University locations are unavailable. Use List to explore universities.</Text>
      )}
      {selectedView === 'map' ? (
        <UniversityMap
          topInset={insets.top}
          isMapExpanded={isMapExpanded}
          onToggleMapSize={() => {
            Keyboard.dismiss();
            setIsMapExpanded(wasExpanded => !wasExpanded);
          }}
        />
      ) : (
        <FlatList
          data={filteredUniversities}
          keyExtractor={university => university.id}
          contentContainerStyle={{ padding: 16 }}
          renderItem={({ item: university }) => {
            // Each university row uses the current draft to decide whether another wish can be added.
            const isInWishlist = choices.includes(university.id);
            const isWishlistFull = choices.length >= 5;
            const isAddDisabled = isWishlistLocked || isInWishlist || isWishlistFull;
            let addButtonLabel = 'Add to wishlist';
            if (isInWishlist) addButtonLabel = 'In wishlist';
            else if (isWishlistFull) addButtonLabel = 'Wishlist full';
            return (
              <View style={styles.universityRow}>
                <Text style={styles.universityName}>{university.name}</Text>
                <Text>{university.continent}</Text>
                <Pressable
                  disabled={isAddDisabled}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isAddDisabled }}
                  accessibilityLabel={'Add ' + university.name}
                  onPress={() => updateDraftWishes([...choices, university.id])}
                >
                  <Text style={[styles.addWish, isAddDisabled && styles.disabled]}>
                    {addButtonLabel}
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
