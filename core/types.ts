export type Tone = 'suspense' | 'emotional' | 'twist' | 'comedy';
export type StoryPattern = 'mystery' | 'waiting' | 'delivery-twist' | 'ingredient-conflict';

export interface IdeaAnalysis {
  rawIdea: string;
  normalizedIdea: string;
  title: string;
  tone: Tone;
  storyPattern: StoryPattern;
  domainTerms: string[];
  roles: string[];
}

export interface ThreeViewPrompt {
  front: string;
  side: string;
  back: string;
}

export interface CharacterProfile {
  character_id: string;
  name: string;
  age: number;
  role: string;
  appearance_lock: {
    face: string;
    hair: string;
    clothing: string;
    body: string;
  };
  three_view_prompt: ThreeViewPrompt;
  three_view_generation_prompt: string;
  three_view_lock_prompt: string;
}

export interface EnvironmentSystem {
  world_id: string;
  location: string;
  hotpot_domain_lock: string[];
  atmosphere: string;
  props: string[];
  continuity_rules: string[];
}

export interface CinematicSystem {
  camera_style: 'handheld' | 'dolly' | 'static';
  shot_type: 'close-up' | 'medium' | 'wide';
  lens: '24mm' | '35mm' | '50mm' | '85mm';
  lighting: 'neon' | 'warm' | 'low-key';
  color_grading: string;
  film_grain: 'medium';
  motion_intensity: 'low' | 'medium' | 'high';
  style_lock: string[];
}

export interface ShotCamera {
  shot_type: 'close-up' | 'medium' | 'wide';
  movement: string;
  lens: '24mm' | '35mm' | '50mm' | '85mm';
}

export interface StoryboardShot {
  shot_id: number;
  duration: 10;
  scene: string;
  action: string;
  emotion: string;
  character_ref: string;
  camera: ShotCamera;
  prompt: string;
}

export interface HotpotProject {
  project_id: string;
  title: string;
  theme: 'hotpot short drama';
  character_system: CharacterProfile[];
  environment_system: EnvironmentSystem;
  cinematic_system: CinematicSystem;
  shot_list: StoryboardShot[];
  total_duration: 60;
}

export interface LlmProvider {
  refineIdeaAnalysis?(analysis: IdeaAnalysis): Promise<IdeaAnalysis>;
  generateStoryboardDraft?(analysis: IdeaAnalysis): Promise<Partial<HotpotProject>>;
  generateTalkingHeadStoryboardDraft?(input: TalkingHeadStoryboardInput): Promise<TalkingHeadStoryboardDraft>;
  generateTalkingHeadPromptSettings?(input: TalkingHeadPromptSettingsInput): Promise<TalkingHeadPromptSettings>;
}

export interface TalkingHeadStoryboardInput {
  script: string;
  characterName: string;
  characterDescription: string;
  stylePreference: string;
}

export interface TalkingHeadStoryboardDraftShot {
  narration: string;
  visual_prompt: string;
}

export interface TalkingHeadStoryboardDraft {
  title?: string;
  shots: TalkingHeadStoryboardDraftShot[];
}

export interface TalkingHeadPromptSettingsInput {
  script: string;
  characterName: string;
  characterDescription: string;
}

export interface TalkingHeadPromptSettings {
  stylePreference: string;
  characterStyleNote: string;
}

export interface HyperframesRenderPackage {
  project_id: string;
  render_runtime: 'hyperframes';
  duration: number;
  package_dir: string;
  entry_file: string;
  files: string[];
  commands: {
    preview: string;
    lint: string;
    validate: string;
    render_draft: string;
  };
  notes: string[];
}

export interface TalkingHeadCharacterPreset {
  preset_id: string;
  name: string;
  character_description: string;
  style_note: string;
}

export interface TalkingHeadStoryboardShot {
  shot_id: number;
  duration: 7 | 8 | 10;
  narration: string;
  visual_prompt: string;
}

export interface TalkingHeadProject {
  project_id: string;
  mode: 'talking-head';
  title: string;
  original_script: string;
  character: TalkingHeadCharacterPreset;
  style_preference: string;
  total_duration: 30;
  shot_list: TalkingHeadStoryboardShot[];
}
