import React, { useEffect, useRef } from 'react';
import type { ExerciseItem } from '../types/workout';

interface ExerciseMotionPreviewProps {
  exercise: ExerciseItem;
  paused?: boolean;
  className?: string;
}

const DUR = '2.4s';
const FAST_DUR = '1.8s';
const CARDIO_DUR = '1.3s';
const SPLINE = '0.42 0 0.58 1; 0.42 0 0.58 1';

const MOTION_NOTES: Record<string, string> = {
  'ex-barbell-bench-press': 'Bar path: mid-chest touch to full lockout',
  'ex-incline-dumbbell-press': '35° incline bench · arc dumbbells together overhead',
  'ex-cable-chest-fly': 'Shoulder-height pulleys · wide hug arc to center',
  'ex-bent-over-barbell-row': '45° torso hinge · pull barbell to lower ribs',
  'ex-lat-pulldown': 'Wide overhand grip · drive elbows toward hips',
  'ex-single-arm-dumbbell-row': 'Bench-braced stance · row dumbbell to hip crease',
  'ex-dumbbell-overhead-press': 'Vertical press · stack wrists over shoulders',
  'ex-dumbbell-lateral-raise': 'Scapular-plane raise · lift to shoulder height',
  'ex-face-pull': 'High rope pulley · pull to forehead & rotate out',
  'ex-dumbbell-bicep-curl': 'Pinned upper arm · full flexion to full extension',
  'ex-cable-tricep-pushdown': 'Elbows locked at ribs · extend & split rope',
  'ex-hammer-curl': 'Neutral thumbs-up grip · curl without torso sway',
  'ex-barbell-back-squat': 'Bar over mid-foot · hip crease below parallel',
  'ex-romanian-deadlift': 'Hip hinge · slide bar close down thighs & shins',
  'ex-leg-press': '45° sled track · 90° knee bend to smooth drive',
  'ex-forearm-plank': 'Rigid head-to-heel line · isometric core brace',
  'ex-hanging-leg-raise': 'Dead hang · curl pelvis to lift legs without swing',
  'ex-cable-woodchop': 'Pallof press · press straight & resist rotation',
  'ex-barbell-hip-thrust': 'Upper back on bench · drive hips to flat bridge',
  'ex-bulgarian-split-squat': 'Rear foot elevated · drop vertically & drive heel',
  'ex-kettlebell-swing': 'Hip hike back · snap hips to float bell chest-high',
  'ex-rowing-ergometer': 'Sequence: leg drive -> hinge -> handle to ribs',
  'ex-assault-bike': 'Synchronized dual-arm push-pull & pedal drive',
  'ex-jump-rope': 'Low wrist-driven hops · rebound on balls of feet',
};

function renderExerciseScene(id: string): React.ReactNode {
  switch (id) {
    case 'ex-barbell-bench-press':
      return (
        <g>
          {/* Bench & upright rack */}
          <line x1="72" y1="196" x2="296" y2="196" stroke="#334155" strokeWidth="2" />
          <rect x="88" y="150" width="160" height="10" rx="4" fill="#475569" />
          <rect x="108" y="160" width="10" height="36" fill="#334155" />
          <rect x="220" y="160" width="10" height="36" fill="#334155" />
          <line x1="112" y1="92" x2="112" y2="196" stroke="#475569" strokeWidth="4" />
          {/* Supine lifter */}
          <circle cx="116" cy="136" r="11" fill="#94a3b8" />
          <line x1="127" y1="143" x2="205" y2="143" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round" />
          {/* Highlighted pecs */}
          <ellipse cx="148" cy="139" rx="14" ry="6" fill="#93C5FD" opacity="0.85" />
          {/* Legs planted */}
          <polyline points="205,144 252,146 264,194" fill="none" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          {/* Guide path */}
          <line x1="152" y1="74" x2="152" y2="132" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
          {/* Moving forearm + barbell */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,42; 0,0; 0,42" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="148" y1="138" x2="152" y2="78" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
            <line x1="122" y1="78" x2="182" y2="78" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
            <rect x="132" y="62" width="9" height="32" rx="3" fill="#93C5FD" />
            <rect x="163" y="62" width="9" height="32" rx="3" fill="#93C5FD" />
          </g>
        </g>
      );

    case 'ex-incline-dumbbell-press':
      return (
        <g>
          {/* 35-deg incline bench */}
          <line x1="64" y1="198" x2="296" y2="198" stroke="#334155" strokeWidth="2" />
          <line x1="115" y1="108" x2="184" y2="164" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
          <line x1="184" y1="164" x2="226" y2="164" stroke="#475569" strokeWidth="10" strokeLinecap="round" />
          <line x1="138" y1="128" x2="138" y2="198" stroke="#334155" strokeWidth="8" />
          <line x1="205" y1="164" x2="205" y2="198" stroke="#334155" strokeWidth="8" />
          {/* Lifter */}
          <circle cx="122" cy="94" r="11" fill="#94a3b8" />
          <line x1="130" y1="104" x2="184" y2="153" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round" />
          <ellipse cx="147" cy="116" rx="12" ry="7" transform="rotate(38 147 116)" fill="#93C5FD" opacity="0.85" />
          <polyline points="184,153 236,154 248,196" fill="none" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          {/* Angled dumbbell motion */}
          <line x1="152" y1="62" x2="152" y2="112" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,38; 0,0; 0,38" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="146" y1="114" x2="156" y2="66" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
            <rect x="142" y="56" width="28" height="14" rx="4" fill="#93C5FD" />
            <line x1="148" y1="63" x2="164" y2="63" stroke="#0f172a" strokeWidth="2.5" />
          </g>
        </g>
      );

    case 'ex-cable-chest-fly':
      return (
        <g>
          {/* Twin cable towers */}
          <rect x="52" y="42" width="14" height="156" rx="3" fill="#334155" />
          <rect x="294" y="42" width="14" height="156" rx="3" fill="#334155" />
          <circle cx="66" cy="92" r="5" fill="#64748b" />
          <circle cx="294" cy="92" r="5" fill="#64748b" />
          {/* Standing torso front view */}
          <circle cx="180" cy="64" r="12" fill="#94a3b8" />
          <path d="M156,84 L204,84 L196,136 L164,136 Z" fill="#cbd5e1" />
          <ellipse cx="180" cy="100" rx="18" ry="8" fill="#93C5FD" opacity="0.85" />
          <line x1="170" y1="136" x2="164" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          <line x1="190" y1="136" x2="196" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Left arm & cable */}
          <line x1="66" y1="92" stroke="#CBD5E1" strokeWidth="2" y2="104">
            <animate attributeName="x2" values="106;166;106" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="98;112;98" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x1="158" y1="90" stroke="#e2e8f0" strokeWidth="8" strokeLinecap="round">
            <animate attributeName="x2" values="106;166;106" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="98;112;98" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle cy="98" r="5" fill="#93C5FD">
            <animate attributeName="cx" values="106;166;106" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="98;112;98" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
          {/* Right arm & cable */}
          <line x1="294" y1="92" stroke="#CBD5E1" strokeWidth="2" y2="104">
            <animate attributeName="x2" values="254;194;254" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="98;112;98" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x1="202" y1="90" stroke="#e2e8f0" strokeWidth="8" strokeLinecap="round">
            <animate attributeName="x2" values="254;194;254" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="98;112;98" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle cy="98" r="5" fill="#93C5FD">
            <animate attributeName="cx" values="254;194;254" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="98;112;98" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
        </g>
      );

    case 'ex-bent-over-barbell-row':
      return (
        <g>
          <line x1="70" y1="198" x2="290" y2="198" stroke="#334155" strokeWidth="2" />
          {/* Hinged athlete */}
          <polyline points="146,196 158,154 140,122" fill="none" stroke="#94a3b8" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="140" y1="122" x2="208" y2="86" stroke="#cbd5e1" strokeWidth="12" strokeLinecap="round" />
          {/* Lats highlight */}
          <ellipse cx="176" cy="106" rx="16" ry="7" transform="rotate(-28 176 106)" fill="#93C5FD" opacity="0.85" />
          <circle cx="222" cy="78" r="11" fill="#94a3b8" />
          {/* Pull path */}
          <line x1="196" y1="112" x2="196" y2="168" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
          <line x1="198" y1="94" x2="198" y2="164" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round">
            <animate attributeName="y2" values="164;114;164" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,-50; 0,0" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="168" y1="166" x2="228" y2="166" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
            <circle cx="178" cy="166" r="15" fill="#93C5FD" stroke="#0f172a" strokeWidth="2" />
            <circle cx="218" cy="166" r="15" fill="#93C5FD" stroke="#0f172a" strokeWidth="2" />
          </g>
        </g>
      );

    case 'ex-lat-pulldown':
      return (
        <g>
          {/* Lat pulldown tower & seat */}
          <line x1="64" y1="198" x2="296" y2="198" stroke="#334155" strokeWidth="2" />
          <rect x="220" y="34" width="12" height="164" rx="3" fill="#475569" />
          <line x1="140" y1="36" x2="232" y2="36" stroke="#475569" strokeWidth="8" strokeLinecap="round" />
          <rect x="130" y="144" width="44" height="10" rx="4" fill="#475569" />
          <line x1="152" y1="154" x2="152" y2="198" stroke="#334155" strokeWidth="8" />
          <rect x="172" y="132" width="18" height="8" rx="4" fill="#64748b" />
          {/* Seated athlete */}
          <polyline points="154,140 190,142 192,194" fill="none" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="152" y1="140" x2="146" y2="92" stroke="#cbd5e1" strokeWidth="12" strokeLinecap="round" />
          <ellipse cx="150" cy="112" rx="7" ry="15" fill="#93C5FD" opacity="0.85" />
          <circle cx="145" cy="74" r="11" fill="#94a3b8" />
          {/* Moving weight stack */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,-36; 0,0" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <rect x="242" y="142" width="26" height="28" rx="3" fill="#93C5FD" opacity="0.85" />
          </g>
          {/* Cable & overhead bar */}
          <line x1="154" y1="36" x2="154" stroke="#CBD5E1" strokeWidth="2">
            <animate attributeName="y2" values="54;94;54" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x1="146" y1="92" x2="154" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round">
            <animate attributeName="y2" values="54;94;54" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,40; 0,0" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="126" y1="54" x2="182" y2="54" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
      );

    case 'ex-single-arm-dumbbell-row':
      return (
        <g>
          <line x1="64" y1="198" x2="296" y2="198" stroke="#334155" strokeWidth="2" />
          <rect x="108" y="138" width="144" height="10" rx="4" fill="#475569" />
          <rect x="122" y="148" width="8" height="50" fill="#334155" />
          <rect x="230" y="148" width="8" height="50" fill="#334155" />
          {/* Athlete braced on bench */}
          <polyline points="140,136 146,104 220,96" fill="none" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="182" cy="100" rx="18" ry="6" fill="#93C5FD" opacity="0.85" />
          <line x1="216" y1="98" x2="224" y2="136" stroke="#94a3b8" strokeWidth="7" strokeLinecap="round" />
          <polyline points="142,106 116,144 106,196" fill="none" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="236" cy="92" r="11" fill="#94a3b8" />
          {/* Rowing arm + dumbbell */}
          <line x1="190" y1="102" x2="190" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round">
            <animate attributeName="y2" values="176;124;176" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,-52; 0,0" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <rect x="174" y="170" width="32" height="13" rx="4" fill="#93C5FD" />
            <line x1="184" y1="176" x2="196" y2="176" stroke="#0f172a" strokeWidth="3" />
          </g>
        </g>
      );

    case 'ex-dumbbell-overhead-press':
      return (
        <g>
          <line x1="80" y1="198" x2="280" y2="198" stroke="#334155" strokeWidth="2" />
          {/* Front standing figure */}
          <circle cx="180" cy="68" r="11" fill="#94a3b8" />
          <path d="M158,86 L202,86 L195,138 L165,138 Z" fill="#cbd5e1" />
          <circle cx="154" cy="90" r="8" fill="#93C5FD" opacity="0.85" />
          <circle cx="206" cy="90" r="8" fill="#93C5FD" opacity="0.85" />
          <line x1="171" y1="138" x2="166" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          <line x1="189" y1="138" x2="194" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Pressing dumbbells */}
          <line x1="134" y1="42" x2="134" y2="86" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <line x1="226" y1="42" x2="226" y2="86" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,38; 0,0; 0,38" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <polyline points="156,90 134,86 134,44" fill="none" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="204,90 226,86 226,44" fill="none" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="120" y="36" width="28" height="12" rx="4" fill="#93C5FD" />
            <rect x="212" y="36" width="28" height="12" rx="4" fill="#93C5FD" />
          </g>
        </g>
      );

    case 'ex-dumbbell-lateral-raise':
      return (
        <g>
          <line x1="70" y1="198" x2="290" y2="198" stroke="#334155" strokeWidth="2" />
          <circle cx="180" cy="64" r="11" fill="#94a3b8" />
          <path d="M158,82 L202,82 L195,138 L165,138 Z" fill="#cbd5e1" />
          <circle cx="154" cy="86" r="8" fill="#93C5FD" opacity="0.9" />
          <circle cx="206" cy="86" r="8" fill="#93C5FD" opacity="0.9" />
          <line x1="171" y1="138" x2="166" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          <line x1="189" y1="138" x2="194" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Left arm abduction arc */}
          <path d="M144,136 A54,54 0 0,1 100,86" fill="none" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <path d="M216,136 A54,54 0 0,0 260,86" fill="none" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <g>
            <animateTransform attributeName="transform" type="rotate" values="0 156 86; 82 156 86; 0 156 86" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="156" y1="86" x2="146" y2="138" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
            <rect x="135" y="134" width="22" height="10" rx="3" fill="#93C5FD" />
          </g>
          <g>
            <animateTransform attributeName="transform" type="rotate" values="0 204 86; -82 204 86; 0 204 86" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="204" y1="86" x2="214" y2="138" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
            <rect x="203" y="134" width="22" height="10" rx="3" fill="#93C5FD" />
          </g>
        </g>
      );

    case 'ex-face-pull':
      return (
        <g>
          <line x1="60" y1="198" x2="300" y2="198" stroke="#334155" strokeWidth="2" />
          <rect x="74" y="42" width="14" height="156" rx="3" fill="#475569" />
          <circle cx="88" cy="70" r="5" fill="#64748b" />
          {/* Weight stack */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,-28; 0,0" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <rect x="46" y="144" width="24" height="28" rx="3" fill="#93C5FD" opacity="0.85" />
          </g>
          {/* Standing athlete */}
          <circle cx="212" cy="68" r="11" fill="#94a3b8" />
          <line x1="210" y1="82" x2="218" y2="138" stroke="#cbd5e1" strokeWidth="12" strokeLinecap="round" />
          <circle cx="204" cy="86" r="8" fill="#93C5FD" opacity="0.9" />
          <polyline points="216,138 202,196" fill="none" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          <polyline points="220,138 240,196" fill="none" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Cable & pull to face */}
          <line x1="88" y1="70" y2="74" stroke="#CBD5E1" strokeWidth="2">
            <animate attributeName="x2" values="146;194;146" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x1="206" y1="84" y2="74" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round">
            <animate attributeName="x2" values="146;194;146" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle cy="74" r="6" fill="#93C5FD">
            <animate attributeName="cx" values="146;194;146" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
        </g>
      );

    case 'ex-dumbbell-bicep-curl':
    case 'ex-hammer-curl': {
      const isHammer = id === 'ex-hammer-curl';
      return (
        <g>
          <line x1="70" y1="198" x2="290" y2="198" stroke="#334155" strokeWidth="2" />
          <circle cx="176" cy="58" r="11" fill="#94a3b8" />
          <line x1="176" y1="72" x2="176" y2="134" stroke="#cbd5e1" strokeWidth="13" strokeLinecap="round" />
          {/* Bicep highlight */}
          <ellipse cx="182" cy="100" rx="6" ry="12" fill="#93C5FD" opacity="0.9" />
          <line x1="172" y1="134" x2="168" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          <line x1="181" y1="134" x2="188" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Pinned upper arm */}
          <line x1="178" y1="82" x2="178" y2="118" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
          {/* Forearm arc */}
          <path d="M178,158 A40,40 0 0,0 202,86" fill="none" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <g>
            <animateTransform attributeName="transform" type="rotate" values="0 178 118; -125 178 118; 0 178 118" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="178" y1="118" x2="178" y2="156" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
            {isHammer ? (
              <rect x="172" y="146" width="12" height="24" rx="4" fill="#93C5FD" />
            ) : (
              <rect x="166" y="150" width="24" height="12" rx="4" fill="#93C5FD" />
            )}
          </g>
        </g>
      );
    }

    case 'ex-cable-tricep-pushdown':
      return (
        <g>
          <line x1="60" y1="198" x2="300" y2="198" stroke="#334155" strokeWidth="2" />
          <rect x="242" y="38" width="14" height="160" rx="3" fill="#475569" />
          <line x1="210" y1="42" x2="246" y2="42" stroke="#475569" strokeWidth="6" strokeLinecap="round" />
          <circle cx="210" cy="46" r="5" fill="#64748b" />
          {/* Weight stack */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,-28; 0,0" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <rect x="262" y="140" width="24" height="28" rx="3" fill="#93C5FD" opacity="0.85" />
          </g>
          {/* Lifter */}
          <circle cx="152" cy="62" r="11" fill="#94a3b8" />
          <line x1="152" y1="76" x2="148" y2="136" stroke="#cbd5e1" strokeWidth="12" strokeLinecap="round" />
          <ellipse cx="147" cy="96" rx="5" ry="12" fill="#93C5FD" opacity="0.9" />
          <line x1="145" y1="136" x2="136" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          <line x1="153" y1="136" x2="164" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          <line x1="154" y1="84" x2="162" y2="116" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
          {/* Forearm extending downward + cable */}
          <line x1="210" y1="46" x2="206" stroke="#CBD5E1" strokeWidth="2">
            <animate attributeName="x2" values="204;178;204" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="102;152;102" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x1="162" y1="116" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round">
            <animate attributeName="x2" values="204;178;204" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="102;152;102" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle r="6" fill="#93C5FD">
            <animate attributeName="cx" values="204;178;204" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="102;152;102" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
        </g>
      );

    case 'ex-barbell-back-squat':
      return (
        <g>
          <line x1="70" y1="198" x2="290" y2="198" stroke="#334155" strokeWidth="2" />
          {/* Squat rack upright */}
          <line x1="108" y1="48" x2="108" y2="198" stroke="#475569" strokeWidth="4" />
          {/* Vertical bar path guide */}
          <line x1="184" y1="70" x2="184" y2="132" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
          {/* Shins fixed near ankle */}
          <line x1="186" y1="196" x2="180" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round">
            <animate attributeName="x2" values="180;202;180" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="154;156;154" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          {/* Thighs */}
          <line stroke="#93C5FD" strokeWidth="10" strokeLinecap="round">
            <animate attributeName="x1" values="180;202;180" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y1" values="154;156;154" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="x2" values="180;154;180" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="118;154;118" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          {/* Torso */}
          <line stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round">
            <animate attributeName="x1" values="180;154;180" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y1" values="118;154;118" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="x2" values="182;182;182" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="70;112;70" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          {/* Head */}
          <circle cx="186" r="10" fill="#94a3b8">
            <animate attributeName="cy" values="55;98;55" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
          {/* Barbell on upper back */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,42; 0,0" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="158" y1="70" x2="206" y2="70" stroke="#f8fafc" strokeWidth="4" />
            <circle cx="182" cy="70" r="15" fill="#93C5FD" stroke="#0f172a" strokeWidth="2" />
          </g>
        </g>
      );

    case 'ex-romanian-deadlift':
      return (
        <g>
          <line x1="68" y1="198" x2="292" y2="198" stroke="#334155" strokeWidth="2" />
          {/* Shins mostly vertical */}
          <line x1="184" y1="196" x2="180" y2="152" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Thigh + Hamstring highlight */}
          <line x1="180" y1="152" stroke="#93C5FD" strokeWidth="10" strokeLinecap="round">
            <animate attributeName="x2" values="180;148;180" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="114;122;114" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          {/* Torso hinge */}
          <line stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round">
            <animate attributeName="x1" values="180;148;180" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y1" values="114;122;114" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="x2" values="182;214;182" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="68;108;68" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle r="10" fill="#94a3b8">
            <animate attributeName="cx" values="184;226;184" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="54;102;54" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
          {/* Arms + barbell gliding near thighs/shins */}
          <line stroke="#e2e8f0" strokeWidth="6" strokeLinecap="round">
            <animate attributeName="x1" values="182;210;182" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y1" values="76;112;76" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="x2" values="192;196;192" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="120;162;120" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle r="15" fill="#93C5FD" stroke="#0f172a" strokeWidth="2">
            <animate attributeName="cx" values="192;196;192" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="120;162;120" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
        </g>
      );

    case 'ex-leg-press':
      return (
        <g>
          {/* 45-deg leg press frame & rail */}
          <line x1="60" y1="198" x2="300" y2="198" stroke="#334155" strokeWidth="2" />
          <line x1="112" y1="176" x2="274" y2="56" stroke="#475569" strokeWidth="6" strokeLinecap="round" />
          <line x1="94" y1="138" x2="128" y2="178" stroke="#475569" strokeWidth="10" strokeLinecap="round" />
          <line x1="128" y1="178" x2="154" y2="178" stroke="#475569" strokeWidth="10" strokeLinecap="round" />
          {/* Seated athlete */}
          <circle cx="96" cy="124" r="10" fill="#94a3b8" />
          <line x1="104" y1="136" x2="132" y2="168" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round" />
          {/* Moving sled */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="-36,27; 0,0; -36,27" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="226" y1="68" x2="246" y2="96" stroke="#e2e8f0" strokeWidth="8" strokeLinecap="round" />
            <circle cx="256" cy="70" r="13" fill="#93C5FD" stroke="#0f172a" strokeWidth="2" />
          </g>
          {/* Articulated legs pushing sled */}
          <polyline fill="none" stroke="#93C5FD" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
            <animate attributeName="points" values="132,168 158,128 198,108; 132,168 186,124 234,82; 132,168 158,128 198,108" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </polyline>
        </g>
      );

    case 'ex-forearm-plank':
      return (
        <g>
          {/* Mat */}
          <rect x="64" y="172" width="232" height="8" rx="4" fill="#334155" />
          {/* Plank figure */}
          <polyline points="236,168 232,140 248,168" fill="none" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="232" y1="140" x2="254" y2="168" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
          <line x1="104" y1="168" x2="232" y2="134" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round" />
          {/* Core highlight + isometric breath rings */}
          <ellipse cx="182" cy="147" rx="22" ry="7" transform="rotate(-15 182 147)" fill="#93C5FD" opacity="0.85" />
          <ellipse cx="182" cy="147" rx="28" ry="12" transform="rotate(-15 182 147)" fill="none" stroke="#CBD5E1" strokeWidth="1.5">
            <animate attributeName="opacity" values="0.2;0.85;0.2" dur={DUR} repeatCount="indefinite" />
            <animate attributeName="rx" values="24;32;24" dur={DUR} repeatCount="indefinite" />
          </ellipse>
          <circle cx="250" cy="126" r="10" fill="#94a3b8" />
        </g>
      );

    case 'ex-hanging-leg-raise':
      return (
        <g>
          {/* Pull-up bar */}
          <line x1="110" y1="36" x2="250" y2="36" stroke="#475569" strokeWidth="7" strokeLinecap="round" />
          <line x1="180" y1="36" x2="180" y2="66" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
          <circle cx="180" cy="68" r="10" fill="#94a3b8" />
          <line x1="180" y1="80" x2="180" y2="124" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round" />
          <ellipse cx="184" cy="110" rx="6" ry="12" fill="#93C5FD" opacity="0.9" />
          {/* Leg swing path */}
          <path d="M180,184 A60,60 0 0,0 238,118" fill="none" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <g>
            <animateTransform attributeName="transform" type="rotate" values="0 180 124; -88 180 124; 0 180 124" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <line x1="180" y1="124" x2="180" y2="184" stroke="#93C5FD" strokeWidth="9" strokeLinecap="round" />
          </g>
        </g>
      );

    case 'ex-cable-woodchop':
      return (
        <g>
          {/* Cable Pallof Press */}
          <line x1="56" y1="198" x2="304" y2="198" stroke="#334155" strokeWidth="2" />
          <rect x="64" y="42" width="14" height="156" rx="3" fill="#475569" />
          <circle cx="78" cy="104" r="5" fill="#64748b" />
          {/* Weight stack */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,-18; 0,0" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <rect x="38" y="144" width="22" height="24" rx="3" fill="#93C5FD" opacity="0.85" />
          </g>
          {/* Athlete facing front */}
          <circle cx="204" cy="64" r="11" fill="#94a3b8" />
          <path d="M184,82 L224,82 L218,136 L190,136 Z" fill="#cbd5e1" />
          <ellipse cx="204" cy="112" rx="14" ry="11" fill="#93C5FD" opacity="0.85" />
          <line x1="194" y1="136" x2="186" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          <line x1="214" y1="136" x2="222" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Cable & horizontal press */}
          <line x1="78" y1="104" y2="104" stroke="#CBD5E1" strokeWidth="2">
            <animate attributeName="x2" values="200;150;200" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x1="204" y1="98" y2="104" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round">
            <animate attributeName="x2" values="200;150;200" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle cy="104" r="6" fill="#93C5FD">
            <animate attributeName="cx" values="200;150;200" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
        </g>
      );

    case 'ex-barbell-hip-thrust':
      return (
        <g>
          <line x1="56" y1="198" x2="304" y2="198" stroke="#334155" strokeWidth="2" />
          {/* Bench */}
          <rect x="64" y="138" width="54" height="60" rx="4" fill="#475569" />
          {/* Torso + thighs bridging */}
          <circle cx="116" cy="116" r="10" fill="#94a3b8" />
          <line x1="120" y1="134" y2="136" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round">
            <animate attributeName="x2" values="176;184;176" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="172;134;172" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x2="238" y2="136" stroke="#93C5FD" strokeWidth="10" strokeLinecap="round">
            <animate attributeName="x1" values="176;184;176" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y1" values="172;134;172" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x1="238" y1="136" x2="242" y2="196" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Barbell across hip crease */}
          <circle r="15" fill="#93C5FD" stroke="#0f172a" strokeWidth="2">
            <animate attributeName="cx" values="176;184;176" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="170;132;170" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
        </g>
      );

    case 'ex-bulgarian-split-squat':
      return (
        <g>
          <line x1="56" y1="198" x2="304" y2="198" stroke="#334155" strokeWidth="2" />
          <rect x="66" y="150" width="46" height="48" rx="4" fill="#475569" />
          {/* Rear leg on bench */}
          <polyline fill="none" stroke="#94a3b8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
            <animate attributeName="points" values="174,116 134,136 96,150; 174,148 138,184 96,150; 174,116 134,136 96,150" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </polyline>
          {/* Front working leg */}
          <polyline fill="none" stroke="#93C5FD" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
            <animate attributeName="points" values="174,116 206,152 208,196; 174,148 214,154 208,196; 174,116 206,152 208,196" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </polyline>
          {/* Torso + dumbbells */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 0,32; 0,0" dur={DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <circle cx="180" cy="58" r="10" fill="#94a3b8" />
            <line x1="178" y1="70" x2="174" y2="116" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round" />
            <line x1="178" y1="78" x2="180" y2="126" stroke="#e2e8f0" strokeWidth="6" strokeLinecap="round" />
            <rect x="168" y="122" width="24" height="10" rx="3" fill="#93C5FD" />
          </g>
        </g>
      );

    case 'ex-kettlebell-swing':
      return (
        <g>
          <line x1="60" y1="198" x2="300" y2="198" stroke="#334155" strokeWidth="2" />
          <line x1="160" y1="196" x2="156" y2="152" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" />
          {/* Thighs + hip snap */}
          <line x1="156" y1="152" stroke="#93C5FD" strokeWidth="10" strokeLinecap="round">
            <animate attributeName="x2" values="136;162;136" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="120;112;120" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round">
            <animate attributeName="x1" values="136;162;136" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y1" values="120;112;120" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="x2" values="178;164;178" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="92;68;92" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle r="10" fill="#94a3b8">
            <animate attributeName="cx" values="190;166;190" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="84;54;84" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
          {/* Kettlebell swing arc */}
          <path d="M148,144 A70,70 0 0,0 232,82" fill="none" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.45" />
          <line stroke="#e2e8f0" strokeWidth="6" strokeLinecap="round">
            <animate attributeName="x1" values="176;164;176" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y1" values="96;76;96" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="x2" values="148;228;148" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="142;80;142" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle r="10" fill="#93C5FD">
            <animate attributeName="cx" values="144;236;144" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="150;82;150" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
        </g>
      );

    case 'ex-rowing-ergometer':
      return (
        <g>
          {/* Ergometer rail + flywheel */}
          <line x1="70" y1="184" x2="278" y2="184" stroke="#475569" strokeWidth="6" strokeLinecap="round" />
          <circle cx="264" cy="144" r="24" fill="#1e293b" stroke="#475569" strokeWidth="5" />
          <circle cx="264" cy="144" r="8" fill="#93C5FD" />
          <line x1="232" y1="184" x2="232" y2="152" stroke="#475569" strokeWidth="6" />
          {/* Sliding seat + athlete */}
          <polyline fill="none" stroke="#94a3b8" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
            <animate attributeName="points" values="164,162 198,128 228,168; 108,162 164,166 228,168; 164,162 198,128 228,168" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </polyline>
          <line stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round">
            <animate attributeName="x1" values="164;108;164" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y1" values="160;160;160" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="x2" values="182;90;182" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="110;112;110" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <circle r="10" fill="#94a3b8">
            <animate attributeName="cx" values="188;84;188" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="cy" values="96;98;96" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </circle>
          {/* Chain + handle pull */}
          <line x1="248" y1="138" y2="128" stroke="#CBD5E1" strokeWidth="2">
            <animate attributeName="x2" values="224;116;224" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line y1="118" y2="128" stroke="#93C5FD" strokeWidth="7" strokeLinecap="round">
            <animate attributeName="x1" values="180;96;180" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="x2" values="224;116;224" dur={FAST_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
        </g>
      );

    case 'ex-assault-bike':
      return (
        <g>
          <line x1="76" y1="196" x2="284" y2="196" stroke="#334155" strokeWidth="2" />
          {/* Bike frame */}
          <line x1="124" y1="192" x2="246" y2="192" stroke="#475569" strokeWidth="5" strokeLinecap="round" />
          <line x1="150" y1="192" x2="136" y2="136" stroke="#475569" strokeWidth="6" strokeLinecap="round" />
          <line x1="176" y1="166" x2="226" y2="146" stroke="#475569" strokeWidth="6" />
          {/* Spinning fan wheel */}
          <circle cx="232" cy="146" r="28" fill="#1e293b" stroke="#475569" strokeWidth="5" />
          <g>
            <animateTransform attributeName="transform" type="rotate" from="0 232 146" to="360 232 146" dur={CARDIO_DUR} repeatCount="indefinite" />
            <line x1="232" y1="120" x2="232" y2="172" stroke="#93C5FD" strokeWidth="2.5" />
            <line x1="206" y1="146" x2="258" y2="146" stroke="#93C5FD" strokeWidth="2.5" />
          </g>
          {/* Rider */}
          <circle cx="152" cy="76" r="10" fill="#94a3b8" />
          <line x1="138" y1="132" x2="150" y2="90" stroke="#cbd5e1" strokeWidth="11" strokeLinecap="round" />
          {/* Push-pull arm lever */}
          <line x1="210" y1="130" stroke="#64748b" strokeWidth="5" strokeLinecap="round">
            <animate attributeName="x2" values="188;214;188" dur={CARDIO_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="88;92;88" dur={CARDIO_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          <line x1="150" y1="94" stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round">
            <animate attributeName="x2" values="188;214;188" dur={CARDIO_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <animate attributeName="y2" values="88;92;88" dur={CARDIO_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </line>
          {/* Pedaling leg */}
          <polyline fill="none" stroke="#93C5FD" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
            <animate attributeName="points" values="138,132 174,144 176,182; 138,132 162,126 176,152; 138,132 174,144 176,182" dur={CARDIO_DUR} repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
          </polyline>
        </g>
      );

    case 'ex-jump-rope':
    default:
      return (
        <g>
          <line x1="70" y1="196" x2="290" y2="196" stroke="#334155" strokeWidth="2" />
          {/* Animated rope arc */}
          <path fill="none" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round">
            <animate
              attributeName="d"
              values="M144,124 Q180,206 216,124; M144,124 Q180,24 216,124; M144,124 Q180,206 216,124"
              dur={CARDIO_DUR}
              repeatCount="indefinite"
              calcMode="spline"
              keySplines={SPLINE}
            />
          </path>
          {/* Rebounding athlete */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,-10; 0,0; 0,-10" dur="0.65s" repeatCount="indefinite" calcMode="spline" keySplines={SPLINE} />
            <circle cx="180" cy="68" r="11" fill="#94a3b8" />
            <path d="M162,86 L198,86 L192,134 L168,134 Z" fill="#cbd5e1" />
            <line x1="162" y1="90" x2="144" y2="124" stroke="#e2e8f0" strokeWidth="6" strokeLinecap="round" />
            <line x1="198" y1="90" x2="216" y2="124" stroke="#e2e8f0" strokeWidth="6" strokeLinecap="round" />
            <line x1="173" y1="134" x2="170" y2="188" stroke="#93C5FD" strokeWidth="8" strokeLinecap="round" />
            <line x1="187" y1="134" x2="190" y2="188" stroke="#93C5FD" strokeWidth="8" strokeLinecap="round" />
          </g>
        </g>
      );
  }
}

export const ExerciseMotionPreview: React.FC<ExerciseMotionPreviewProps> = ({
  exercise,
  paused = false,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (paused) {
      svg.pauseAnimations?.();
    } else {
      svg.unpauseAnimations?.();
    }
  }, [paused, exercise.id]);

  const cue = MOTION_NOTES[exercise.id] || `${exercise.bodyPart} · ${exercise.equipment}`;

  return (
    <div
      className={`relative overflow-hidden bg-[#07090D] select-none flex flex-col justify-between ${className}`}
    >
      <svg
        ref={svgRef}
        key={exercise.id}
        viewBox="0 0 360 225"
        role="img"
        aria-label={`Animated demonstration of ${exercise.name}`}
        className="w-full h-full block"
      >
        <defs>
          <pattern
            id={`grid-${exercise.id}`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="#181C24"
              strokeWidth="0.75"
            />
          </pattern>
        </defs>

        <rect width="360" height="225" fill="#07090D" />
        <rect width="360" height="225" fill={`url(#grid-${exercise.id})`} opacity="0.65" />

        {renderExerciseScene(exercise.id)}
      </svg>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#05070A] via-[#05070A]/80 to-transparent px-3.5 py-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#CBD5E1] truncate">
          {cue}
        </span>
      </div>
    </div>
  );
};
