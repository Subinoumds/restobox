import { MaterialIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { Colors, Fonts } from '../../constants/Colors';
import { useAuth } from '../../contexts/AuthContext';

function TabBarIcon(props: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  color: string;
}) {
  return <MaterialIcons size={28} {...props} />;
}

export default function TabLayout() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.surfaceCream }}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.onSurfaceVariant,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: Platform.OS === 'ios' ? 'transparent' : Colors.surface,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          paddingBottom: 4,
          paddingTop: 8,
          minHeight: 60,
          elevation: 0, // Remove shadow on Android for transparency
        },
        tabBarBackground: () =>
          Platform.OS === 'ios' ? (
            <BlurView intensity={80} tint="light" style={StyleSheet.absoluteFill} />
          ) : undefined,
        tabBarLabelStyle: {
          fontFamily: Fonts.bodySemiBold,
          fontSize: 11,
          marginBottom: 4,
        },
        headerStyle: {
          backgroundColor: Platform.OS === 'ios' ? 'transparent' : Colors.surface,
          borderBottomColor: Colors.border,
          borderBottomWidth: 1,
          shadowOpacity: 0,
          elevation: 0,
        },
        headerBackground: () =>
          Platform.OS === 'ios' ? (
            <BlurView intensity={80} tint="light" style={StyleSheet.absoluteFill} />
          ) : undefined,
        headerTitleAlign: 'center',
        headerTitleStyle: {
          fontFamily: Fonts.heading,
          fontSize: 24,
          color: Colors.primary,
        },
        headerTransparent: Platform.OS === 'ios',
      }}>
      <Tabs.Screen
        name="index"
        options={{
          headerShown: false,
          title: 'Miamboxd',
          tabBarLabel: 'Feed',
          tabBarIcon: ({ color }) => <TabBarIcon name="dynamic-feed" color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          headerShown: false,
          title: 'Carte',
          tabBarLabel: 'Carte',
          tabBarIcon: ({ color }) => <TabBarIcon name="map" color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="diary"
        options={{
          title: 'Mon Journal',
          tabBarLabel: 'Journal',
          tabBarIcon: ({ color }) => <TabBarIcon name="menu-book" color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="rankings"
        options={{
          title: 'Classements',
          tabBarLabel: 'Classements',
          tabBarIcon: ({ color }) => <TabBarIcon name="leaderboard" color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarLabel: 'Profil',
          tabBarIcon: ({ color }) => <TabBarIcon name="person" color={color as string} />,
        }}
      />
    </Tabs>
  );
}
