/**
 * @fileoverview Customizable Singapore Eco Mascot SVG Avatar Component.
 *
 * Renders joyful, high-contrast illustrated Singapore characters designed to delight young
 * children while remaining immediately recognizable and warm for seniors:
 * - **6 Singapore Mascots**: Merlion Cub, Bishan Otter, Eco Hornbill, Eco Kid, Steady Uncle,
 *   and Cheerful Auntie.
 * - **6 Joyful Background Themes**: Garden Mint, Sunny Gold, Marina Sky, Orchid Pink, Pandan
 *   Teal, and Sunset Coral.
 * - **6 Playful Accessories**: None, Eco Cap, Sun Hat, Star Shades, Orchid Crown, and Hero Scarf.
 *
 * Use Cases:
 * - Shown in the Top Navigation Bar, Profile Avatar Studio, Singapore Local Rankings podium &
 *   list rows, and the 3D Walk-to-Recycle Explorer portrait badge.
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type { AvatarAccessoryId, AvatarBgId, AvatarMascotId } from '../types/bcrs.ts';

interface EcoAvatarProps {
  avatarId: AvatarMascotId;
  avatarBg: AvatarBgId;
  avatarAccessory: AvatarAccessoryId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<EcoAvatarProps['size']>, string> = {
  xs: 'h-9 w-9',
  sm: 'h-11 w-11',
  md: 'h-14 w-14',
  lg: 'h-20 w-20',
  xl: 'h-28 w-28',
};

/**
 * Renders the user's customized Singapore eco mascot SVG avatar with selected background colour
 * and playful headwear/accessory overlay.
 *
 * @param props - Mascot ID, background palette ID, accessory ID, and display size.
 * @returns Accessible circular SVG avatar badge.
 */
export function EcoAvatar({
  avatarId,
  avatarBg,
  avatarAccessory,
  size = 'md',
  className = '',
}: EcoAvatarProps) {
  const bgOption =
    APP_CONFIG.profile.avatarBackgrounds.find((b) => b.id === avatarBg) ??
    APP_CONFIG.profile.avatarBackgrounds[0];

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 shadow-sm ${SIZE_CLASSES[size]} ${className}`}
      style={{
        backgroundColor: bgOption.fillHex,
        borderColor: bgOption.ringHex,
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        {/* Soft sunlit backdrop glow */}
        <circle cx="50" cy="54" r="38" fill="#FFFFFF" opacity="0.45" />

        {/* Optional Hero Scarf/Cape behind shoulders */}
        {avatarAccessory === 'hero_cape' && (
          <g>
            <path d="M18 92 Q50 70 82 92 L86 100 L14 100 Z" fill="#059669" />
            <path d="M28 77 Q50 86 72 77 L68 85 Q50 93 32 85 Z" fill="#10B981" />
            <circle cx="50" cy="83" r="4" fill="#FBBF24" />
          </g>
        )}

        {/* Character Mascot Body & Head */}
        {avatarId === 'merlion' && (
          <g>
            {/* Golden fluffy Merlion mane */}
            <circle cx="50" cy="50" r="30" fill="#F59E0B" />
            <circle cx="28" cy="40" r="10" fill="#FBBF24" />
            <circle cx="72" cy="40" r="10" fill="#FBBF24" />
            <circle cx="26" cy="57" r="10" fill="#F59E0B" />
            <circle cx="74" cy="57" r="10" fill="#F59E0B" />
            <circle cx="38" cy="27" r="9" fill="#FBBF24" />
            <circle cx="62" cy="27" r="9" fill="#FBBF24" />
            {/* Cute ears */}
            <circle cx="32" cy="30" r="6" fill="#FDE68A" />
            <circle cx="68" cy="30" r="6" fill="#FDE68A" />
            {/* Aqua wave shoulders */}
            <path d="M24 96 C26 78, 74 78, 76 96 Z" fill="#0EA5E9" />
            {/* Cream face */}
            <circle cx="50" cy="52" r="21" fill="#FFFBEB" />
            {/* Happy eyes & rosy cheeks */}
            <circle cx="42" cy="49" r="3.2" fill="#0F172A" />
            <circle cx="58" cy="49" r="3.2" fill="#0F172A" />
            <circle cx="43" cy="48" r="1.1" fill="#FFFFFF" />
            <circle cx="59" cy="48" r="1.1" fill="#FFFFFF" />
            <circle cx="36" cy="56" r="4" fill="#FDA4AF" opacity="0.65" />
            <circle cx="64" cy="56" r="4" fill="#FDA4AF" opacity="0.65" />
            {/* Nose & smile */}
            <ellipse cx="50" cy="55" rx="4.2" ry="3" fill="#B45309" />
            <path
              d="M44 61 Q50 67 56 61"
              fill="none"
              stroke="#78350F"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatarId === 'otter' && (
          <g>
            {/* Shoulders */}
            <path d="M22 96 C24 76, 76 76, 78 96 Z" fill="#92400E" />
            <path d="M35 96 C38 82, 62 82, 65 96 Z" fill="#FEF3C7" />
            {/* Cute round otter ears */}
            <circle cx="29" cy="36" r="7.5" fill="#78350F" />
            <circle cx="71" cy="36" r="7.5" fill="#78350F" />
            <circle cx="29" cy="36" r="4" fill="#FDE68A" />
            <circle cx="71" cy="36" r="4" fill="#FDE68A" />
            {/* Warm brown otter head */}
            <ellipse cx="50" cy="53" rx="25" ry="22" fill="#92400E" />
            {/* Cream snout & cheeks */}
            <ellipse cx="50" cy="60" rx="15" ry="11" fill="#FEF3C7" />
            {/* Eyes */}
            <circle cx="40" cy="48" r="3.4" fill="#0F172A" />
            <circle cx="60" cy="48" r="3.4" fill="#0F172A" />
            <circle cx="41" cy="47" r="1.2" fill="#FFFFFF" />
            <circle cx="61" cy="47" r="1.2" fill="#FFFFFF" />
            {/* Whiskers */}
            <line x1="25" y1="57" x2="36" y2="58" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="26" y1="62" x2="36" y2="61" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="75" y1="57" x2="64" y2="58" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="74" y1="62" x2="64" y2="61" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" />
            {/* Button nose & smile */}
            <ellipse cx="50" cy="56" rx="4.5" ry="3.2" fill="#1E293B" />
            <path
              d="M44 63 Q50 68 56 63"
              fill="none"
              stroke="#451A03"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatarId === 'hornbill' && (
          <g>
            {/* Winged body */}
            <path d="M22 96 C24 75, 76 75, 78 96 Z" fill="#1E293B" />
            <path d="M36 96 C39 81, 61 81, 64 96 Z" fill="#FFFFFF" />
            {/* Head */}
            <circle cx="47" cy="49" r="21" fill="#1E293B" />
            {/* White cheek patch */}
            <circle cx="46" cy="52" r="13" fill="#FFFFFF" />
            {/* Sunny yellow Hornbill casque & curved beak */}
            <path d="M56 37 Q74 34 79 47 Q72 49 58 47 Z" fill="#FBBF24" />
            <path d="M56 46 Q81 48 84 62 Q70 60 55 56 Z" fill="#F59E0B" />
            {/* Cheerful eye & rosy dot */}
            <circle cx="44" cy="48" r="3.4" fill="#0F172A" />
            <circle cx="45" cy="47" r="1.2" fill="#FFFFFF" />
            <circle cx="38" cy="55" r="3.5" fill="#FDA4AF" opacity="0.7" />
            <path
              d="M41 59 Q46 63 51 59"
              fill="none"
              stroke="#0F172A"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatarId === 'explorer' && (
          <g>
            {/* Eco T-shirt */}
            <path d="M20 96 C22 76, 78 76, 80 96 Z" fill="#059669" />
            <path d="M40 79 L50 88 L60 79" fill="none" stroke="#A7F3D0" strokeWidth="3.5" strokeLinecap="round" />
            {/* Neck & Kid head */}
            <rect x="44" y="68" width="12" height="10" rx="4" fill="#FDE0C2" />
            <circle cx="50" cy="50" r="22" fill="#FDE0C2" />
            {/* Playful hair */}
            <path d="M28 48 C28 28, 72 28, 72 48 C65 38, 37 38, 28 48 Z" fill="#334155" />
            {/* Eyes & big happy grin */}
            <circle cx="42" cy="51" r="3.2" fill="#0F172A" />
            <circle cx="58" cy="51" r="3.2" fill="#0F172A" />
            <circle cx="43" cy="50" r="1.1" fill="#FFFFFF" />
            <circle cx="59" cy="50" r="1.1" fill="#FFFFFF" />
            <circle cx="35" cy="57" r="3.8" fill="#FDA4AF" opacity="0.65" />
            <circle cx="65" cy="57" r="3.8" fill="#FDA4AF" opacity="0.65" />
            <path
              d="M42 60 Q50 68 58 60"
              fill="none"
              stroke="#9A3412"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatarId === 'ahgong' && (
          <g>
            {/* Crisp collared polo shirt */}
            <path d="M18 96 C22 76, 78 76, 82 96 Z" fill="#0F766E" />
            <path d="M39 77 L50 88 L61 77" fill="#FFFFFF" />
            {/* Neck & warm smiling Uncle face */}
            <rect x="44" y="68" width="12" height="10" rx="4" fill="#F5CFA8" />
            <circle cx="50" cy="50" r="22" fill="#F5CFA8" />
            {/* Neat silver hair */}
            <path d="M28 46 C29 29, 71 29, 72 46 C64 38, 36 38, 28 46 Z" fill="#CBD5E1" />
            {/* Friendly eyebrows & warm eyes */}
            <path d="M36 44 Q42 41 46 44" fill="none" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M54 44 Q58 41 64 44" fill="none" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="42" cy="50" r="2.9" fill="#0F172A" />
            <circle cx="58" cy="50" r="2.9" fill="#0F172A" />
            {/* Round glasses */}
            <circle cx="42" cy="50" r="6.5" fill="none" stroke="#334155" strokeWidth="1.8" />
            <circle cx="58" cy="50" r="6.5" fill="none" stroke="#334155" strokeWidth="1.8" />
            <line x1="48.5" y1="50" x2="51.5" y2="50" stroke="#334155" strokeWidth="1.8" />
            {/* Cheerful smile */}
            <path
              d="M42 61 Q50 67 58 61"
              fill="none"
              stroke="#7C2D12"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {avatarId === 'ahma' && (
          <g>
            {/* Silver hair bun on top */}
            <circle cx="50" cy="23" r="10" fill="#CBD5E1" />
            <circle cx="50" cy="23" r="10" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
            {/* Floral emerald blouse */}
            <path d="M18 96 C22 76, 78 76, 82 96 Z" fill="#EC4899" />
            <circle cx="38" cy="87" r="2.5" fill="#FDE68A" />
            <circle cx="62" cy="87" r="2.5" fill="#FDE68A" />
            <circle cx="50" cy="84" r="2.5" fill="#FFFFFF" />
            {/* Neck & warm Auntie face */}
            <rect x="44" y="68" width="12" height="10" rx="4" fill="#F8D8BA" />
            <circle cx="50" cy="51" r="22" fill="#F8D8BA" />
            {/* Soft silver bob */}
            <path d="M27 50 C27 29, 73 29, 73 50 C63 39, 37 39, 27 50 Z" fill="#E2E8F0" />
            {/* Happy squinting crescent eyes & rosy cheeks */}
            <path d="M38 50 Q42 46 46 50" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M54 50 Q58 46 62 50" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="36" cy="57" r="4" fill="#FDA4AF" opacity="0.75" />
            <circle cx="64" cy="57" r="4" fill="#FDA4AF" opacity="0.75" />
            {/* Warm smile */}
            <path
              d="M42 61 Q50 68 58 61"
              fill="none"
              stroke="#9D174D"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Accessory Overlay Layer */}
        {avatarAccessory === 'eco_cap' && (
          <g>
            <path d="M28 34 C31 18, 69 18, 72 34 Z" fill="#059669" />
            <path d="M24 34 Q52 29 82 35 Q68 39 24 34 Z" fill="#047857" />
            <circle cx="50" cy="26" r="4.5" fill="#ECFDF5" />
            <path d="M48 26 Q50 23 52 26 Q50 29 48 26 Z" fill="#059669" />
          </g>
        )}

        {avatarAccessory === 'sun_hat' && (
          <g>
            <ellipse cx="50" cy="32" rx="34" ry="7" fill="#FCD34D" stroke="#D97706" strokeWidth="1.5" />
            <path d="M32 31 C34 16, 66 16, 68 31 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="1.5" />
            <rect x="33" y="26" width="34" height="4.5" rx="2" fill="#059669" />
          </g>
        )}

        {avatarAccessory === 'star_glasses' && (
          <g>
            <rect x="31" y="43" width="17" height="12" rx="4" fill="#0F172A" stroke="#FBBF24" strokeWidth="2.2" />
            <rect x="52" y="43" width="17" height="12" rx="4" fill="#0F172A" stroke="#FBBF24" strokeWidth="2.2" />
            <line x1="48" y1="48" x2="52" y2="48" stroke="#FBBF24" strokeWidth="2.4" />
            <circle cx="36" cy="47" r="1.6" fill="#FDE68A" />
            <circle cx="57" cy="47" r="1.6" fill="#FDE68A" />
          </g>
        )}

        {avatarAccessory === 'flower_crown' && (
          <g>
            <path d="M30 33 Q50 25 70 33" fill="none" stroke="#15803D" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="36" cy="30" r="5" fill="#F472B6" />
            <circle cx="36" cy="30" r="2" fill="#FDE047" />
            <circle cx="50" cy="27" r="6" fill="#C084FC" />
            <circle cx="50" cy="27" r="2.2" fill="#FDE047" />
            <circle cx="64" cy="30" r="5" fill="#FB7185" />
            <circle cx="64" cy="30" r="2" fill="#FDE047" />
          </g>
        )}
      </svg>
    </div>
  );
}
