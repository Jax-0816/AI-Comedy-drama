import type { HotpotProject, HyperframesRenderPackage, TalkingHeadCharacterPreset, TalkingHeadProject } from '../core/types';

export const WORKBENCH_STORAGE_KEY = 'hotpot-ai-director-workbench-v1';
export const WORKBENCH_RETENTION_MS = 30 * 60 * 1000;
export const WORKBENCH_RETENTION_MINUTES = 30;

export type WorkbenchMode = 'hotpot' | 'talking-head';

export type HotpotProjectRecord = {
  mode: 'hotpot';
  project: HotpotProject;
  renderPackage: HyperframesRenderPackage | null;
};

export type TalkingHeadProjectRecord = {
  mode: 'talking-head';
  project: TalkingHeadProject;
};

export type ProjectRecord = HotpotProjectRecord | TalkingHeadProjectRecord;

export type WorkbenchState = {
  workspaceMode: WorkbenchMode;
  idea: string;
  talkingScript: string;
  stylePreference: string;
  characterPresets: TalkingHeadCharacterPreset[];
  selectedCharacterId: string;
  projects: ProjectRecord[];
  activeProjectId: string | null;
};

type PersistedWorkbenchState = WorkbenchState & {
  savedAt: number;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function loadWorkbenchState(defaultState: WorkbenchState, now = Date.now(), storage = getBrowserStorage()): WorkbenchState {
  if (!storage) return cloneWorkbenchState(defaultState);

  const restored = parseWorkbenchState(storage.getItem(WORKBENCH_STORAGE_KEY), defaultState, now);
  if (!restored) {
    storage.removeItem(WORKBENCH_STORAGE_KEY);
    return cloneWorkbenchState(defaultState);
  }

  return restored;
}

export function saveWorkbenchState(state: WorkbenchState, now = Date.now(), storage = getBrowserStorage()): void {
  if (!storage) return;
  const payload: PersistedWorkbenchState = {
    ...cloneWorkbenchState(state),
    savedAt: now
  };
  storage.setItem(WORKBENCH_STORAGE_KEY, JSON.stringify(payload));
}

export function clearWorkbenchState(storage = getBrowserStorage()): void {
  storage?.removeItem(WORKBENCH_STORAGE_KEY);
}

export function parseWorkbenchState(raw: string | null, defaultState: WorkbenchState, now = Date.now()): WorkbenchState | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedWorkbenchState>;
    if (typeof parsed.savedAt !== 'number' || now - parsed.savedAt > WORKBENCH_RETENTION_MS) return null;

    const projects = Array.isArray(parsed.projects) ? parsed.projects.filter(isProjectRecord) : defaultState.projects;
    const characterPresets = Array.isArray(parsed.characterPresets) && parsed.characterPresets.every(isCharacterPreset)
      ? parsed.characterPresets
      : defaultState.characterPresets;
    const selectedCharacterId = typeof parsed.selectedCharacterId === 'string'
      && characterPresets.some((character) => character.preset_id === parsed.selectedCharacterId)
      ? parsed.selectedCharacterId
      : characterPresets[0]?.preset_id ?? defaultState.selectedCharacterId;
    const activeProjectId = typeof parsed.activeProjectId === 'string'
      && projects.some((record) => record.project.project_id === parsed.activeProjectId)
      ? parsed.activeProjectId
      : null;

    return {
      workspaceMode: parsed.workspaceMode === 'talking-head' ? 'talking-head' : 'hotpot',
      idea: typeof parsed.idea === 'string' ? parsed.idea : defaultState.idea,
      talkingScript: typeof parsed.talkingScript === 'string' ? parsed.talkingScript : defaultState.talkingScript,
      stylePreference: typeof parsed.stylePreference === 'string' ? parsed.stylePreference : defaultState.stylePreference,
      characterPresets,
      selectedCharacterId,
      projects,
      activeProjectId
    };
  } catch {
    return null;
  }
}

export function cloneWorkbenchState(state: WorkbenchState): WorkbenchState {
  return JSON.parse(JSON.stringify(state)) as WorkbenchState;
}

function getBrowserStorage(): StorageLike | undefined {
  return typeof window === 'undefined' ? undefined : window.localStorage;
}

function isCharacterPreset(value: unknown): value is TalkingHeadCharacterPreset {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<TalkingHeadCharacterPreset>;
  return typeof record.preset_id === 'string'
    && typeof record.name === 'string'
    && typeof record.character_description === 'string'
    && typeof record.style_note === 'string';
}

function isProjectRecord(value: unknown): value is ProjectRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<ProjectRecord>;
  const project = record.project as Partial<HotpotProject | TalkingHeadProject> | undefined;
  if (!project || typeof project.project_id !== 'string' || !Array.isArray(project.shot_list)) return false;
  if (record.mode === 'hotpot') return 'theme' in project;
  return record.mode === 'talking-head' && 'original_script' in project;
}
