/**
 * Single source of truth for nationwide delivery time estimates, matching the FAQ:
 * Inside Dhaka 24-48h, outside Dhaka 24-72h.
 */

export const DELIVERY_TIME_DHAKA_BN = "২৪–৪৮ ঘণ্টা";
export const DELIVERY_TIME_OUTSIDE_BN = "২৪–৭২ ঘণ্টা";

export const DELIVERY_TIME_DHAKA_EN = "24–48 hours";
export const DELIVERY_TIME_OUTSIDE_EN = "24–72 hours";

export const DELIVERY_ETA_SHORT_BN = `ঢাকায় ${DELIVERY_TIME_DHAKA_BN}, বাইরে ${DELIVERY_TIME_OUTSIDE_BN}`;
export const DELIVERY_ETA_SHORT_EN = "Dhaka 24–48h, outside Dhaka 24–72h";

export const DELIVERY_ETA_SENTENCE_BN = `ঢাকার ভেতরে সাধারণত ${DELIVERY_TIME_DHAKA_BN} এবং ঢাকার বাইরে ${DELIVERY_TIME_OUTSIDE_BN}র মধ্যে ডেলিভারি হয়।`;
export const DELIVERY_ETA_SENTENCE_EN = `Inside Dhaka deliveries typically arrive within ${DELIVERY_TIME_DHAKA_EN}, and outside Dhaka within ${DELIVERY_TIME_OUTSIDE_EN}.`;
