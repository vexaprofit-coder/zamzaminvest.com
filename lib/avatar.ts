/**
 * Zamzam Invest — preset avatars (2026-12-04, Task F).
 *
 * Local SVG assets only, under public/avatars/. A user picks one preset;
 * the choice is stored as `avatar` (preset id) on users/{uid}. Picking a
 * preset CLEARS any photo (doc fields + Auth profile, see
 * components/avatar-picker.tsx), and uploading a photo afterwards wins
 * again — the last explicit choice is what shows.
 */

export type AvatarGender = "male" | "female"

export interface PresetAvatar {
  id: string
  gender: AvatarGender
  /** i18n key under t.user, e.g. "avatarKing". */
  nameKey: string
  src: string
}

export const PRESET_AVATARS: PresetAvatar[] = [
  { id: "king", gender: "male", nameKey: "avatarKing", src: "/avatars/king.svg" },
  { id: "joker", gender: "male", nameKey: "avatarJoker", src: "/avatars/joker.svg" },
  { id: "hunter", gender: "male", nameKey: "avatarHunter", src: "/avatars/hunter.svg" },
  { id: "warrior", gender: "male", nameKey: "avatarWarrior", src: "/avatars/warrior.svg" },
  { id: "queen", gender: "female", nameKey: "avatarQueen", src: "/avatars/queen.svg" },
  { id: "princess", gender: "female", nameKey: "avatarPrincess", src: "/avatars/princess.svg" },
  { id: "ninja", gender: "female", nameKey: "avatarNinja", src: "/avatars/ninja.svg" },
  { id: "explorer", gender: "female", nameKey: "avatarExplorer", src: "/avatars/explorer.svg" },
]

export const getPresetAvatarSrc = (id: string | null | undefined): string | null => {
  if (!id) return null
  return PRESET_AVATARS.find((a) => a.id === id)?.src ?? null
}

/**
 * Display resolution order: uploaded photo first, then the chosen preset
 * avatar, then "" (callers fall back to initials). Returns "" when neither
 * is set so <AvatarImage src=""> still renders the fallback.
 */
export const resolveAvatarSrc = (
  photoURL: string | null | undefined,
  avatar: string | null | undefined,
): string => photoURL || getPresetAvatarSrc(avatar) || ""

/**
 * Effective photoURL for the signed-in user object. The doc photo wins
 * (uploaded photo, or the Gmail photo copied at Google signup). But once
 * a preset avatar is chosen the doc photo is cleared, and the Firebase
 * Auth profile can still carry the Gmail photo (Google sign-in restores
 * it) — that leftover must NOT override the chosen avatar, so the Auth
 * fallback is skipped when a preset is set. Without a preset, the Auth
 * photo remains the fallback for users whose doc has no photo yet.
 */
export const resolveUserPhotoURL = (
  userData: { photoURL?: unknown; profilePicture?: unknown; avatar?: unknown } | null | undefined,
  firebasePhotoURL: string | null | undefined,
): string | null => {
  const docPhoto =
    (typeof userData?.photoURL === "string" && userData.photoURL) ||
    (typeof userData?.profilePicture === "string" && userData.profilePicture) ||
    null
  if (docPhoto) return docPhoto
  if (getPresetAvatarSrc(typeof userData?.avatar === "string" ? userData.avatar : null)) return null
  return firebasePhotoURL || null
}
