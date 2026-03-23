import React, { useEffect, useRef } from 'react';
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

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const EMOJIS = ['🎉', '⭐', '🌟', '🎊', '🏆', '🥳', '❤️', '👏'];

function FloatingEmoji({ emoji, delay }) {
  const posX = useRef(Math.random() * (SCREEN_WIDTH - 60)).current;
  const startY = useRef(SCREEN_HEIGHT + 60).current;
  const translateY = useRef(new Animated.Value(startY)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.5 + Math.random() * 0.8)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const duration = 3000 + Math.random() * 2000;

    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -100,
          duration,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.delay(duration - 800),
          Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
        ]),
        Animated.timing(rotate, {
          toValue: (Math.random() - 0.5) * 2,
          duration,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [delay]);

  const spin = rotate.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-45deg', '45deg'],
  });

  return (
    <Animated.Text
      style={[
        styles.floatingEmoji,
        {
          left: posX,
          transform: [{ translateY }, { scale }, { rotate: spin }],
          opacity,
        },
      ]}
    >
      {emoji}
    </Animated.Text>
  );
}

export default function SessionCompleteScreen({ navigation, route }) {
  const { lastPhotoUri, kidId } = route.params || {};

  const contentFade = useRef(new Animated.Value(0)).current;
  const contentScale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(contentScale, {
        toValue: 1,
        tension: 60,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Generate floating emojis
  const emojiItems = Array.from({ length: 14 }, (_, i) => ({
    key: String(i),
    emoji: EMOJIS[i % EMOJIS.length],
    delay: i * 280,
  }));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Background photo */}
      {lastPhotoUri ? (
        <Image source={{ uri: lastPhotoUri }} style={styles.bgPhoto} blurRadius={3} />
      ) : (
        <View style={styles.bgGradient} />
      )}

      {/* Dark overlay */}
      <View style={styles.overlay} />

      {/* Floating emojis */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {emojiItems.map((item) => (
          <FloatingEmoji key={item.key} emoji={item.emoji} delay={item.delay} />
        ))}
      </View>

      <SafeAreaView style={styles.safeArea}>
        <Animated.View
          style={[
            styles.content,
            {
              opacity: contentFade,
              transform: [{ scale: contentScale }],
            },
          ]}
        >
          <Text style={styles.mainEmoji}>🏆</Text>
          <Text style={styles.allDoneText}>All done!</Text>
          <Text style={styles.subText}>Amazing work today!</Text>

          {lastPhotoUri && (
            <Image source={{ uri: lastPhotoUri }} style={styles.lastActivityPhoto} />
          )}
        </Animated.View>

        <TouchableOpacity
          style={styles.doneBtn}
          onPress={() =>
            navigation.navigate('KidSchedule', { kidId })
          }
          activeOpacity={0.85}
        >
          <Text style={styles.doneBtnText}>⬅  Back to Schedule</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A0A00',
  },
  bgPhoto: {
    ...StyleSheet.absoluteFillObject,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    resizeMode: 'cover',
  },
  bgGradient: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#3E2723',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.60)',
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  mainEmoji: {
    fontSize: 90,
    marginBottom: 8,
  },
  allDoneText: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 60,
    color: '#FFD54F',
    lineHeight: 68,
    textAlign: 'center',
  },
  subText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 26,
    color: '#FFFFFF',
    textAlign: 'center',
    opacity: 0.9,
  },
  lastActivityPhoto: {
    width: 160,
    height: 120,
    borderRadius: 20,
    marginTop: 20,
    borderWidth: 3,
    borderColor: '#FFD54F',
  },
  doneBtn: {
    backgroundColor: '#FF8C42',
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 36,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#FF8C42',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  doneBtnText: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 24,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  floatingEmoji: {
    position: 'absolute',
    fontSize: 36,
    bottom: 0,
  },
});
