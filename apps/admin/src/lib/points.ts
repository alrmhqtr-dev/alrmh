/** The thobe points rule from Fees & rules: by cloth length. */
export type PointsRule = { thobe_long: number; thobe_short: number; thobe_long_from_m: number };
export const thobePoints = (metres: number | string | null | undefined, r?: PointsRule | null) =>
  !r ? 0 : Number(metres || 0) >= r.thobe_long_from_m ? r.thobe_long : r.thobe_short;
