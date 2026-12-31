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

const VALID_SPECIES_SLUGS = new Set([
  'easter_bunny',
  'mythical_unicorn',
  'dragon_lava',
  'diamond_fox',
  'galaxy_cat',
  'cloud_pup',
  'elf_fawn',
  'yeti_snow',
  'moss_bear',
  'ocean_otter',
  'honey_panda',
  'ancient_griffin',
]);

/**
 * Returns the real photograph URL for any companion photo record.
 * - Real 3D snapshots (camera, photo booth, or captured autonomous 3D outing snapshots) return their stored image directly.
 * - While an autonomous 3D snapshot is still being rendered on first load, falls back cleanly to the companion's real rendered 3D portrait (zero cartoon emojis).
 */
export function getStorybookPhotoUrl(
  photo: CompanionPhotoRecord,
  _companionName: string,
  companionSpeciesSlug: string,
): string {
  if (
    photo.image_data_url &&
    (photo.image_data_url.startsWith('data:image/') || photo.image_data_url.startsWith('/'))
  ) {
    return photo.image_data_url;
  }
  const safeSlug = VALID_SPECIES_SLUGS.has(companionSpeciesSlug) ? companionSpeciesSlug : 'easter_bunny';
  return `/pet-avatars/${safeSlug}.png`;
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
