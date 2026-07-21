// TypeScript types for GastroLog

export type VisibilityMode = 'public' | 'anonyme';
export type VisitStatus = 'en_attente' | 'valide' | 'rejete';
export type RewardStatus = 'attribue' | 'en_cours' | 'termine';

export interface Profile {
  id: string;
  pseudo: string;
  avatar_url: string | null;
  main_city: string | null;
  default_visibility: VisibilityMode;
  is_public?: boolean;
  is_admin: boolean;
  created_at: string;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  address: string | null;
  categories: string[];
  photo_url: string | null;
  average_rating: number;
  validated_review_count: number;
  created_at: string;
}

export interface Visit {
  id: string;
  user_id: string;
  restaurant_id: string;
  rating: number;
  review_text: string | null;
  receipt_photo_url: string;
  food_photo_url: string | null;
  food_photos?: string[];
  visibility: VisibilityMode;
  is_anonymous?: boolean;
  status: VisitStatus;
  reject_reason: string | null;
  visited_at: string;
  created_at: string;
  // Joined data
  restaurant?: Restaurant;
  profile?: Profile;
}

export interface Reward {
  id: string;
  user_id: string;
  scope: string;
  month: string;
  status: RewardStatus;
  created_at: string;
  // Joined
  profile?: Profile;
}

export interface RestaurantRanking {
  id: string;
  name: string;
  city: string;
  address: string | null;
  categories: string[];
  photo_url: string | null;
  average_rating: number;
  validated_review_count: number;
  city_rank: number;
}

export interface MonthlyRanking {
  user_id: string;
  pseudo: string;
  avatar_url: string | null;
  city: string;
  month: string;
  distinct_restaurants: number;
  city_rank: number;
  national_rank: number;
}

export interface CumulativeRanking {
  user_id: string;
  pseudo: string;
  avatar_url: string | null;
  total_distinct_restaurants: number;
  total_cities: number;
  avg_rating_given: number;
  national_rank: number;
}

export interface UserStats {
  total_restaurants: number;
  total_cities: number;
  avg_rating: number;
  total_visits: number;
}
