import React, { useState } from 'react';
import { Dumbbell } from 'lucide-react';
import type { Product } from '../types';

interface ProductVisualProps {
  product: Product;
  mode?: 'illustration' | 'photo' | 'blueprint';
  className?: string;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  product,
  mode = 'photo',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const primaryImage = product.images?.[0];

  if (mode === 'photo' && primaryImage && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#151B26] ${className}`}>
        <img
          src={primaryImage}
          alt={product.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10141C]/45 via-transparent to-transparent" />
      </div>
    );
  }

  if (mode === 'blueprint') {
    return (
      <div
        className={`relative flex flex-col justify-between overflow-hidden bg-[#121824] p-6 ${className}`}
        style={{
          backgroundImage:
            'radial-gradient(rgba(39, 224, 208, 0.12) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        <div className="flex items-center justify-between text-xs font-mono text-[#27E0D0]">
          <span>TECHNICAL SPEC SHEET</span>
          <span>{product.sku}</span>
        </div>
        <div className="my-auto flex items-center justify-center py-4">
          <EquipmentVector visualKey={product.visual_key} sku={product.sku} accent="#27E0D0" subtle />
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-[#2A3548] pt-3 text-xs">
          <div>
            <span className="block text-[#A5AFBD]">Dimensions</span>
            <span className="font-mono text-[#F4F6F8]">{product.specifications.dimensions}</span>
          </div>
          <div>
            <span className="block text-[#A5AFBD]">Weight / Load</span>
            <span className="font-mono text-[#F4F6F8]">{product.specifications.weight}</span>
          </div>
        </div>
      </div>
    );
  }

  // Fallback or explicit illustration mode
  if (primaryImage && !imgFailed && product.visual_key === 'custom_equipment') {
    return (
      <div className={`relative overflow-hidden bg-[#151B26] ${className}`}>
        <img
          src={primaryImage}
          alt={product.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[#151B26] p-6 ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(39, 224, 208, 0.10), rgba(16, 20, 28, 0) 68%)',
        }}
      />
      <EquipmentVector visualKey={product.visual_key} sku={product.sku} />
    </div>
  );
};

interface VectorProps {
  visualKey: string;
  sku: string;
  accent?: string;
  subtle?: boolean;
}

const EquipmentVector: React.FC<VectorProps> = ({
  visualKey,
  sku,
  accent = '#D7FF3F',
  subtle = false,
}) => {
  const strokeMain = '#DCE3EC';
  const strokeSteel = '#7D8AA0';
  const fillDark = '#1E2738';
  const cyan = '#27E0D0';
  const padFill = subtle ? '#1D2738' : '#263144';

  switch (visualKey) {
    case 'pec_deck':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Pec Deck Chest Fly Machine illustration">
          <rect x="42" y="148" width="156" height="8" rx="3" fill={strokeSteel} />
          <rect x="108" y="34" width="24" height="114" rx="3" fill={fillDark} stroke={strokeMain} strokeWidth="2.5" />
          <rect x="150" y="34" width="38" height="114" rx="3" fill="#18202E" stroke={strokeSteel} strokeWidth="2" />
          {[48, 60, 72, 84, 96, 108, 120].map((y) => (
            <rect key={y} x="155" y={y} width="28" height="7" rx="1.5" fill={padFill} stroke={strokeSteel} strokeWidth="1" />
          ))}
          <rect x="96" y="64" width="20" height="44" rx="4" fill={padFill} stroke={cyan} strokeWidth="2" />
          <rect x="86" y="114" width="40" height="12" rx="3" fill={padFill} stroke={strokeMain} strokeWidth="2" />
          <path d="M120 42 L68 42 L68 92 L82 92" fill="none" stroke={strokeMain} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M120 42 L144 42 L144 92 L130 92" fill="none" stroke={strokeMain} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="68" cy="42" r="6" fill={fillDark} stroke={accent} strokeWidth="2" />
          <circle cx="144" cy="42" r="6" fill={fillDark} stroke={accent} strokeWidth="2" />
          <rect x="78" y="84" width="8" height="22" rx="2" fill={accent} />
          <rect x="128" y="84" width="8" height="22" rx="2" fill={accent} />
        </svg>
      );

    case 'olympic_barbell':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Olympic Barbell illustration">
          <rect x="22" y="86" width="196" height="8" rx="3" fill={strokeMain} />
          <rect x="18" y="82" width="42" height="16" rx="2" fill={strokeSteel} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="180" y="82" width="42" height="16" rx="2" fill={strokeSteel} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="58" y="76" width="10" height="28" rx="2" fill={fillDark} stroke={accent} strokeWidth="2" />
          <rect x="172" y="76" width="10" height="28" rx="2" fill={fillDark} stroke={accent} strokeWidth="2" />
          <line x1="82" y1="86" x2="104" y2="86" stroke={cyan} strokeWidth="2" strokeDasharray="2 2" />
          <line x1="136" y1="86" x2="158" y2="86" stroke={cyan} strokeWidth="2" strokeDasharray="2 2" />
          <line x1="82" y1="94" x2="104" y2="94" stroke={cyan} strokeWidth="2" strokeDasharray="2 2" />
          <line x1="136" y1="94" x2="158" y2="94" stroke={cyan} strokeWidth="2" strokeDasharray="2 2" />
        </svg>
      );

    case 'ez_curl_bar':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="EZ Curl Bar illustration">
          <rect x="24" y="83" width="38" height="14" rx="2" fill={strokeSteel} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="178" y="83" width="38" height="14" rx="2" fill={strokeSteel} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="60" y="78" width="8" height="24" rx="2" fill={fillDark} stroke={accent} strokeWidth="2" />
          <rect x="172" y="78" width="8" height="24" rx="2" fill={fillDark} stroke={accent} strokeWidth="2" />
          <path
            d="M68 90 L84 90 L98 76 L112 90 L128 90 L142 76 L156 90 L172 90"
            fill="none"
            stroke={strokeMain}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="98" cy="76" r="2.5" fill={cyan} />
          <circle cx="142" cy="76" r="2.5" fill={cyan} />
        </svg>
      );

    case 'rubber_dumbbell_pair':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Rubber Dumbbell Pair illustration">
          <g transform="translate(20, 22)">
            <rect x="34" y="64" width="64" height="10" rx="3" fill={strokeMain} />
            <polygon points="22,48 40,48 44,69 40,90 22,90 18,69" fill={padFill} stroke={strokeMain} strokeWidth="2" />
            <polygon points="92,48 110,48 114,69 110,90 92,90 88,69" fill={padFill} stroke={strokeMain} strokeWidth="2" />
            <circle cx="31" cy="69" r="3" fill={accent} />
          </g>
          <g transform="translate(106, 48)">
            <rect x="34" y="64" width="64" height="10" rx="3" fill={strokeMain} />
            <polygon points="22,48 40,48 44,69 40,90 22,90 18,69" fill={padFill} stroke={cyan} strokeWidth="2" />
            <polygon points="92,48 110,48 114,69 110,90 92,90 88,69" fill={padFill} stroke={cyan} strokeWidth="2" />
            <circle cx="101" cy="69" r="3" fill={accent} />
          </g>
        </svg>
      );

    case 'adjustable_dumbbell':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Adjustable Dumbbell Set illustration">
          <rect x="46" y="132" width="148" height="14" rx="4" fill={fillDark} stroke={strokeSteel} strokeWidth="2" />
          <rect x="86" y="84" width="68" height="12" rx="3" fill={strokeMain} />
          {[54, 64, 74].map((x) => (
            <rect key={x} x={x} y="56" width="8" height="68" rx="2" fill={padFill} stroke={strokeMain} strokeWidth="1.8" />
          ))}
          {[158, 168, 178].map((x) => (
            <rect key={x} x={x} y="56" width="8" height="68" rx="2" fill={padFill} stroke={strokeMain} strokeWidth="1.8" />
          ))}
          <rect x="80" y="66" width="8" height="48" rx="2" fill={accent} />
          <rect x="152" y="66" width="8" height="48" rx="2" fill={accent} />
          <circle cx="120" cy="90" r="3" fill={cyan} />
        </svg>
      );

    case 'weight_plate_set':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Olympic Weight Plate Set illustration">
          <circle cx="88" cy="92" r="52" fill={padFill} stroke={strokeMain} strokeWidth="2.5" />
          <circle cx="88" cy="92" r="36" fill="none" stroke={strokeSteel} strokeWidth="1.5" />
          <circle cx="88" cy="92" r="11" fill="#10141C" stroke={accent} strokeWidth="2.5" />
          <circle cx="152" cy="100" r="42" fill={fillDark} stroke={cyan} strokeWidth="2.5" />
          <circle cx="152" cy="100" r="9" fill="#10141C" stroke={strokeMain} strokeWidth="2" />
          <circle cx="182" cy="112" r="28" fill={padFill} stroke={strokeMain} strokeWidth="2" />
          <circle cx="182" cy="112" r="6" fill="#10141C" stroke={accent} strokeWidth="2" />
        </svg>
      );

    case 'flat_bench':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Flat Utility Bench illustration">
          <rect x="44" y="72" width="152" height="18" rx="4" fill={padFill} stroke={strokeMain} strokeWidth="2.5" />
          <rect x="64" y="90" width="10" height="44" fill={fillDark} stroke={strokeSteel} strokeWidth="2" />
          <rect x="166" y="90" width="10" height="44" fill={fillDark} stroke={strokeSteel} strokeWidth="2" />
          <rect x="52" y="132" width="34" height="7" rx="2" fill={strokeMain} />
          <rect x="154" y="132" width="34" height="7" rx="2" fill={strokeMain} />
          <line x1="74" y1="112" x2="166" y2="112" stroke={cyan} strokeWidth="2.5" />
          <circle cx="188" cy="135" r="4" fill={accent} />
        </svg>
      );

    case 'incline_bench':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Adjustable Incline Bench illustration">
          <rect x="46" y="134" width="148" height="8" rx="3" fill={strokeSteel} />
          <line x1="72" y1="134" x2="108" y2="102" stroke={strokeMain} strokeWidth="4" />
          <line x1="164" y1="134" x2="128" y2="102" stroke={strokeMain} strokeWidth="4" />
          <path d="M52 104 L112 104" stroke={padFill} strokeWidth="14" strokeLinecap="round" />
          <path d="M52 104 L112 104" stroke={strokeMain} strokeWidth="2" strokeLinecap="round" />
          <path d="M120 100 L176 46" stroke={padFill} strokeWidth="16" strokeLinecap="round" />
          <path d="M120 100 L176 46" stroke={cyan} strokeWidth="2" strokeLinecap="round" />
          <line x1="148" y1="74" x2="164" y2="134" stroke={accent} strokeWidth="2.5" />
        </svg>
      );

    case 'power_rack':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Power Rack Squat Stand illustration">
          <rect x="52" y="148" width="136" height="8" rx="2" fill={strokeSteel} />
          <rect x="64" y="26" width="8" height="122" fill={fillDark} stroke={strokeMain} strokeWidth="2" />
          <rect x="168" y="26" width="8" height="122" fill={fillDark} stroke={strokeMain} strokeWidth="2" />
          <rect x="92" y="34" width="7" height="114" fill={fillDark} stroke={strokeSteel} strokeWidth="1.5" />
          <rect x="142" y="34" width="7" height="114" fill={fillDark} stroke={strokeSteel} strokeWidth="1.5" />
          <line x1="64" y1="30" x2="176" y2="30" stroke={cyan} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="42" y1="68" x2="198" y2="68" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="68" y1="104" x2="96" y2="104" stroke={strokeMain} strokeWidth="3" />
          <line x1="145" y1="104" x2="172" y2="104" stroke={strokeMain} strokeWidth="3" />
          <rect x="44" y="54" width="8" height="28" rx="2" fill={padFill} stroke={strokeMain} strokeWidth="1.5" />
          <rect x="188" y="54" width="8" height="28" rx="2" fill={padFill} stroke={strokeMain} strokeWidth="1.5" />
        </svg>
      );

    case 'cable_crossover':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Cable Crossover Machine illustration">
          <rect x="36" y="26" width="168" height="8" rx="2" fill={strokeMain} />
          <rect x="40" y="34" width="10" height="118" fill={fillDark} stroke={strokeMain} strokeWidth="2" />
          <rect x="190" y="34" width="10" height="118" fill={fillDark} stroke={strokeMain} strokeWidth="2" />
          <rect x="54" y="58" width="22" height="88" fill="#18202E" stroke={strokeSteel} strokeWidth="1.5" />
          <rect x="164" y="58" width="22" height="88" fill="#18202E" stroke={strokeSteel} strokeWidth="1.5" />
          <circle cx="54" cy="40" r="5" fill={accent} />
          <circle cx="186" cy="40" r="5" fill={accent} />
          <line x1="54" y1="45" x2="88" y2="96" stroke={cyan} strokeWidth="1.8" strokeDasharray="3 2" />
          <line x1="186" y1="45" x2="152" y2="96" stroke={cyan} strokeWidth="1.8" strokeDasharray="3 2" />
          <rect x="34" y="150" width="172" height="6" rx="2" fill={strokeSteel} />
        </svg>
      );

    case 'lat_pulldown':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Lat Pulldown Seated Row Machine illustration">
          <rect x="50" y="148" width="140" height="7" rx="2" fill={strokeSteel} />
          <rect x="132" y="28" width="10" height="120" fill={fillDark} stroke={strokeMain} strokeWidth="2" />
          <rect x="150" y="42" width="28" height="96" fill="#18202E" stroke={strokeSteel} strokeWidth="1.5" />
          <path d="M137 28 L88 28 L88 46" fill="none" stroke={strokeMain} strokeWidth="4" />
          <line x1="66" y1="54" x2="110" y2="54" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="88" y1="46" x2="88" y2="54" stroke={cyan} strokeWidth="2" />
          <rect x="70" y="114" width="38" height="12" rx="3" fill={padFill} stroke={strokeMain} strokeWidth="2" />
          <rect x="78" y="96" width="22" height="8" rx="3" fill={padFill} stroke={cyan} strokeWidth="1.5" />
        </svg>
      );

    case 'leg_press':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Leg Press Machine illustration">
          <rect x="40" y="146" width="160" height="8" rx="2" fill={strokeSteel} />
          <line x1="68" y1="146" x2="168" y2="48" stroke={strokeMain} strokeWidth="4" />
          <line x1="88" y1="146" x2="184" y2="52" stroke={strokeSteel} strokeWidth="3" />
          <rect x="148" y="38" width="14" height="44" rx="2" transform="rotate(-35 155 60)" fill={padFill} stroke={accent} strokeWidth="2.5" />
          <path d="M58 124 L84 124 L68 96" fill="none" stroke={cyan} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="146" cy="96" r="14" fill={fillDark} stroke={strokeMain} strokeWidth="2" />
        </svg>
      );

    case 'leg_extension_curl':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Leg Extension Curl Combo illustration">
          <rect x="48" y="146" width="144" height="7" rx="2" fill={strokeSteel} />
          <rect x="144" y="42" width="34" height="104" fill="#18202E" stroke={strokeMain} strokeWidth="2" />
          <path d="M68 62 L76 106 L118 106" fill="none" stroke={padFill} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M68 62 L76 106 L118 106" fill="none" stroke={strokeMain} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="116" cy="106" r="7" fill={fillDark} stroke={accent} strokeWidth="2.5" />
          <line x1="116" y1="106" x2="96" y2="140" stroke={cyan} strokeWidth="3.5" strokeLinecap="round" />
          <rect x="82" y="132" width="22" height="10" rx="4" fill={padFill} stroke={accent} strokeWidth="2" />
        </svg>
      );

    case 'treadmill':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Motorised Treadmill illustration">
          <path d="M44 134 L182 142 L192 128 L52 120 Z" fill={padFill} stroke={strokeMain} strokeWidth="2.5" />
          <path d="M168 128 L152 44 L172 44 L188 128" fill="none" stroke={strokeMain} strokeWidth="4" strokeLinejoin="round" />
          <rect x="132" y="34" width="48" height="22" rx="4" fill={fillDark} stroke={cyan} strokeWidth="2" />
          <line x1="142" y1="45" x2="168" y2="45" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <line x1="72" y1="128" x2="148" y2="133" stroke={cyan} strokeWidth="2" strokeDasharray="8 6" />
        </svg>
      );

    case 'spin_bike':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Spin Exercise Bike illustration">
          <rect x="52" y="142" width="136" height="7" rx="3" fill={strokeSteel} />
          <circle cx="156" cy="112" r="28" fill={fillDark} stroke={strokeMain} strokeWidth="3" />
          <circle cx="156" cy="112" r="14" fill="none" stroke={cyan} strokeWidth="2" />
          <path d="M74 142 L94 74 L144 96 L156 112" fill="none" stroke={strokeMain} strokeWidth="4" strokeLinejoin="round" />
          <line x1="88" y1="92" x2="78" y2="58" stroke={strokeMain} strokeWidth="4" />
          <rect x="66" y="54" width="24" height="8" rx="3" fill={padFill} stroke={accent} strokeWidth="2" />
          <path d="M138 92 L152 48 L170 46" fill="none" stroke={strokeMain} strokeWidth="4" strokeLinecap="round" />
          <circle cx="108" cy="116" r="10" fill={fillDark} stroke={accent} strokeWidth="2" />
        </svg>
      );

    case 'kettlebell_12kg':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Kettlebell 12 kg illustration">
          <path
            d="M90 74 C90 42, 150 42, 150 74"
            fill="none"
            stroke={strokeMain}
            strokeWidth="10"
            strokeLinecap="round"
          />
          <circle cx="120" cy="108" r="42" fill={padFill} stroke={strokeMain} strokeWidth="2.5" />
          <rect x="94" y="144" width="52" height="6" rx="2" fill={strokeSteel} />
          <text
            x="120"
            y="114"
            textAnchor="middle"
            fill={accent}
            fontSize="16"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            12 KG
          </text>
        </svg>
      );

    case 'resistance_bands':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Resistance Band Set illustration">
          <ellipse cx="92" cy="90" rx="38" ry="52" fill="none" stroke={accent} strokeWidth="6" />
          <ellipse cx="114" cy="90" rx="38" ry="52" fill="none" stroke={cyan} strokeWidth="5" />
          <ellipse cx="136" cy="90" rx="38" ry="52" fill="none" stroke={strokeMain} strokeWidth="4" />
          <ellipse cx="156" cy="90" rx="36" ry="48" fill="none" stroke={strokeSteel} strokeWidth="3.5" />
        </svg>
      );

    case 'skipping_rope':
      return (
        <svg viewBox="0 0 240 180" className="h-full w-full max-h-44" role="img" aria-label="Adjustable Skipping Rope illustration">
          <path
            d="M72 72 C52 146, 188 146, 168 72"
            fill="none"
            stroke={cyan}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <rect x="66" y="42" width="12" height="36" rx="4" fill={padFill} stroke={accent} strokeWidth="2" />
          <rect x="162" y="42" width="12" height="36" rx="4" fill={padFill} stroke={accent} strokeWidth="2" />
          <line x1="66" y1="52" x2="78" y2="52" stroke={strokeMain} strokeWidth="2" />
          <line x1="162" y1="52" x2="174" y2="52" stroke={strokeMain} strokeWidth="2" />
        </svg>
      );

    default:
      return (
        <div className="flex flex-col items-center justify-center gap-2 text-[#A5AFBD]">
          <Dumbbell className="h-14 w-14 text-[#27E0D0]" strokeWidth={1.5} />
          <span className="font-mono text-xs">{sku}</span>
        </div>
      );
  }
};
