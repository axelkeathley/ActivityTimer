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
} from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import Svg, { Circle } from 'react-native-svg';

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

export default function RunningTimerScreen({ navigation, route }) {
  const { timers, kidId } = route.params;

  // --- State ---
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(() => {
    const t = timers[0];
    return t.minutes * 60 + t.seconds;
  });
  const [isPaused, setIsPaused] = useState(false);
  const [showUpNext, setShowUpNext] = useState(false);
  const [upNextName, setUpNextName] = useState('');

  // --- Refs (to avoid stale closures in setInterval) ---
  const currentIndexRef = useRef(0);
  const totalTimeRef = useRef(timers[0].minutes * 60 + timers[0].seconds);
  const handledEndRef = useRef(false);
  const isPausedRef = useRef(false);
  const showUpNextRef = useRef(false);
  const intervalRef = useRef(null);

  // --- Animations ---
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const bgFadeAnim = useRef(new Animated.Value(0)).current;
  const upNextFadeAnim = useRef(new Animated.Value(0)).current;
  const pulseLoopRef = useRef(null);

  // --- Keep screen awake ---
  useEffect(() => {
    activateKeepAwakeAsync();
    return () => {
      deactivateKeepAwake();
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // --- Pulse animation ---
  const startPulse = useCallback(() => {
    pulseLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.06,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoopRef.current.start();
  }, [pulseAnim]);

  const stopPulse = useCallback(() => {
    if (pulseLoopRef.current) {
      pulseLoopRef.current.stop();
    }
    Animated.timing(pulseAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [pulseAnim]);

  useEffect(() => {
    startPulse();
    // Enable audio playback even when phone is on silent
    Audio.setAudioModeAsync({ playsInSilentModeIOS: true }).catch(() => {});
    return () => stopPulse();
  }, []);

  const playChime = useCallback(async () => {
    try {
      const { sound } = await Audio.Sound.createAsync(CHIME_SOUND, { volume: 1.0 });
      await sound.playAsync();
      // Unload after playback to free memory
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) sound.unloadAsync().catch(() => {});
      });
    } catch (_) {}
  }, []);

  // --- Handle end of a timer ---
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
      // Session complete
      navigation.replace('SessionComplete', {
        lastPhotoUri: timers[idx]?.photoUri || null,
        kidId,
      });
      return;
    }

    // Show "Up next" splash
    const nextName = timers[nextIndex].activityName || 'Next Activity';
    setUpNextName(nextName);
    showUpNextRef.current = true;
    setShowUpNext(true);

    Animated.timing(upNextFadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    setTimeout(() => {
      Animated.timing(upNextFadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        showUpNextRef.current = false;
        setShowUpNext(false);

        // Move to next timer
        const newTotal = timers[nextIndex].minutes * 60 + timers[nextIndex].seconds;
        totalTimeRef.current = newTotal;
        currentIndexRef.current = nextIndex;
        handledEndRef.current = false;
        bgFadeAnim.setValue(0);
        setTimeLeft(newTotal);
        setCurrentIndex(nextIndex);
        isPausedRef.current = false;
        setIsPaused(false);
      });
    }, 1700);
  }, [timers, kidId, navigation, bgFadeAnim, upNextFadeAnim]);

  // --- Countdown interval ---
  const startInterval = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);

    intervalRef.current = setInterval(() => {
      if (isPausedRef.current || showUpNextRef.current) return;

      setTimeLeft((prev) => {
        const next = prev - 1;

        // Background fade (last 30 seconds)
        if (next <= 30 && next > 0) {
          const progress = Math.min((30 - next) / 30, 1);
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

  // Start/restart interval when currentIndex changes (new timer loaded)
  useEffect(() => {
    handledEndRef.current = false;
    bgFadeAnim.setValue(0);
    if (!isPausedRef.current) {
      startInterval();
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [currentIndex]);

  // Pause / resume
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
    navigation.goBack();
  };

  // --- Derived values ---
  const currentTimer = timers[currentIndex];
  const nextTimer = timers[currentIndex + 1];
  const progress = totalTimeRef.current > 0 ? timeLeft / totalTimeRef.current : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);

  // Ring color shifts to white when bg photo is fading in
  const bgFading = timeLeft <= 30 && nextTimer?.photoUri;
  const ringStroke = bgFading ? '#FFFFFF' : '#FF8C42';
  const ringTrack = bgFading ? 'rgba(255,255,255,0.25)' : 'rgba(255,200,150,0.35)';
  const textColor = bgFading ? '#FFFFFF' : '#3E2723';

  return (
    <View style={styles.fullScreen}>
      <StatusBar barStyle="light-content" />

      {/* Background photo for next activity */}
      {nextTimer?.photoUri && (
        <Animated.Image
          source={{ uri: nextTimer.photoUri }}
          style={[styles.bgPhoto, { opacity: bgFadeAnim }]}
          blurRadius={4}
        />
      )}

      {/* Dim overlay */}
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
              {/* Track */}
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={ringTrack}
                strokeWidth={STROKE_WIDTH}
                fill="none"
              />
              {/* Progress */}
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={ringStroke}
                strokeWidth={STROKE_WIDTH}
                fill="none"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                rotation="-90"
                origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
              />
            </Svg>

            {/* Time in center */}
            <View style={[styles.ringCenter, { width: RING_SIZE, height: RING_SIZE }]}>
              <Text style={[styles.timeText, { color: textColor }]}>{formatTime(timeLeft)}</Text>
              {isPaused && (
                <Text style={[styles.pausedLabel, { color: textColor }]}>PAUSED</Text>
              )}
            </View>
          </Animated.View>
        </View>

        {/* Current activity name */}
        <Text style={[styles.activityLabel, { color: bgFading ? '#FFFFFF' : '#5D4037' }]}>
          {currentTimer?.activityName || ''}
        </Text>

        {/* Controls */}
        <View style={styles.controls}>
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel} activeOpacity={0.8}>
            <Text style={styles.cancelBtnText}>✕  Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.pauseBtn, isPaused && styles.resumeBtn]}
            onPress={togglePause}
            activeOpacity={0.85}
          >
            <Text style={styles.pauseBtnText}>{isPaused ? '▶  Resume' : '⏸  Pause'}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* "Up Next" Overlay */}
      {showUpNext && (
        <Animated.View style={[styles.upNextOverlay, { opacity: upNextFadeAnim }]}>
          <Text style={styles.upNextEmoji}>🎉</Text>
          <Text style={styles.upNextHeading}>Great job!</Text>
          <Text style={styles.upNextLabel}>Up next:</Text>
          <Text style={styles.upNextName}>{upNextName}</Text>
        </Animated.View>
      )}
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
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 8,
    gap: 14,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  cancelBtnText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 18,
    color: '#FFFFFF',
  },
  pauseBtn: {
    flex: 2,
    backgroundColor: '#FF8C42',
    borderRadius: 20,
    paddingVertical: 16,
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
  upNextOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(30,10,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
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
    paddingHorizontal: 30,
  },
});
