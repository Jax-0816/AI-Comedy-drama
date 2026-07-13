import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildCharacterSystem } from './character_vision';
import { buildCinematicSystem } from './cinematic_engine';
import { buildEnvironmentLock } from './environment_lock';
import { parseIdea } from './idea_parser';
import { generateShots } from './shot_generator';
import type { HotpotProject, LlmProvider } from './types';

export async function buildHotpotProject(idea: string, provider?: LlmProvider): Promise<HotpotProject> {
  const baseAnalysis = parseIdea(idea);
  const analysis = await provider?.refineIdeaAnalysis?.(baseAnalysis) ?? baseAnalysis;
  await provider?.generateStoryboardDraft?.(analysis);

  const project_id = uniqueProjectId();
  const character_system = buildCharacterSystem(analysis);
  const environment_system = buildEnvironmentLock(analysis);
  const cinematic_system = buildCinematicSystem(analysis);
  const shot_list = generateShots(analysis, character_system, environment_system, cinematic_system);

  return {
    project_id,
    title: analysis.title,
    theme: 'hotpot short drama',
    character_system,
    environment_system,
    cinematic_system,
    shot_list,
    total_duration: 60
  };
}

export async function persistProject(project: HotpotProject, rootDir = process.cwd()): Promise<string> {
  const projectDir = join(rootDir, 'projects', `project_${project.project_id}`);
  await mkdir(projectDir, { recursive: true });
  const filePath = join(projectDir, 'storyboard.json');
  await writeFile(filePath, `${JSON.stringify(project, null, 2)}\n`, 'utf8');
  return filePath;
}

function uniqueProjectId(): string {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${stamp}_${random}`;
}
