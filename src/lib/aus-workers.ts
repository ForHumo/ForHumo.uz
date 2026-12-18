// AUS Realtor — xodim kartasi (Humo ID'dan quriladi; AusUser'da ism/rasm takror saqlanmaydi).

export interface WorkerProfileLite {
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  image: string | null;
}

export interface WorkerCard {
  uid: string;
  username: string;
  displayName: string;
  image: string | null;
  humoId: string;
  role: string;
}

/**
 * Xodim kartasi: ism/rasm Humo ID profilidan. Profil topilmasa yoki ism bo'sh bo'lsa
 * fallback zanjiri: UserProfile.name → "firstName lastName" → "@username".
 */
export function buildWorkerCard(
  user: { id: string; username: string; role: string; humoId: string },
  profile: WorkerProfileLite | null,
): WorkerCard {
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
  const displayName = profile?.name || fullName || "@" + user.username;
  return {
    uid: user.id,
    username: user.username,
    displayName,
    image: profile?.image ?? null,
    humoId: user.humoId,
    role: user.role,
  };
}
