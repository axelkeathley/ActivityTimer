import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  loadKids,
  saveKids,
  generateId,
  formatTotalTime,
  getTotalTimeColor,
} from '../storage';

export default function KidsListScreen({ navigation }) {
  const [kids, setKids] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [newName, setNewName] = useState('');

  useFocusEffect(
    useCallback(() => {
      loadKids().then(setKids);
    }, [])
  );

  const addKid = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const newKid = { id: generateId(), name: trimmed, timers: [] };
    const updated = [...kids, newKid];
    setKids(updated);
    await saveKids(updated);
    setNewName('');
    setModalVisible(false);
  };

  const deleteKid = async (kidId) => {
    Alert.alert(
      'Remove Child',
      'Are you sure you want to remove this child and all their timers?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const updated = kids.filter((k) => k.id !== kidId);
            setKids(updated);
            await saveKids(updated);
          },
        },
      ]
    );
  };

  const renderKidCard = ({ item }) => {
    const timeLabel = formatTotalTime(item.timers);
    const timeColor = getTotalTimeColor(item.timers);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('KidSchedule', { kidId: item.id })}
        onLongPress={() => deleteKid(item.id)}
        activeOpacity={0.8}
      >
        <View style={styles.cardLeft}>
          <Text style={styles.kidName}>{item.name}</Text>
          <Text style={[styles.kidTime, { color: timeColor }]}>{timeLabel}</Text>
        </View>
        <View style={styles.cardArrow}>
          <Text style={styles.arrowText}>›</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF8F0" />

      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>ActivityTimer</Text>
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={() => navigation.navigate('Settings')}
            activeOpacity={0.7}
          >
            <Text style={styles.settingsIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSub}>Occupational Therapy Schedules</Text>
      </View>

      {kids.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>👧🧒</Text>
          <Text style={styles.emptyText}>No children added yet.</Text>
          <Text style={styles.emptySubtext}>Tap the button below to add a child.</Text>
        </View>
      ) : (
        <FlatList
          data={kids}
          keyExtractor={(item) => item.id}
          renderItem={renderKidCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <View style={styles.footer}>
        <Text style={styles.hintText}>Long-press a child's card to remove them</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            setNewName('');
            setModalVisible(true);
          }}
          activeOpacity={0.85}
        >
          <Text style={styles.addButtonText}>+ Add Child</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add a Child</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Child's name"
              placeholderTextColor="#BCAAA4"
              value={newName}
              onChangeText={setNewName}
              autoFocus
              onSubmitEditing={addKid}
              returnKeyType="done"
              maxLength={40}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSave, !newName.trim() && styles.modalSaveDisabled]}
                onPress={addKid}
                disabled={!newName.trim()}
              >
                <Text style={styles.modalSaveText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8F0',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#FFE0B2',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontFamily: 'Baloo2_800ExtraBold',
    fontSize: 34,
    color: '#FF8C42',
    lineHeight: 42,
  },
  settingsBtn: {
    padding: 6,
  },
  settingsIcon: {
    fontSize: 28,
  },
  headerSub: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 15,
    color: '#8D6E63',
    marginTop: 2,
  },
  listContent: {
    padding: 16,
    paddingBottom: 8,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#FF8C42',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  cardLeft: {
    flex: 1,
  },
  kidName: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 26,
    color: '#3E2723',
    lineHeight: 32,
  },
  kidTime: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 16,
    marginTop: 2,
  },
  cardArrow: {
    marginLeft: 12,
  },
  arrowText: {
    fontSize: 32,
    color: '#FFAB91',
    fontFamily: 'Baloo2_700Bold',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: 16,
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
    paddingHorizontal: 24,
    paddingVertical: 16,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#FFE0B2',
  },
  hintText: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 13,
    color: '#BCAAA4',
    marginBottom: 12,
  },
  addButton: {
    backgroundColor: '#FF8C42',
    borderRadius: 30,
    paddingVertical: 16,
    paddingHorizontal: 40,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#FF8C42',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  addButtonText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 22,
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 28,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  modalTitle: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 26,
    color: '#3E2723',
    marginBottom: 16,
  },
  modalInput: {
    fontFamily: 'Baloo2_400Regular',
    fontSize: 22,
    borderWidth: 2,
    borderColor: '#FFE0B2',
    borderRadius: 16,
    padding: 14,
    color: '#3E2723',
    marginBottom: 20,
    backgroundColor: '#FFFAF5',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancel: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    backgroundColor: '#F5E6D8',
  },
  modalCancelText: {
    fontFamily: 'Baloo2_600SemiBold',
    fontSize: 18,
    color: '#8D6E63',
  },
  modalSave: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    backgroundColor: '#FF8C42',
  },
  modalSaveDisabled: {
    opacity: 0.5,
  },
  modalSaveText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
  },
});
