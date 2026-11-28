import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function InformeLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    />
  );
}
