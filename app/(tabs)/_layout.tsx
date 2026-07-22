import { MaterialIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Platform, StyleSheet, View, Text } from 'react-native';
import { Colors, Fonts, ScrapbookColors, ScrapbookFonts } from '../../constants/Colors';
import { useAuth } from '../../contexts/AuthContext';

function TabBarIcon(props: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  color: string;
  focused: boolean;
  label: string;
}) {
  return (
    <View style={{ alignItems: 'center', gap: 3 }}>
      <View style={[
        styles.iconWrap, 
        props.focused && styles.iconWrapActive
      ]}>
        <MaterialIcons 
          name={props.name}
          size={20} 
          color={ScrapbookColors.ink} 
        />
      </View>
      <Text 
        numberOfLines={1}
        style={[
          styles.navItemText, 
          props.focused && styles.navItemTextActive,
          { textAlign: 'center', width: 70 }
        ]}
      >
        {props.label}
      </Text>
    </View>
  );
}

import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabLayout() {
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 10 : 16);
  const tabHeight = 60 + bottomInset;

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
        tabBarShowLabel: false,
        tabBarActiveTintColor: ScrapbookColors.ink,
        tabBarInactiveTintColor: ScrapbookColors.ink,
        tabBarStyle: {
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: ScrapbookColors.card,
          borderTopColor: ScrapbookColors.ink,
          borderTopWidth: 3,
          height: tabHeight,
          paddingTop: 10,
          paddingBottom: bottomInset,
          elevation: 10,
        },
        headerStyle: {
          backgroundColor: Platform.OS === 'ios' ? 'transparent' : Colors.surface,
          borderBottomColor: Colors.border,
          borderBottomWidth: 1,
          shadowOpacity: 0,
          elevation: 0,
        },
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
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="dynamic-feed" color={color} focused={focused} label="Feed" />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          headerShown: false,
          title: 'Carte',
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="map" color={color} focused={focused} label="Carte" />,
        }}
      />
      <Tabs.Screen
        name="diary"
        options={{
          headerShown: false,
          title: 'Mon Journal',
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="menu-book" color={color} focused={focused} label="Journal" />,
        }}
      />
      <Tabs.Screen
        name="rankings"
        options={{
          headerShown: false,
          title: 'Classements',
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="leaderboard" color={color} focused={focused} label="Classements" />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          headerShown: false,
          title: 'Profil',
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="person" color={color} focused={focused} label="Profil" />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 44,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  iconWrapActive: {
    backgroundColor: ScrapbookColors.sunflower,
    borderColor: ScrapbookColors.ink,
  },
  navItemText: {
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 10,
    color: ScrapbookColors.ink,
    opacity: 0.55,
  },
  navItemTextActive: {
    opacity: 1,
  }
});
