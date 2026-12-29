import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Alert } from 'react-native';
import { notifyUserById } from '../lib/notifications';

export function useFollows(targetUserId?: string) {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  // 1. Fetch current user's following list
  const { data: myFollowingIds = [] } = useQuery({
    queryKey: ['my-following', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', user.id);
      
      if (error) {
        console.error('Error fetching following:', error);
        return [];
      }
      return data.map(f => f.following_id);
    },
    enabled: !!user,
  });

  // 2. Fetch stats for a specific user
  const { data: stats = { followers: 0, following: 0 }, refetch: refetchStats } = useQuery({
    queryKey: ['follow-stats', targetUserId],
    queryFn: async () => {
      if (!targetUserId) return { followers: 0, following: 0 };
      
      const [followersReq, followingReq] = await Promise.all([
        supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', targetUserId),
        supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', targetUserId),
      ]);

      return {
        followers: followersReq.count || 0,
        following: followingReq.count || 0,
      };
    },
    enabled: !!targetUserId,
  });

  const isFollowing = targetUserId ? myFollowingIds.includes(targetUserId) : false;

  // 3. Follow Mutation
  const followMutation = useMutation({
    mutationFn: async (idToFollow: string) => {
      if (!user) throw new Error("Non connecté");
      const { error } = await supabase
        .from('follows')
        .insert({ follower_id: user.id, following_id: idToFollow });
      if (error) throw error;
    },
    onSuccess: (_data, idToFollow) => {
      const followerPseudo = profile?.pseudo || 'Un foodie';
      notifyUserById(
        idToFollow,
        'Nouvel abonné 👋',
        `@${followerPseudo} te suit maintenant sur Miamboxd !`,
        { route: `/user/${user?.id}` },
        user?.id
      ).catch(() => {});
    },
    onMutate: async (idToFollow) => {
      await queryClient.cancelQueries({ queryKey: ['my-following', user?.id] });
      const previous = queryClient.getQueryData<string[]>(['my-following', user?.id]);
      
      queryClient.setQueryData<string[]>(['my-following', user?.id], old => [...(old || []), idToFollow]);
      
      if (idToFollow === targetUserId) {
        queryClient.setQueryData(['follow-stats', targetUserId], (old: any) => ({
          ...old,
          followers: (old?.followers || 0) + 1
        }));
      }

      return { previous };
    },
    onError: (err, idToFollow, context) => {
      queryClient.setQueryData(['my-following', user?.id], context?.previous);
      Alert.alert("Erreur", "Impossible de s'abonner.");
    },
    onSettled: (data, error, idToFollow) => {
      queryClient.invalidateQueries({ queryKey: ['my-following', user?.id] });
      if (idToFollow === targetUserId) {
        queryClient.invalidateQueries({ queryKey: ['follow-stats', targetUserId] });
      }
    }
  });

  // 4. Unfollow Mutation
  const unfollowMutation = useMutation({
    mutationFn: async (idToUnfollow: string) => {
      if (!user) throw new Error("Non connecté");
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', idToUnfollow);
      if (error) throw error;
    },
    onMutate: async (idToUnfollow) => {
      await queryClient.cancelQueries({ queryKey: ['my-following', user?.id] });
      const previous = queryClient.getQueryData<string[]>(['my-following', user?.id]);
      
      queryClient.setQueryData<string[]>(['my-following', user?.id], old => (old || []).filter(id => id !== idToUnfollow));
      
      if (idToUnfollow === targetUserId) {
        queryClient.setQueryData(['follow-stats', targetUserId], (old: any) => ({
          ...old,
          followers: Math.max(0, (old?.followers || 0) - 1)
        }));
      }

      return { previous };
    },
    onError: (err, idToUnfollow, context) => {
      queryClient.setQueryData(['my-following', user?.id], context?.previous);
      Alert.alert("Erreur", "Impossible de se désabonner.");
    },
    onSettled: (data, error, idToUnfollow) => {
      queryClient.invalidateQueries({ queryKey: ['my-following', user?.id] });
      if (idToUnfollow === targetUserId) {
        queryClient.invalidateQueries({ queryKey: ['follow-stats', targetUserId] });
      }
    }
  });

  return {
    myFollowingIds,
    isFollowing,
    stats,
    toggleFollow: () => {
      if (!targetUserId) return;
      if (isFollowing) {
        unfollowMutation.mutate(targetUserId);
      } else {
        followMutation.mutate(targetUserId);
      }
    },
    followMutation,
    unfollowMutation,
    isLoading: followMutation.isPending || unfollowMutation.isPending
  };
}