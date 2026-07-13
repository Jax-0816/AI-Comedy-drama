import { describe, expect, it } from 'vitest';
import type { HotpotProject, TalkingHeadCharacterPreset } from '../core/types';
import {
  WORKBENCH_RETENTION_MS,
  WORKBENCH_STORAGE_KEY,
  clearWorkbenchState,
  loadWorkbenchState,
  parseWorkbenchState,
  saveWorkbenchState,
  type WorkbenchState
} from '../src/workbenchPersistence';

class MemoryStorage implements Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const character: TalkingHeadCharacterPreset = {
  preset_id: 'host',
  name: '主持人',
  character_description: 'white suit presenter',
  style_note: ''
};

const project = {
  project_id: 'P001',
  title: '首个项目',
  theme: 'hotpot short drama',
  total_duration: 60,
  character_system: [],
  environment_system: {},
  cinematic_system: {},
  shot_list: [{ shot_id: 1 }]
} as unknown as HotpotProject;

const defaultState: WorkbenchState = {
  workspaceMode: 'hotpot',
  idea: '默认创意',
  talkingScript: '默认口播',
  stylePreference: '',
  characterPresets: [character],
  selectedCharacterId: character.preset_id,
  projects: [],
  activeProjectId: null
};

describe('workbench persistence', () => {
  it('loads a saved workbench within the thirty-minute retention window', () => {
    const storage = new MemoryStorage();
    const savedState: WorkbenchState = {
      ...defaultState,
      workspaceMode: 'talking-head',
      idea: '已保存创意',
      projects: [{ mode: 'hotpot', project, renderPackage: null }],
      activeProjectId: project.project_id
    };

    saveWorkbenchState(savedState, 1000, storage);
    const restored = loadWorkbenchState(defaultState, 1000 + WORKBENCH_RETENTION_MS - 1, storage);

    expect(restored.workspaceMode).toBe('talking-head');
    expect(restored.idea).toBe('已保存创意');
    expect(restored.projects).toHaveLength(1);
    expect(restored.activeProjectId).toBe(project.project_id);
  });

  it('drops expired workbench data and returns defaults', () => {
    const storage = new MemoryStorage();
    saveWorkbenchState({ ...defaultState, idea: '过期创意' }, 1000, storage);

    const restored = loadWorkbenchState(defaultState, 1000 + WORKBENCH_RETENTION_MS + 1, storage);

    expect(restored.idea).toBe(defaultState.idea);
    expect(storage.getItem(WORKBENCH_STORAGE_KEY)).toBeNull();
  });

  it('falls back when saved active project or selected character no longer exists', () => {
    const raw = JSON.stringify({
      ...defaultState,
      savedAt: 1000,
      selectedCharacterId: 'missing-character',
      activeProjectId: 'missing-project'
    });

    const restored = parseWorkbenchState(raw, defaultState, 1000);

    expect(restored?.selectedCharacterId).toBe(character.preset_id);
    expect(restored?.activeProjectId).toBeNull();
  });

  it('clears the persisted workbench on request', () => {
    const storage = new MemoryStorage();
    saveWorkbenchState(defaultState, 1000, storage);

    clearWorkbenchState(storage);

    expect(storage.getItem(WORKBENCH_STORAGE_KEY)).toBeNull();
  });
});
