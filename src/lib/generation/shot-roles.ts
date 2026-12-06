export const SHOT_ROLES = [
  "hero_feature",
  "differentiator",
  "another_feature",
] as const;

export type ShotRole = (typeof SHOT_ROLES)[number];

export const SET_SIZE = SHOT_ROLES.length + 1;
