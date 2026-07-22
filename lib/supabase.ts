import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://ghorswkhtljsjiddhfax.supabase.co';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdob3Jzd2todGxqc2ppZGRoZmF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ1Njc4MDYsImV4cCI6MjEwMDE0MzgwNn0.wZDM5y8ySV3f7JLRHnXCp_COoTCUFxkNz25qMqaQYU8';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
