import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@ActivityTimer_v1_Kids';
const SETTINGS_KEY = '@ActivityTimer_v1_Settings';

export const DEFAULT_SETTINGS = {
  fadeInDuration: 30,   // seconds before timer end that photo starts fading in
  pictureDuration: 3,   // seconds the "Up next" screen stays visible
};

export const loadSettings = async () => {
  try {
    const json = await AsyncStorage.getItem(SETTINGS_KEY);
    return json ? { ...DEFAULT_SETTINGS, ...JSON.parse(json) } : { ...DEFAULT_SETTINGS };
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
};

export const saveSettings = async (settings) => {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('saveSettings error', e);
  }
};

export const generateId = () =>
  Math.random().toString(36).substr(2, 9) + Date.now().toString(36);

export const loadKids = async () => {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEY);
    return json ? JSON.parse(json) : [];
  } catch (e) {
    console.error('loadKids error', e);
    return [];
  }
};

export const saveKids = async (kids) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(kids));
  } catch (e) {
    console.error('saveKids error', e);
  }
};

export const getTotalSeconds = (timers) =>
  timers.reduce((acc, t) => acc + (t.minutes || 0) * 60 + (t.seconds || 0), 0);

export const formatDuration = (totalSeconds) => {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m === 0) return `${s} sec`;
  if (s === 0) return `${m} min`;
  return `${m} min ${s} sec`;
};

export const formatTotalTime = (timers) => {
  const total = getTotalSeconds(timers);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (total === 0) return 'No timers';
  if (m === 0) return `${s} sec total`;
  if (s === 0) return `${m} min total`;
  return `${m} min ${s} sec total`;
};

export const getTotalTimeColor = (timers) => {
  const totalSec = getTotalSeconds(timers);
  const totalMin = totalSec / 60;
  if (totalMin >= 60) return '#E53935';
  if (totalMin >= 45) return '#FB8C00';
  return '#43A047';
};
