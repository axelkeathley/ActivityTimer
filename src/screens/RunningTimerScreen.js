import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Image,
  SafeAreaView,
  StatusBar,
  Modal,
  ScrollView,
} from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import Svg, { Circle } from 'react-native-svg';
import { loadSettings, DEFAULT_SETTINGS } from '../storage';

const CHIME_SOUND = require('../../assets/chime.wav');

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const RING_SIZE = Math.min(SCREEN_WIDTH * 0.72, 300);
const RING_RADIUS = RING_SIZE / 2 - 18;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const STROKE_WIDTH = 16;

function pad(n) {
  return String(n).padStart(2, '0');
}
function formatTime(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${pad(m)}:${pad(s)}`;
}
function formatDuration(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m === 0) return `${s}s`;
  if (s === 0) return `${m}m`;
  return `${m}m ${s}s`;
}

export default function RunningTimerScreen({ navigation, route }) {
  const { timers, kidId, startIndex = 0 } = route.params;

  // --- Settings (loaded async, refs for use inside interval) ---
  const fadeInDurationRef = useRef(DEFAULT_SETTINGS.fadeInDuration);
  const pictureDurationRef = useRef(DEFAULT_SETTINGS.pictureDuration);
  const [fadeInDuration, setFadeInDuration] = useState(DEFAULT_SETTINGS.fadeInDuration);

  // --- Session state ---
  const [currentIndex, setCurrentIndex] = useState(startIndex);
  const [timeLeft, setTimeLeft] = useState(() => {
    const t = timers[startIndex];
    return t.minutes * 60 + t.seconds;
  });
  const [isPaused, setIsPaused] = useState(false);
  const [showUpNext, setShowUpNext] = useState(false);
  const [upNextIndex, setUpNextIndex] = useState(null);
  const [showActivityPicker, setShowActivityPicker] = useState(false);

  // --- Refs ---
  const currentIndexRef = useRef(startIndex);
  const totalTimeRef = useRef(timers[startIndex].minutes * 60 + timers[startIndex].seconds);
  const handledEndRef = useRef(false);
  const isPausedRef = useRef(false);
  const showUpNextRef = useRef(false);
  const intervalRef = useRef(null);
  const upNextTimeoutRef = useRef(null);

  // --- Animations ---
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const bgFadeAnim = useRef(new Animated.Value(0)).current;
  const upNextFadeAnim = useRef(new Animated.Value(0)).current;
  const pulseLoopRef = useRef(null);

  // --- Load settings on mount ---
  useEffect(() => {
    loadSettings().then((s) => {
      fadeInDurationRef.current = s.fadeInDuration;
      pictureDurationRef.current = s.pictureDuration;
      setFadeInDuration(s.fadeInDuration);
    });
    activateKeepAwakeAsync();
    Audio.setAudioModeAsync({ playsInSilentModeIOS: true }).catch(() => {});
    startPulse();
    return () => {
      deactivateKeepAwake();
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (upNextTimeoutRef.current) clearTimeout(upNextTimeoutRef.current);
    };
  }, []);

  // --- Pulse ---
  const startPulse = useCallback(() => {
    pulseLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    pulseLoopRef.current.start();
  }, [pulseAnim]);

  const stopPulse = useCallback(() => {
    if (pulseLoopRef.current) pulseLoopRef.current.stop();
    Animated.timing(pulseAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  }, [pulseAnim]);

  const playChime = useCallback(async () => {
    try {
      const { sound } = await Audio.Sound.createAsync(CHIME_SOUND, { volume: 1.0 });
      await sound.playAsync();
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) sound.unloadAsync().catch(() => {});
      });
    } catch (_) {}
  }, []);

  // --- Jump to any activity (skip, picker, or next after timer ends) ---
  const jumpToActivity = useCallback((index, opts = {}) => {
    const { showUpNextOverlay = false } = opts;
    if (index < 0 || index >= timers.length) return;

    if (intervalRef.current) clearInterval(intervalRef.current);
    if (upNextTimeoutRef.current) clearTimeout(upNextTimeoutRef.current);

    const timer = timers[index];
    const total = timer.minutes * 60 + timer.seconds;
    totalTimeRef.current = total;
    currentIndexRef.current = index;
    handledEndRef.current = false;
    bgFadeAnim.setValue(0);
    showUpNextRef.current = false;

    setCurrentIndex(index);
    setTimeLeft(total);
    setIsPaused(false);
    isPausedRef.current = false;
    setShowUpNext(false);
    setShowActivityPicker(false);

    if (showUpNextOverlay) {
      // Caller already set up the overlay — nothing extra needed
    }
  }, [timers, bgFadeAnim]);

  // --- Handle timer naturally finishing ---
  const handleTimerEnd = useCallback(async () => {
    if (intervalRef.current) clearInterval(intervalRef.current);

    try {
      await Promise.all([
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
        playChime(),
      ]);
    } catch (_) {}

    const idx = currentIndexRef.current;
    const nextIndex = idx + 1;

    if (nextIndex >= timers.length) {
      navigation.replace('SessionComplete', {
        lastPhotoUri: timers[idx]?.photoUri || null,
        kidId,
      });
      return;
    }

    // Show "Up next" overlay
    setUpNextIndex(nextIndex);
    showUpNextRef.current = true;
    setShowUpNext(true);
    upNextFadeAnim.setValue(0);
    Animated.timing(upNextFadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();

    const advance = () => {
      Animated.timing(upNextFadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
        jumpToActivity(nextIndex);
      });
    };

    upNextTimeoutRef.current = setTimeout(advance, pictureDurationRef.current * 1000);
  }, [timers, kidId, navigation, bgFadeAnim, upNextFadeAnim, jumpToActivity, playChime]);

  // User taps the "Up next" screen to continue immediately
  const advanceEarly = useCallback(() => {
    if (upNextTimeoutRef.current) clearTimeout(upNextTimeoutRef.current);
    const nextIdx = upNextIndex ?? (currentIndexRef.current + 1);
    Animated.timing(upNextFadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      jumpToActivity(nextIdx);
    });
  }, [upNextIndex, upNextFadeAnim, jumpToActivity]);

  // --- Skip to next (no "Up next" overlay, instant) ---
  const skipToNext = useCallback(() => {
    const nextIndex = currentIndexRef.current + 1;
    if (nextIndex >= timers.length) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      navigation.replace('SessionComplete', {
        lastPhotoUri: timers[currentIndexRef.current]?.photoUri || null,
        kidId,
      });
      return;
    }
    jumpToActivity(nextIndex);
  }, [timers, kidId, navigation, jumpToActivity]);

  // --- Countdown interval ---
  const startInterval = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      if (isPausedRef.current || showUpNextRef.current) return;

      setTimeLeft((prev) => {
        const next = prev - 1;

        // Background fade based on settings
        const fd = fadeInDurationRef.current;
        if (next <= fd && next > 0) {
          const progress = Math.min((fd - next) / fd, 1);
          bgFadeAnim.setValue(progress * 0.88);
        }
        if (next <= 0) {
          bgFadeAnim.setValue(0.88);
        }

        if (next <= 0 && !handledEndRef.current) {
          handledEndRef.current = true;
          handleTimerEnd();
          return 0;
        }

        return next < 0 ? 0 : next;
      });
    }, 1000);
  }, [bgFadeAnim, handleTimerEnd]);

  // Restart interval whenever currentIndex changes (new timer loaded)
  useEffect(() => {
    handledEndRef.current = false;
    bgFadeAnim.setValue(0);
    if (!isPausedRef.current) startInterval();
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [currentIndex]);

  // --- Pause / Resume ---
  const togglePause = () => {
    const nowPaused = !isPaused;
    isPausedRef.current = nowPaused;
    setIsPaused(nowPaused);
    if (nowPaused) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      stopPulse();
    } else {
      startInterval();
      startPulse();
    }
  };

  const handleCancel = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (upNextTimeoutRef.current) clearTimeout(upNextTimeoutRef.current);
    navigation.goBack();
  };

  // --- Derived values ---
  const currentTimer = timers[currentIndex];
  const nextTimer = timers[currentIndex + 1];
  const progress = totalTimeRef.current > 0 ? timeLeft / totalTimeRef.current : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);

  const bgFading = timeLeft <= fadeInDuration && nextTimer?.photoUri;
  const ringStroke = bgFading ? '#FFFFFF' : '#FF8C42';
  const ringTrack = bgFading ? 'rgba(255,255,255,0.25)' : 'rgba(255,200,150,0.35)';
  const textColor = bgFading ? '#FFFFFF' : '#3E2723';

  return (
    <View style={styles.fullScreen}>
      <StatusBar barStyle="light-content" />

      {/* Background photo (next activity) */}
      {nextTimer?.photoUri && (
        <Animated.Image
          source={{ uri: nextTimer.photoUri }}
          style={[styles.bgPhoto, { opacity: bgFadeAnim }]}
          blurRadius={4}
        />
      )}
      <Animated.View
        style={[
          styles.dimOverlay,
          {
            opacity: bgFadeAnim.interpolate({
              inputRange: [0, 0.88],
              outputRange: [0, 0.55],
            }),
          },
        ]}
      />

      <SafeAreaView style={styles.safeArea}>

        {/* First / Then Banner */}
        <View style={styles.banner}>
          <View style={styles.bannerSection}>
            <Text style={styles.bannerLabel}>FIRST</Text>
            <Text style={styles.bannerActivity} numberOfLines={1}>
              {currentTimer?.activityName || ''}
            </Text>
          </View>
          <Text style={styles.bannerArrow}>→</Text>
          <View style={styles.bannerSection}>
            <Text style={styles.bannerLabel}>THEN</Text>
            <Text style={styles.bannerActivity} numberOfLines={1}>
              {nextTimer?.activityName || 'All done!'}
            </Text>
          </View>
        </View>

        {/* Timer Ring */}
        <View style={styles.ringContainer}>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <Svg width={RING_SIZE} height={RING_SIZE}>
              <Circle
                cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS}
                stroke={ringTrack} strokeWidth={STROKE_WIDTH} fill="none"
              />
              <Circle
                cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS}
                stroke={ringStroke} strokeWidth={STROKE_WIDTH} fill="none"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                rotation="-90"
                origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
              />
            </Svg>
            <View style={[styles.ringCenter, { width: RING_SIZE, height: RING_SIZE }]}>
              <Text style={[styles.timeText, { color: textColor }]}>{formatTime(timeLeft)}</Text>
              {isPaused && (
                <Text style={[styles.pausedLabel, { color: textColor }]}>PAUSED</Text>
              )}
            </View>
          </Animated.View>
        </View>

        {/* Activity name */}
        <Text style={[styles.activityLabel, { color: bgFading ? '#FFFFFF' : '#5D4037' }]}>
          {currentTimer?.activityName || ''}
        </Text>

        {/* Controls */}
        <View style={styles.controls}>
          {/* Pause / Resume (full-width top row) */}
          <TouchableOpacity
            style={[styles.pauseBtn, isPaused && styles.resumeBtn]}
            onPress={togglePause}
            activeOpacity={0.85}
          >
            <Text style={styles.pauseBtnText}>{isPaused ? '▶  Resume' : '⏸  Pause'}</Text>
          </TouchableOpacity>

          {/* Bottom row: Cancel · Activities · Skip */}
          <View style={styles.secondaryRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel} activeOpacity={0.8}>
              <Text style={styles.cancelBtnText}>✕  Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.activitiesBtn}
              onPress={() => setShowActivityPicker(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.activitiesBtnText}>☰  Activities</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.skipBtn} onPress={skipToNext} activeOpacity={0.8}>
              <Text style={styles.skipBtnText}>Skip  ›</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      {/* "Up Next" Overlay — tap to advance early */}
      {showUpNext && (
        <Animated.View style={[styles.upNextOverlay, { opacity: upNextFadeAnim }]}>
          <TouchableOpacity style={styles.upNextTouchable} onPress={advanceEarly} activeOpacity={0.9}>
            {upNextIndex != null && timers[upNextIndex]?.photoUri && (
              <Image
                source={{ uri: timers[upNextIndex].photoUri }}
                style={styles.upNextPhoto}
                resizeMode="cover"
              />
            )}
            <View style={styles.upNextContent}>
              <Text style={styles.upNextEmoji}>🎉</Text>
              <Text style={styles.upNextHeading}>Great job!</Text>
              <Text style={styles.upNextLabel}>Up next:</Text>
              <Text style={styles.upNextName}>
                {upNextIndex != null ? timers[upNextIndex]?.activityName : ''}
              </Text>
              <Text style={styles.upNextHint}>Tap anywhere to continue</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Activity Picker Modal */}
      <Modal
        visible={showActivityPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowActivityPicker(false)}
      >
        <View style={styles.pickerOverlay}>
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Jump to Activity</Text>
              <TouchableOpacity
                style={styles.pickerClose}
                onPress={() => setShowActivityPicker(false)}
              >
                <Text style={styles.pickerCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {timers.map((timer, index) => {
                const isCurrent = index === currentIndex;
                const isPast = index < currentIndex;
                const total = timer.minutes * 60 + timer.seconds;
                return (
                  <TouchableOpacity
                    key={timer.id}
                    style={[
                      styles.pickerRow,
                      isCurrent && styles.pickerRowCurrent,
                    ]}
                    onPress={() => jumpToActivity(index)}
                    activeOpacity={0.75}
                  >
                    {timer.photoUri ? (
                      <Image source={{ uri: timer.photoUri }} style={styles.pickerThumb} />
                    ) : (
                      <View style={styles.pickerThumbEmpty}>
                        <Text style={{ fontSize: 20 }}>📷</Text>
                      </View>
                    )}
                    <View style={styles.pickerRowInfo}>
                      <Text style={[styles.pickerRowName, isCurrent && styles.pickerRowNameCurrent]}>
                        {timer.activityName || 'Untitled'}
                      </Text>
                      <Text style={styles.pickerRowDuration}>{formatDuration(total)}</Text>
                    </View>
                    <Text style={styles.pickerRowBadge}>
                      {isCurrent ? '▶ Now' : isPast ? '↩ Restart' : '→ Jump'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={styles.pickerCancelBtn}
              onPress={() => setShowActivityPicker(false)}
            >
              <Text style={styles.pickerCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    backgroundColor: '#1A0A00',
  },
  bgPhoto: {
    ...StyleSheet.absoluteFillObject,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    resizeMode: 'cover',
  },
  dimOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(62,39,35,0.82)',
    borderRadius: 20,
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    width: SCREEN_WIDTH - 32,
  },
  bannerSection: {
    flex: 1,
    alignItems: 'center',
  },
  bannerLabel: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 12,
    color: '#FFD54F',
    letterSpacing: 2.5,
    marginBottom: 2,
  },
  bannerActivity: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  bannerArrow: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 28,
    color: '#FFD54F',
    marginHorizontal: 8,
  },
  ringContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    top: 0,
    left: 0,
  },
  timeText: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 64,
    letterSpacing: 2,
  },
  pausedLabel: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 18,
    letterSpacing: 3,
    marginTop: 4,
    opacity: 0.85,
  },
  activityLabel: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 24,
    textAlign: 'center',
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  controls: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    width: '100%',
    gap: 10,
  },
  pauseBtn: {
    backgroundColor: '#FF8C42',
    borderRadius: 20,
    paddingVertical: 18,
    alignItems: 'center',
    shadowColor: '#FF8C42',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  resumeBtn: {
    backgroundColor: '#43A047',
    shadowColor: '#43A047',
  },
  pauseBtnText: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 22,
    color: '#FFFFFF',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  cancelBtnText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  activitiesBtn: {
    flex: 1.3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  activitiesBtnText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 15,
    color: '#FFD54F',
  },
  skipBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  skipBtnText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 15,
    color: '#FFFFFF',
  },

  // Up Next overlay
  upNextOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20,6,0,0.94)',
  },
  upNextTouchable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upNextPhoto: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.3,
  },
  upNextContent: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 30,
  },
  upNextEmoji: {
    fontSize: 72,
    marginBottom: 8,
  },
  upNextHeading: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 42,
    color: '#FFD54F',
  },
  upNextLabel: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 22,
    color: '#FFAB91',
    marginTop: 4,
  },
  upNextName: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 36,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  upNextHint: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 14,
    color: 'rgba(255,255,255,0.45)',
    marginTop: 20,
    letterSpacing: 1,
  },

  // Activity Picker modal
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: '#FFF8F0',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 20,
    paddingBottom: 36,
    maxHeight: SCREEN_HEIGHT * 0.75,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  pickerTitle: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 22,
    color: '#3E2723',
  },
  pickerClose: {
    padding: 6,
  },
  pickerCloseText: {
    fontSize: 20,
    color: '#8D6E63',
    fontFamily: 'Baloo2_700Bold',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE0B2',
    gap: 12,
  },
  pickerRowCurrent: {
    backgroundColor: '#FFF3E0',
  },
  pickerThumb: {
    width: 50,
    height: 50,
    borderRadius: 10,
    backgroundColor: '#FFE0B2',
  },
  pickerThumbEmpty: {
    width: 50,
    height: 50,
    borderRadius: 10,
    backgroundColor: '#FFF3E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerRowInfo: {
    flex: 1,
  },
  pickerRowName: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 18,
    color: '#3E2723',
  },
  pickerRowNameCurrent: {
    color: '#FF8C42',
  },
  pickerRowDuration: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 14,
    color: '#8D6E63',
  },
  pickerRowBadge: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 13,
    color: '#FF8C42',
  },
  pickerCancelBtn: {
    marginTop: 16,
    marginHorizontal: 20,
    backgroundColor: '#FFE0B2',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  pickerCancelText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 18,
    color: '#8D6E63',
  },
});
