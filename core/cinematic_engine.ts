import type { CinematicSystem, IdeaAnalysis } from './types';

export function buildCinematicSystem(analysis: IdeaAnalysis): CinematicSystem {
  const intense = analysis.tone === 'suspense' || analysis.tone === 'twist';

  return {
    camera_style: 'handheld',
    shot_type: intense ? 'medium' : 'close-up',
    lens: intense ? '35mm' : '50mm',
    lighting: analysis.tone === 'suspense' ? 'low-key' : 'warm',
    color_grading: analysis.tone === 'emotional' ? 'warm orange with soft desaturation' : 'warm orange with red hotpot highlights',
    film_grain: 'medium',
    motion_intensity: intense ? 'medium' : 'low',
    style_lock: [
      'warm red hotpot glow',
      'visible realistic food steam',
      'high contrast appetite lighting',
      'subtle handheld camera shake',
      'shallow depth of field',
      'cinematic realism'
    ]
  };
}
