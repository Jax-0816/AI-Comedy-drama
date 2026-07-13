import type { CharacterProfile, CinematicSystem, EnvironmentSystem, StoryboardShot } from './types';

export function composeShotPrompt(
  shot: Omit<StoryboardShot, 'prompt'>,
  character: CharacterProfile,
  environment: EnvironmentSystem,
  cinematic: CinematicSystem
): string {
  return [
    `cinematic shot of ${shot.character_ref} ${character.name} in ${shot.scene}`,
    `action: ${shot.action}`,
    `emotion: ${shot.emotion}`,
    `environment lock: ${environment.atmosphere}`,
    `camera: ${cinematic.camera_style} ${shot.camera.shot_type}, ${shot.camera.movement}, ${shot.camera.lens} lens`,
    `lighting: ${cinematic.lighting}, ${cinematic.color_grading}`,
    `character lock: ${character.appearance_lock.face}; ${character.appearance_lock.hair}; ${character.appearance_lock.clothing}; ${character.appearance_lock.body}`,
    'realistic hotpot steam, high realism, film grain, consistent character design, cinematic continuity'
  ].join(', ');
}
