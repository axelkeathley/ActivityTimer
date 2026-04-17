import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from '../storage';

const FADE_OPTIONS = [
  { label: '10 sec', value: 10 },
  { label: '30 sec', value: 30 },
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
  { label: '5 min', value: 300 },
  { label: '10 min', value: 600 },
];

const DURATION_OPTIONS = [
  { label: '2 sec', value: 2 },
  { label: '3 sec', value: 3 },
  { label: '5 sec', value: 5 },
  { label: '8 sec', value: 8 },
  { label: '10 sec', value: 10 },
  { label: '15 sec', value: 15 },
  { label: '30 sec', value: 30 },
];

export default function SettingsScreen({ navigation }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useFocusEffect(
    useCallback(() => {
      loadSettings().then(setSettings);
    }, [])
  );

  const update = async (key, value) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    await saveSettings(updated);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF8F0" />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Fade-in duration */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📸  Photo Fade-In</Text>
          <Text style={styles.sectionDesc}>
            How many seconds before the timer ends does the next activity photo start fading onto the screen?
          </Text>
          <View style={styles.optionGrid}>
            {FADE_OPTIONS.map((opt) => {
              const selected = settings.fadeInDuration === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.optionChip, selected && styles.optionChipSelected]}
                  onPress={() => update('fadeInDuration', opt.value)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.optionChipText, selected && styles.optionChipTextSelected]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.currentValue}>
            Currently: photo begins fading in {
              FADE_OPTIONS.find(o => o.value === settings.fadeInDuration)?.label ?? `${settings.fadeInDuration} sec`
            } before the end
          </Text>
        </View>

        {/* Picture display duration */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⏱  Next Activity Screen</Text>
          <Text style={styles.sectionDesc}>
            After a timer ends, how long should the "Up Next" screen stay on screen before automatically moving on? (You can also tap it to continue early.)
          </Text>
          <View style={styles.optionGrid}>
            {DURATION_OPTIONS.map((opt) => {
              const selected = settings.pictureDuration === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.optionChip, selected && styles.optionChipSelected]}
                  onPress={() => update('pictureDuration', opt.value)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.optionChipText, selected && styles.optionChipTextSelected]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.currentValue}>
            Currently: show for {
              DURATION_OPTIONS.find(o => o.value === settings.pictureDuration)?.label ?? `${settings.pictureDuration} sec`
            }
          </Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8F0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE0B2',
    gap: 12,
  },
  backBtn: {
    paddingVertical: 8,
    paddingRight: 12,
  },
  backBtnText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 20,
    color: '#FF8C42',
  },
  headerTitle: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 26,
    color: '#3E2723',
  },
  scroll: {
    padding: 20,
    paddingBottom: 40,
    gap: 24,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#FF8C42',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    color: '#3E2723',
    marginBottom: 8,
  },
  sectionDesc: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 15,
    color: '#8D6E63',
    lineHeight: 22,
    marginBottom: 16,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  optionChip: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 30,
    backgroundColor: '#FFF3E0',
    borderWidth: 2,
    borderColor: '#FFE0B2',
  },
  optionChipSelected: {
    backgroundColor: '#FF8C42',
    borderColor: '#FF8C42',
  },
  optionChipText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 16,
    color: '#8D6E63',
  },
  optionChipTextSelected: {
    color: '#FFFFFF',
  },
  currentValue: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 13,
    color: '#BCAAA4',
    fontStyle: 'italic',
  },
});
