export interface UserProfile {
  uid: string;
  points: number;
  membershipType: 'none' | 'trial' | 'standard';
  membershipExpiry: string | null; // ISO DateTime string
  displayName: string;
  email: string;
  createdAt?: string;
}

export interface Skill {
  id: string;
  title: string;
  description: string;
  content: string; // prompt pattern, VBA/bash script or React hook
  price: number; // 1 to 10 points
  tags: string[];
  downloadCount: number;
  rating: number;
  ratingCount: number;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface DownloadRecord {
  id: string; // Format: userId_skillId
  userId: string;
  skillId: string;
  downloadedAt: string;
}

export interface Review {
  id: string;
  skillId: string;
  userId: string;
  userName: string;
  rating: number; // 1 to 5 stars
  comment: string;
  reply?: string; // Optional AI response feedback
  createdAt: string;
}

export interface RechargeRecord {
  id: string;
  userId: string;
  amount: number; // Real/simulated payment in yuan
  points: number; // Points added (1 yuan = 100 points)
  paymentMethod: 'alipay' | 'wechat';
  status: 'success' | 'pending';
  createdAt: string;
}

export interface ExchangeRecord {
  id: string;
  userId: string;
  itemId: string; // e.g. 'membership_trial', 'membership_standard', 'premium_pack', 'review_badge'
  itemName: string;
  pointsCost: number;
  createdAt: string;
}

// Store of exchange catalog items
export interface ExchangeItem {
  id: string;
  name: string;
  description: string;
  pointsCost: number;
  badge?: string;
  icon: string;
}
