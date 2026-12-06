export interface TimelineMeta {
  schemaVersion: number;
  referenceFps: number;
  durationSec: number;
  workingStatus?: string;
  audio?: string;
  bpm?: number;
  beatIntervalSec?: number;
  beatGridOriginSec?: number;
  beatGridBasis?: string;
  lyricCueBasis?: string;
  lyricReference?: string;
  roughCutStartSec?: number;
}

export interface TimelineAct {
  id: string;
  startSec: number;
  endSec: number;
  state: string;
}

export interface TimelineBeat {
  timeSec: number;
  bar: number;
  beat: number;
}

export interface TimelineAccent {
  timeSec: number;
  type: string;
  strength: number;
}

export interface TimelineLyric {
  startSec: number;
  endSec: number;
  jp: string;
  zh: string;
  layout?: string;
  exitStyle?: 'breeze' | 'roll-slope' | 'fade-stop';
  jpCharTimesSec?: number[];
  zhCharTimesSec?: number[];
}

export interface TimelineEvent {
  id: string;
  type: string;
  timeSec: number;
  durationSec?: number;
  part?: string;
  label?: string;
}

export interface TimelineLyricCue {
  timeSec: number;
  id: string;
  note: string;
  confidence?: string;
}

export interface TimelineData {
  meta: TimelineMeta;
  acts: TimelineAct[];
  beats: TimelineBeat[];
  accents: TimelineAccent[];
  lyrics: TimelineLyric[];
  events: TimelineEvent[];
  lyricCues?: TimelineLyricCue[];
}
