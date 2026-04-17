import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Image,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { loadKids, saveKids, formatDuration, formatTotalTime, getTotalTimeColor } from '../storage';

export default function KidScheduleScreen({ navigation, route }) {
  const { kidId } = route.params;
  const [kid, setKid] = useState(null);
  const [allKids, setAllKids] = useState([]);

  useFocusEffect(
    useCallback(() => {
      loadKids().then((kids) => {
        setAllKids(kids);
        const found = kids.find((k) => k.id === kidId);
        setKid(found || null);
      });
    }, [kidId])
  );

  const moveTimer = async (fromIndex, toIndex) => {
    if (!kid) return;
    const timers = [...kid.timers];
    const [item] = timers.splice(fromIndex, 1);
    timers.splice(toIndex, 0, item);
    const updatedKid = { ...kid, timers };
    setKid(updatedKid);
    const updatedKids = allKids.map((k) => (k.id === kidId ? updatedKid : k));
    setAllKids(updatedKids);
    await saveKids(updatedKids);
  };

  const deleteTimer = async (timerId) => {
    if (!kid) return;
    Alert.alert('Delete Timer', 'Remove this timer from the schedule?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const timers = kid.timers.filter((t) => t.id !== timerId);
          const updatedKid = { ...kid, timers };
          setKid(updatedKid);
          const updatedKids = allKids.map((k) => (k.id === kidId ? updatedKid : k));
          setAllKids(updatedKids);
          await saveKids(updatedKids);
        },
      },
    ]);
  };

  const renderTimerRow = ({ item, index }) => {
    const duration = formatDuration(item.minutes * 60 + item.seconds);
    return (
      <View style={styles.timerRow}>
        <View style={styles.timerReorder}>
          <TouchableOpacity
            style={[styles.reorderBtn, index === 0 && styles.reorderBtnDisabled]}
            onPress={() => moveTimer(index, index - 1)}
            disabled={index === 0}
          >
            <Text style={styles.reorderIcon}>▲</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.reorderBtn,
              index === kid.timers.length - 1 && styles.reorderBtnDisabled,
            ]}
            onPress={() => moveTimer(index, index + 1)}
            disabled={index === kid.timers.length - 1}
          >
            <Text style={styles.reorderIcon}>▼</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.timerContent}
          onPress={() =>
            navigation.navigate('AddEditTimer', {
              kidId,
              timerId: item.id,
            })
          }
          activeOpacity={0.8}
        >
          {item.photoUri ? (
            <Image source={{ uri: item.photoUri }} style={styles.timerThumb} />
          ) : (
            <View style={styles.timerThumbPlaceholder}>
              <Text style={styles.timerThumbIcon}>📷</Text>
            </View>
          )}
          <View style={styles.timerInfo}>
            <Text style={styles.timerName} numberOfLines={1}>
              {item.activityName || 'Untitled'}
            </Text>
            <Text style={styles.timerDuration}>{duration}</Text>
          </View>
          <Text style={styles.timerEditHint}>✏️</Text>
        </TouchableOpacity>

        {/* Start session from this activity */}
        <TouchableOpacity
          style={styles.startFromBtn}
          onPress={() =>
            navigation.navigate('RunningTimer', {
              kidId,
              timers: kid.timers,
              startIndex: index,
            })
          }
          activeOpacity={0.8}
        >
          <Text style={styles.startFromBtnText}>▶</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => deleteTimer(item.id)}
        >
          <Text style={styles.deleteBtnText}>✕</Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (!kid) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </SafeAreaView>
    );
  }

  const totalLabel = formatTotalTime(kid.timers);
  const totalColor = getTotalTimeColor(kid.timers);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF8F0" />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.kidName}>{kid.name}</Text>
          <Text style={styles.kidNameSub}>Activity Schedule</Text>
        </View>
      </View>

      {kid.timers.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📋</Text>
          <Text style={styles.emptyText}>No activities yet</Text>
          <Text style={styles.emptySubtext}>Add some activities to build {kid.name}'s schedule.</Text>
        </View>
      ) : (
        <FlatList
          data={kid.timers}
          keyExtractor={(item) => item.id}
          renderItem={renderTimerRow}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <View style={styles.footer}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total schedule time:</Text>
          <Text style={[styles.totalValue, { color: totalColor }]}>{totalLabel}</Text>
        </View>

        <TouchableOpacity
          style={styles.addTimerBtn}
          onPress={() => navigation.navigate('AddEditTimer', { kidId, timerId: null })}
          activeOpacity={0.85}
        >
          <Text style={styles.addTimerBtnText}>+ Add Activity</Text>
        </TouchableOpacity>

        {kid.timers.length > 0 && (
          <TouchableOpacity
            style={styles.startBtn}
            onPress={() =>
              navigation.navigate('RunningTimer', {
                kidId,
                timers: kid.timers,
                startIndex: 0,
              })
            }
            activeOpacity={0.85}
          >
            <Text style={styles.startBtnText}>▶  Start from Beginning</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8F0',
  },
  loadingText: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 18,
    color: '#8D6E63',
    textAlign: 'center',
    marginTop: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE0B2',
  },
  backBtn: {
    paddingVertical: 8,
    paddingRight: 16,
  },
  backBtnText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 20,
    color: '#FF8C42',
  },
  headerCenter: {
    flex: 1,
  },
  kidName: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 28,
    color: '#3E2723',
    lineHeight: 34,
  },
  kidNameSub: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 14,
    color: '#8D6E63',
  },
  listContent: {
    padding: 16,
    paddingBottom: 8,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    marginBottom: 12,
    shadowColor: '#FF8C42',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
    overflow: 'hidden',
  },
  timerReorder: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    gap: 4,
  },
  reorderBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#FFF3E0',
  },
  reorderBtnDisabled: {
    opacity: 0.2,
  },
  reorderIcon: {
    fontSize: 14,
    color: '#FF8C42',
  },
  timerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 4,
    paddingRight: 8,
  },
  timerThumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#FFE0B2',
  },
  timerThumbPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#FFF3E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerThumbIcon: {
    fontSize: 24,
  },
  timerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  timerName: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    color: '#3E2723',
    lineHeight: 26,
  },
  timerDuration: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 15,
    color: '#8D6E63',
  },
  timerEditHint: {
    fontSize: 18,
    marginLeft: 6,
  },
  startFromBtn: {
    paddingHorizontal: 12,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF3E0',
  },
  startFromBtnText: {
    fontSize: 18,
    color: '#FF8C42',
    fontFamily: 'Baloo2_700Bold',
  },
  deleteBtn: {
    paddingHorizontal: 14,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF3F0',
  },
  deleteBtnText: {
    fontSize: 18,
    color: '#E57373',
    fontFamily: 'Baloo2_700Bold',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyEmoji: {
    fontSize: 56,
    marginBottom: 12,
  },
  emptyText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 22,
    color: '#5D4037',
    textAlign: 'center',
  },
  emptySubtext: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 16,
    color: '#8D6E63',
    textAlign: 'center',
    marginTop: 8,
  },
  footer: {
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#FFE0B2',
    gap: 12,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  totalLabel: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 16,
    color: '#8D6E63',
  },
  totalValue: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 18,
  },
  addTimerBtn: {
    backgroundColor: '#FFF3E0',
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFB74D',
  },
  addTimerBtnText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 20,
    color: '#FF8C42',
  },
  startBtn: {
    backgroundColor: '#FF8C42',
    borderRadius: 22,
    paddingVertical: 18,
    alignItems: 'center',
    shadowColor: '#FF8C42',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 8,
  },
  startBtnText: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 26,
    color: '#FFFFFF',
    letterSpacing: 1,
  },
});
