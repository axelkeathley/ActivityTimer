import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { loadKids, saveKids, generateId } from '../storage';

export default function AddEditTimerScreen({ navigation, route }) {
  const { kidId, timerId } = route.params;

  const [kid, setKid] = useState(null);
  const [allKids, setAllKids] = useState([]);
  const [timerIndex, setTimerIndex] = useState(-1);

  const [activityName, setActivityName] = useState('');
  const [minutes, setMinutes] = useState('5');
  const [seconds, setSeconds] = useState('0');
  const [photoUri, setPhotoUri] = useState(null);

  const isEditing = !!timerId;

  useEffect(() => {
    loadKids().then((kids) => {
      setAllKids(kids);
      const foundKid = kids.find((k) => k.id === kidId);
      setKid(foundKid || null);

      if (timerId && foundKid) {
        const idx = foundKid.timers.findIndex((t) => t.id === timerId);
        setTimerIndex(idx);
        if (idx >= 0) {
          const t = foundKid.timers[idx];
          setActivityName(t.activityName || '');
          setMinutes(String(t.minutes ?? 5));
          setSeconds(String(t.seconds ?? 0));
          setPhotoUri(t.photoUri || null);
        }
      }
    });
  }, [kidId, timerId]);

  const pickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photo library.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your camera.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    const trimmedName = activityName.trim();
    if (!trimmedName) {
      Alert.alert('Activity name required', 'Please enter an activity name.');
      return;
    }
    const mins = parseInt(minutes, 10) || 0;
    const secs = parseInt(seconds, 10) || 0;
    if (mins === 0 && secs === 0) {
      Alert.alert('Duration required', 'Please set a duration greater than 0.');
      return;
    }

    const timerData = {
      id: isEditing ? timerId : generateId(),
      activityName: trimmedName,
      minutes: mins,
      seconds: Math.min(secs, 59),
      photoUri: photoUri || null,
    };

    let updatedTimers;
    if (isEditing && timerIndex >= 0) {
      updatedTimers = kid.timers.map((t, i) => (i === timerIndex ? timerData : t));
    } else {
      updatedTimers = [...(kid?.timers || []), timerData];
    }

    const updatedKid = { ...kid, timers: updatedTimers };
    const updatedKids = allKids.map((k) => (k.id === kidId ? updatedKid : k));
    await saveKids(updatedKids);
    navigation.goBack();
  };

  const handleDelete = () => {
    Alert.alert('Delete Timer', 'Are you sure you want to delete this activity?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const updatedTimers = kid.timers.filter((t) => t.id !== timerId);
          const updatedKid = { ...kid, timers: updatedTimers };
          const updatedKids = allKids.map((k) => (k.id === kidId ? updatedKid : k));
          await saveKids(updatedKids);
          navigation.goBack();
        },
      },
    ]);
  };

  // Determine "THEN" activity for the preview
  const getNextActivityName = () => {
    if (!kid) return null;
    if (isEditing) {
      const nextIdx = timerIndex + 1;
      return kid.timers[nextIdx]?.activityName || null;
    } else {
      // Adding new — it goes at the end, so no "then"
      return null;
    }
  };

  const nextActivity = getNextActivityName();
  const currentName = activityName.trim() || 'This Activity';

  const clampSeconds = (val) => {
    const n = parseInt(val, 10);
    if (isNaN(n)) return val;
    return String(Math.min(Math.max(n, 0), 59));
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF8F0" />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>‹ Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEditing ? 'Edit Activity' : 'New Activity'}</Text>
        <View style={{ width: 80 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Activity Name */}
          <Text style={styles.label}>Activity Name</Text>
          <TextInput
            style={styles.nameInput}
            placeholder="e.g. Drawing, Snack time..."
            placeholderTextColor="#BCAAA4"
            value={activityName}
            onChangeText={setActivityName}
            maxLength={50}
            returnKeyType="done"
          />

          {/* Duration */}
          <Text style={styles.label}>Duration</Text>
          <View style={styles.durationRow}>
            <View style={styles.durationField}>
              <TextInput
                style={styles.durationInput}
                value={minutes}
                onChangeText={(v) => setMinutes(v.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={3}
                selectTextOnFocus
              />
              <Text style={styles.durationUnit}>min</Text>
            </View>
            <Text style={styles.durationColon}>:</Text>
            <View style={styles.durationField}>
              <TextInput
                style={styles.durationInput}
                value={seconds}
                onChangeText={(v) => setSeconds(v.replace(/[^0-9]/g, ''))}
                onBlur={() => setSeconds(clampSeconds(seconds))}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
              />
              <Text style={styles.durationUnit}>sec</Text>
            </View>
          </View>

          {/* Photo */}
          <Text style={styles.label}>Activity Photo</Text>
          <View style={styles.photoArea}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={styles.photoPreview} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Text style={styles.photoPlaceholderIcon}>📷</Text>
                <Text style={styles.photoPlaceholderText}>No photo yet</Text>
              </View>
            )}
            <View style={styles.photoButtons}>
              <TouchableOpacity style={styles.photoBtn} onPress={pickPhoto}>
                <Text style={styles.photoBtnText}>📂 Library</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.photoBtn} onPress={takePhoto}>
                <Text style={styles.photoBtnText}>📸 Camera</Text>
              </TouchableOpacity>
              {photoUri && (
                <TouchableOpacity
                  style={[styles.photoBtn, styles.photoBtnRemove]}
                  onPress={() => setPhotoUri(null)}
                >
                  <Text style={styles.photoBtnTextRemove}>✕ Remove</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* First / Then Preview */}
          <Text style={styles.label}>First / Then Preview</Text>
          <View style={styles.firstThenCard}>
            <View style={styles.firstThenHalf}>
              <Text style={styles.firstThenLabel}>FIRST</Text>
              <Text style={styles.firstThenActivity} numberOfLines={2}>
                {currentName}
              </Text>
              {photoUri && (
                <Image source={{ uri: photoUri }} style={styles.firstThenPhoto} />
              )}
            </View>
            <View style={styles.firstThenDivider}>
              <Text style={styles.firstThenArrow}>→</Text>
            </View>
            <View style={styles.firstThenHalf}>
              <Text style={styles.firstThenLabel}>THEN</Text>
              <Text style={styles.firstThenActivity} numberOfLines={2}>
                {nextActivity || '(End of schedule)'}
              </Text>
            </View>
          </View>

          {/* Save / Delete */}
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.85}>
            <Text style={styles.saveBtnText}>
              {isEditing ? '✓  Save Changes' : '✓  Add Activity'}
            </Text>
          </TouchableOpacity>

          {isEditing && (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={handleDelete}
              activeOpacity={0.85}
            >
              <Text style={styles.deleteBtnText}>🗑  Delete Activity</Text>
            </TouchableOpacity>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE0B2',
  },
  backBtn: {
    width: 80,
  },
  backBtnText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 18,
    color: '#FF8C42',
  },
  headerTitle: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 22,
    color: '#3E2723',
  },
  scrollContent: {
    padding: 20,
  },
  label: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 18,
    color: '#5D4037',
    marginBottom: 8,
    marginTop: 20,
  },
  nameInput: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFE0B2',
    paddingHorizontal: 18,
    paddingVertical: 14,
    color: '#3E2723',
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  durationField: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFE0B2',
    padding: 16,
    alignItems: 'center',
  },
  durationInput: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 48,
    color: '#FF8C42',
    textAlign: 'center',
    width: '100%',
  },
  durationUnit: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 16,
    color: '#8D6E63',
    marginTop: 4,
  },
  durationColon: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 40,
    color: '#FFAB91',
  },
  photoArea: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFE0B2',
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: 180,
    resizeMode: 'cover',
  },
  photoPlaceholder: {
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF3E0',
  },
  photoPlaceholderIcon: {
    fontSize: 40,
  },
  photoPlaceholderText: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 16,
    color: '#BCAAA4',
    marginTop: 8,
  },
  photoButtons: {
    flexDirection: 'row',
    padding: 12,
    gap: 10,
    flexWrap: 'wrap',
  },
  photoBtn: {
    flex: 1,
    backgroundColor: '#FFF3E0',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    minWidth: 100,
  },
  photoBtnText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 15,
    color: '#FF8C42',
  },
  photoBtnRemove: {
    backgroundColor: '#FFF3F0',
    minWidth: 100,
  },
  photoBtnTextRemove: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 15,
    color: '#E57373',
  },
  firstThenCard: {
    flexDirection: 'row',
    backgroundColor: '#3E2723',
    borderRadius: 20,
    overflow: 'hidden',
    minHeight: 140,
  },
  firstThenHalf: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  firstThenDivider: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#5D4037',
  },
  firstThenArrow: {
    fontSize: 28,
    color: '#FFD54F',
    fontFamily: 'Baloo2_700Bold',
  },
  firstThenLabel: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 13,
    color: '#FFD54F',
    letterSpacing: 2,
    marginBottom: 8,
  },
  firstThenActivity: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 26,
  },
  firstThenPhoto: {
    width: 64,
    height: 64,
    borderRadius: 10,
    marginTop: 10,
  },
  saveBtn: {
    backgroundColor: '#FF8C42',
    borderRadius: 22,
    paddingVertical: 18,
    alignItems: 'center',
    marginTop: 28,
    shadowColor: '#FF8C42',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 7,
  },
  saveBtnText: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 24,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  deleteBtn: {
    backgroundColor: '#FFF3F0',
    borderRadius: 22,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 14,
    borderWidth: 2,
    borderColor: '#FFCDD2',
  },
  deleteBtnText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    color: '#E53935',
  },
});
