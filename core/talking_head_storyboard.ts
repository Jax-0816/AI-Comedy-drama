import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { LlmProvider, TalkingHeadCharacterPreset, TalkingHeadProject, TalkingHeadStoryboardDraft, TalkingHeadStoryboardInput, TalkingHeadStoryboardShot } from './types';

const DEFAULT_STYLE = 'cinematic realistic talking-head video';

export function buildTalkingHeadProject({
  script,
  characterDescription,
  stylePreference = DEFAULT_STYLE,
  characterName = '固定口播角色'
}: {
  script: string;
  characterDescription: string;
  stylePreference?: string;
  characterName?: string;
}): TalkingHeadProject {
  const cleanScript = normalizeText(script);
  const cleanCharacter = normalizeText(characterDescription);
  const cleanStyle = normalizeText(stylePreference) || DEFAULT_STYLE;

  if (!cleanScript) throw new Error('script is required');
  if (!cleanCharacter) throw new Error('characterDescription is required');

  const project_id = uniqueProjectId();
  const character: TalkingHeadCharacterPreset = {
    preset_id: 'selected-character',
    name: normalizeText(characterName) || '固定口播角色',
    character_description: cleanCharacter,
    style_note: cleanStyle
  };
  const segments = splitNarration(cleanScript);
  const durations = durationsForCount(segments.length);
  const shot_list = segments.map<TalkingHeadStoryboardShot>((segment, index) => ({
    shot_id: index + 1,
    duration: durations[index],
    narration: segment,
    visual_prompt: composeTalkingHeadPrompt(index, segment, character, cleanStyle)
  }));

  return {
    project_id,
    mode: 'talking-head',
    title: titleFromScript(cleanScript),
    original_script: cleanScript,
    character,
    style_preference: cleanStyle,
    total_duration: 30,
    shot_list
  };
}


export async function buildTalkingHeadProjectWithProvider(
  input: {
    script: string;
    characterDescription: string;
    stylePreference?: string;
    characterName?: string;
  },
  provider?: LlmProvider
): Promise<TalkingHeadProject> {
  const fallbackProject = buildTalkingHeadProject(input);
  if (!provider?.generateTalkingHeadStoryboardDraft) return fallbackProject;

  const draftInput: TalkingHeadStoryboardInput = {
    script: fallbackProject.original_script,
    characterName: fallbackProject.character.name,
    characterDescription: fallbackProject.character.character_description,
    stylePreference: fallbackProject.style_preference
  };
  const draft = await provider.generateTalkingHeadStoryboardDraft(draftInput);
  return applyTalkingHeadDraft(fallbackProject, draft);
}


export async function persistTalkingHeadProject(project: TalkingHeadProject, rootDir = process.cwd()): Promise<string> {
  const projectDir = join(rootDir, 'projects', `project_${project.project_id}`);
  await mkdir(projectDir, { recursive: true });
  const filePath = join(projectDir, 'talking_head_storyboard.json');
  await writeFile(filePath, `${JSON.stringify(project, null, 2)}
`, 'utf8');
  return filePath;
}

function applyTalkingHeadDraft(project: TalkingHeadProject, draft: TalkingHeadStoryboardDraft): TalkingHeadProject {
  const draftShots = draft.shots.filter((shot) => shot.narration.trim() && shot.visual_prompt.trim()).slice(0, 4);
  if (draftShots.length < 3 || draftShots.length > 4) return project;

  const durations = durationsForCount(draftShots.length);
  return {
    ...project,
    title: draft.title?.trim() ? draft.title.trim() : project.title,
    shot_list: draftShots.map<TalkingHeadStoryboardShot>((shot, index) => ({
      shot_id: index + 1,
      duration: durations[index],
      narration: trimSegment(shot.narration),
      visual_prompt: enforceTalkingHeadPromptRequirements(
        shot.visual_prompt,
        trimSegment(shot.narration),
        project.character,
        project.style_preference
      )
    }))
  };
}

function enforceTalkingHeadPromptRequirements(
  prompt: string,
  narration: string,
  character: TalkingHeadCharacterPreset,
  stylePreference: string
): string {
  const normalizedPrompt = prompt
    .replace(/8k resolution/gi, '2k resolution')
    .replace(/--ar\s*16:9/gi, '--ar 9:16');
  const requiredParts = [
    `the presenter is speaking this exact Chinese voiceover to camera: "${narration}"`,
    'natural mouth movement synchronized with the voiceover, facial expression and delivery match the spoken content',
    `strict character consistency: ${character.character_description}`,
    'repeat the same hairstyle, outfit, accessories, body proportions, face structure, silhouette, and signature visual details from the character turnaround reference',
    `style: ${stylePreference}`,
    '2k resolution',
    '--ar 9:16'
  ];
  const missingParts = requiredParts.filter((part) => !normalizedPrompt.includes(part));

  return missingParts.length ? `${normalizedPrompt}, ${missingParts.join(', ')}` : normalizedPrompt;
}


function splitNarration(script: string): string[] {
  const compact = script.replace(/\s+/g, '');
  const targetCount = compact.length > 70 ? 4 : 3;
  const sentences = script
    .replace(/\s+/g, '')
    .split(/(?<=[。！？!?；;，,])/u)
    .map((item) => item.trim())
    .filter(Boolean);

  const source = sentences.length >= targetCount ? sentences : chunkByLength(compact, Math.ceil(compact.length / targetCount));
  const buckets = Array.from({ length: targetCount }, () => '');

  for (const part of source) {
    const index = buckets.reduce((best, value, currentIndex) => (
      value.length < buckets[best].length ? currentIndex : best
    ), 0);
    buckets[index] += part;
  }

  return buckets
    .map((item) => trimSegment(item))
    .filter(Boolean)
    .slice(0, 4);
}

function chunkByLength(text: string, size: number): string[] {
  const chunks: string[] = [];
  for (let index = 0; index < text.length; index += size) {
    chunks.push(text.slice(index, index + size));
  }
  return chunks;
}

function trimSegment(text: string): string {
  const clean = text.trim();
  if (clean.length <= 45) return clean;
  return `${clean.slice(0, 44)}…`;
}

function durationsForCount(count: number): Array<7 | 8 | 10> {
  return count >= 4 ? [8, 8, 7, 7] : [10, 10, 10];
}

function composeTalkingHeadPrompt(
  index: number,
  narration: string,
  character: TalkingHeadCharacterPreset,
  stylePreference: string
): string {
  const actions = [
    'speaking directly to camera with calm confidence',
    'turning slightly toward a three-quarter angle while continuing the narration',
    'leaning forward subtly with expressive eyes and controlled hand gestures',
    'holding a steady final look to camera with a concise closing beat'
  ];
  const cameras = [
    'medium close-up, centered composition, slow push-in camera movement',
    'close-up shot, shallow depth of field, gentle lateral dolly movement',
    'medium shot with balanced headroom, stable tripod framing, slight parallax',
    'tight close-up, symmetrical composition, static hold with natural breathing motion'
  ];
  const lighting = [
    'soft cinematic key light, clean background separation, warm professional studio atmosphere',
    'cinematic softbox lighting, subtle rim light, polished creator-studio atmosphere',
    'natural cinematic lighting, controlled contrast, focused and persuasive mood',
    'soft dramatic lighting, gentle highlight on the face, confident closing atmosphere'
  ];

  const characterLock = `${character.name}, ${character.character_description}`;
  return [
    `${characterLock}, ${actions[index] ?? actions[0]}`,
    `the presenter is speaking this exact Chinese voiceover to camera: "${narration}"`,
    'natural mouth movement synchronized with the voiceover, facial expression and delivery match the spoken content',
    `camera/composition: ${cameras[index] ?? cameras[0]}`,
    `lighting/atmosphere: ${lighting[index] ?? lighting[0]}`,
    `strict character consistency: ${character.character_description}; repeat the same hairstyle, outfit, accessories, body proportions, face structure, silhouette, and signature visual details from the character turnaround reference`,
    `style: ${stylePreference}`,
    'high realism, cinematic video prompt, detailed facial performance, professional color grading, sharp focus, 2k resolution, --ar 9:16'
  ].join(', ');
}

function titleFromScript(script: string): string {
  const title = script.replace(/[\n\r]+/g, '').slice(0, 18);
  return title ? `口播分镜：${title}` : '口播分镜';
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function uniqueProjectId(): string {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `TH_${stamp}_${random}`;
}
