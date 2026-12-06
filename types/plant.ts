/** DeepSeek থেকে প্রাপ্ত যত্ন নির্দেশিকা (সব লেখা বাংলায়)। */
export interface CareGuide {
  sunlightBn: string;
  wateringBn: string;
  wateringIntervalDays: number;
  soilBn: string;
  toxicityBn: string;
}

/** DeepSeek ভিশন মডেলের কাঠামোবদ্ধ JSON উত্তর। */
export interface PlantIdentification {
  isPlant: boolean;
  commonNameBn: string;
  scientificName: string;
  /** বাংলা অঙ্কে শতাংশ, যেমন "৯৫%" */
  confidence: string;
  descriptionBn: string;
  /** কাটা ফুল (ভাসে রাখা) হলে true; টব বা বাগানের গাছ হলে false। */
  isCutFlower?: boolean;
  careGuide: CareGuide;
}

/** ডাটাবেসে সংরক্ষিত গাছ। */
export interface SavedPlant {
  id: number;
  nickname: string;
  commonNameBn: string;
  scientificName: string;
  confidence: string;
  descriptionBn: string;
  sunlightBn: string;
  wateringBn: string;
  wateringIntervalDays: number;
  soilBn: string;
  toxicityBn: string;
  imageUri: string;
  createdAt: number;
  lastWateredAt: number | null;
  reminderEnabled: boolean;
  notificationId: string | null;
  /** কাটা ফুল (ভাসে রাখা) — পানি বদলানোর বিরতি সর্বোচ্চ ২ দিন। */
  isCutFlower: boolean;
}

export interface WateringLog {
  id: number;
  plantId: number;
  wateredAt: number;
}

export type HealthStatus = 'healthy' | 'thirsty' | 'needsCare';
