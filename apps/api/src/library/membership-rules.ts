import {
  LATE_FEE_DAILY_BY_TYPE,
  LEVEL_PRICE_ADJUSTMENT,
  LOAN_LIMIT_BY_LEVEL,
  MaterialType,
  MembershipLevel,
  RENEWAL_LIMIT_BY_LEVEL,
  SHIPMENT_FEE_BY_LEVEL,
  getLoanDays,
} from '../loans/loan-policies';

export type LevelRules = {
  level: MembershipLevel;
  loanLimit: number;
  renewalLimit: number;
  bookDays: number;
  priceAdjustment: number;
  shipmentFee: number;
  lateFeeDailyBook: number;
};

export function rulesForLevel(level: MembershipLevel): LevelRules {
  return {
    level,
    loanLimit: LOAN_LIMIT_BY_LEVEL[level],
    renewalLimit: RENEWAL_LIMIT_BY_LEVEL[level],
    bookDays: getLoanDays(MaterialType.LIBRO, level),
    priceAdjustment: LEVEL_PRICE_ADJUSTMENT[level],
    shipmentFee: SHIPMENT_FEE_BY_LEVEL[level],
    lateFeeDailyBook: LATE_FEE_DAILY_BY_TYPE[MaterialType.LIBRO],
  };
}

export function allLevelRules(): LevelRules[] {
  return [
    rulesForLevel(MembershipLevel.BRONCE),
    rulesForLevel(MembershipLevel.PLATA),
    rulesForLevel(MembershipLevel.ORO),
  ];
}
