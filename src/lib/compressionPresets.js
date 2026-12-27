const DEFAULT_COMPRESSION_PRESET = 'space_saver';

const COMPRESSION_PRESETS = {
  space_saver: {
    id: 'space_saver',
    label: 'Space Saver 720p (Recommended)',
    shortLabel: 'Space Saver 720p',
    badge: 'Smallest 720p • Fast',
    description: 'Cuts file size by 70–85% while keeping sharp 720p mobile & TV quality.',
    maxHeight: 720,
    ffmpegPreset: 'veryfast',
    crf: 30,
    maxrateKbps: 850,
    bufsizeKbps: 1700,
    audioBitrateKbps: 80,
  },
  ultra_small: {
    id: 'ultra_small',
    label: 'Ultra Small 480p (Max Savings)',
    shortLabel: 'Ultra Small 480p',
    badge: 'Tiny Size • Fastest',
    description: 'Maximum space reduction (80–90% smaller) & fastest VPS encode speed.',
    maxHeight: 480,
    ffmpegPreset: 'veryfast',
    crf: 31,
    maxrateKbps: 550,
    bufsizeKbps: 1100,
    audioBitrateKbps: 64,
  },
  balanced_hd: {
    id: 'balanced_hd',
    label: 'Balanced HD 720p',
    shortLabel: 'Balanced HD 720p',
    badge: 'High Detail • 720p',
    description: 'Extra visual crispness for big screens while still saving 55–75% storage.',
    maxHeight: 720,
    ffmpegPreset: 'veryfast',
    crf: 27,
    maxrateKbps: 1300,
    bufsizeKbps: 2600,
    audioBitrateKbps: 112,
  },
};

function getCompressionPreset(presetId) {
  if (presetId && COMPRESSION_PRESETS[presetId]) {
    return COMPRESSION_PRESETS[presetId];
  }
  return COMPRESSION_PRESETS[DEFAULT_COMPRESSION_PRESET];
}

module.exports = {
  DEFAULT_COMPRESSION_PRESET,
  COMPRESSION_PRESETS,
  getCompressionPreset,
};
