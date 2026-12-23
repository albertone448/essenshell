import { getAllModules, getModuleById, MODULE_REGISTRY } from '@/modules/registry';

jest.mock('expo-audio', () => ({
  RecordingPresets: { LOW_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(),
  setAudioModeAsync: jest.fn(),
  useAudioRecorder: jest.fn(),
  useAudioRecorderState: jest.fn(() => ({ isRecording: false, durationMillis: 0 })),
}));

jest.mock('expo-file-system', () => ({
  File: jest.fn(),
}));

describe('module registry', () => {
  it('registers production modules with unique identifiers and routes', () => {
    const modules = getAllModules();
    expect(modules.length).toBeGreaterThanOrEqual(3);
    expect(getModuleById('ontrack')).toBeDefined();
    expect(typeof getModuleById('ontrack')?.QuickAction).toBe('function');
    expect(getModuleById('onpace')).toBeDefined();
    expect(getModuleById('oncube')).toBeDefined();

    const ids = modules.map((item) => item.id);
    const routes = modules.map((item) => item.route);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(routes).size).toBe(routes.length);

    for (const moduleItem of modules) {
      expect(moduleItem.id.trim().length).toBeGreaterThan(0);
      expect(moduleItem.name.trim().length).toBeGreaterThan(0);
      expect(moduleItem.shortName.trim().length).toBeGreaterThan(0);
      expect(moduleItem.telegramTag.trim().length).toBeGreaterThan(0);
      expect(moduleItem.route).toBe(`/modules/${moduleItem.id}`);
      expect(typeof moduleItem.Screen).toBe('function');
    }
  });

  it('finds registered modules by ID and returns undefined for unknown IDs', () => {
    const first = MODULE_REGISTRY[0];
    expect(getModuleById(first.id)).toBe(first);
    expect(getModuleById('non-existent-module')).toBeUndefined();
  });
});
