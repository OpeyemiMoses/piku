import { DEST_THEME } from '../../features/stage/models.constants.ts';

export interface CompanionPhotoRecord {
  id: string;
  companion_id?: string;
  source: 'player_camera' | 'player_photobooth' | 'discovery' | 'autonomous_solo' | 'autonomous_friend' | string;
  destination_id: string;
  caption: string;
  friend_name?: string | null;
  friend_species?: string | null;
  image_data_url?: string | null;
  diary_entry_id?: string | null;
  hung_on_wall?: boolean;
  created_at: string;
}

const SPECIES_EMOJI: Record<string, string> = {
  easter_bunny: '🐰',
  mythical_unicorn: '🦄',
  dragon_lava: '🐉',
  diamond_fox: '🦊',
  galaxy_cat: '🐱',
  cloud_pup: '🐶',
  elf_fawn: '🦌',
  yeti_snow: '❄️',
  moss_bear: '🐻',
  ocean_otter: '🦦',
  honey_panda: '🐼',
  ancient_griffin: '🦉',
};

const BIOME_GRADIENTS: Record<string, [string, string, string]> = {
  park: ['#7BD5FF', '#B7F0B1', '#69BA63'],
  forest: ['#549184', '#7DC48F', '#396B4A'],
  beach: ['#4FC4FF', '#92E8F0', '#F5D699'],
  cafe: ['#F7B977', '#F4D8B3', '#C98A56'],
  city: ['#7066B8', '#E597B4', '#F4C67A'],
  arcade: ['#3C2E7C', '#8948B8', '#52B4E8'],
  marketplace: ['#8BC8F5', '#F7DCA1', '#D69963'],
  observatory: ['#1F2958', '#4F4B9B', '#2E3A6E'],
  home: ['#F7E4C3', '#EAD1AA', '#C79662'],
};

const generatedCache = new Map<string, string>();

/**
 * Generates a rich storybook Polaroid canvas image (data URL) for any photo record.
 * - Player-captured WebGL snapshots return their real PNG directly.
 * - Autonomous pet photos (solo or with a friend met while away) render a cozy illustrated Polaroid!
 */
export function getStorybookPhotoUrl(
  photo: CompanionPhotoRecord,
  companionName: string,
  companionSpeciesSlug: string,
): string {
  if (
    photo.image_data_url &&
    (photo.image_data_url.startsWith('data:image/') || photo.image_data_url.startsWith('/'))
  ) {
    return photo.image_data_url;
  }
  const cacheKey = `${photo.id}|${companionName}|${companionSpeciesSlug}|${photo.friend_name ?? ''}`;
  const cached = generatedCache.get(cacheKey);
  if (cached) return cached;

  const w = 520;
  const h = 390;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const destId = photo.destination_id || 'park';
  const destInfo = DEST_THEME[destId] ?? DEST_THEME.park;
  const [skyTop, skyMid, groundCol] = BIOME_GRADIENTS[destId] ?? BIOME_GRADIENTS.park;

  // Scenic hand-painted sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, skyTop);
  grad.addColorStop(0.58, skyMid);
  grad.addColorStop(1, groundCol);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit clouds / glowing sun halo
  ctx.save();
  const sunG = ctx.createRadialGradient(w * 0.78, h * 0.22, 8, w * 0.78, h * 0.22, 95);
  sunG.addColorStop(0, 'rgba(255, 252, 224, 0.95)');
  sunG.addColorStop(0.5, 'rgba(255, 232, 168, 0.35)');
  sunG.addColorStop(1, 'rgba(255, 232, 168, 0)');
  ctx.fillStyle = sunG;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Rolling storybook hills
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(w * 0.22, h * 0.24, 64, 24, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.32, h * 0.21, 46, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = groundCol;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  ctx.quadraticCurveTo(w * 0.28, h * 0.56, w * 0.54, h * 0.66);
  ctx.quadraticCurveTo(w * 0.80, h * 0.74, w, h * 0.60);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Subtle decorative biome silhouettes (trees, waves, lanterns)
  ctx.fillStyle = 'rgba(32, 54, 40, 0.16)';
  for (let i = 0; i < 4; i++) {
    const tx = 44 + i * 145;
    const ty = h * 0.62 + (i % 2) * 14;
    ctx.beginPath();
    ctx.arc(tx, ty - 28, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Companion portrait medallion(s) - solo OR together with a friend met while away!
  const hasFriend = Boolean(photo.friend_name);
  const myEmoji = SPECIES_EMOJI[companionSpeciesSlug] ?? '🐾';
  const friendEmoji = photo.friend_species ? (SPECIES_EMOJI[photo.friend_species] ?? '🐾') : '🐱';

  const drawPortrait = (cx: number, cy: number, emoji: string, name: string, ringColor: string) => {
    ctx.save();
    ctx.shadowColor = 'rgba(20, 16, 12, 0.22)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 5;
    ctx.strokeStyle = ringColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '56px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, cx, cy + 4);

    // Cute name ribbon
    ctx.fillStyle = 'rgba(20, 18, 24, 0.82)';
    const pillW = Math.max(82, name.length * 10 + 24);
    ctx.beginPath();
    ctx.roundRect(cx - pillW / 2, cy + 44, pillW, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(name, cx, cy + 56);
  };

  if (hasFriend) {
    drawPortrait(w * 0.36, h * 0.49, myEmoji, companionName, '#FF9EBB');
    drawPortrait(w * 0.64, h * 0.49, friendEmoji, photo.friend_name ?? 'Friend', '#FFD166');
    // Floating heart between besties!
    ctx.font = '32px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💖', w * 0.5, h * 0.34);
  } else {
    drawPortrait(w * 0.5, h * 0.48, myEmoji, companionName, '#FFD166');
    ctx.font = '28px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨', w * 0.32, h * 0.35);
    ctx.fillText(destInfo.emoji, w * 0.68, h * 0.35);
  }

  // Top-left stamp pill
  const stampText = `${destInfo.emoji} ${destInfo.label}`;
  ctx.fillStyle = 'rgba(255, 253, 246, 0.90)';
  ctx.beginPath();
  ctx.roundRect(18, 16, Math.max(145, stampText.length * 8.6 + 24), 30, 15);
  ctx.fill();
  ctx.fillStyle = '#241F1A';
  ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(stampText, 30, 31);

  // Subtle sparkles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const [sx, sy, sr] of [
    [72, 110, 4],
    [452, 134, 5],
    [412, 260, 4],
    [96, 286, 3.5],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom warm caption bar
  ctx.fillStyle = 'rgba(255, 252, 244, 0.94)';
  ctx.fillRect(0, h - 54, w, 54);
  ctx.fillStyle = '#2B231C';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cap = photo.caption.length > 52 ? `${photo.caption.slice(0, 49)}...` : photo.caption;
  ctx.fillText(cap, w / 2, h - 27);

  const url = canvas.toDataURL('image/png');
  generatedCache.set(cacheKey, url);
  return url;
}

/**
 * Draws any photo record into a warm framed canvas ready for a 3D wall picture frame texture in Three.js!
 */
export function drawPhotoIntoWallFrameCanvas(
  photo: CompanionPhotoRecord,
  companionName: string,
  companionSpeciesSlug: string,
  onReady: (canvas: HTMLCanvasElement) => void,
): void {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FAF5E8';
  ctx.fillRect(0, 0, 512, 384);

  const srcUrl = getStorybookPhotoUrl(photo, companionName, companionSpeciesSlug);
  const img = new Image();
  img.onload = () => {
    // Cream Polaroid mat around the inner photograph (aspect-preserving center cover crop)
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, 512, 384);
    const dstX = 18;
    const dstY = 16;
    const dstW = 476;
    const dstH = 310;
    const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const dstRatio = dstW / dstH;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio;
      sx = (img.naturalWidth - sw) * 0.5;
    } else {
      sh = img.naturalWidth / dstRatio;
      sy = (img.naturalHeight - sh) * 0.42;
    }
    ctx.drawImage(img, sx, sy, sw, sh, dstX, dstY, dstW, dstH);
    ctx.fillStyle = '#3B2F23';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortCap = photo.caption.length > 44 ? `${photo.caption.slice(0, 41)}...` : photo.caption;
    ctx.fillText(shortCap, 256, 354);
    onReady(c);
  };
  img.src = srcUrl;
}
