import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LogBox, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { AuthProvider, useAuth } from "@/src/auth";
import { ErrorBoundary } from "@/src/components/error-boundary";
import { PinLock } from "@/src/components/PinLock";
import { queryClient } from "@/src/query-client";
import { useTheme } from "@/src/theme";
import { ToastProvider } from "@/src/toast";

// Disable logbox errors etc so that users can see the app
// and agent works as expected.
LogBox.ignoreAllLogs(true);

function Gate() {
  const { status } = useAuth();
  const { colors } = useTheme();
  if (status !== "unlocked") return <PinLock />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="client/[id]" />
      <Stack.Screen name="client-form" options={{ presentation: "modal" }} />
      <Stack.Screen name="credit-form" options={{ presentation: "modal" }} />
      <Stack.Screen name="advance-form" options={{ presentation: "modal" }} />
      <Stack.Screen name="settings" options={{ presentation: "modal" }} />
      <Stack.Screen name="reminders" options={{ presentation: "modal" }} />
      <Stack.Screen name="change-pin" options={{ presentation: "modal" }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    "SpaceGrotesk-Medium": require("../assets/fonts/SpaceGrotesk-500.ttf"),
    "SpaceGrotesk-Bold": require("../assets/fonts/SpaceGrotesk-700.ttf"),
    "Jakarta-Regular": require("../assets/fonts/PlusJakartaSans-400.ttf"),
    "Jakarta-SemiBold": require("../assets/fonts/PlusJakartaSans-600.ttf"),
    "Jakarta-Bold": require("../assets/fonts/PlusJakartaSans-700.ttf"),
    "Jakarta-ExtraBold": require("../assets/fonts/PlusJakartaSans-800.ttf"),
    // Prewarm the icon font so icons render immediately (Expo Go Android).
    Ionicons: require("@react-native-vector-icons/ionicons/fonts/Ionicons.ttf"),
  });

  if (!loaded) return null;

  // One app level ErrorBoundary; a render crash shows a reload screen
  // instead of a blank app. GestureHandlerRootView must wrap the whole tree.
  return (
    <GestureHandlerRootView style={styles.root}>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <KeyboardProvider>
            <AuthProvider>
              <ToastProvider>
                <StatusBar style="dark" />
                <Gate />
              </ToastProvider>
            </AuthProvider>
          </KeyboardProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
