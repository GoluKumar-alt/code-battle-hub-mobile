import React from 'react';
import { StyleSheet, View } from 'react-native';

export type TabIconName = 'home' | 'courses' | 'battle' | 'community' | 'profile';

interface TabIconProps {
  name: TabIconName;
  color: string;
  focused: boolean;
}

export function TabIcon({ name, color, focused }: TabIconProps) {
  const strokeWidth = focused ? 2.2 : 1.75;

  switch (name) {
    case 'home':
      return (
        <View style={styles.frame}>
          <View
            style={[
              styles.homeRoof,
              {
                borderTopColor: color,
                borderLeftColor: color,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
              },
            ]}
          />
          <View
            style={[
              styles.homeBody,
              {
                borderColor: color,
                borderWidth: strokeWidth,
                backgroundColor: focused ? `${color}22` : 'transparent',
              },
            ]}
          >
            <View style={[styles.homeDoor, { backgroundColor: color }]} />
          </View>
        </View>
      );

    case 'courses':
      return (
        <View style={styles.frame}>
          <View
            style={[
              styles.bookOuter,
              {
                borderColor: color,
                borderWidth: strokeWidth,
                backgroundColor: focused ? `${color}22` : 'transparent',
              },
            ]}
          >
            <View style={[styles.bookSpine, { backgroundColor: color }]} />
            <View style={styles.bookLines}>
              <View style={[styles.bookLine, { backgroundColor: color }]} />
              <View style={[styles.bookLineShort, { backgroundColor: color }]} />
            </View>
          </View>
        </View>
      );

    case 'battle':
      return (
        <View style={styles.frame}>
          <View
            style={[
              styles.battleDiamond,
              {
                borderColor: color,
                borderWidth: strokeWidth,
                backgroundColor: focused ? `${color}22` : 'transparent',
              },
            ]}
          >
            <View style={[styles.battleCore, { backgroundColor: color }]} />
          </View>
        </View>
      );

    case 'community':
      return (
        <View style={styles.frame}>
          <View style={styles.communityRow}>
            <View style={styles.personSmall}>
              <View style={[styles.headSmall, { borderColor: color, borderWidth: strokeWidth }]} />
              <View
                style={[
                  styles.bodySmall,
                  {
                    borderColor: color,
                    borderTopWidth: strokeWidth,
                    borderLeftWidth: strokeWidth,
                    borderRightWidth: strokeWidth,
                  },
                ]}
              />
            </View>
            <View style={styles.personMain}>
              <View
                style={[
                  styles.headMain,
                  {
                    borderColor: color,
                    borderWidth: strokeWidth,
                    backgroundColor: focused ? `${color}22` : 'transparent',
                  },
                ]}
              />
              <View
                style={[
                  styles.bodyMain,
                  {
                    borderColor: color,
                    borderTopWidth: strokeWidth,
                    borderLeftWidth: strokeWidth,
                    borderRightWidth: strokeWidth,
                    backgroundColor: focused ? `${color}22` : 'transparent',
                  },
                ]}
              />
            </View>
          </View>
        </View>
      );

    case 'profile':
      return (
        <View style={styles.frame}>
          <View
            style={[
              styles.profileHead,
              {
                borderColor: color,
                borderWidth: strokeWidth,
                backgroundColor: focused ? `${color}22` : 'transparent',
              },
            ]}
          />
          <View
            style={[
              styles.profileShoulders,
              {
                borderColor: color,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                backgroundColor: focused ? `${color}22` : 'transparent',
              },
            ]}
          />
        </View>
      );
  }
}

const styles = StyleSheet.create({
  frame: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeRoof: {
    width: 12,
    height: 12,
    transform: [{ rotate: '45deg' }, { translateY: 3 }],
    borderRadius: 1,
  },
  homeBody: {
    width: 14,
    height: 10,
    marginTop: -5,
    borderTopWidth: 0,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  homeDoor: {
    width: 4,
    height: 5,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
  },
  bookOuter: {
    width: 18,
    height: 16,
    borderRadius: 3,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  bookSpine: {
    width: 3,
    height: '100%',
  },
  bookLines: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 3,
  },
  bookLine: {
    height: 1.5,
    borderRadius: 1,
    width: '100%',
  },
  bookLineShort: {
    height: 1.5,
    borderRadius: 1,
    width: '65%',
  },
  battleDiamond: {
    width: 15,
    height: 15,
    borderRadius: 3,
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  battleCore: {
    width: 5,
    height: 5,
    borderRadius: 1,
  },
  communityRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 1,
  },
  personSmall: {
    alignItems: 'center',
    marginBottom: 1,
  },
  headSmall: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  bodySmall: {
    width: 8,
    height: 5,
    marginTop: 1,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  personMain: {
    alignItems: 'center',
    marginLeft: -2,
  },
  headMain: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bodyMain: {
    width: 13,
    height: 7,
    marginTop: 1,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  profileHead: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginBottom: 2,
  },
  profileShoulders: {
    width: 16,
    height: 7,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
});
