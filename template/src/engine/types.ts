type Offset = {x: number; y: number};
export type CWord = {text: string; startMs: number; endMs: number; line?: number; emphasis?: boolean; color?: string; font?:FontSpec};
/** `y`: where this page sits, % of the frame height (set by scripts/placement.py); absent = the style's `position.y`. */
export type CueTransitions = {in:string; out:string; word:boolean; wordEffect?:string};
export type CPage = {startMs: number; endMs: number; words: CWord[]; y?: number; offset?: Offset; transitions?: CueTransitions};
/** `front`: draw this giant word in front of the speaker (numbers), not behind. */
export type CBig = {text: string; startMs: number; endMs: number; front?: boolean; close?: boolean; color?: string; offset?: Offset; transitions?: CueTransitions; wordStartMs?:number; wordEndMs?:number};
/** Per-shot subject data (scripts/shots.py): how much of each of 24 horizontal bands the person covers, the face box, and whether a giant word fits behind. */
export type CShot = {startMs: number; endMs: number; bands?: number[]; face?: [number, number, number, number]; behind?: boolean; y?: number; cover?: number};
export type CaptionsFile = {
  version: number;
  video: {width: number; height: number; fps: number; durationMs: number};
  style: string;
  studio?: boolean;
  pages: CPage[];
  big?: CBig[];
  sequence?: {startMs:number;endMs:number;section:number}[];
  sections?: {style:Style; captions:CaptionsFile}[];
  canvas?: {background?: string; color?: string; backgroundImage?: {data:string}; backgrounds?: {start:number;end:number;background?:string;image?:{data:string};color?:string}[]; overlay?: {data:string; x:number; y:number; size:number};
    overlayGroups?: {id:string;transform:Record<string,number>;camera?:string;cameraMs?:number}[];
    overlays?: {id?:string; kind:string; image?:{data:string;width?:number;height?:number};text?:string;font?:string;fontId?:string;start:number;end:number;x:number;y:number;size:number;color?:string;in:string;out:string;
      widthScale?:number;heightScale?:number;textBackground?:string;imageEffect?:string;template?:string;
      templateColor?:string;templateAccent?:string;countMs?:number;depth?:Record<string,number>;groupId?:string;behindPerson?:boolean;belowVideo?:boolean;shape?:string;rotation?:number;feather?:Record<string,number|string|boolean>}[]};
  uploadedOverlayFont?: {id:string;data:string};
  uploadedOverlayFonts?: {id:string;data:string}[];
  shots?: CShot[];
  subject?: CSubject[];
  /** Music styles: tempo, every beat and every bar start in ms (from scripts/beats.py). Absent when the audio has no clear pulse. */
  beats?: {bpm: number; times: number[]; downbeats: number[]};
  /** Hard cuts in the picture (ms, first frame of the new shot): no page straddles one. */
  cuts?: number[];
};
export type FontSpec = {family: string; file: string; weight: number; local?: string; data?: string};
export type LineTypography = {font?: FontSpec; scale?: number; caseMode?: 'original' | 'lower' | 'upper' | 'title'};
export type ReferenceRow = {
  font: FontSpec; scale: number; color?: string; gradient?: string[]; gradientAcross?: boolean;
  glow?: string; glowOpacity?: number; glowRange?: number; glowDistance?: number; plate?: string; plateGradient?: string[]; radius?: number; x?: number; y?: number; anchorY?: number;
  case?: 'upper'; hardShadow?: boolean; stroke?: string; strokeWidth?: number; strike?: string;
  stretch?: number; angle?: number; justify?: boolean; reveal?: boolean; selection?: boolean; ghost?: string; curve?: boolean;
  behind?: boolean; separation?: number; echo?: string; sheen?: boolean;
  plateSheen?: boolean; depth?: string; depthScale?: number; distressed?: boolean; shear?: number; fringe?: [string, string];
  ornament?: 'orbit' | 'sparkle';
};
export type Layer = 'all' | 'behind' | 'front' | 'mask';

/** A style preset (styles/<name>.json). Sizes are % of frame height. Style-specific keys live in `anim` and friends. */
export type Style = {
  name: string;
  font: FontSpec;
  emphasisFont?: FontSpec;
  /** How an emphasised word looks in this style: colours, font, scale. Keys are private to each style. */
  emphasis?: Record<string, any>;
  noteFont?: FontSpec;
  case: 'upper' | 'sentence' | 'lower';
  size: number;
  wideScale?: number;
  lineHeight?: number;
  letterSpacing?: number;
  color: string;
  studio?: {wordSpacing?:number; lineSpacing?:number; outline?: boolean; backdrop?: string; frameTint?: string; boxWidth?: number; boxHeight?: number; boxBorder?: string; transition?: 'fade' | 'rise' | 'zoom'; motion?: 'pulse' | 'float'; effect?: 'outline' | 'glow'; lines?: number; scale?: number; lineTypography?: (LineTypography | null)[]};
  reference?: {
    focus: number; rows: ReferenceRow[]; frame?: boolean; regional?: boolean; build?: boolean; karaoke?: boolean;
    hook?: boolean; hookFrame?: 'marketing' | 'formula'; cards?: boolean; list?: boolean; roof?: boolean; measureRows?: boolean; motion?:CueTransitions;
  };
  activeColor?: string;
  dimColor?: string | null;
  shadow?: {x: number; y: number; blur: number; color: string} | null;
  container?: Record<string, any> | null;
  backdropBlur?: number;
  /** `flex`: the range placement may move a page within, [low, high] in % of height; 0 = fixed; absent = a band around y. */
  position: {x?: number; y: number; marginX: number; flex?: [number, number] | 0};
  page: {maxLines?: number; minFrames?: number};
  anim: Record<string, any> & {type: string};
  /** Data-driven caption treatment read by the generic `recipe` style (`anim.type: "recipe"`). See docs/ARCHITECTURE.md, "Recipe styles". */
  recipe?: Record<string, any>;
  behind?: {
    enabled: boolean;
    bigY?: number;
    frontY?: number;
    frontWidth?: number;
    bigWidth?: number;
    bigMaxSize?: number;
    bigOpacity?: number;
    bigFont?: FontSpec;
    bigColor?: string;
  };
};

/** Frame geometry: pixel size, fps, and whether the video is landscape. */
export type Frame = {W: number; H: number; fps: number; wide: boolean};
export type Box = {x: number; y: number; w: number; h: number};
/** The person every 400 ms (scripts/shots.py): per-band coverage and the largest face box. */
export type CSubject = {ms: number; bands: number[]; face?: [number, number, number, number]};
